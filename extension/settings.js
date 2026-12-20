(() => {
  const form = document.getElementById('theme');
  const preview = document.getElementById('preview');
  const previewName = document.getElementById('preview-name');
  const presets = document.getElementById('presets');
  const mediaFields = document.getElementById('media-fields');
  const urlFields = document.getElementById('url-fields');
  const fileFields = document.getElementById('file-fields');
  const fileInput = document.getElementById('media-file');
  const openFilePicker = document.getElementById('open-file-picker');
  const fileSelection = document.getElementById('file-selection');
  const fileName = document.getElementById('file-name');
  const primary = document.getElementById('primary-color');
  const resetColor = document.getElementById('reset-color');
  const swatches = document.getElementById('color-swatches');
  const picker = document.getElementById('color-picker');
  const togglePicker = document.getElementById('toggle-color-picker');
  const syncPicker = canvasColorPicker(picker, color => chooseColor(color, false));
  const status = document.getElementById('status');
  const save = document.querySelector('.save');
  const tabs = Array.from(document.querySelectorAll('.tabs button'));
  const url = form.elements.mediaUrl;
  const page = new URLSearchParams(location.search);
  const popup = page.has('popup');
  const fileSidebar = page.has('file-sidebar');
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
  let openingPicker = false;
  let windowId;
  let sidebarKey;

  document.body.toggleAttribute('data-file-sidebar', fileSidebar);
  document.getElementById('file-picker').hidden = popup;
  openFilePicker.hidden = !popup;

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
      else input.value = value ?? '';
    }
    primary.setCustomValidity('');
    url.setCustomValidity('');
    syncPicker(draft.primary ?? canvasTheme.presets[draft.preset][draft.scheme].accent);
    render();
  }

  function render() {
    preview.dataset.canvasStyle = draft.preset;
    canvasTheme.paint(preview.style, draft);
    drawMedia(draft, pending);
    preview.toggleAttribute('data-disabled', !draft.enabled);
    const customized = canvasTheme.isCustomized(draft);
    previewName.textContent = draft.enabled
      ? `${canvasTheme.presets[draft.preset].label}${customized ? ' · свои настройки' : ''}` : 'Тема выключена';
    for (const button of presets.children) {
      button.setAttribute('aria-pressed', String(button.dataset.preset === draft.preset));
      const palette = canvasTheme.colorsFor(draft, button.dataset.preset);
      for (const color of ['background', 'surface', 'accent']) {
        button.firstElementChild.style.setProperty(`--swatch-${color}`, palette[color]);
      }
    }
    primary.placeholder = canvasTheme.presets[draft.preset][draft.scheme].accent.toUpperCase();
    resetColor.hidden = !draft.primary;
    for (const swatch of swatches.children) {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.color === draft.primary));
    }
    for (const [name, { output, unit }] of outputs) output.value = `${draft[name]}${unit}`;
    mediaFields.hidden = draft.mediaSource === 'none';
    urlFields.hidden = draft.mediaSource !== 'url';
    fileFields.hidden = draft.mediaSource !== 'file';
    url.disabled = urlFields.hidden;
    fileSelection.hidden = !draft.file;
    fileName.textContent = draft.file?.name ?? '';
    openFilePicker.disabled = saving || openingPicker;
    save.disabled = saving || (primary.validity.valid && JSON.stringify(draft) === JSON.stringify(saved)
      && (url.disabled || url.value === draft.mediaUrl));
  }

  function chooseColor(color, updatePicker = true) {
    if (!draft) return;
    draft = { ...draft, primary: color };
    primary.value = color ?? '';
    primary.setCustomValidity('');
    if (updatePicker) syncPicker(color ?? canvasTheme.presets[draft.preset][draft.scheme].accent);
    report();
    render();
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
  for (const [hex, name] of [
    ['#5488ff', 'Синий'], ['#8867ed', 'Фиолетовый'], ['#df66a2', 'Розовый'], ['#de625f', 'Красный'],
    ['#dd8946', 'Оранжевый'], ['#71a745', 'Зелёный'], ['#279e96', 'Бирюзовый'], ['#9297a3', 'Серый'],
  ]) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.title = name;
    swatch.setAttribute('aria-label', name);
    swatch.dataset.color = hex;
    swatch.style.setProperty('--swatch', hex);
    swatches.append(swatch);
  }
  swatches.addEventListener('click', event => {
    const swatch = event.target.closest('button[data-color]');
    if (swatch) chooseColor(swatch.dataset.color);
  });
  resetColor.addEventListener('click', () => chooseColor(null));
  togglePicker.addEventListener('click', () => {
    picker.hidden = !picker.hidden;
    togglePicker.setAttribute('aria-expanded', String(!picker.hidden));
    if (!picker.hidden) picker.scrollIntoView({ block: 'nearest' });
  });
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
    if (input === primary) {
      const value = input.value.trim();
      const color = canvasTheme.hexColor(value);
      if (value && !color) {
        primary.setCustomValidity('Введите цвет из шести HEX-цифр, например #5488FF.');
        save.disabled = saving;
        return;
      }
      if (event.type === 'change') primary.value = color ?? '';
      primary.setCustomValidity('');
      draft = { ...draft, primary: color };
      syncPicker(color ?? canvasTheme.presets[draft.preset][draft.scheme].accent);
      render();
      return;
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
    if (event.target === primary) selectTab(tabs[0]);
  }, true);

  openFilePicker.addEventListener('click', async () => {
    if (!draft || !sidebarKey || saving || openingPicker || !primary.reportValidity()) return;
    openingPicker = true;
    openFilePicker.disabled = true;
    try {
      const handoff = canvasBrowser.storage.session.set({ [sidebarKey]: draft });
      // Both browsers require the panel to open in the button's user gesture.
      const panel = canvasBrowser.sidePanel
        ? canvasBrowser.sidePanel.open({ windowId })
        : canvasBrowser.sidebarAction.open();
      await Promise.all([handoff, panel]);
    } catch (error) {
      report('Не удалось открыть выбор файла.', true);
      console.error('GitHub Canvas', error);
    } finally {
      openingPicker = false;
      openFilePicker.disabled = saving;
    }
  });

  function receiveFileDraft(value) {
    pending = undefined;
    draft = { ...canvasTheme.normalize(value), mediaSource: 'file' };
    selectTab(tabs[2]);
    setFields();
    fileInput.focus();
  }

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
  Promise.all([
    canvasTheme.read(),
    popup || fileSidebar ? canvasBrowser.windows.getCurrent() : null,
  ]).then(async ([settings, currentWindow]) => {
    saved = settings;
    draft = { ...settings };
    if (currentWindow) {
      windowId = currentWindow.id;
      sidebarKey = `file-sidebar:${windowId}`;
    }
    if (!fileSidebar) {
      setFields();
      return;
    }
    let updated = false;
    canvasBrowser.storage.session.onChanged.addListener(changes => {
      const value = changes[sidebarKey]?.newValue;
      if (!value) return;
      updated = true;
      receiveFileDraft(value);
      canvasBrowser.storage.session.remove(sidebarKey).catch(error => console.error('GitHub Canvas', error));
    });
    const value = (await canvasBrowser.storage.session.get(sidebarKey))[sidebarKey];
    if (!updated) {
      receiveFileDraft(value ?? settings);
      if (value) await canvasBrowser.storage.session.remove(sidebarKey);
    }
  }).catch(error => {
    report('Загрузить настройки не удалось.', true);
    console.error('GitHub Canvas', error);
  });
})();
