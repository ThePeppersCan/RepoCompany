const origin = 'https://vdo.ninja';
const validId = /^[A-Za-z0-9_-]{1,128}$/;

export function parseVdoLink(input) {
  const value = String(input || '').trim();
  let url;
  try { url = new URL(value.includes('://') ? value : 'https://' + value); }
  catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) || !['vdo.ninja', 'www.vdo.ninja'].includes(url.hostname)
    || url.port || url.username || url.password || url.pathname !== '/') return null;
  const params = url.searchParams;
  if (['room', 'r', 'password', 'pass', 'pw', 'p', 'salt', 'director', 'scene'].some(key => params.has(key))) {
    throw new Error('Paste a public, single-stream VDO.Ninja view or push link.');
  }
  const ids = [...params.getAll('view'), ...params.getAll('push')];
  return ids.length === 1 && validId.test(ids[0]) ? 'vdo:' + ids[0] : null;
}

export function isVdo(id) {
  return typeof id === 'string' && id.startsWith('vdo:') && validId.test(id.slice(4));
}

export function createVdoPlayer(screen) {
  let frame, stream, volume = 0.7, connected = false;
  function setVolume(level) {
    volume = level;
    frame?.contentWindow?.postMessage({ volume }, origin);
  }
  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== origin) return;
    if (event.data?.action === 'view-connection') {
      connected = event.data.value === true;
      if (connected) setVolume(volume);
    }
  });
  function clear() {
    frame?.remove();
    frame = stream = null;
    connected = false;
  }
  return {
    clear, setVolume,
    get connected() { return connected; },
    show(id, level) {
      if (frame && id === stream) { setVolume(level); return; }
      clear();
      if (!isVdo(id)) return;
      stream = id;
      volume = level;
      frame = document.createElement('iframe');
      frame.title = 'VDO.Ninja live stream';
      frame.allow = 'autoplay; fullscreen';
      frame.referrerPolicy = 'no-referrer';
      frame.src = origin + '/?view=' + id.slice(4) + '&volume=' + Math.round(level * 100);
      frame.addEventListener('load', () => setVolume(volume));
      screen.prepend(frame);
    }
  };
}
