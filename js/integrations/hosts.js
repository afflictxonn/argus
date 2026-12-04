/* Vigil — integração com hosts de wallpaper (Wallpaper Engine e Lively)
 *
 * Wallpaper Engine (web wallpaper):
 *   - áudio: wallpaperRegisterAudioListener (128 bandas, requer
 *     "supportsaudioprocessing" no project.json)
 *   - mídia do sistema: wallpaperRegisterMedia*Listener (título, artista,
 *     capa, play/pause, posição). Exige "Media integration" ligado nas
 *     configurações do WE.
 *   - propriedades do usuário: window.wallpaperPropertyListener
 * Lively Wallpaper:
 *   - áudio: livelyAudioListener (tipo "webaudio" no LivelyInfo.json)
 *   - mídia: livelyCurrentTrack (sem posição -> letra sem sincronia)
 */
(function () {
  'use strict';
  const V = window.Vigil;

  /* ---------------- áudio ---------------- */
  const BINS = 64;
  const audio = (V.audio = { spectrum: new Float32Array(BINS), level: 0, bass: 0, active: false, lastAt: 0 });
  let prevBass = 0;

  function onAudio(arr) {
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
    if (V.brain && V.settings.eye.audioReactive) {
      V.brain.setAudio(audio.bass);
      if (audio.bass - prevBass > 0.35 && audio.bass > 0.6) V.brain.glitch(0.35); // batida forte
    }
    prevBass = prevBass * 0.7 + audio.bass * 0.3;
    V.emit('audio', audio);
  }
  // silêncio prolongado: zera a reação
  setInterval(() => {
    if (audio.active && performance.now() - audio.lastAt > 1500) {
      audio.active = false;
      audio.spectrum.fill(0);
      if (V.brain) V.brain.setAudio(0);
    }
  }, 1000);

  /* ---------------- Wallpaper Engine ---------------- */
  const we = { track: null, art: '', playing: false, position: null, at: 0 };

  function weReport() {
    if (!we.track || !we.track.title) { V.media.report('system', { track: null, playing: false }); return; }
    V.media.report('system', {
      track: { ...we.track, art: we.art },
      playing: we.playing,
      position: we.position,
    });
  }

  function setupWallpaperEngine() {
    V.host = 'wallpaper-engine';
    document.documentElement.classList.add('host-we');
    if (window.wallpaperRegisterAudioListener) window.wallpaperRegisterAudioListener(onAudio);

    if (window.wallpaperRegisterMediaPropertiesListener) {
      window.wallpaperRegisterMediaPropertiesListener((e) => {
        const changed = !we.track || we.track.title !== e.title || we.track.artist !== e.artist;
        we.track = { title: e.title || '', artist: e.artist || e.albumArtist || '', album: e.albumTitle || '', duration: we.track && !changed ? we.track.duration : 0 };
        if (changed) { we.position = null; we.art = ''; }
        weReport();
      });
      window.wallpaperRegisterMediaThumbnailListener && window.wallpaperRegisterMediaThumbnailListener((e) => {
        we.art = e.thumbnail || '';
        weReport();
      });
      window.wallpaperRegisterMediaPlaybackListener && window.wallpaperRegisterMediaPlaybackListener((e) => {
        const I = window.wallpaperMediaIntegration || {};
        we.playing = e.state === (I.PLAYBACK_PLAYING !== undefined ? I.PLAYBACK_PLAYING : 1);
        if (we.track) V.media.patch('system', { playing: we.playing });
      });
      window.wallpaperRegisterMediaTimelineListener && window.wallpaperRegisterMediaTimelineListener((e) => {
        we.position = (e.position || 0) * 1000;
        if (we.track && e.duration) {
          const d = e.duration * 1000;
          if (Math.abs((we.track.duration || 0) - d) > 500) { we.track.duration = d; weReport(); return; }
        }
        V.media.patch('system', { position: we.position, playing: we.playing });
      });
      window.wallpaperRegisterMediaStatusListener && window.wallpaperRegisterMediaStatusListener((e) => {
        if (!e.enabled) { we.track = null; weReport(); }
      });
    }
  }

  /* propriedades do usuário: só aplica o que mudou no WE desde a última vez,
     para não sobrescrever o que foi ajustado no painel do próprio Vigil */
  const LAST_KEY = 'vigil:we:last';
  let last = {};
  try { last = JSON.parse(localStorage.getItem(LAST_KEY) || '{}'); } catch (e) { last = {}; }

  const PROPS = {
    vigil_theme: (v) => V.set('eye.theme', v),
    vigil_charset: (v) => V.set('eye.charset', v),
    vigil_cellsize: (v) => V.set('eye.cellSize', Number(v)),
    vigil_glitch: (v) => V.set('eye.glitch', Number(v) / 100),
    vigil_pupil: (v) => V.set('eye.pupilShape', v),
    vigil_follow: (v) => V.set('eye.follow', v),
    vigil_gear: (v) => { V.set('ui.showGear', !!v); const g = document.getElementById('gear'); if (g) g.hidden = !v; },
    vigil_widgets: (v) => V.widgets && V.widgets.setHidden(!v),
    vigil_city: (v) => {
      const e = V.widgets && V.widgets.entries().find((w) => w.type === 'weather');
      if (!e) return;
      V.widgets.setOpt(e.id, 'city', String(v || '').trim());
      V.widgets.toggle(e.id, !!String(v || '').trim());
    },
  };

  function applyProps(props) {
    const run = () => {
      Object.keys(props).forEach((k) => {
        if (!PROPS[k] || !props[k] || !('value' in props[k])) return;
        const v = props[k].value;
        if (JSON.stringify(last[k]) === JSON.stringify(v)) return;
        last[k] = v;
        try { PROPS[k](v); } catch (e) { console.warn('[vigil] prop', k, e); }
      });
      localStorage.setItem(LAST_KEY, JSON.stringify(last));
      if (V.panel) V.panel.refresh();
    };
    // widgets são montados de forma assíncrona (esperam as fontes)
    if (V.widgets && V.widgets.entries().length && document.querySelector('#widgets .widget')) run();
    else setTimeout(run, 1800);
  }

  window.wallpaperPropertyListener = {
    applyUserProperties: applyProps,
    applyGeneralProperties(p) { if (p && p.fps) V.hostFps = p.fps; },
    setPaused(paused) { V.emit('paused', !!paused); },
  };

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

  /* ---------------- detecção ---------------- */
  if (window.wallpaperRegisterAudioListener || window.wallpaperRegisterMediaPropertiesListener) setupWallpaperEngine();
  else window.addEventListener('load', () => {
    if (window.wallpaperRegisterAudioListener || window.wallpaperRegisterMediaPropertiesListener) setupWallpaperEngine();
  });
})();
