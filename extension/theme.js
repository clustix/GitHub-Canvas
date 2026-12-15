/* Shared by the editor and GitHub content script. */
const canvasTheme = (() => {
  const key = 'theme';
  const colors = ['background', 'surface', 'header', 'text', 'accent'];
  const palette = (...values) => Object.fromEntries(colors.map((name, index) => [name, values[index]]));
  const presets = {
    glass: {
      label: 'Liquid Glass',
      light: palette('#e1e9fa', '#f7fbff', '#e3edff', '#1d293f', '#365989'),
      dark: palette('#10172c', '#263852', '#1e2d48', '#eff6ff', '#a5c7ff'),
      surfaces: { panelOpacity: 57, headerOpacity: 62, editorOpacity: 78, menuOpacity: 74,
        blur: 20, radius: 16, borderOpacity: 19, shadow: true, gradient: true },
    },
    material: {
      label: 'Material You',
      light: palette('#eeedf9', '#ffffff', '#e1ddfa', '#211e35', '#5c459a'),
      dark: palette('#171423', '#29253a', '#252039', '#f0eafa', '#cfb9ff'),
      surfaces: { panelOpacity: 93, headerOpacity: 96, editorOpacity: 96, menuOpacity: 96,
        blur: 8, radius: 22, borderOpacity: 16, shadow: false, gradient: true },
    },
    modern: {
      label: 'Modern UI',
      light: palette('#edf1f8', '#ffffff', '#e2e8f4', '#222e41', '#315ba9'),
      dark: palette('#0e1219', '#1c2431', '#18202c', '#edf2fa', '#86a9ff'),
      surfaces: { panelOpacity: 96, headerOpacity: 95, editorOpacity: 96, menuOpacity: 98,
        blur: 5, radius: 12, borderOpacity: 19, shadow: true, gradient: false },
    },
    aurora: {
      label: 'Aurora',
      light: palette('#dcf1e9', '#f5fffb', '#d2ebe1', '#183830', '#17624d'),
      dark: palette('#142020', '#233e39', '#142d2a', '#e7fbf4', '#81e5c4'),
      surfaces: { panelOpacity: 69, headerOpacity: 77, editorOpacity: 89, menuOpacity: 81,
        blur: 15, radius: 14, borderOpacity: 20, shadow: true, gradient: true },
    },
    paper: {
      label: 'Paper',
      light: palette('#f1ede4', '#fffaf0', '#ebe2d4', '#342820', '#904a31'),
      dark: palette('#211c19', '#322923', '#2c221d', '#f2e7db', '#efb38f'),
      surfaces: { panelOpacity: 98, headerOpacity: 98, editorOpacity: 98, menuOpacity: 99,
        blur: 0, radius: 7, borderOpacity: 21, shadow: false, gradient: false },
    },
    midnight: {
      label: 'Midnight',
      light: palette('#eceaf4', '#f9f7fe', '#e5dff2', '#2a2337', '#644394'),
      dark: palette('#08090d', '#17151e', '#100e16', '#f2edf8', '#c4a4ff'),
      surfaces: { panelOpacity: 98, headerOpacity: 91, editorOpacity: 98, menuOpacity: 97,
        blur: 10, radius: 9, borderOpacity: 18, shadow: false, gradient: true },
    },
  };

  const defaults = {
    ...presets.glass.dark, ...presets.glass.surfaces, scheme: 'dark', enabled: true, preset: 'glass',
    mediaSource: 'none', mediaType: 'image', file: null, mediaUrl: '', fit: 'cover',
    position: 'center', dim: 32, mediaBlur: 0, saturation: 100, reduceMotion: false,
  };
  const ranges = {
    panelOpacity: 100, headerOpacity: 100, editorOpacity: 100, menuOpacity: 100, blur: 32, radius: 32,
    borderOpacity: 100, dim: 100, mediaBlur: 32, saturation: 200,
  };
  const choices = {
    preset: Object.keys(presets), scheme: ['light', 'dark'], mediaType: ['image', 'gif', 'video'],
    mediaSource: ['none', 'url', 'file'],
    fit: ['cover', 'contain', 'fill'], position: ['center', 'top', 'bottom', 'left', 'right'],
  };
  const toggles = ['enabled', 'shadow', 'gradient', 'reduceMotion'];

  function mediaUrl(value) {
    if (typeof value !== 'string' || value.length > 4096) return '';
    try {
      const url = new URL(value.trim());
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  function normalize(value) {
    const source = value ?? {};
    const settings = { ...defaults };
    for (const [name, values] of Object.entries(choices)) {
      if (values.includes(source[name])) settings[name] = source[name];
    }
    for (const name of colors) {
      if (typeof source[name] === 'string' && /^#[0-9a-f]{6}$/i.test(source[name])) settings[name] = source[name];
    }
    settings.menuOpacity = presets[settings.preset].surfaces.menuOpacity;
    for (const [name, max] of Object.entries(ranges)) {
      if (Number.isFinite(source[name])) settings[name] = Math.min(max, Math.max(0, Math.round(source[name])));
    }
    for (const name of toggles) {
      if (typeof source[name] === 'boolean') settings[name] = source[name];
    }
    settings.mediaUrl = mediaUrl(source.mediaUrl);
    if (!choices.mediaSource.includes(source.mediaSource) && choices.mediaType.includes(source.mediaType)) {
      settings.mediaSource = 'url';
    }
    const file = source.file;
    if (typeof file?.id === 'string' && /^[a-f0-9-]{36}$/i.test(file.id)
      && typeof file.name === 'string' && file.name.length <= 255 && choices.mediaType.includes(file.type)) {
      settings.file = { id: file.id, name: file.name, type: file.type };
    }
    return settings;
  }

  function usePreset(settings, id) {
    if (!Object.hasOwn(presets, id)) return normalize(settings);
    const scheme = settings.scheme === 'light' ? 'light' : 'dark';
    return normalize({ ...settings, ...presets[id].surfaces, ...presets[id][scheme], preset: id, scheme });
  }

  function useScheme(settings, scheme) {
    if (!choices.scheme.includes(scheme) || settings.scheme === scheme) return settings;
    return normalize({ ...settings, ...presets[settings.preset][scheme], scheme });
  }

  function isCustomized(settings) {
    const preset = presets[settings.preset];
    return Object.entries({ ...preset[settings.scheme], ...preset.surfaces })
      .some(([key, value]) => settings[key] !== value);
  }

  function sourceMedia(settings, prefersReducedMotion) {
    if (!settings.enabled || settings.mediaSource === 'none') return null;
    const asset = settings.mediaSource === 'file'
      ? settings.file
      : settings.mediaUrl && { url: settings.mediaUrl, type: settings.mediaType };
    if (!asset) return null;
    const animated = asset.type !== 'image' || (asset.url && /\.gif$/i.test(new URL(asset.url).pathname));
    return animated && (settings.reduceMotion || prefersReducedMotion) ? null : asset;
  }

  function paint(style, settings) {
    const properties = {
      ...Object.fromEntries(colors.map(name => [name, settings[name]])),
      scheme: settings.scheme,
      'panel-opacity': `${settings.panelOpacity}%`, 'header-opacity': `${settings.headerOpacity}%`,
      'editor-opacity': `${settings.editorOpacity}%`, 'menu-opacity': `${settings.menuOpacity}%`,
      'border-opacity': `${settings.borderOpacity}%`,
      blur: `${settings.blur}px`, radius: `${settings.radius}px`,
      shadow: settings.shadow ? '0 10px 24px #00000020' : 'none',
      glow: settings.gradient ? 'color-mix(in srgb, var(--canvas-accent) 24%, transparent)' : 'transparent',
      dim: `${settings.dim}%`, 'media-blur': `${settings.mediaBlur}px`, saturation: `${settings.saturation}%`,
      fit: settings.fit, position: settings.position,
    };
    for (const [name, value] of Object.entries(properties)) style.setProperty(`--canvas-${name}`, value);
  }

  function clear(style) {
    for (const name of Array.from(style)) {
      if (name.startsWith('--canvas-')) style.removeProperty(name);
    }
  }

  async function read() {
    const items = await browser.storage.local.get(key);
    return normalize(items[key]);
  }

  function watch(apply) {
    let changed = false;
    browser.storage.local.onChanged.addListener(changes => {
      if (!Object.hasOwn(changes, key)) return;
      changed = true;
      apply(normalize(changes[key].newValue));
    });
    return read().then(settings => {
      if (!changed) apply(settings);
    });
  }

  return { key, presets, defaults, normalize, usePreset, useScheme, isCustomized, paint, clear, mediaUrl, sourceMedia, read, watch };
})();
