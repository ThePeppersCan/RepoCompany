-- Extend the existing queue validator while preserving the deployed room logic and grants.
do $migration$
declare
  source text := pg_get_functiondef('public.reparty_action(text,text,jsonb)'::regprocedure);
  prior text := '^([a-zA-Z0-9_-]{11}|suno:';
  revised text := '^([a-zA-Z0-9_-]{11}|vdo:[A-Za-z0-9_-]{1,128}|suno:';
begin
  if strpos(source, revised) > 0 then return; end if;
  if strpos(source, prior) = 0 then raise exception 'Expected Reparty queue validator was not found'; end if;
  execute replace(replace(source, prior, revised), 'Use a valid YouTube or Suno song link.',
    'Use a valid YouTube, Suno or VDO.Ninja link.');
end
$migration$;
