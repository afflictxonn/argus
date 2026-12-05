/* Argus — predefinições de design
 *
 * - Modelos prontos (BUILTINS): olho + estilo dos widgets, sem mexer nas posições.
 * - Predefinições do usuário: foto do design atual (olho, letra em tela cheia,
 *   cursor e, opcionalmente, o layout dos widgets). Ficam no localStorage e podem
 *   ser salvas como arquivo .json no PC e importadas de volta.
 * Dados pessoais (Spotify, cache de letras) nunca entram numa predefinição.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const KEY = 'argus:presets';
  const FORMAT = 'argus-preset';

  /* O padrão do Argus é a "Aflição" (V.DEFAULTS + layout padrão dos widgets).
     Os outros modelos partem do olho clássico (o padrão antigo), não do padrão atual,
     para não herdarem a opacidade baixa e o olhar lento da Aflição. */
  const CLASSIC_EYE = { theme: 'crimson', pupilShape: 'auto', glitch: 0.15, blinkRate: 1, audioReactive: true,
    opacity: 1, gazeSpeed: 1, gazeRange: 1 };
  const eye = (over) => ({ ...CLASSIC_EYE, ...over });

  // mesma disposição da Aflição, mas em festa: vidro rosa, bordas ciano, letra amarela, visualizador arco-íris
  const PINKIE_GLASS = { family: 'grotesk', bg: 'glass', bgColor: '#ff40a6', alpha: 0.16, blur: 6, radius: 20, border: true, borderColor: '#7df9ff' };
  const PINKIE_LAYOUT = [
    { type: 'clock', enabled: false, x: 0.03, y: 0.05, w: 330,
      opts: { ...PINKIE_GLASS, scale: 0.8, color: '#ffe3f5', accent: '#ffd93d', tz: 'America/Sao_Paulo', moon: true } },
    { type: 'quote', x: 0.73, y: 0.06, w: 380,
      opts: { ...PINKIE_GLASS, anchor: 'tl', margin: 24, scale: 0.85, weight: '700', color: '#ffe3f5', accent: '#ffd93d',
        bgColor: '#b026ff', minutes: 5 } },
    { type: 'nowplaying', x: 0.0095, y: 0.0192, w: 432, h: 184,
      opts: { ...PINKIE_GLASS, anchor: 'bc', margin: 18, color: '#fff4fb', accent: '#7df9ff', bgColor: '#3a0a5e', alpha: 0.4,
        borderColor: '#ff40a6', cover: 'natural', autohide: true } },
    { type: 'lyrics', x: 0.0119, y: 0.6968, w: 540, h: 250,
      opts: { anchor: 'tc', margin: 40, scale: 2.5, family: 'grotesk', weight: '700', textAlign: 'center',
        color: '#ff9bd2', accent: '#ffd93d', bg: 'none', karaoke: true, plain: true, autohide: true, seekable: true, scrollable: true, maxBtn: true } },
    { type: 'weather', enabled: false, x: 0.03, y: 0.3, w: 280, opts: { ...PINKIE_GLASS, color: '#ffe3f5', accent: '#7df9ff' } },
    { type: 'notes', enabled: false, x: 0.42, y: 0.76, w: 300, h: 180, opts: { ...PINKIE_GLASS, color: '#ffe3f5', accent: '#ffd93d', bgColor: '#ff8a3d' } },
    { type: 'visualizer', x: 0.33, y: 0.86, w: 520,
      opts: { anchor: 'bc', margin: 0, scale: 0.9, opacity: 0.95, bg: 'none', style: 'led', colors: 'rainbow', bars: 32, rows: 14,
        gain: 1.3, mirror: false, peaks: true, reflection: true, unlit: false, gap: 0.12 } },
  ];

  const BUILTINS = [
    { id: 'b-aflicao', name: 'Aflição', desc: 'O padrão: osso quase invisível, olhar lento e letra gigante · com widgets', colors: ['#8f877d', '#ede8de'],
      design: {
        eye: {}, lyricsFull: {}, cursor: V.DEFAULTS.ui.cursor, layout: V.widgets.defaultLayout() } },
    { id: 'b-pinkie', name: 'Pinkie Pie', desc: 'Rosa chiclete, vidro neon e arco-íris dançando · com widgets', colors: ['#ff40a6', '#7df9ff'],
      design: {
        eye: eye({ theme: 'candy', style: 'beast', charset: 'gothic', cellSize: 11, pupilShape: 'round', glitch: 0.08, veins: 0.3,
          blinkRate: 1.6, audioReactive: true, bright: 1.1, contrast: 1.05, flicker: 0, vignette: 0.6, gazeSpeed: 1.5, gazeRange: 1.1 }),
        lyricsFull: { bg: 'cover', family: 'grotesk', karaoke: true },
        cursor: 'default', layout: PINKIE_LAYOUT } },
    { id: 'b-ghoul', name: 'Ghoul', desc: 'Olho negro, íris vermelha e veias se espalhando pelo rosto', colors: ['#db0d17', '#1c1c1c'],
      design: { eye: eye({ style: 'ghoul', charset: 'classic', cellSize: 9, pupilShape: 'round', glitch: 0.1, veins: 1, scale: 0.8,
        around: 'veins', aroundAmt: 0.7, gazeSpeed: 0.8 }), widgetStyle: { family: 'grotesk', bg: 'none', weight: 'auto', border: false } } },
    { id: 'b-classic', name: 'Clássico', desc: 'Carmesim, limpo e minimalista', colors: ['#db0d17', '#ede3de'],
      design: { eye: eye({}), widgetStyle: { family: 'sans', bg: 'glass', alpha: 0.3, radius: 10, border: false, weight: 'auto' } } },
    { id: 'b-beast', name: 'Beast', desc: 'Íris estriada, pupila dilatada, detalhe máximo', colors: ['#db0d17', '#ede3de'],
      design: { eye: eye({ style: 'beast', charset: 'classic', cellSize: 9, veins: 0.9, glitch: 0.2, scale: 1.15 }), widgetStyle: { family: 'grotesk', bg: 'none', weight: 'auto', border: false } } },
    { id: 'b-ghost', name: 'Fantasma', desc: 'Osso translúcido, quase sem glitch', colors: ['#8f877d', '#ede8de'],
      design: { eye: eye({ theme: 'bone', opacity: 0.45, glitch: 0, blinkRate: 0.5, flicker: 0 }), widgetStyle: { family: 'sans', bg: 'none', weight: '200', border: false } } },
    { id: 'b-abyss', name: 'Abismo', desc: 'Azul profundo, blocos e scanlines', colors: ['#1485f5', '#d1ebff'],
      design: { eye: eye({ theme: 'abyss', charset: 'blocks', cellSize: 12, glitch: 0.45, scanlines: true }), widgetStyle: { family: 'mono', bg: 'glass', alpha: 0.4, radius: 4, border: true, weight: 'auto' } } },
    { id: 'b-absinthe', name: 'Absinto', desc: 'Beast verde em caracteres densos', colors: ['#5ce01f', '#dbffd6'],
      design: { eye: eye({ theme: 'absinthe', style: 'beast', charset: 'dense', cellSize: 8, veins: 0.7 }), widgetStyle: { family: 'mono', bg: 'solid', alpha: 0.5, radius: 0, border: false, weight: 'auto' } } },
    { id: 'b-violet', name: 'Violeta', desc: 'Suave, serifado e sem cintilação', colors: ['#9e29f2', '#f2e0ff'],
      design: { eye: eye({ theme: 'violet', bright: 0.85, contrast: 0.9, flicker: 0, glitch: 0.05 }), widgetStyle: { family: 'serif', bg: 'glass', alpha: 0.25, radius: 18, border: false, weight: 'auto' } } },
  ];

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function load() {
    try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function store(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); }
    catch (e) { V.toast('Não foi possível salvar: armazenamento cheio'); }
    V.emit('presets:changed');
  }

  /** Foto do design atual. */
  function snapshot(withLayout) {
    const s = V.settings;
    const design = { eye: clone(s.eye), lyricsFull: clone(s.lyricsFull), cursor: s.ui.cursor };
    if (withLayout && Array.isArray(s.layout)) design.layout = clone(s.layout);
    return design;
  }

  function themeColors(eye) {
    if (eye.theme === 'custom') return [eye.customAccent, eye.customBase];
    const t = V.THEMES[eye.theme] || V.THEMES.crimson;
    const hex = (c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    return [hex(t.accent), hex(t.base)];
  }

  function apply(p) {
    const d = p && p.design;
    if (!d) return;
    const D = V.DEFAULTS;
    if (d.eye) V.settings.eye = V.mergeSettings(D.eye, d.eye);
    if (d.lyricsFull) V.settings.lyricsFull = V.mergeSettings(D.lyricsFull, d.lyricsFull);
    if (d.cursor) V.settings.ui.cursor = d.cursor;
    V.save();
    V.emit('settings', { path: '*' });
    V.emit('settings:eye', { path: '*' });
    V.emit('settings:lyricsFull', { path: '*' });
    V.emit('settings:ui', { path: 'ui.cursor' });
    if (V.widgets) {
      if (Array.isArray(d.layout)) V.widgets.load(d.layout);
      else if (d.widgetStyle) V.widgets.applyStyleAll(d.widgetStyle);
    }
    V.toast('Predefinição aplicada: ' + p.name);
  }

  function toFile(p) {
    return { format: FORMAT, version: 1, name: p.name, created: p.created || new Date().toISOString(), design: p.design };
  }
  const fileName = (name) => 'argus-' + (String(name || 'predefinicao').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'predefinicao') + '.json';

  /** Salva num arquivo: escolhe a pasta quando o navegador permite, senão baixa. */
  async function saveFile(data, name) {
    const text = JSON.stringify(data, null, 2);
    if (window.showSaveFilePicker) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Predefinição do Argus', accept: { 'application/json': ['.json'] } }] });
        const w = await h.createWritable();
        await w.write(text);
        await w.close();
        V.toast('Salvo no seu computador');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return; // cancelou
      }
    }
    const a = V.h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    V.toast('Arquivo baixado: ' + name);
  }

  function pickFiles() {
    return new Promise((resolve) => {
      const inp = V.h('input', { type: 'file', accept: '.json,application/json', multiple: true });
      inp.onchange = () => resolve([...inp.files]);
      inp.click();
    });
  }

  const api = (V.presets = {
    builtins: BUILTINS,
    list: load,
    themeColors,
    apply,
    save(name, withLayout) {
      const list = load();
      const p = { id: uid(), name: String(name || '').trim() || 'Minha predefinição', created: new Date().toISOString(), design: snapshot(withLayout) };
      list.unshift(p);
      store(list);
      return p;
    },
    /** Sobrescreve uma predefinição com o design atual. */
    update(id) {
      const list = load();
      const p = list.find((x) => x.id === id);
      if (!p) return;
      p.design = snapshot(!!p.design.layout);
      p.created = new Date().toISOString();
      store(list);
    },
    rename(id, name) {
      const list = load();
      const p = list.find((x) => x.id === id);
      if (p && name) { p.name = String(name).trim(); store(list); }
    },
    remove(id) { store(load().filter((p) => p.id !== id)); },
    exportOne(p) { return saveFile(toFile(p), fileName(p.name)); },
    exportAll() {
      const list = load();
      if (!list.length) { V.toast('Nenhuma predefinição salva'); return; }
      return saveFile({ format: FORMAT + 's', version: 1, presets: list.map(toFile) }, 'argus-predefinicoes.json');
    },
    async importFiles() {
      const files = await pickFiles();
      let added = 0;
      const list = load();
      for (const f of files) {
        try {
          const j = JSON.parse(await f.text());
          const items = j.format === FORMAT + 's' ? j.presets : [j];
          items.forEach((it) => {
            if (!it || it.format !== FORMAT || !it.design) return;
            list.unshift({ id: uid(), name: it.name || f.name.replace(/\.json$/i, ''), created: it.created || new Date().toISOString(), design: it.design });
            added++;
          });
        } catch (e) { /* arquivo inválido: ignora */ }
      }
      if (added) store(list);
      V.toast(added ? `${added} predefinição(ões) importada(s)` : 'Nenhuma predefinição válida nos arquivos');
    },
  });
})();
