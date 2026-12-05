/* Argus — áudio da música no navegador (visualizador e pupila)
 *
 * O Lively entrega o espectro pronto (js/integrations/hosts.js). No navegador
 * não há acesso direto ao som do sistema, então há três caminhos:
 *   - 'system': compartilhar a tela inteira com "áudio do sistema" ou a aba do
 *     player (getDisplayMedia). Pede permissão a cada sessão.
 *   - 'mic': microfone (getUserMedia); capta o som do ambiente.
 *   - simulado: enquanto algo toca, gera um espectro com batidas regulares.
 *     Não é o som de verdade, mas reage a tocar/pausar e não pede permissão.
 * Tudo alimenta V.feedAudio(), o mesmo caminho do Lively.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const BANDS = 64;

  let ctx = null, analyser = null, source = null, stream = null, kind = null;
  let bins = null;
  const out = new Float32Array(BANDS * 2); // formato do Lively/WE: canal esquerdo + direito

  // faixa de frequência de cada banda (escala logarítmica, ~30 Hz a ~16 kHz)
  let ranges = null;
  function buildRanges() {
    const n = analyser.frequencyBinCount, hz = ctx.sampleRate / 2 / n;
    ranges = [];
    for (let i = 0; i < BANDS; i++) {
      const f0 = 30 * Math.pow(16000 / 30, i / BANDS), f1 = 30 * Math.pow(16000 / 30, (i + 1) / BANDS);
      const a = Math.min(n - 1, Math.floor(f0 / hz)), b = Math.min(n, Math.max(a + 1, Math.ceil(f1 / hz)));
      ranges.push([a, b]);
    }
  }

  function sample() {
    analyser.getByteFrequencyData(bins);
    for (let i = 0; i < BANDS; i++) {
      const [a, b] = ranges[i];
      let m = 0;
      for (let k = a; k < b; k++) if (bins[k] > m) m = bins[k];
      // agudos chegam mais fracos: compensa um pouco
      const v = Math.pow(m / 255, 1.6) * (1 + i / BANDS * 0.8);
      out[i] = out[i + BANDS] = Math.min(1.2, v);
    }
    V.feedAudio(out);
  }

  /* ---------- simulado ---------- */
  let simT = 0;
  function simulate(dt) {
    simT += dt;
    const bpm = 112;
    const beat = (simT * bpm) / 60;
    const ph = beat - Math.floor(beat);
    const kick = Math.exp(-ph * 7) * (Math.floor(beat) % 4 === 0 ? 1 : 0.75);
    const hat = Math.exp(-((beat * 2) % 1) * 12) * 0.35;
    for (let i = 0; i < BANDS; i++) {
      const x = i / BANDS;
      const n = 0.5 + 0.5 * Math.sin(simT * (1.3 + x * 5.1) + i * 1.7) * Math.sin(simT * 0.7 + i * 0.37);
      let v = kick * Math.exp(-x * 9) * 0.95 + (0.18 + 0.22 * n) * (1 - x * 0.7) * (0.6 + 0.4 * kick) + hat * x * x;
      out[i] = out[i + BANDS] = Math.max(0, Math.min(1, v));
    }
    V.feedAudio(out, true);
  }

  V.on('frame', ({ dt }) => {
    if (analyser) { sample(); return; }
    if (!V.settings.media.audioSim || V.host === 'lively') return;
    const cur = V.media.current();
    if (cur && cur.track && cur.playing) simulate(dt || 1 / 60);
  });

  function stop(silent) {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (source) source.disconnect();
    stream = source = analyser = null;
    kind = null;
    if (!silent) V.toast('Captura de áudio encerrada');
    V.emit('audio:source', null);
  }

  async function start(which) {
    stop(true);
    try {
      if (which === 'system') {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error('este navegador não permite capturar o áudio');
        // o vídeo é obrigatório no pedido; só o áudio é usado
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' });
        stream.getVideoTracks().forEach((t) => t.stop());
        if (!stream.getAudioTracks().length) throw new Error('nenhum áudio foi compartilhado — marque "Compartilhar áudio do sistema" (ou da guia)');
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      }
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') await ctx.resume();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.55;
      analyser.minDecibels = -85;
      analyser.maxDecibels = -20;
      bins = new Uint8Array(analyser.frequencyBinCount);
      buildRanges();
      source = ctx.createMediaStreamSource(stream);
      source.connect(analyser); // não liga na saída: nada de eco
      kind = which;
      // parou de compartilhar pela barra do navegador
      stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => { if (kind) stop(); }));
      V.toast(which === 'system' ? 'Reagindo ao áudio compartilhado' : 'Reagindo ao microfone');
      V.emit('audio:source', kind);
    } catch (e) {
      stop(true);
      if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) V.toast('Captura cancelada');
      else V.toast('Não foi possível capturar: ' + (e && e.message ? e.message : e), 5000);
    }
  }

  V.audioCapture = {
    start, stop: () => stop(false),
    active: () => kind,
    supported: () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia),
  };
})();
