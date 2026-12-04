/* Vigil — inicialização e loop principal */
(function () {
  'use strict';
  const V = window.Vigil;
  const canvas = document.getElementById('eye');

  let renderer = null;
  try {
    renderer = new V.EyeRenderer(canvas);
  } catch (e) {
    console.error(e);
    document.body.classList.add('no-webgl');
    document.body.append(V.h('div', { class: 'fatal', text: 'O olho não pode se abrir: ' + e.message }));
  }

  const brain = (V.brain = new V.Brain());
  let cssW = 0, cssH = 0;

  function resize() {
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (renderer) renderer.resize(cssW, cssH, dpr, V.settings.eye.cellSize, V.charset());
  }

  V.applyThemeCss();
  resize();
  window.addEventListener('resize', resize);
  V.on('renderer:restored', resize);
  V.on('settings:eye', ({ path }) => {
    if (path === '*' || path === 'eye.cellSize' || path === 'eye.charset') resize();
    if (path === '*' || path === 'eye.theme') V.applyThemeCss();
  });

  window.addEventListener('pointermove', (e) => brain.pointer(e.clientX, e.clientY), { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.target === canvas || e.target === document.body || e.target.id === 'fx') brain.click();
  });

  /* ---------- loop ---------- */
  let paused = false;
  V.on('paused', (p) => { paused = !!p; });
  let last = performance.now();

  function frame(ts) {
    requestAnimationFrame(frame);
    if (paused || !renderer) { last = ts; return; }
    const cap = V.hostFps ? Math.min(V.hostFps, V.settings.eye.fpsCap || 1e9) : V.settings.eye.fpsCap;
    if (cap > 0 && ts - last < 1000 / cap - 2) return;
    const dt = Math.min(0.1, Math.max(0.001, (ts - last) / 1000));
    last = ts;
    const now = ts / 1000;
    const e = V.settings.eye;
    const unit = (cssH / 2) * e.scale;
    const st = brain.update(dt, now, e, {
      cx: cssW / 2 + brain.gx * 0.025 * cssH / 2,
      cy: cssH / 2,
      unit,
    });
    st.scale = e.scale;
    st.veins = e.veins;
    st.glitch = e.glitch * (0.35 + st.threat);
    st.scanlines = e.scanlines;
    renderer.render(st, V.theme(), now);
    V.emit('frame', { dt, now, state: st });
  }
  requestAnimationFrame(frame);

  /* ---------- atalhos de teclado (navegador) ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'g') brain.glitch(1);
    else if (k === 'f') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    }
    V.emit('key', k);
  });

  /* ---------- widgets ---------- */
  const startWidgets = () => V.widgets && V.widgets.init();
  // espera as fontes para medir os widgets corretamente
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(startWidgets);
  } else startWidgets();

  V.ready = true;
  V.emit('ready');
})();
