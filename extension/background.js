(() => {
  const draw = canvasMedia(document.body);
  canvasTheme.watch(settings => {
    canvasTheme.paint(document.body.style, settings);
    draw(settings);
  }).catch(error => console.error('GitHub Canvas', error));
})();
