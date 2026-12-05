/* Widget: visualizador de áudio (Lively, áudio capturado ou simulado)
 *
 * Estilo "LED": colunas de blocos acesos, em arco-íris ou nas cores do tema,
 * com picos que caem devagar e reflexo embaixo, desenhadas num canvas.
 * Estilo "ASCII": a versão em caracteres de bloco.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const PART = ' ▁▂▃▄▅▆▇█';

  /** Valores 0..1 por barra, a partir do espectro de 64 bandas. */
  function levels(o, n, out) {
    const a = V.audio;
    const on = a && a.active;
    const spec = a ? a.spectrum : null;
    for (let i = 0; i < n; i++) {
      let k = i;
      if (o.mirror) { const half = n / 2; k = Math.floor(Math.abs(i - half + 0.5) * 2); }
      // as bandas mais altas quase sempre ficam zeradas: usa ~3/4 do espectro
      const f0 = Math.floor((k / n) * 48), f1 = Math.max(f0 + 1, Math.floor(((k + 1) / n) * 48));
      let v = 0;
      if (on && spec) for (let j = f0; j < f1 && j < 64; j++) v = Math.max(v, spec[j]);
      out[i] = Math.min(1, v * o.gain);
    }
    return out;
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  V.widgets.define('visualizer', {
    name: 'Visualizador',
    description: 'Equalizador que pulsa com a música',
    defaults: {
      w: 520,
      opts: {
        style: 'led', colors: 'rainbow', bars: 24, rows: 14, gain: 1.4, mirror: false,
        peaks: true, reflection: true, unlit: true, gap: 0.22, bg: 'none',
      },
    },
    options: [
      { key: 'style', label: 'Estilo', type: 'select', choices: [['led', 'LED (blocos)'], ['ascii', 'ASCII']], refresh: true },
      { key: 'colors', label: 'Cores', type: 'select', choices: [['rainbow', 'Arco-íris'], ['theme', 'Tema (destaque → base)'], ['heat', 'Calor (verde → vermelho)'], ['mono', 'Uma cor só']], refresh: true },
      { key: 'barColor', label: 'Cor das barras', type: 'color', fallback: '--accent', when: (o) => o.colors === 'mono' },
      { key: 'bars', label: 'Barras', type: 'range', min: 8, max: 64, step: 1 },
      { key: 'rows', label: 'Blocos por barra', type: 'range', min: 4, max: 24, step: 1 },
      { key: 'gap', label: 'Espaço entre blocos', type: 'range', min: 0.05, max: 0.45, step: 0.01, fmt: (v) => Math.round(v * 100) + '%', when: (o) => o.style === 'led' },
      { key: 'gain', label: 'Sensibilidade', type: 'range', min: 0.5, max: 4, step: 0.1, fmt: (v) => v.toFixed(1) + '×' },
      { key: 'mirror', label: 'Espelhado (graves no centro)', type: 'toggle' },
      { key: 'peaks', label: 'Picos flutuantes', type: 'toggle' },
      { key: 'reflection', label: 'Reflexo embaixo', type: 'toggle', when: (o) => o.style === 'led' },
      { key: 'unlit', label: 'Mostrar blocos apagados', type: 'toggle', when: (o) => o.style === 'led' },
    ],
    mount(body, o, ctx) {
      const n = Math.round(o.bars), rows = Math.round(o.rows);
      const vals = new Float32Array(n), shown = new Float32Array(n), peaks = new Float32Array(n), peakHold = new Float32Array(n);

      if (o.style === 'ascii') {
        const pre = V.h('pre', { class: 'viz' });
        body.append(pre);
        const draw = () => {
          levels(o, n, vals);
          for (let i = 0; i < n; i++) peaks[i] = Math.max(vals[i], peaks[i] - 0.02);
          let out = '';
          for (let r = rows - 1; r >= 0; r--) {
            for (let i = 0; i < n; i++) {
              const hh = vals[i] * rows - r;
              const pk = o.peaks && Math.floor(peaks[i] * rows - 0.001) === r && peaks[i] > vals[i] + 0.05;
              out += hh >= 1 ? '█' : hh > 0 ? PART[Math.max(1, Math.round(hh * 8))] : pk ? '▔' : (r === 0 ? '·' : ' ');
            }
            out += '\n';
          }
          pre.textContent = out;
        };
        draw();
        return { destroy: V.on('frame', draw) };
      }

      /* ---------- LED ---------- */
      const canvas = V.h('canvas', { class: 'viz-led' });
      body.append(canvas);
      const g = canvas.getContext('2d');
      let W = 0, H = 0, dpr = 1, geo = null;

      function layout() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = Math.max(80, body.clientWidth);
        const colW = cw / n;
        const gapX = Math.max(1, colW * o.gap);
        const barW = colW - gapX;
        const segH = Math.max(2, barW * 0.42);
        const gapY = Math.max(1, segH * o.gap * 1.2);
        const barsH = rows * (segH + gapY) - gapY;
        const reflH = o.reflection ? barsH * 0.32 : 0;
        W = cw; H = Math.ceil(barsH + (reflH ? reflH + gapY * 2 : 0));
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        geo = { colW, gapX, barW, segH, gapY, barsH, reflH };
        ctx.relayout();
      }

      // cor de cada barra (i) e de cada bloco (r, de baixo para cima)
      function palette() {
        const st = getComputedStyle(ctx.el);
        const acc = hexRgb(st.getPropertyValue('--accent')) || [219, 13, 23];
        const base = hexRgb(st.getPropertyValue('--base')) || [237, 227, 222];
        const mono = hexRgb(o.barColor) || acc;
        return (i, r) => {
          const x = n > 1 ? i / (n - 1) : 0, y = rows > 1 ? r / (rows - 1) : 0;
          if (o.colors === 'rainbow') return `hsl(${Math.round(275 - x * 300 + 360) % 360}, 92%, ${54 + y * 8}%)`;
          if (o.colors === 'heat') return `hsl(${Math.round(125 - y * 125)}, 95%, ${48 + y * 6}%)`;
          if (o.colors === 'mono') return `rgb(${mono.map((c) => Math.round(c * (0.75 + 0.35 * y))).join(',')})`;
          const c = acc.map((v, k) => Math.round(v + (base[k] - v) * y)); // tema: destaque embaixo, base em cima
          return `rgb(${c.join(',')})`;
        };
      }
      let color = palette();

      function seg(x, y, w, h) {
        const r = Math.min(2, h * 0.25);
        g.beginPath();
        if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
        g.fill();
      }

      function draw({ dt } = {}) {
        if (!geo) return;
        const step = Math.min(0.1, dt || 1 / 60);
        levels(o, n, vals);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        const { colW, gapX, barW, segH, gapY, barsH, reflH } = geo;
        for (let i = 0; i < n; i++) {
          // sobe rápido, desce suave
          shown[i] = vals[i] > shown[i] ? vals[i] : Math.max(vals[i], shown[i] - step * 1.6);
          const lit = Math.round(shown[i] * rows);
          if (lit >= peaks[i] * rows) { peaks[i] = lit / rows; peakHold[i] = 0.45; }
          else if ((peakHold[i] -= step) <= 0) peaks[i] = Math.max(0, peaks[i] - step * 0.55);
          const x = i * colW + gapX / 2;
          for (let r = 0; r < rows; r++) {
            const y = barsH - (r + 1) * segH - r * gapY;
            const on = r < lit;
            const pk = o.peaks && !on && r === Math.min(rows - 1, Math.round(peaks[i] * rows)) && peaks[i] > 0.02;
            if (!on && !pk && !o.unlit) continue;
            g.globalAlpha = on ? 1 : pk ? 0.95 : 0.07;
            g.fillStyle = color(i, r);
            seg(x, y, barW, segH);
          }
        }
        g.globalAlpha = 1;
        // reflexo: o desenho de cima, espelhado e esmaecendo
        if (reflH) {
          const top = barsH + gapY * 2;
          g.save();
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.globalAlpha = 0.32;
          g.translate(0, (top + barsH) * dpr);
          g.scale(1, -1);
          g.drawImage(canvas, 0, 0, W * dpr, barsH * dpr, 0, 0, W * dpr, barsH * dpr);
          g.restore();
          g.save();
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          g.globalCompositeOperation = 'destination-out';
          const fade = g.createLinearGradient(0, top, 0, top + reflH);
          fade.addColorStop(0, 'rgba(0,0,0,0.15)');
          fade.addColorStop(1, 'rgba(0,0,0,1)');
          g.fillStyle = fade;
          g.fillRect(0, top, W, H - top);
          g.restore();
        }
      }

      layout();
      draw();
      const ro = window.ResizeObserver ? new ResizeObserver(() => { const w = body.clientWidth; if (Math.abs(w - W) > 1) { layout(); draw(); } }) : null;
      if (ro) ro.observe(body);
      const offs = [
        V.on('frame', draw),
        V.on('settings:eye', ({ path }) => { if (path === '*' || /theme|custom/.test(path)) color = palette(); }),
        V.on('settings:layout', () => { color = palette(); }), // cor de destaque própria do widget
      ];
      return { destroy: () => { offs.forEach((f) => f()); if (ro) ro.disconnect(); } };
    },
  });
})();
