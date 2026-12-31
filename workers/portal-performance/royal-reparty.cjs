'use strict';

// Desktop-only adjustments to the reviewed workspace script. Keep the room
// transport, media state publications, playback controls and iframe intact.
const assert = require('node:assert/strict');

function rooms(roomList, reparty, button, control, el) {
  let current = '';
  function select(id) {
    if (id === current) return;
    current = id;
    for (const item of roomList.children) {
      if (item.dataset.roomId) item.classList.toggle('is-current', item.dataset.roomId === current);
    }
  }
  // Changing rooms and receiving the next lobby snapshot are independent.
  // Position samples in the same room do no DOM work.
  addEventListener('repo-media-state', event => {
    if (event.detail?.reparty) select(event.detail.reparty.roomId || '');
  });
  addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== reparty.querySelector('iframe')?.contentWindow) return;
    if (event.data?.type !== 'repo-reparty-rooms' || !Array.isArray(event.data.rooms)) return;
    select(window.repoReparty?.getState().roomId || '');
    const rows = new Map();
    for (const room of event.data.rooms.slice(0, 60)) {
      if (typeof room?.id === 'string' && /^[a-f0-9]{12}$/.test(room.id) && typeof room.name === 'string') {
        rows.set(room.id, room);
      }
    }
    const previous = new Map();
    for (const item of Array.from(roomList.children)) {
      const id = item.dataset.roomId;
      if (rows.has(id)) previous.set(id, item);
      else if (id || rows.size) item.remove();
    }
    if (!rows.size && !roomList.childElementCount) {
      roomList.append(button('Browse rooms', () => control('rooms')));
    }
    let index = 0;
    for (const [id, room] of rows) {
      let item = previous.get(id);
      if (!item) {
        item = button('', () => control('join', id));
        item.dataset.roomId = id;
        item.classList.toggle('is-current', id === current);
        item.append(el('span'), el('small'));
      }
      const title = '◖  ' + room.name.slice(0, 80);
      const people = Number.isSafeInteger(room.people) && room.people > 0 ? room.people + ' listening' : 'Open room';
      if (item.firstChild.textContent !== title) item.firstChild.textContent = title;
      if (item.lastChild.textContent !== people) item.lastChild.textContent = people;
      const next = roomList.children[index++] || null;
      if (item === next) continue;
      // A local count or title change never replaces the button. Preserve
      // keyboard focus even when the server also sends a different order.
      if (item.parentNode === roomList && roomList.moveBefore) roomList.moveBefore(item, next);
      else {
        const focused = document.activeElement === item;
        roomList.insertBefore(item, next);
        if (focused) item.focus({preventScroll:true});
      }
    }
  });
}

module.exports = function transform(originalWorkspacesJsText) {
  let source = originalWorkspacesJsText;
  function marker(text) {
    const at = source.indexOf(text);
    assert(at !== -1 && at === source.lastIndexOf(text), 'Unexpected Reparty workspace marker ' + text.slice(0, 64));
    return at;
  }
  function replace(from, to) {
    const at = marker(from);
    source = source.slice(0, at) + to + source.slice(at + from.length);
  }
  const start = marker("  let roomsKey='';");
  const end = marker("  addEventListener('repo-media-state',media);");
  assert(start < end && source.slice(start, end).includes("event.data?.type!=='repo-reparty-rooms'"));
  const updateRooms = rooms.toString().replaceAll('\r\n','\n');
  source = source.slice(0, start) + '  (' + updateRooms + ')(roomList,reparty,button,control,el);\n' + source.slice(end);

  // The two 200-point paths hold their shapes for just over half the intro
  // and hover sequence. The leaves continue to sway at the original rate.
  const draw = '    return {draw(ms){\n      const t=clamp(ms/duration),amount=';
  replace(draw, '    let previousAmount;\n' + draw);
  const paths = "      for(const p of pieces)p.node.setAttribute('d',shape(p.source.map((a,i)=>[mix(a[0],p.target[i][0],amount),mix(a[1],p.target[i][1],amount)])));";
  replace(paths, '      if(previousAmount!==amount){\n        previousAmount=amount;\n  ' + paths + '\n      }');
  return source;
};
