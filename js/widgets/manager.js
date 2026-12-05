/* Argus — gerenciador de widgets
 *
 * Cada widget é registrado com V.widgets.define(tipo, definição):
 *   {
 *     name: 'Relógio',
 *     description: '...',
 *     defaults: { w: 360, h: null, opts: { ... } },
 *     options: [ { key, label, type: 'toggle'|'select'|'range'|'text'|'textarea', choices, min, max, step } ],
 *     mount(body, opts, ctx) -> { destroy?() }
 *   }
 * O layout (posição, largura/altura em px, opções) fica em V.settings.layout
 * e é salvo automaticamente. Além das opções próprias, todo widget tem as
 * opções de estilo de STYLE_OPTIONS (posição, texto, fundo), aplicadas por
 * variáveis CSS, sem remontar o widget.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const types = {};
  const live = new Map(); // id -> { entry, el, inst, ro }
  let editing = false;

  /* ---------- estilo ---------- */
  const FONTS = {
    sans: ['Inter', 'var(--font-sans)'],
    grotesk: ['Space Grotesk', "'Space Grotesk', var(--font-sans)"],
    serif: ['Cormorant (serifada)', 'var(--font-serif)'],
    mono: ['Mono', 'var(--font-mono)'],
    gothic: ['Gótica', 'var(--font-gothic)'],
    system: ['Do sistema', "system-ui, 'Segoe UI', sans-serif"],
    custom: ['Personalizada…', null],
  };
  V.FONTS = FONTS;
  const ANCHORS = [
    ['free', 'Livre (arrastar)'],
    ['tl', '↖ Topo à esquerda'], ['tc', '↑ Topo ao centro'], ['tr', '↗ Topo à direita'],
    ['ml', '← Meio à esquerda'], ['mc', '• Centro'], ['mr', '→ Meio à direita'],
    ['bl', '↙ Base à esquerda'], ['bc', '↓ Base ao centro'], ['br', '↘ Base à direita'],
  ];
  const pct = (v) => Math.round(v * 100) + '%';
  const px = (v) => Math.round(v) + 'px';

  // `group` separa as seções no painel; `when` esconde a opção quando não se aplica;
  // `refresh` redesenha o painel ao mudar (para mostrar/esconder opções dependentes).
  const STYLE_OPTIONS = [
    { group: 'Posição', key: 'anchor', label: 'Ancorar em', type: 'select', choices: ANCHORS, refresh: true },
    { group: 'Posição', key: 'margin', label: 'Distância da borda', type: 'range', min: 0, max: 200, step: 2, fmt: px, when: (o) => o.anchor !== 'free' && o.anchor !== 'mc' },
    { group: 'Posição', key: 'scale', label: 'Tamanho', type: 'range', min: 0.5, max: 2.5, step: 0.05, fmt: pct },
    { group: 'Posição', key: 'opacity', label: 'Opacidade', type: 'range', min: 0.1, max: 1, step: 0.05, fmt: pct },

    { group: 'Texto', key: 'family', label: 'Fonte', type: 'select', choices: Object.entries(FONTS).map(([k, f]) => [k, f[0], f[1]]), refresh: true },
    { group: 'Texto', key: 'familyCustom', label: 'Nome da fonte instalada', type: 'text', placeholder: 'ex.: Montserrat', when: (o) => o.family === 'custom' },
    { group: 'Texto', key: 'weight', label: 'Peso', type: 'select', choices: [['auto', 'Automático'], ['200', 'Fino'], ['300', 'Leve'], ['400', 'Normal'], ['500', 'Médio'], ['600', 'Seminegrito'], ['700', 'Negrito']] },
    { group: 'Texto', key: 'textAlign', label: 'Alinhamento', type: 'select', choices: [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']] },
    { group: 'Texto', key: 'tracking', label: 'Espaçamento entre letras', type: 'range', min: -0.05, max: 0.3, step: 0.01, fmt: (v) => v.toFixed(2) + 'em' },
    { group: 'Texto', key: 'color', label: 'Cor do texto', type: 'color', fallback: '--base' },
    { group: 'Texto', key: 'accent', label: 'Cor de destaque', type: 'color', fallback: '--accent' },
    { group: 'Texto', key: 'shadow', label: 'Sombra no texto', type: 'toggle' },

    { group: 'Fundo', key: 'bg', label: 'Estilo', type: 'select', choices: [['glass', 'Translúcido'], ['solid', 'Sólido'], ['none', 'Sem fundo']], refresh: true },
    { group: 'Fundo', key: 'bgColor', label: 'Cor do fundo', type: 'color', fallback: '#000000', when: (o) => o.bg !== 'none' },
    { group: 'Fundo', key: 'alpha', label: 'Opacidade do fundo', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct, when: (o) => o.bg !== 'none' },
    { group: 'Fundo', key: 'blur', label: 'Desfoque do que fica atrás', type: 'range', min: 0, max: 30, step: 1, fmt: px, when: (o) => o.bg === 'glass' },
    { group: 'Fundo', key: 'radius', label: 'Cantos arredondados', type: 'range', min: 0, max: 32, step: 1, fmt: px },
    { group: 'Fundo', key: 'pad', label: 'Espaçamento interno', type: 'range', min: 0, max: 2.5, step: 0.05, fmt: pct },
    { group: 'Fundo', key: 'border', label: 'Borda', type: 'toggle', refresh: true },
    { group: 'Fundo', key: 'borderColor', label: 'Cor da borda', type: 'color', fallback: '--base', when: (o) => o.border },
  ];
  const STYLE_DEFAULTS = {
    anchor: 'free', margin: 40, scale: 1, opacity: 1,
    family: 'sans', familyCustom: '', weight: 'auto', textAlign: 'left', tracking: 0,
    color: '', accent: '', shadow: true,
    bg: 'glass', bgColor: '', alpha: 0.3, blur: 0, radius: 10, pad: 1, border: false, borderColor: '',
  };
  const STYLE_KEYS = new Set(Object.keys(STYLE_DEFAULTS));
  const POSITION_KEYS = ['anchor', 'margin'];

  // layout padrão = modelo "Aflição" (só as opções que fogem do padrão de cada widget)
  const DEFAULT_LAYOUT = () => [
    { type: 'clock', enabled: false, x: 0.03, y: 0.05, w: 330,
      opts: { scale: 0.8, tz: 'America/Sao_Paulo', label: 'like a centipede' } },
    { type: 'quote', x: 0.73, y: 0.06, w: 380,
      opts: { anchor: 'tl', margin: 2, scale: 0.85, opacity: 0.1, family: 'grotesk', weight: '700', bg: 'none',
        minutes: 5, custom: 'like a centipede\nafflictxonn\nakira' } },
    { type: 'nowplaying', x: 0.0095, y: 0.0192, w: 432, h: 184,
      opts: { anchor: 'bc', margin: 0, accent: '#4d4d4d', bg: 'none', cover: 'tinted', autohide: true } },
    { type: 'lyrics', x: 0.0119, y: 0.6968, w: 540, h: 250,
      opts: { anchor: 'tc', margin: 40, scale: 2.5, textAlign: 'center', accent: '#ffffff', bg: 'none',
        karaoke: false, plain: true, autohide: true, seekable: true, scrollable: true, maxBtn: true } },
    { type: 'weather', enabled: false, x: 0.03, y: 0.3, w: 280 },
    { type: 'notes', enabled: false, x: 0.42, y: 0.76, w: 300, h: 180 },
    { type: 'visualizer', x: 0.33, y: 0.86, w: 520,
      opts: { anchor: 'bc', margin: 0, scale: 0.85, opacity: 0.1, style: 'led', colors: 'theme', bars: 28, rows: 13,
        gain: 1, mirror: false, peaks: false, reflection: false, unlit: false, gap: 0.05, barColor: '#8f877d' } },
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
      opts: { ...STYLE_DEFAULTS, ...(d.opts || {}), ...(e.opts || {}) },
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
    // a escala multiplica fonte e caixa juntas (w/h ficam salvos sem escala)
    const s = entry.opts.scale || 1;
    el.style.width = Math.round(entry.w * s) + 'px';
    el.style.height = entry.h ? Math.round(entry.h * s) + 'px' : '';
    const ww = el.offsetWidth || entry.w * s, hh = el.offsetHeight || 80;
    const a = entry.opts.anchor || 'free';
    const m = entry.opts.margin || 0;
    let left, top;
    if (a === 'free') {
      left = entry.x * W;
      top = entry.y * H;
    } else {
      left = a[1] === 'l' ? m : a[1] === 'c' ? (W - ww) / 2 : W - ww - m;
      top = a[0] === 't' ? m : a[0] === 'm' ? (H - hh) / 2 : H - hh - m;
    }
    el.style.left = Math.round(V.clamp(left, 0, Math.max(0, W - ww))) + 'px';
    el.style.top = Math.round(V.clamp(top, 0, Math.max(0, H - hh))) + 'px';
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function applyLook(el, entry) {
    const o = entry.opts;
    const st = el.style;
    const set = (k, v) => (v == null || v === '' ? st.removeProperty(k) : st.setProperty(k, v));

    set('--w-scale', o.scale);
    set('--w-opacity', o.opacity);

    const fam = o.family === 'custom'
      ? (o.familyCustom ? `'${String(o.familyCustom).replace(/['"]/g, '')}', var(--font-sans)` : null)
      : (FONTS[o.family] || FONTS.sans)[1];
    set('--w-font', fam);
    set('--w-weight', o.weight === 'auto' ? null : o.weight);
    set('--w-align', o.textAlign);
    set('--w-tracking', o.tracking ? o.tracking + 'em' : null);

    // cores próprias sobrescrevem as do tema só dentro do widget
    const fg = hexRgb(o.color);
    set('--base', fg ? o.color : null);
    set('--base-rgb', fg ? fg.join(',') : null);
    const ac = hexRgb(o.accent);
    set('--accent', ac ? o.accent : null);
    set('--accent-rgb', ac ? ac.join(',') : null);
    set('--w-shadow', o.shadow ? null : 'none');

    const bg = hexRgb(o.bgColor) || [0, 0, 0];
    set('--w-bg', o.bg === 'none' ? 'transparent' : `rgba(${bg.join(',')}, ${o.alpha})`);
    set('--w-blur', o.bg === 'glass' ? o.blur + 'px' : '0px');
    set('--w-radius', o.radius + 'px');
    set('--w-pad', o.pad);
    const bc = hexRgb(o.borderColor);
    set('--w-border', o.border ? (bc ? `rgba(${bc.join(',')}, .55)` : 'rgba(var(--base-rgb), .18)') : null);
  }

  function mount(entry) {
    const def = types[entry.type];
    if (!def || !entry.enabled || live.has(entry.id)) return;
    const body = V.h('div', { class: 'widget__body' });
    const el = V.h('section', { class: 'widget widget--' + entry.type, 'data-id': entry.id },
      V.h('header', { class: 'widget__bar' },
        V.h('span', { class: 'widget__title', text: def.name }),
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
    catch (e) { console.error('[argus] widget', entry.type, e); body.textContent = 'Erro: ' + e.message; }
    // conteúdo mudou de tamanho (música nova, letra, clima…): reancora
    const ro = window.ResizeObserver ? new ResizeObserver(() => applyBox(el, entry)) : null;
    if (ro) ro.observe(el);
    live.set(entry.id, { entry, el, inst, ro });
    makeDraggable(el, entry);
    el.addEventListener('pointerdown', () => { if (editing) V.emit('widgets:select', entry.id); });
    requestAnimationFrame(() => applyBox(el, entry));
  }

  function unmount(id) {
    const w = live.get(id);
    if (!w) return;
    try { w.inst.destroy && w.inst.destroy(); } catch (e) { console.error(e); }
    if (w.ro) w.ro.disconnect();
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
        entry.opts.anchor = 'free'; // arrastar solta a âncora
        save();
        V.emit('widgets:changed');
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
      const s = entry.opts.scale || 1;
      const move = (ev) => {
        entry.w = snap(Math.max(160, ow + (ev.clientX - sx) / s));
        entry.h = snap(Math.max(60, oh + (ev.clientY - sy) / s));
        el.style.width = Math.round(entry.w * s) + 'px';
        el.style.height = Math.round(entry.h * s) + 'px';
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
    styleOptions: STYLE_OPTIONS,
    styleDefaults: STYLE_DEFAULTS,
    defaultLayout: DEFAULT_LAYOUT,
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
    /** Altera uma opção. Estilo é aplicado na hora; opções do widget o remontam. */
    setOpt(id, key, value) {
      const e = find(id);
      if (!e) return;
      e.opts[key] = value;
      save();
      const w = live.get(id);
      if (!w) return;
      if (STYLE_KEYS.has(key)) { applyLook(w.el, e); applyBox(w.el, e); return; }
      unmount(id);
      mount(e);
    },
    /** Posição livre em fração da tela (0..1). */
    setPos(id, x, y) {
      const e = find(id);
      if (!e) return;
      if (x != null) e.x = V.clamp(x, 0, 1);
      if (y != null) e.y = V.clamp(y, 0, 1);
      save();
      const w = live.get(id);
      if (w) applyBox(w.el, e);
    },
    /** Copia o estilo (menos a posição) de um widget para todos os outros. */
    copyStyle(id) {
      const src = find(id);
      if (!src) return;
      layout().forEach((e) => {
        if (e === src) return;
        STYLE_KEYS.forEach((k) => { if (!POSITION_KEYS.includes(k)) e.opts[k] = src.opts[k]; });
        const w = live.get(e.id);
        if (w) { applyLook(w.el, e); applyBox(w.el, e); }
      });
      save();
    },
    /** Aplica um estilo parcial a todos os widgets (posições ficam). */
    applyStyleAll(style) {
      layout().forEach((e) => {
        Object.keys(style || {}).forEach((k) => { if (STYLE_KEYS.has(k) && !POSITION_KEYS.includes(k)) e.opts[k] = style[k]; });
        const w = live.get(e.id);
        if (w) { applyLook(w.el, e); applyBox(w.el, e); }
      });
      save();
    },
    /** Troca o layout inteiro (predefinições salvas). */
    load(entries) {
      if (!Array.isArray(entries)) return;
      [...live.keys()].forEach(unmount);
      V.settings.layout = JSON.parse(JSON.stringify(entries)).filter((e) => e && types[e.type]).map(normalize);
      save();
      layout().forEach(mount);
      V.emit('widgets:changed');
    },
    /** Volta o estilo de um widget ao padrão, mantendo posição e opções próprias. */
    resetStyle(id) {
      const e = find(id);
      if (!e) return;
      const d = (types[e.type] && types[e.type].defaults && types[e.type].defaults.opts) || {};
      STYLE_KEYS.forEach((k) => { if (!POSITION_KEYS.includes(k)) e.opts[k] = k in d ? d[k] : STYLE_DEFAULTS[k]; });
      save();
      const w = live.get(id);
      if (w) { applyLook(w.el, e); applyBox(w.el, e); }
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
