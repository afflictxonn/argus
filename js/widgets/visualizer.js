/* Widget: visualizador de áudio em ASCII (Wallpaper Engine / Lively) */
(function () {
  'use strict';
  const V = window.Vigil;
  const PART = ' ▁▂▃▄▅▆▇█';

  V.widgets.define('visualizer', {
    name: 'Visualizador',
    description: 'Espectro do áudio em ASCII (Wallpaper Engine / Lively)',
    defaults: { w: 460, opts: { bars: 48, rows: 6, mirror: true, gain: 1.4 } },
    options: [
      { key: 'bars', label: 'Barras', type: 'range', min: 12, max: 64, step: 1 },
      { key: 'rows', label: 'Altura (linhas)', type: 'range', min: 2, max: 16, step: 1 },
      { key: 'gain', label: 'Sensibilidade', type: 'range', min: 0.5, max: 4, step: 0.1, fmt: (v) => v.toFixed(1) + '×' },
      { key: 'mirror', label: 'Espelhado (graves no centro)', type: 'toggle' },
    ],
    mount(body, o) {
      const pre = V.h('pre', { class: 'viz' });
      const hint = V.h('div', { class: 'muted small viz__hint', text: 'aguardando áudio… (funciona no Wallpaper Engine e no Lively)' });
      body.append(pre, hint);
      const bars = Math.round(o.bars), rows = Math.round(o.rows);
      const peaks = new Float32Array(bars);

      function draw() {
        const a = V.audio;
        const on = a && a.active;
        hint.hidden = !!on;
        const spec = a ? a.spectrum : null;
        const vals = new Float32Array(bars);
        for (let i = 0; i < bars; i++) {
          let k = i;
          if (o.mirror) { const half = bars / 2; k = Math.floor(Math.abs(i - half + 0.5) * 2); }
          const idx = Math.min(63, Math.floor((k / bars) * 48)); // as bandas altas quase sempre ficam zeradas
          const v = on && spec ? Math.min(1, spec[idx] * o.gain) : 0;
          vals[i] = v;
          peaks[i] = Math.max(v, peaks[i] - 0.02);
        }
        let out = '';
        for (let r = rows - 1; r >= 0; r--) {
          for (let i = 0; i < bars; i++) {
            const h = vals[i] * rows - r;
            const pk = Math.floor(peaks[i] * rows - 0.001) === r && peaks[i] > vals[i] + 0.05;
            out += h >= 1 ? '█' : h > 0 ? PART[Math.max(1, Math.round(h * 8))] : pk ? '▔' : (r === 0 ? '·' : ' ');
          }
          out += '\n';
        }
        pre.textContent = out;
      }
      draw();
      const off = V.on('frame', draw);
      return { destroy: off };
    },
  });
})();
