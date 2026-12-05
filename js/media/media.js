/* Argus — núcleo de mídia ("tocando agora")
 *
 * Fontes reportam o estado com V.media.report(fonte, estado):
 *   estado = {
 *     track: { title, artist, album, art, duration (ms), url? } | null,
 *     playing: bool,
 *     position: ms | null,      // null = fonte não informa posição
 *   }
 * Fontes: 'spotify' (Web API), 'system' (Lively).
 * Eventos: 'media:track' (mudou a música) e 'media:state' (play/pause/posição).
 */
(function () {
  'use strict';
  const V = window.Argus;
  const PRIORITY = ['system', 'spotify'];
  const states = {};
  const controllers = {};
  let active = null;
  let lastKey = null;

  const keyOf = (t) => (t ? (t.artist || '') + '\u0000' + (t.title || '') : '');

  function pick() {
    const pref = V.settings.media.source;
    const has = (s) => states[s] && states[s].track;
    let src = null;
    if (pref === 'off') src = null;
    else if (pref !== 'auto') src = has(pref) ? pref : null;
    else src = PRIORITY.find((s) => has(s) && states[s].playing) || PRIORITY.find(has) || null;
    active = src;
    const cur = media.current();
    const key = keyOf(cur && cur.track);
    if (key !== lastKey) {
      lastKey = key;
      V.emit('media:track', cur);
    }
    V.emit('media:state', cur);
  }

  const media = (V.media = {
    sources: PRIORITY,
    report(source, s) {
      states[source] = {
        track: s.track || null,
        playing: !!s.playing,
        position: typeof s.position === 'number' ? s.position : null,
        at: performance.now(),
      };
      pick();
    },
    /** Atualiza só a posição/estado de reprodução, sem trocar a faixa. */
    patch(source, s) {
      const st = states[source];
      if (!st) return;
      const pos = media.positionOf(source);
      if (typeof s.position === 'number') st.position = s.position;
      else if (st.position != null) st.position = pos;
      if (typeof s.playing === 'boolean') st.playing = s.playing;
      st.at = performance.now();
      pick();
    },
    positionOf(source) {
      const s = states[source];
      if (!s || s.position == null) return null;
      let p = s.position + (s.playing ? performance.now() - s.at : 0);
      const d = s.track && s.track.duration;
      return d ? Math.min(p, d) : p;
    },
    position: () => (active ? media.positionOf(active) : null),
    current() {
      if (!active) return null;
      const s = states[active];
      return { source: active, track: s.track, playing: s.playing, position: media.positionOf(active) };
    },
    active: () => active,
    /** Controladores de reprodução por fonte: { toggle, next, prev, seek(ms) } */
    controllers,
    control(action, arg) {
      const c = active && controllers[active];
      if (c && c[action]) return c[action](arg);
    },
    canControl: () => !!(active && controllers[active]),
    canSeek: () => !!(active && controllers[active] && controllers[active].seek && states[active].position != null),
    /** Pula para uma posição (ms). Atualiza na hora e depois pede à fonte. */
    seek(ms) {
      if (!media.canSeek()) return;
      const s = states[active];
      const d = s.track && s.track.duration;
      const pos = Math.max(0, d ? Math.min(ms, d - 500) : ms);
      media.patch(active, { position: pos });
      V.emit('media:seek', pos);
      return media.control('seek', pos);
    },
  });

  V.on('settings:media', ({ path }) => { if (path === 'media.source' || path === '*') pick(); });
})();
