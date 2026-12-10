-- Treat legacy playlist containers as one ordered queue for room-wide playback
-- and reordering. Membership checks, row locks, revisions and provider validation
-- stay in the existing RPC. Installing this migration writes no room data.
do $migration$
declare
  source text := pg_get_functiondef('public.reparty_action(text,text,jsonb)'::regprocedure);
  init_point text := 'lists := r.playlists; pb := r.playback; st := coalesce(r.settings,''{}''::jsonb);';
  save_point text := 'update public.reparty_rooms set playlists=lists,playback=pb,settings=st,revision=revision+1';
begin
  if strpos(source, '-- Reparty room-wide queue') > 0 then return; end if;
  if strpos(source, init_point) = 0 or strpos(source, save_point) = 0 then
    raise exception 'Expected Reparty room action was not found';
  end if;
  source := replace(source, init_point, init_point || $queue$
  -- Reparty room-wide queue. Expand in stable playlist and track order.
  if p_data @> '{"room_queue":true}' and jsonb_array_length(r.playlists) > 1
     and p_action in ('move','next','skip_unavailable','suno_next') then
    select coalesce(jsonb_agg(track.item order by bucket.pos,track.pos),'[]'::jsonb)
      into entries
      from jsonb_array_elements(r.playlists) with ordinality bucket(list,pos)
      cross join lateral jsonb_array_elements(bucket.list->'items') with ordinality track(item,pos);
    lists := jsonb_build_array(jsonb_set(r.playlists->0,'{items}',entries));
    p_data := jsonb_set(p_data,'{playlist_id}',lists->0->'id');
    if st ? 'next_id' then st := jsonb_set(st,'{next_list}',lists->0->'id'); end if;
  end if;
$queue$);
  source := replace(source, save_point, $queue$
    -- These actions preserve the number of entries. Put the reordered tracks
    -- back into the original slots so older clients keep their playlist IDs.
    if jsonb_array_length(lists) = 1 and jsonb_array_length(r.playlists) > 1
       and p_data @> '{"room_queue":true}' and p_action in ('move','next','skip_unavailable') then
      entries := lists->0->'items';
      with buckets as (
        select list,bucket.pos as bucket_index,jsonb_array_length(list->'items') as size
        from jsonb_array_elements(r.playlists) with ordinality bucket(list,pos)
      ), spans as (
        select list,bucket_index,size,(sum(size) over (order by bucket_index)-size)::integer as first_slot from buckets
      )
      select jsonb_agg(jsonb_set(list,'{items}',(
        select coalesce(jsonb_agg(entries->slot order by slot),'[]'::jsonb)
        from generate_series(first_slot,first_slot+size-1) slot
      )) order by bucket_index) into lists from spans;
      if st ? 'next_id' then
        select list->'id' into entry from jsonb_array_elements(lists) list
          where (list->'items') @> jsonb_build_array(jsonb_build_object('id',st->'next_id')) limit 1;
        if entry is not null then st := jsonb_set(st,'{next_list}',entry); end if;
      end if;
    end if;
    $queue$ || save_point);
  execute source;
end
$migration$;
