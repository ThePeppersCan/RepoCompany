'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');

// Only the native Save dialog can choose the destination. Neither the web
// page nor its IPC payload supplies a URL, path or executable command.
function createRivAction({ app, dialog, downloadRiv }) {
  let busy = false;
  return async function saveRiv(mainWindow, contents) {
    if (busy) return { state: 'error' };
    busy = true;
    try {
      const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
        title: 'Save RIV 0.9.0 for Windows x64 (unsigned installer)',
        buttonLabel: 'Save installer',
        defaultPath: path.join(app.getPath('downloads'), 'RIV-Setup.exe'),
        filters: [{ name: 'Windows installer', extensions: ['exe'] }]
      });
      if (canceled || !filePath || contents.isDestroyed()) return { state: 'cancelled' };
      if (!path.isAbsolute(filePath) || path.extname(filePath).toLowerCase() !== '.exe' ||
          path.basename(filePath).includes(':')) return { state: 'error' };
      // Do not replace a previous installer even if the user picked it.
      try {
        await fs.lstat(filePath);
        return { state: 'exists' };
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await downloadRiv({
        destination: filePath,
        onProgress(received, total) {
          if (!contents.isDestroyed()) contents.send('launcher:toolshed-riv-progress', { received, total });
        }
      });
      return { state: 'saved' };
    } catch (error) {
      return { state: error?.code === 'EEXIST' ? 'exists' : 'error' };
    } finally {
      busy = false;
    }
  };
}
module.exports = { createRivAction };
