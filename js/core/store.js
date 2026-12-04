/* Vigil — configurações persistidas em localStorage */
(function () {
  'use strict';
  const V = window.Vigil;
  const KEY = 'vigil:settings:v1';

  const DEFAULTS = {
    eye: {
      theme: 'crimson',
      charset: 'classic',
      cellSize: 11,
      pupilShape: 'auto', // round | slit | auto (fenda quando ameaçado)
      glitch: 0.35,
      veins: 0.65,
      blinkRate: 1,
      scale: 1,
      follow: 'mouse', // mouse | wander | stare
      scanlines: true,
      fpsCap: 60,
      audioReactive: true,
    },
    ui: { showGear: true, widgetsHidden: false },
    media: { source: 'auto', spotifyClientId: '', lyricsOffset: 0 },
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
  function load() {
    try { return merge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return merge(DEFAULTS, {}); }
  }

  V.DEFAULTS = DEFAULTS;
  V.settings = load();

  const persist = V.debounce(() => {
    try { localStorage.setItem(KEY, JSON.stringify(V.settings)); } catch (e) { /* cota cheia / modo privado */ }
  }, 200);
  V.save = persist;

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
