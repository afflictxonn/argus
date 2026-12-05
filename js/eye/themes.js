/* Argus — paletas e conjuntos de caracteres */
(function () {
  'use strict';
  const V = window.Argus;

  // base = tom "neutro" (esclera, brilhos), accent = tom de sangue/destaque, bg = fundo
  V.THEMES = {
    crimson:  { name: 'Carmesim', base: [0.93, 0.89, 0.87], accent: [0.86, 0.05, 0.09], bg: [0.016, 0.0, 0.003] },
    ember:    { name: 'Brasa',    base: [1.0, 0.88, 0.74],  accent: [0.96, 0.36, 0.04], bg: [0.018, 0.007, 0.0] },
    absinthe: { name: 'Absinto',  base: [0.86, 1.0, 0.84],  accent: [0.36, 0.88, 0.12], bg: [0.0, 0.014, 0.003] },
    abyss:    { name: 'Abismo',   base: [0.82, 0.92, 1.0],  accent: [0.08, 0.52, 0.96], bg: [0.0, 0.005, 0.018] },
    violet:   { name: 'Violeta',  base: [0.95, 0.88, 1.0],  accent: [0.62, 0.16, 0.95], bg: [0.011, 0.0, 0.02] },
    bone:     { name: 'Osso',     base: [0.93, 0.91, 0.87], accent: [0.56, 0.53, 0.49], bg: [0.01, 0.01, 0.01] },
    candy:    { name: 'Chiclete', base: [1.0, 0.89, 0.96],  accent: [1.0, 0.25, 0.65],  bg: [0.03, 0.0, 0.025] },
  };

  // Do mais "vazio" ao mais "cheio"
  V.CHARSETS = {
    minimal: { name: 'Mínimo',   chars: ' .:-=+*#' },
    classic: { name: 'Clássico', chars: ' .,:;i1tfLCG08@' },
    dense:   { name: 'Denso',    chars: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$" },
    gothic:  { name: 'Gótico',   chars: ' .·:;+=†‡#%@' },
    blocks:  { name: 'Blocos',   chars: ' ░▒▓█' },
    binary:  { name: 'Binário',  chars: ' .10' },
  };

  const hex = (c) => '#' + c.map((v) => Math.round(V.clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');

  const toRgb = (h, fb) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h || ''));
    if (!m) return fb;
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };
  V.theme = () => {
    const e = V.settings.eye;
    if (e.theme === 'custom') {
      const d = V.THEMES.crimson;
      return { name: 'Personalizado', accent: toRgb(e.customAccent, d.accent), base: toRgb(e.customBase, d.base), bg: toRgb(e.customBg, d.bg) };
    }
    return V.THEMES[e.theme] || V.THEMES.crimson;
  };
  V.charset = () => (V.CHARSETS[V.settings.eye.charset] || V.CHARSETS.minimal).chars;

  /** Propaga o tema para as variáveis CSS (widgets, painel). */
  V.applyThemeCss = () => {
    const t = V.theme();
    const r = document.documentElement.style;
    const acc = t.accent.map((v) => Math.round(v * 255));
    r.setProperty('--accent', hex(t.accent));
    r.setProperty('--accent-rgb', acc.join(','));
    r.setProperty('--base', hex(t.base));
    r.setProperty('--base-rgb', t.base.map((v) => Math.round(v * 255)).join(','));
    r.setProperty('--bg', hex(t.bg));
  };
})();
