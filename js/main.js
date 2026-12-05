/* Argus — inicialização e loop principal */
(function () {
  'use strict';
  const V = window.Argus;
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
    if (path === '*' || path === 'eye.theme' || /^eye.custom/.test(path)) V.applyThemeCss();
  });

  /* ---------- posição do olho ---------- */
  // posX/posY em -1..1 (bordas da tela); no shader a unidade é meia altura da tela
  const eyePos = () => ({ x: V.clamp(V.settings.eye.posX || 0, -1, 1), y: V.clamp(V.settings.eye.posY || 0, -1, 1) });
  function applyEyeCss() {
    const p = eyePos();
    document.documentElement.style.setProperty('--eye-x', (50 + p.x * 50) + '%');
    document.documentElement.style.setProperty('--eye-y', (50 - p.y * 50) + '%');
  }
  applyEyeCss();
  V.on('settings:eye', ({ path }) => { if (path === '*' || path === 'eye.posX' || path === 'eye.posY') applyEyeCss(); });

  // no modo de edição dos widgets, arrastar o fundo move o olho
  let eyeDrag = null;
  window.addEventListener('pointermove', (e) => {
    brain.pointer(e.clientX, e.clientY);
    if (!eyeDrag) return;
    const snap = (v) => (Math.abs(v) < 0.02 ? 0 : Math.round(v * 100) / 100); // gruda no centro
    V.settings.eye.posX = snap(V.clamp(eyeDrag.x + ((e.clientX - eyeDrag.sx) / cssW) * 2, -1, 1));
    V.settings.eye.posY = snap(V.clamp(eyeDrag.y - ((e.clientY - eyeDrag.sy) / cssH) * 2, -1, 1));
    applyEyeCss();
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    const onBg = e.target === canvas || e.target === document.body || e.target.id === 'fx';
    if (!onBg) return;
    if (V.widgets && V.widgets.isEditing()) {
      const p = eyePos();
      eyeDrag = { sx: e.clientX, sy: e.clientY, x: p.x, y: p.y };
      document.body.classList.add('dragging-eye');
      return;
    }
    if (V.settings.eye.clickReact) brain.click();
  });
  window.addEventListener('pointerup', () => {
    if (!eyeDrag) return;
    eyeDrag = null;
    document.body.classList.remove('dragging-eye');
    V.set('eye.posX', V.settings.eye.posX);
    V.set('eye.posY', V.settings.eye.posY);
  });

  /* ---------- cursor ---------- */
  let cursorTimer = 0;
  function applyCursor() {
    const mode = V.settings.ui.cursor;
    document.body.dataset.cursor = mode;
    document.body.classList.remove('cursor-idle');
  }
  window.addEventListener('pointermove', () => {
    if (V.settings.ui.cursor !== 'autohide') return;
    document.body.classList.remove('cursor-idle');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => document.body.classList.add('cursor-idle'), 2500);
  }, { passive: true });
  applyCursor();
  V.on('settings:ui', ({ path }) => { if (path === '*' || path === 'ui.cursor') applyCursor(); });

  /* ---------- loop ---------- */
  let paused = false;
  V.on('paused', (p) => { paused = !!p; });
  let last = performance.now();

  const AROUND = { none: 0, veins: 1, tentacles: 2, cracks: 3, flames: 4 };
  function frame(ts) {
    requestAnimationFrame(frame);
    if (paused || !renderer) { last = ts; return; }
    const cap = V.settings.eye.fpsCap;
    if (cap > 0 && ts - last < 1000 / cap - 2) return;
    const dt = Math.min(0.1, Math.max(0.001, (ts - last) / 1000));
    last = ts;
    const now = ts / 1000;
    const e = V.settings.eye;
    const unit = (cssH / 2) * e.scale;
    const pos = eyePos();
    const ox = pos.x * (cssW / cssH), oy = pos.y;
    const st = brain.update(dt, now, e, {
      cx: cssW / 2 + (ox + brain.gx * 0.025) * cssH / 2,
      cy: cssH / 2 - oy * cssH / 2,
      unit,
    });
    st.offsetX += ox;
    st.offsetY += oy;
    st.scale = e.scale;
    st.style = e.style === 'ghoul' ? 2 : e.style === 'beast' ? 1 : 0;
    st.around = AROUND[e.around] || 0;
    st.aroundAmt = e.aroundAmt;
    st.iris = e.iris;
    st.lid = e.lid;
    st.vignette = e.vignette;
    st.bright = e.bright;
    st.contrast = e.contrast;
    st.flicker = e.flicker;
    st.opacity = e.opacity == null ? 1 : e.opacity;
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
