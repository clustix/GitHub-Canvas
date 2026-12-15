function canvasColorPicker(picker, onColor) {
  const plane = picker.querySelector('.color-plane');
  const inputs = Array.from(picker.querySelectorAll('[data-channel]'));
  let channels = { hue: 0, saturation: 0, brightness: 100 };

  function render() {
    for (const input of inputs) input.value = channels[input.dataset.channel];
    picker.style.setProperty('--picker-hue', `hsl(${channels.hue} 100% 50%)`);
    picker.style.setProperty('--picker-x', `${channels.saturation}%`);
    picker.style.setProperty('--picker-y', `${100 - channels.brightness}%`);
  }

  function change() {
    render();
    const hue = channels.hue / 60;
    const value = channels.brightness / 100;
    const saturation = channels.saturation / 100;
    const chroma = value * saturation;
    const edge = chroma * (1 - Math.abs(hue % 2 - 1));
    const base = value - chroma;
    const rgb = [[chroma, edge, 0], [edge, chroma, 0], [0, chroma, edge],
      [0, edge, chroma], [edge, 0, chroma], [chroma, 0, edge]][Math.floor(hue)];
    onColor('#' + rgb.map(channel => Math.round((channel + base) * 255).toString(16).padStart(2, '0')).join(''));
  }

  for (const input of inputs) {
    input.addEventListener('input', () => {
      channels[input.dataset.channel] = input.valueAsNumber;
      change();
    });
  }

  function pick(event) {
    const box = plane.getBoundingClientRect();
    const percent = value => Math.round(Math.max(0, Math.min(1, value)) * 100);
    channels.saturation = percent((event.clientX - box.left) / box.width);
    channels.brightness = percent(1 - (event.clientY - box.top) / box.height);
    change();
  }

  plane.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    plane.setPointerCapture(event.pointerId);
    pick(event);
  });
  plane.addEventListener('pointermove', event => {
    if (plane.hasPointerCapture(event.pointerId)) pick(event);
  });

  return color => {
    const [r, g, b] = [1, 3, 5].map(offset => Number.parseInt(color.slice(offset, offset + 2), 16) / 255);
    const high = Math.max(r, g, b);
    const spread = high - Math.min(r, g, b);
    if (spread) {
      const sector = high === r ? (g - b) / spread : high === g ? 2 + (b - r) / spread : 4 + (r - g) / spread;
      channels.hue = Math.round((sector * 60 + 360) % 360) % 360;
    }
    channels.saturation = high ? Math.round(spread / high * 100) : 0;
    channels.brightness = Math.round(high * 100);
    render();
  };
}
