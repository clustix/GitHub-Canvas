(() => {
  const form = document.getElementById('theme');
  const preview = document.getElementById('preview');
  const previewName = document.getElementById('preview-name');
  const presets = document.getElementById('presets');
  const mediaFields = document.getElementById('media-fields');
  const urlFields = document.getElementById('url-fields');
  const fileFields = document.getElementById('file-fields');
  const fileInput = document.getElementById('media-file');
  const fileSelection = document.getElementById('file-selection');
  const fileName = document.getElementById('file-name');
  const status = document.getElementById('status');
  const save = document.querySelector('.save');
  const tabs = Array.from(document.querySelectorAll('.tabs button'));
  const url = form.elements.mediaUrl;
  const outputs = new Map();
  const drawMedia = canvasMedia(document.getElementById('preview-media'), message => {
    const hint = document.getElementById('media-message');
    hint.hidden = !message;
    hint.textContent = message;
  });
  let saved;
  let draft;
  let pending;
  let saving = false;

  function report(message = '', error = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  function selectTab(selected) {
    for (const tab of tabs) {
      tab.setAttribute('aria-pressed', String(tab === selected));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = tab !== selected;
    }
    if (selected) form.scrollTop = 0;
  }

  function setFields() {
    for (const [name, value] of Object.entries(draft)) {
      const input = form.elements.namedItem(name);
      if (!input) continue;
      if (input.type === 'checkbox') input.checked = value;
      else input.value = value;
    }
    url.setCustomValidity('');
    render();
  }

  function render() {
    canvasTheme.paint(preview.style, draft);
    drawMedia(draft, pending);
    preview.toggleAttribute('data-disabled', !draft.enabled);
    const customized = canvasTheme.isCustomized(draft);
    previewName.textContent = draft.enabled
      ? `${canvasTheme.presets[draft.preset].label}${customized ? ' · свои настройки' : ''}` : 'Тема выключена';
    for (const button of presets.children) {
      button.setAttribute('aria-pressed', String(button.dataset.preset === draft.preset && !customized));
      const palette = canvasTheme.presets[button.dataset.preset][draft.scheme];
      for (const color of ['background', 'surface', 'accent']) {
        button.firstElementChild.style.setProperty(`--swatch-${color}`, palette[color]);
      }
    }
    for (const [name, { output, unit }] of outputs) output.value = `${draft[name]}${unit}`;
    mediaFields.hidden = draft.mediaSource === 'none';
    urlFields.hidden = draft.mediaSource !== 'url';
    fileFields.hidden = draft.mediaSource !== 'file';
    url.disabled = urlFields.hidden;
    fileSelection.hidden = !draft.file;
    fileName.textContent = draft.file?.name ?? '';
    save.disabled = saving || (JSON.stringify(draft) === JSON.stringify(saved) && (url.disabled || url.value === draft.mediaUrl));
  }

  function addColors() {
    const colors = document.getElementById('colors');
    const labels = { background: 'Фон', surface: 'Блоки', header: 'Шапка', text: 'Текст', accent: 'Акцент' };
    for (const [name, text] of Object.entries(labels)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'color';
      input.name = name;
      label.append(text, input);
      colors.append(label);
    }
  }

  function addSliders(id, controls) {
    const section = document.getElementById(id);
    for (const [name, text, max, unit] of controls) {
      const label = document.createElement('label');
      const output = document.createElement('output');
      const input = document.createElement('input');
      label.className = 'slider';
      input.type = 'range';
      input.name = name;
      input.min = 0;
      input.max = max;
      input.setAttribute('aria-label', text);
      label.append(text, output, input);
      section.append(label);
      outputs.set(name, { output, unit });
    }
  }

  for (const [id, preset] of Object.entries(canvasTheme.presets)) {
    const button = document.createElement('button');
    const swatch = document.createElement('span');
    button.type = 'button';
    button.className = 'preset';
    button.dataset.preset = id;
    swatch.className = 'swatch';
    button.append(swatch, preset.label);
    presets.append(button);
  }
  addColors();
  addSliders('surface-sliders', [
    ['panelOpacity', 'Непрозрачность блоков', 100, '%'],
    ['headerOpacity', 'Непрозрачность шапки', 100, '%'],
    ['menuOpacity', 'Непрозрачность меню', 100, '%'],
    ['editorOpacity', 'Непрозрачность кода', 100, '%'],
    ['borderOpacity', 'Непрозрачность границ', 100, '%'],
    ['blur', 'Размытие под блоками, шапкой и меню', 32, ' пкс'],
    ['radius', 'Скругление', 32, ' пкс'],
  ]);
  addSliders('media-sliders', [
    ['dim', 'Затемнение', 100, '%'],
    ['mediaBlur', 'Размытие', 32, ' пкс'],
    ['saturation', 'Насыщенность', 200, '%'],
  ]);

  for (const tab of tabs) tab.addEventListener('click', () => selectTab(tab));
  presets.addEventListener('click', event => {
    const button = event.target.closest('button[data-preset]');
    if (!button || !draft) return;
    draft = canvasTheme.usePreset(draft, button.dataset.preset);
    report();
    setFields();
  });

  function update(event) {
    const input = event.target;
    if (!draft || !Object.hasOwn(draft, input.name)) return;
    report();
    if (input === url) {
      url.setCustomValidity('');
      save.disabled = saving;
      if (event.type === 'input') return;
      const normalized = canvasTheme.mediaUrl(url.value);
      if (url.value.trim() && !normalized) {
        url.setCustomValidity('Введите прямую ссылку, начинающуюся с https://.');
        return;
      }
      url.value = normalized;
    }
    const value = input.type === 'checkbox' ? input.checked : input.type === 'range' ? input.valueAsNumber : input.value;
    draft = input.name === 'scheme'
      ? canvasTheme.useScheme(draft, value)
      : canvasTheme.normalize({ ...draft, [input.name]: value });
    if (input.name === 'scheme') {
      setFields();
      return;
    }
    render();
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.elements.enabled.addEventListener('change', update);
  form.addEventListener('invalid', event => {
    if (event.target === url && mediaFields.closest('section').hidden) selectTab(tabs[2]);
  }, true);

  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!draft || !file) return;
    try {
      pending = canvasFiles.importFile(file);
      draft = { ...draft, file: pending.asset };
      report();
      render();
    } catch (error) {
      report(error.message, true);
    }
  });

  document.getElementById('remove-file').addEventListener('click', () => {
    if (!draft) return;
    pending = undefined;
    draft = { ...draft, file: null };
    report();
    render();
  });

  document.getElementById('reset').addEventListener('click', () => {
    if (!draft) return;
    pending = undefined;
    draft = { ...canvasTheme.defaults };
    setFields();
    report('Настройки сброшены в редакторе. Нажмите «Применить».');
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!draft || saving) return;
    const normalized = canvasTheme.mediaUrl(url.value);
    if (!url.disabled && url.value.trim() && !normalized) {
      selectTab(tabs[2]);
      url.setCustomValidity('Введите прямую ссылку, начинающуюся с https://.');
      url.reportValidity();
      return;
    }
    if (!url.disabled) url.value = normalized;
    draft = canvasTheme.normalize({ ...draft, mediaUrl: url.disabled ? draft.mediaUrl : normalized });
    const next = draft;
    const selection = pending;
    saving = true;
    save.disabled = true;
    try {
      await canvasFiles.save(next, selection);
      saved = next;
      if (pending === selection) pending = undefined;
      report('Тема сохранена.');
    } catch (error) {
      report(error.name === 'NotFoundError' ? error.message : 'Сохранить настройки не удалось.', true);
      console.error('GitHub Canvas', error);
    } finally {
      saving = false;
      render();
    }
  });

  save.disabled = true;
  canvasTheme.read().then(settings => {
    saved = settings;
    draft = { ...settings };
    setFields();
  }).catch(error => {
    report('Загрузить настройки не удалось.', true);
    console.error('GitHub Canvas', error);
  });
})();
