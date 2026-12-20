const canvasFiles = (() => {
  const maxBytes = 100 * 1024 * 1024;
  const mimeTypes = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    avif: 'image/avif', bmp: 'image/bmp', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm',
    ogv: 'video/ogg', ogg: 'video/ogg',
  };

  function importFile(file) {
    const extension = file.name.split('.').pop().toLowerCase();
    if (!Object.hasOwn(mimeTypes, extension)) {
      throw new Error('Выберите изображение, GIF, MP4, WebM или Ogg.');
    }
    if (!file.size || file.size > maxBytes) throw new Error('Выберите непустой файл размером до 100 МБ.');
    const mime = mimeTypes[extension];
    const type = mime === 'image/gif' ? 'gif' : mime.startsWith('video/') ? 'video' : 'image';
    return {
      asset: { id: crypto.randomUUID(), name: file.name.slice(0, 255), type },
      blob: file.slice(0, file.size, mime),
    };
  }

  function access(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('github-canvas', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('backgrounds');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const transaction = db.transaction('backgrounds', mode);
        const request = operation(transaction.objectStore('backgrounds'));
        transaction.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        transaction.onabort = () => {
          db.close();
          reject(transaction.error);
        };
      };
    });
  }

  function get(id) {
    return access('readonly', store => store.get(id));
  }

  async function save(settings, pending) {
    await navigator.locks.request('github-canvas-save', async () => {
      const previous = await canvasTheme.read();
      const id = settings.file?.id;
      const importing = id && pending?.asset.id === id;
      if (importing) {
        await access('readwrite', store => store.put(pending.blob, id));
      } else if (id && previous.file?.id !== id && !await get(id)) {
        throw new DOMException('Файл фона был заменён в другом редакторе. Выберите его снова.', 'NotFoundError');
      }
      try {
        await canvasBrowser.storage.local.set({ [canvasTheme.key]: settings });
      } catch (error) {
        if (importing && previous.file?.id !== id) {
          await access('readwrite', store => store.delete(id)).catch(cleanupError => console.error('GitHub Canvas', cleanupError));
        }
        throw error;
      }
      if (previous.file?.id === id && !pending) return;
      // Keep the published blob reachable until storage has accepted the new settings.
      await access('readwrite', store => {
        const request = store.openKeyCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          if (cursor.key !== id) store.delete(cursor.key);
          cursor.continue();
        };
        return request;
      }).catch(error => console.error('GitHub Canvas', error));
    });
  }

  return { importFile, get, save };
})();
