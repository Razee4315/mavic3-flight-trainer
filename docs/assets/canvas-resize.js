// On the Windows port of WebKit, an existing WebGL canvas can become transparent
// after its drawing buffer changes size. WebGL still draws the right pixels.
// Only on that port, present the finished image on a 2D layer after the first
// resize. Keep the original canvas in place for gestures and context recovery.
export function afterCanvasResize(source) {
  if (!/^Win/.test(navigator.platform) || navigator.vendor !== 'Apple Computer, Inc.') return null;
  let width, height, ctx;
  return () => {
    if (width === undefined) { width = source.width; height = source.height; return; }
    if (!ctx) {
      if (width === source.width && height === source.height) return;
      const layer = document.createElement('canvas');
      layer.className = 'canvas-copy';
      layer.setAttribute('aria-hidden', 'true');
      layer.style.pointerEvents = 'none';
      ctx = layer.getContext('2d');
      if (!ctx) return;
      source.after(layer);
    }
    if (ctx.canvas.width !== source.width) ctx.canvas.width = source.width;
    if (ctx.canvas.height !== source.height) ctx.canvas.height = source.height;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(source, 0, 0);
  };
}
