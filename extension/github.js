(() => {
  let settings;
  let frame;
  let readmeHeader;
  let pendingReadmeScan;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function readmeTabBar() {
    const tabs = document.querySelectorAll([
      'a[href*="tab="][href*="-ov-file"]',
      'a[href="#readme"]',
      '[data-testid="readme-tab"]',
      '[role="tab"][id*="readme" i]',
      '[role="tab"][aria-controls*="readme" i]',
      '[role="tab"][aria-label="README" i]',
    ].join(','));
    for (const tab of tabs) {
      if (tab.closest('.markdown-body, .Layout-sidebar, aside, [role="complementary"]')) continue;
      const bar = tab.closest('nav, [role="tablist"], .UnderlineNav, [class*="UnderlineItemList"], ul');
      if (!bar && tab.matches('a[href="#readme"]')) continue;
      for (let node = bar ?? tab.parentElement; node && node !== document.body; node = node.parentElement) {
        if (node.matches('main, [role="main"]') || node.querySelector('.markdown-body')) break;
        const { position } = getComputedStyle(node);
        if (position === 'sticky' || position === 'fixed') return node;
      }
      if (bar) return bar;
    }
    return undefined;
  }

  function scheduleReadmeScan() {
    if (!settings?.enabled || pendingReadmeScan || readmeHeader?.isConnected) return;
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length !== 2 && parts[2] !== 'tree' && parts[2] !== 'blob') return;
    pendingReadmeScan = requestAnimationFrame(() => {
      pendingReadmeScan = undefined;
      if (!settings?.enabled) return;
      readmeHeader = readmeTabBar();
      readmeHeader?.setAttribute('data-github-canvas-readme-header', '');
    });
  }

  function apply() {
    const root = document.documentElement;
    if (!settings || !root || !document.body) return;

    if (!settings.enabled) {
      root.removeAttribute('data-github-canvas');
      root.removeAttribute('data-github-canvas-home');
      readmeHeader?.removeAttribute('data-github-canvas-readme-header');
      readmeHeader = undefined;
      canvasTheme.clear(root.style);
      removeFrame();
      return;
    }

    root.setAttribute('data-github-canvas', settings.preset);
    root.toggleAttribute('data-github-canvas-home', location.pathname === '/' || location.pathname === '/dashboard');
    canvasTheme.paint(root.style, settings);
    scheduleReadmeScan();
    if (!canvasTheme.sourceMedia(settings, motion.matches)) {
      removeFrame();
      return;
    }

    if (frame?.isConnected) return;
    removeFrame();
    frame = document.createElement('iframe');
    frame.id = 'github-canvas-background';
    frame.src = canvasBrowser.runtime.getURL('extension/background.html');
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
    scheduleReadmeScan();
    if (settings?.enabled && (!document.documentElement.hasAttribute('data-github-canvas')
      || (frame && !frame.isConnected))) apply();
  });
  let observedBody;
  function bindBody() {
    if (!document.documentElement || observedBody === document.body) return;
    observer.disconnect();
    observer.observe(document.documentElement, { childList: true });
    if (document.body) observer.observe(document.body, { childList: true, subtree: true });
    observedBody = document.body;
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindBody();
    apply();
  }, { once: true });
  document.addEventListener('turbo:load', () => {
    readmeHeader?.removeAttribute('data-github-canvas-readme-header');
    readmeHeader = undefined;
    apply();
  });
  motion.addEventListener('change', apply);
  canvasTheme.watch(value => {
    settings = value;
    bindBody();
    apply();
  }).catch(error => console.error('GitHub Canvas', error));
})();
