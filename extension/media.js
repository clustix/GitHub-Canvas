/* An isolated visual layer. A broken or paused source leaves the theme usable. */
function canvasMedia(container, report = () => {}) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let settings;
  let element;
  let currentSource = '';
  let objectUrl;
  let revision = 0;
  let pending;

  function syncPlayback() {
    if (!(element instanceof HTMLVideoElement)) return;
    const video = element;
    if (document.hidden) {
      video.pause();
      return;
    }
    video.play().catch(error => {
      if (video === element && error.name === 'NotAllowedError') report('Firefox заблокировал автовоспроизведение видео.');
    });
  }

  async function draw() {
    if (!settings) return;
    const asset = canvasTheme.sourceMedia(settings, motion.matches);
    const source = asset ? `${asset.type}:${asset.id ?? asset.url}` : '';
    if (source === currentSource) return;

    const version = ++revision;
    if (element instanceof HTMLVideoElement) {
      element.pause();
      element.removeAttribute('src');
      element.load();
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
    container.replaceChildren();
    container.removeAttribute('data-loaded');
    element = undefined;
    currentSource = source;
    report('');
    if (!source) return;

    let url = asset.url;
    if (asset.id) {
      try {
        const blob = pending?.asset.id === asset.id ? pending.blob : await canvasFiles.get(asset.id);
        if (version !== revision) return;
        if (!blob) throw new Error('Missing local background');
        objectUrl = URL.createObjectURL(blob);
        url = objectUrl;
      } catch {
        if (version === revision) report('Не удалось открыть выбранный файл. Выберите его снова.');
        return;
      }
    }
    const video = asset.type === 'video';
    const media = document.createElement(video ? 'video' : 'img');
    media.hidden = true;
    if (video) {
      media.muted = true;
      media.loop = true;
      media.playsInline = true;
      media.preload = 'metadata';
    } else {
      media.alt = '';
      media.referrerPolicy = 'no-referrer';
    }
    media.addEventListener(video ? 'loadeddata' : 'load', () => {
      if (media !== element) return;
      media.hidden = false;
      container.setAttribute('data-loaded', '');
      report('');
    }, { once: true });
    media.addEventListener('error', () => {
      if (media !== element) return;
      media.hidden = true;
      container.removeAttribute('data-loaded');
      report(asset.id ? 'Не удалось воспроизвести выбранный файл. Проверьте формат.'
        : 'Файл не загрузился. Проверьте ссылку и формат.');
    });
    element = media;
    media.src = url;
    container.append(media);
    syncPlayback();
  }

  document.addEventListener('visibilitychange', syncPlayback);
  motion.addEventListener('change', draw);
  return (value, selection) => {
    settings = value;
    pending = selection;
    draw();
  };
}
