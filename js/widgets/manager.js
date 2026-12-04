/* Vigil — gerenciador de widgets
 *
 * Cada widget é registrado com V.widgets.define(tipo, definição):
 *   {
 *     name: 'Relógio',
 *     description: '...',
 *     defaults: { w: 360, h: null, opts: { ... } },
 *     options: [ { key, label, type: 'toggle'|'select'|'range'|'text'|'textarea', choices, min, max, step } ],
 *     mount(body, opts, ctx) -> { destroy?() }
 *   }
 * O layout (posição em fração da tela, largura/altura em px, opções) fica em
 * V.settings.layout e é salvo automaticamente.
 */
(function () {
  'use strict';
  const V = window.Vigil;
  const types = {};
  const live = new Map(); // id -> { entry, el, inst }
  let editing = false;

  const COMMON_OPTIONS = [
    { key: 'scale', label: 'Escala', type: 'range', min: 0.6, max: 2, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'alpha', label: 'Opacidade do fundo', type: 'range', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'frame', label: 'Moldura', type: 'toggle' },
  ];
  const COMMON_DEFAULTS = { scale: 1, alpha: 0.55, frame: true };

  const DEFAULT_LAYOUT = () => [
    { type: 'clock', x: 0.03, y: 0.05 },
    { type: 'quote', x: 0.73, y: 0.06 },
    { type: 'nowplaying', x: 0.03, y: 0.73 },
    { type: 'lyrics', x: 0.66, y: 0.60 },
    { type: 'weather', x: 0.03, y: 0.30, enabled: false },
    { type: 'notes', x: 0.42, y: 0.76, enabled: false },
    { type: 'visualizer', x: 0.33, y: 0.86, enabled: false },
  ];

  const root = () => document.getElementById('widgets');
  const uid = (type) => type + '-' + Math.random().toString(36).slice(2, 8);

  function normalize(e) {
    const def = types[e.type];
    const d = (def && def.defaults) || {};
    return {
      id: e.id || uid(e.type),
      type: e.type,
      enabled: e.enabled !== false,
      x: typeof e.x === 'number' ? e.x : 0.1,
      y: typeof e.y === 'number' ? e.y : 0.1,
      w: e.w || d.w || 320,
      h: e.h !== undefined ? e.h : d.h || null,
      opts: { ...COMMON_DEFAULTS, ...(d.opts || {}), ...(e.opts || {}) },
    };
  }

  function layout() {
    if (!Array.isArray(V.settings.layout)) V.settings.layout = DEFAULT_LAYOUT().map(normalize);
    return V.settings.layout;
  }
  const save = () => V.set('layout', layout());
  const find = (id) => layout().find((e) => e.id === id);

  function applyBox(el, entry) {
    const W = window.innerWidth, H = window.innerHeight;
    el.style.width = entry.w + 'px';
    el.style.height = entry.h ? entry.h + 'px' : '';
    const ww = el.offsetWidth || entry.w, hh = el.offsetHeight || 80;
    const left = V.clamp(entry.x * W, 0, Math.max(0, W - ww));
    const top = V.clamp(entry.y * H, 0, Math.max(0, H - hh));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  function applyLook(el, entry) {
    el.style.setProperty('--w-scale', entry.opts.scale);
    el.style.setProperty('--w-alpha', entry.opts.alpha);
    el.classList.toggle('widget--bare', entry.opts.frame === false);
  }

  function mount(entry) {
    const def = types[entry.type];
    if (!def || !entry.enabled || live.has(entry.id)) return;
    const body = V.h('div', { class: 'widget__body' });
    const el = V.h('section', { class: 'widget widget--' + entry.type, 'data-id': entry.id },
      V.h('header', { class: 'widget__bar' },
        V.h('span', { class: 'widget__title', text: def.name }),
        V.h('button', { class: 'widget__btn', title: 'Configurar', text: '⚙', onclick: () => V.emit('panel:open', { tab: 'widgets', focus: entry.id }) }),
        V.h('button', { class: 'widget__btn', title: 'Ocultar', text: '✕', onclick: () => api.toggle(entry.id, false) })),
      body,
      V.h('div', { class: 'widget__grip', title: 'Redimensionar' }));
    applyLook(el, entry);
    root().append(el);
    applyBox(el, entry);
    const ctx = {
      id: entry.id,
      el,
      setOpt(k, v) { entry.opts[k] = v; save(); },
      relayout() { applyBox(el, entry); },
    };
    let inst = {};
    try { inst = def.mount(body, entry.opts, ctx) || {}; }
    catch (e) { console.error('[vigil] widget', entry.type, e); body.textContent = 'Erro: ' + e.message; }
    live.set(entry.id, { entry, el, inst });
    makeDraggable(el, entry);
    requestAnimationFrame(() => applyBox(el, entry));
  }

  function unmount(id) {
    const w = live.get(id);
    if (!w) return;
    try { w.inst.destroy && w.inst.destroy(); } catch (e) { console.error(e); }
    w.el.remove();
    live.delete(id);
  }

  function makeDraggable(el, entry) {
    const bar = el.querySelector('.widget__bar');
    const grip = el.querySelector('.widget__grip');
    const snap = (v) => Math.round(v / 4) * 4;

    bar.addEventListener('pointerdown', (e) => {
      if (!editing || e.target.closest('button')) return;
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
      el.classList.add('dragging');
      const move = (ev) => {
        el.style.left = snap(V.clamp(ox + ev.clientX - sx, 0, innerWidth - el.offsetWidth)) + 'px';
        el.style.top = snap(V.clamp(oy + ev.clientY - sy, 0, innerHeight - el.offsetHeight)) + 'px';
      };
      const up = () => {
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        entry.x = el.offsetLeft / innerWidth;
        entry.y = el.offsetTop / innerHeight;
        save();
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });

    grip.addEventListener('pointerdown', (e) => {
      if (!editing) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ow = el.offsetWidth, oh = el.offsetHeight;
      const move = (ev) => {
        entry.w = snap(Math.max(160, ow + ev.clientX - sx));
        entry.h = snap(Math.max(60, oh + ev.clientY - sy));
        el.style.width = entry.w + 'px';
        el.style.height = entry.h + 'px';
      };
      const up = () => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', up);
        save();
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', up);
    });
    // duplo clique na alça: altura automática
    grip.addEventListener('dblclick', () => { entry.h = null; applyBox(el, entry); save(); });
  }

  const api = (V.widgets = {
    types,
    commonOptions: COMMON_OPTIONS,
    define(type, def) { types[type] = def; },
    entries: () => layout(),
    find,
    init() {
      layout().forEach((e, i) => { layout()[i] = normalize(e); });
      layout().forEach(mount);
      window.addEventListener('resize', () => live.forEach((w) => applyBox(w.el, w.entry)));
      api.setHidden(V.settings.ui.widgetsHidden);
    },
    add(type) {
      if (!types[type]) return;
      const e = normalize({ type, x: 0.4, y: 0.4 });
      layout().push(e);
      save();
      mount(e);
      return e;
    },
    remove(id) {
      unmount(id);
      V.settings.layout = layout().filter((e) => e.id !== id);
      save();
    },
    toggle(id, on) {
      const e = find(id);
      if (!e) return;
      e.enabled = on;
      save();
      if (on) mount(e); else unmount(id);
      V.emit('widgets:changed');
    },
    /** Altera uma opção e remonta o widget para aplicar. */
    setOpt(id, key, value) {
      const e = find(id);
      if (!e) return;
      e.opts[key] = value;
      save();
      const w = live.get(id);
      if (!w) return;
      if (key === 'scale' || key === 'alpha' || key === 'frame') { applyLook(w.el, e); applyBox(w.el, e); return; }
      unmount(id);
      mount(e);
    },
    reset() {
      [...live.keys()].forEach(unmount);
      V.settings.layout = DEFAULT_LAYOUT().map(normalize);
      save();
      layout().forEach(mount);
      V.emit('widgets:changed');
    },
    setEditing(on) {
      editing = !!on;
      document.body.classList.toggle('editing', editing);
      if (editing) api.setHidden(false);
      V.emit('widgets:editing', editing);
    },
    isEditing: () => editing,
    setHidden(on) {
      document.body.classList.toggle('widgets-hidden', !!on);
      if (V.settings.ui.widgetsHidden !== !!on) V.set('ui.widgetsHidden', !!on);
    },
  });
})();
