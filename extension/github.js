(() => {
  let settings;
  let frame;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function apply() {
    const root = document.documentElement;
    if (!settings || !root || !document.body) return;

    if (!settings.enabled) {
      root.removeAttribute('data-github-canvas');
      canvasTheme.clear(root.style);
      removeFrame();
      return;
    }

    root.setAttribute('data-github-canvas', settings.preset);
    canvasTheme.paint(root.style, settings);
    if (!canvasTheme.sourceMedia(settings, motion.matches)) {
      removeFrame();
      return;
    }

    if (frame?.isConnected) return;
    removeFrame();
    frame = document.createElement('iframe');
    frame.id = 'github-canvas-background';
    frame.src = browser.runtime.getURL('extension/background.html');
    frame.title = 'GitHub Canvas';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('allow', 'autoplay');
    frame.setAttribute('data-turbo-temporary', '');
    document.body.prepend(frame);
  }

  function removeFrame() {
    frame?.remove();
    frame = undefined;
    // A cached copy of the body may still contain the former frame.
    document.getElementById('github-canvas-background')?.remove();
  }

  // Turbo can replace the body or remove its first child on GitHub navigation.
  const observer = new MutationObserver(() => {
    bindBody();
    if (settings?.enabled && (!document.documentElement.hasAttribute('data-github-canvas')
      || (frame && !frame.isConnected))) apply();
  });
  let observedBody;
  function bindBody() {
    if (!document.documentElement || observedBody === document.body) return;
    observer.disconnect();
    observer.observe(document.documentElement, { childList: true });
    if (document.body) observer.observe(document.body, { childList: true });
    observedBody = document.body;
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindBody();
    apply();
  }, { once: true });
  document.addEventListener('turbo:load', apply);
  motion.addEventListener('change', apply);
  canvasTheme.watch(value => {
    settings = value;
    bindBody();
    apply();
  }).catch(error => console.error('GitHub Canvas', error));
})();
