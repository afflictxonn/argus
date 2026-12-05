/* Argus — integração com o Lively Wallpaper
 *   - áudio: livelyAudioListener (tipo "webaudio" no LivelyInfo.json)
 *   - mídia: livelyCurrentTrack (sem posição -> letra sem sincronia)
 */
(function () {
  'use strict';
  const V = window.Argus;

  /* ---------------- áudio ---------------- */
  const BINS = 64;
  const audio = (V.audio = { spectrum: new Float32Array(BINS), level: 0, bass: 0, active: false, lastAt: 0 });
  let prevBass = 0;

  let lastKick = 0;

  /** simulated = espectro inventado (modo simulado): anima o visualizador, mas não mexe no olho */
  function onAudio(arr, simulated) {
    if (!arr || arr.length < 2) return;
    const half = arr.length >= 128 ? 64 : arr.length >> 1;
    let sum = 0, bass = 0;
    for (let i = 0; i < BINS; i++) {
      const j = Math.floor((i / BINS) * half);
      const v = Math.min(1.5, Math.max(arr[j] || 0, arr[j + half] || 0));
      audio.spectrum[i] = audio.spectrum[i] * 0.45 + v * 0.55;
      sum += v;
      if (i < 6) bass += v;
    }
    audio.level = sum / BINS;
    audio.bass = Math.min(1, (bass / 6) * 1.2);
    audio.active = true;
    audio.lastAt = performance.now();
    audio.simulated = !!simulated;
    if (V.brain && V.settings.eye.audioReactive && !simulated) {
      V.brain.setAudio(audio.bass);
      // batida forte: um glitch leve, no máximo um a cada 1,5 s e proporcional ao glitch configurado
      const now = audio.lastAt;
      const g = V.settings.eye.glitch || 0;
      if (g > 0 && audio.bass - prevBass > 0.4 && audio.bass > 0.7 && now - lastKick > 1500) {
        lastKick = now;
        V.brain.glitch(Math.min(0.35, 0.15 + g * 0.3));
      }
    } else if (V.brain) V.brain.setAudio(0);
    prevBass = prevBass * 0.7 + audio.bass * 0.3;
    V.emit('audio', audio);
  }
  V.feedAudio = onAudio; // captura no navegador (js/media/audio-capture.js) usa o mesmo caminho

  // silêncio prolongado: zera a reação
  setInterval(() => {
    if (audio.active && performance.now() - audio.lastAt > 1500) {
      audio.active = false;
      audio.spectrum.fill(0);
      if (V.brain) V.brain.setAudio(0);
    }
  }, 1000);

  /* ---------------- Lively ---------------- */
  window.livelyAudioListener = (arr) => {
    if (V.host !== 'lively') { V.host = 'lively'; document.documentElement.classList.add('host-lively'); }
    onAudio(arr);
  };
  window.livelyCurrentTrack = (data) => {
    if (V.host !== 'lively') { V.host = 'lively'; document.documentElement.classList.add('host-lively'); }
    let o = null;
    try { o = typeof data === 'string' ? JSON.parse(data) : data; } catch (e) { o = null; }
    if (!o || !o.Title) { V.media.report('system', { track: null, playing: false }); return; }
    V.media.report('system', {
      track: {
        title: o.Title,
        artist: o.Artist || o.AlbumArtist || '',
        album: o.AlbumTitle || '',
        art: o.Thumbnail ? 'data:image/png;base64,' + o.Thumbnail : '',
        duration: 0,
      },
      playing: true,
      position: null, // Lively não informa a posição da faixa
    });
  };
})();
