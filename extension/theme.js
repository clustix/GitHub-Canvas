/* Shared by the editor and GitHub content script. */
const canvasBrowser = globalThis.browser ?? globalThis.chrome;

const canvasTheme = (() => {
  const key = 'theme';
  const colors = ['background', 'surface', 'header', 'text', 'accent'];
  const palette = (...values) => Object.fromEntries(colors.map((name, index) => [name, values[index]]));
  const tintStrength = { glass: .9, material: 1, modern: .6, aurora: 1.15, paper: .55, midnight: .72 };
  const tintByRole = { background: .46, surface: .36, header: .54, text: .12, accent: .88 };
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
    ...presets.glass.surfaces, scheme: 'dark', enabled: true, preset: 'glass', primary: null,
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

  function hexColor(value) {
    if (typeof value !== 'string' || !/^#?[0-9a-f]{6}$/i.test(value)) return null;
    return `#${value.replace(/^#/, '').toLowerCase()}`;
  }

  function primaryColor(source, base) {
    if (Object.hasOwn(source, 'primary')) return hexColor(source.primary);
    // Older versions saved five independent colors. Reuse the accent first.
    for (const role of ['accent', ...colors.slice(0, -1)]) {
      const color = hexColor(source[role]);
      if (color && color !== base[role]) return color;
    }
    return null;
  }

  function lightness(hex) {
    const [r, g, b] = [1, 3, 5].map(offset => {
      const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    });
    const l = Math.cbrt(.41222 * r + .53633 * g + .05145 * b);
    const m = Math.cbrt(.21190 * r + .68070 * g + .10740 * b);
    const s = Math.cbrt(.08830 * r + .28172 * g + .62998 * b);
    return .21045 * l + .79362 * m - .00407 * s;
  }

  function colorsFor(settings, id = settings.preset) {
    const base = presets[id][settings.scheme];
    if (!settings.primary) return base;
    return Object.fromEntries(colors.map(role => {
      const tone = lightness(base[role]).toFixed(4);
      const chroma = (tintByRole[role] * tintStrength[id]).toFixed(3);
      return [role, `oklch(from ${settings.primary} ${tone} calc(c * ${chroma}) h)`];
    }));
  }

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
    settings.primary = primaryColor(source, presets[settings.preset][settings.scheme]);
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
    return normalize({ ...settings, ...presets[id].surfaces, preset: id, scheme });
  }

  function useScheme(settings, scheme) {
    if (!choices.scheme.includes(scheme) || settings.scheme === scheme) return settings;
    return normalize({ ...settings, scheme });
  }

  function isCustomized(settings) {
    const preset = presets[settings.preset];
    return Boolean(settings.primary) || Object.entries(preset.surfaces).some(([key, value]) => settings[key] !== value);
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
      ...colorsFor(settings),
      scheme: settings.scheme,
      'panel-opacity': `${settings.panelOpacity}%`, 'header-opacity': `${settings.headerOpacity}%`,
      'editor-opacity': `${settings.editorOpacity}%`, 'menu-opacity': `${settings.menuOpacity}%`,
      'border-opacity': `${settings.borderOpacity}%`,
      blur: `${settings.blur}px`, radius: `${settings.radius}px`,
      shadow: settings.shadow ? '0 10px 24px #00000020' : 'none',
      'menu-shadow': settings.shadow ? '0 12px 30px #00000028' : '0 0 transparent',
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
    const items = await canvasBrowser.storage.local.get(key);
    return normalize(items[key]);
  }

  function watch(apply) {
    let changed = false;
    canvasBrowser.storage.local.onChanged.addListener(changes => {
      if (!Object.hasOwn(changes, key)) return;
      changed = true;
      apply(normalize(changes[key].newValue));
    });
    return read().then(settings => {
      if (!changed) apply(settings);
    });
  }

  return { key, presets, defaults, normalize, usePreset, useScheme, isCustomized, colorsFor, hexColor,
    paint, clear, mediaUrl, sourceMedia, read, watch };
})();
