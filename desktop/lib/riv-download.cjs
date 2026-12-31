'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

// One reviewed Windows x64 release. Never take a URL or checksum from the renderer.
const RELEASE = 'https://github.com/ThePeppersCan/RIV-Releases/releases/download/v0.9.0/RIV-Setup.exe';
const SIZE = 62355010;
const SHA256 = '30f41f812459f23a6fd5ef8d8af830cdf9d583c92745aa595a84c7487892cff2';

async function requestInstaller(signal) {
  const options = { redirect: 'manual', signal, headers: { Accept: 'application/octet-stream', 'Accept-Encoding': 'identity' } };
  let response = await fetch(RELEASE, options);
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    await response.body?.cancel();
    const location = response.headers.get('location');
    const url = URL.canParse(location) && new URL(location);
    if (!url || url.protocol !== 'https:' || url.host !== 'release-assets.githubusercontent.com' || url.username || url.password || url.hash) {
      throw Error('Unexpected RIV download redirect.');
    }
    response = await fetch(url, options);
  }
  const size = response.headers.get('content-length');
  const encoding = response.headers.get('content-encoding');
  if (response.status !== 200 || !response.body || (size !== null && size !== String(SIZE)) || (encoding && encoding !== 'identity')) {
    await response.body?.cancel();
    throw Error('Unexpected RIV download response.');
  }
  return response.body;
}

async function receive(file, progress) {
  const idle = new AbortController();
  const timeout = setTimeout(() => idle.abort(), 30000).unref();
  const signal = AbortSignal.any([idle.signal, AbortSignal.timeout(10 * 60 * 1000)]);
  const hash = crypto.createHash('sha256');
  let received = 0, lastUpdate = performance.now();
  try {
    const body = await requestInstaller(signal);
    for await (const chunk of body) {
      timeout.refresh();
      received += chunk.byteLength;
      if (received > SIZE) throw Error('RIV download exceeds the expected size.');
      hash.update(chunk);
      await file.writeFile(chunk);
      const now = performance.now();
      if (received < SIZE && now - lastUpdate >= 100) {
        lastUpdate = now;
        progress(received);
      }
    }
    signal.throwIfAborted();
    if (received !== SIZE || hash.digest('hex') !== SHA256) throw Error('RIV download failed verification.');
    await file.sync();
  } finally {
    clearTimeout(timeout);
  }
}

async function publish(temporary, destination) {
  if (process.platform === 'win32') {
    // Mark the file as an Internet download before it becomes visible as an .exe.
    try {
      await fs.writeFile(temporary + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=' + RELEASE + '\r\n', { flag: 'wx' });
    } catch (error) {
      // FAT/exFAT cannot store alternate data streams. Do not ignore access errors.
      if (!['EINVAL', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(error.code)) throw error;
    }
  }
  // Unlike rename, link atomically refuses an existing destination, even if
  // another process created it after the initial check. It also preserves ADS.
  try {
    await fs.link(temporary, destination);
  } catch (error) {
    if (!['EINVAL', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(error.code)) throw error;
    await fs.copyFile(temporary, destination, fs.constants.COPYFILE_EXCL);
  }
}

async function downloadRiv({ destination, onProgress }) {
  if (typeof destination !== 'string' || !path.isAbsolute(destination) || path.extname(destination).toLowerCase() !== '.exe' ||
      path.basename(destination).includes(':')) throw Error('Invalid RIV save path.');
  try {
    await fs.lstat(destination);
    throw Object.assign(Error('The destination already exists.'), { code: 'EEXIST' });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  function progress(received) {
    try { onProgress?.(received, SIZE); } catch { /* The renderer may have closed. */ }
  }
  const temporary = path.join(path.dirname(destination), '.riv-' + crypto.randomUUID() + '.part');
  const file = await fs.open(temporary, 'wx', 0o600);
  try {
    try {
      progress(0);
      await receive(file, progress);
    } finally {
      await file.close();
    }
    await publish(temporary, destination);
  } finally {
    await fs.unlink(temporary);
  }
  progress(SIZE);
  return destination;
}

module.exports = { downloadRiv };
