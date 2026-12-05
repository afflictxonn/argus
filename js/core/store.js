/* Argus — configurações persistidas em localStorage */
(function () {
  'use strict';
  const V = window.Argus;
  const KEY = 'argus:settings:v1';
  const SCHEMA = 5;

  const DEFAULTS = {
    v: SCHEMA,
    // olho padrão = modelo "Aflição" (osso quase invisível, olhar lento)
    eye: {
      theme: 'bone',
      style: 'classic', // classic | beast | ghoul
      customAccent: '#db0d17',
      customBase: '#ede3de',
      customBg: '#040001',
      charset: 'minimal',
      cellSize: 13,
      pupilShape: 'round', // round | slit | auto (fenda quando ameaçado)
      glitch: 0,
      veins: 0.5,
      blinkRate: 0.2,
      scale: 1,
      posX: 0, // -1 (borda esquerda) .. 1 (borda direita)
      posY: 0, // -1 (base) .. 1 (topo)
      follow: 'mouse', // mouse | wander | stare
      scanlines: false,
      fpsCap: 60,
      audioReactive: false,
      iris: 1,          // escala da íris
      pupilSize: 0,     // ajuste do tamanho de repouso da pupila
      lid: 1,           // abertura das pálpebras
      bright: 1,
      opacity: 0.2,     // opacidade do olho
      contrast: 1,
      flicker: 0.02,
      vignette: 1,
      gazeSpeed: 0.3,
      gazeRange: 0.45,
      sleepAfter: 45,   // segundos parado até ficar sonolento (0 = nunca)
      clickReact: true,
      around: 'none',   // em volta do olho: none | veins | tentacles | cracks | flames
      aroundAmt: 0.6,   // quantidade/alcance do efeito em volta
    },
    ui: { widgetsHidden: false, hintShown: false, cursor: 'autohide' },
    media: { source: 'auto', spotifyClientId: '', lyricsOffset: 0, pollMs: 3000, audioSim: true },
    // letra maximizada (tela cheia)
    lyricsFull: {
      bg: 'blur',        // transparent | dim | blur | cover | solid
      bgColor: '#000000',
      bgAlpha: 0.65,
      size: 1,
      family: 'sans',
      align: 'center',
      header: true,      // capa, título e artista
      progress: true,    // barra de progresso (clicável)
      karaoke: true,
      lineGap: 1,
      autoClose: false,  // fecha sozinha quando nada estiver tocando
    },
    layout: null, // null => layout padrão dos widgets
  };

  const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!isObj(over)) return out;
    for (const k of Object.keys(over)) {
      out[k] = isObj(base[k]) && isObj(over[k]) ? merge(base[k], over[k]) : over[k];
    }
    return out;
  }
  /* Migrações. Só trocam o que ainda estava no padrão antigo,
     preservando o que o usuário ajustou de propósito. */
  function migrate(raw) {
    if (!isObj(raw)) return raw;
    const from = raw.v || 1;
    if (from >= SCHEMA) return raw;
    const swap = (o, k, a, b) => { if (isObj(o) && o[k] === a) o[k] = b; };
    if (from < 2) migrateV2(raw, swap);
    if (from < 3) migrateV3(raw);
    if (from < 4) migrateV4(raw);
    if (from < 5) migrateV5(raw);
    raw.v = SCHEMA;
    return raw;
  }
  /* v5: widgets sem desfoque por padrão (um widget sobre o outro borrava o de baixo) */
  function migrateV5(raw) {
    if (!Array.isArray(raw.layout)) return;
    raw.layout.forEach((w) => { if (w && isObj(w.opts) && w.opts.blur === 8) w.opts.blur = 0; });
  }
  /* v4: visualizador em LED (só se ainda estava no padrão antigo) */
  function migrateV4(raw) {
    if (!Array.isArray(raw.layout)) return;
    raw.layout.forEach((w) => {
      const o = w && w.type === 'visualizer' && w.opts;
      if (!isObj(o) || o.style) return;
      if (o.bars === 48 && o.rows === 6) { o.bars = 24; o.rows = 14; o.mirror = false; }
      o.style = 'led';
      if (w.w === 460) w.w = 520;
    });
  }
  /* v3: estilo comum dos widgets (fonte, alinhamento e fundo viraram opções de todos) */
  function migrateV3(raw) {
    if (isObj(raw.ui)) delete raw.ui.showGear;
    if (!Array.isArray(raw.layout)) return;
    raw.layout.forEach((w) => {
      const o = w && w.opts;
      if (!isObj(o)) return;
      if (o.frame === false) o.bg = 'none';
      delete o.frame;
      if ((w.type === 'clock' || w.type === 'lyrics') && o.font) { o.family = o.font; delete o.font; }
      if (w.type === 'lyrics' && o.align) { o.textAlign = o.align; delete o.align; }
    });
  }
  /* v2: visual mais limpo */
  function migrateV2(raw, swap) {
    const e = raw.eye;
    swap(e, 'charset', 'classic', 'minimal');
    swap(e, 'cellSize', 11, 13);
    swap(e, 'glitch', 0.35, 0.15);
    swap(e, 'veins', 0.65, 0.5);
    swap(e, 'scanlines', true, false);
    if (Array.isArray(raw.layout)) {
      raw.layout.forEach((w) => {
        const o = w && w.opts;
        swap(o, 'alpha', 0.55, 0.3);
        if (w.type === 'clock') { swap(o, 'font', 'gothic', 'sans'); swap(o, 'moon', true, false); }
        if (w.type === 'lyrics') swap(o, 'font', 'serif', 'sans');
        if (w.type === 'notes') swap(o, 'title', 'Grimório', 'Notas');
      });
    }
  }
  function load() {
    try { return merge(DEFAULTS, migrate(JSON.parse(localStorage.getItem(KEY) || '{}'))); }
    catch (e) { return merge(DEFAULTS, {}); }
  }

  V.DEFAULTS = DEFAULTS;
  V.mergeSettings = merge;
  V.settings = load();

  const persist = V.debounce(() => {
    try { localStorage.setItem(KEY, JSON.stringify(V.settings)); } catch (e) { /* cota cheia / modo privado */ }
  }, 200);
  // toda mudança passa por aqui: o histórico (js/core/history.js) registra desfazer/refazer
  const mark = (path) => { if (V.history) V.history.mark(path); };
  V.save = () => { persist(); mark('*'); };

  V.get = (path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), V.settings);
  V.set = (path, value) => {
    const ks = path.split('.');
    let o = V.settings;
    for (let i = 0; i < ks.length - 1; i++) {
      if (!isObj(o[ks[i]])) o[ks[i]] = {};
      o = o[ks[i]];
    }
    o[ks[ks.length - 1]] = value;
    persist();
    mark(path);
    V.emit('settings', { path, value });
    V.emit('settings:' + ks[0], { path, value });
  };
  V.resetSettings = () => {
    try { localStorage.removeItem(KEY); } catch (e) {}
    V.settings = merge(DEFAULTS, {});
    V.emit('settings', { path: '*' });
    V.emit('settings:eye', { path: '*' });
  };
})();
