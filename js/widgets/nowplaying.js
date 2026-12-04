/* Widget: tocando agora */
(function () {
  'use strict';
  const V = window.Vigil;
  const h = V.h;
  const RAMP = ' .:-=+*#%@';

  /** Converte a capa em ASCII (precisa de CORS; data: URLs sempre funcionam). */
  function asciiCover(img, cols = 26, rows = 21) {
    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, cols, rows);
    const d = x.getImageData(0, 0, cols, rows).data;
    let out = '';
    for (let y = 0; y < rows; y++) {
      for (let i = 0; i < cols; i++) {
        const k = (y * cols + i) * 4;
        const l = (0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]) / 255;
        out += RAMP[Math.min(RAMP.length - 1, Math.floor(l * RAMP.length))];
      }
      out += '\n';
    }
    return out;
  }

  const SOURCE_NAME = { spotify: 'Spotify', system: 'Sistema' };

  V.widgets.define('nowplaying', {
    name: 'Tocando agora',
    description: 'Música atual com capa, progresso e controles',
    defaults: { w: 410, opts: { cover: 'tinted', progress: true, controls: true, autohide: false } },
    options: [
      { key: 'autohide', label: 'Esconder quando nada estiver tocando', type: 'toggle' },
      { key: 'cover', label: 'Capa', type: 'select', choices: [['tinted', 'Tingida com o tema'], ['ascii', 'ASCII'], ['natural', 'Original'], ['none', 'Sem capa']] },
      { key: 'progress', label: 'Barra de progresso', type: 'toggle' },
      { key: 'controls', label: 'Controles (Spotify Premium)', type: 'toggle' },
    ],
    mount(body, o, ctx) {
      const img = h('img', { class: 'np__img', alt: '', referrerpolicy: 'no-referrer' });
      const pre = h('pre', { class: 'np__ascii' });
      const cover = h('div', { class: 'np__cover np__cover--' + o.cover }, img, pre);
      const title = h('div', { class: 'np__title' });
      const artist = h('div', { class: 'np__artist' });
      const album = h('div', { class: 'np__album' });
      const fill = h('div', { class: 'np__fill' });
      const tCur = h('span'), tDur = h('span');
      const bar = h('div', { class: 'np__progress' }, h('div', { class: 'np__track' }, fill), h('div', { class: 'np__times' }, tCur, tDur));
      const btn = (txt, act, label) => h('button', { class: 'np__btn', type: 'button', 'data-interactive': true, title: label, text: txt, onclick: () => V.media.control(act) });
      const playBtn = btn('▶', 'toggle', 'Tocar/pausar');
      const controls = h('div', { class: 'np__controls' }, btn('⏮', 'prev', 'Anterior'), playBtn, btn('⏭', 'next', 'Próxima'));
      const src = h('div', { class: 'np__src' });
      const meta = h('div', { class: 'np__meta' }, src, title, artist, album, o.progress ? bar : null, o.controls ? controls : null);
      const empty = h('div', { class: 'np__empty' },
        h('div', { class: 'np__silence', text: '— silêncio —' }),
        h('div', { class: 'muted small', text: 'Conecte o Spotify em ⚙ › Música, ou use no Wallpaper Engine / Lively.' }));
      const wrap = h('div', { class: 'np' }, o.cover !== 'none' ? cover : null, meta);
      body.append(wrap, empty);

      let lastArt = '';
      function toAscii(url) {
        const probe = new Image();
        probe.crossOrigin = 'anonymous';
        const fallback = () => cover.classList.replace('np__cover--ascii', 'np__cover--tinted');
        probe.onload = () => {
          if (url !== lastArt) return;
          try { pre.textContent = asciiCover(probe); cover.classList.replace('np__cover--tinted', 'np__cover--ascii'); }
          catch (e) { fallback(); }
        };
        probe.onerror = fallback;
        probe.src = url;
      }

      function onTrack(cur) {
        const t = cur && cur.track;
        body.classList.toggle('is-empty', !t);
        ctx.el.classList.toggle('widget--idle', !!o.autohide && !t);
        if (!t) { ctx.relayout(); return; }
        title.textContent = t.title || '';
        artist.textContent = t.artist || '';
        album.textContent = t.album || '';
        src.textContent = (SOURCE_NAME[cur.source] || cur.source) + (cur.playing ? ' · tocando' : ' · pausado');
        if (t.art !== lastArt) {
          lastArt = t.art;
          pre.textContent = '';
          if (t.art) img.src = t.art; else img.removeAttribute('src');
          if (t.art && o.cover === 'ascii') toAscii(t.art);
          cover.classList.toggle('no-art', !t.art);
        }
        controls.hidden = !V.media.canControl();
        ctx.relayout();
      }

      function onState(cur) {
        if (!cur || !cur.track) return;
        if ((cur.track.art || '') !== lastArt) onTrack(cur); // capa chegou depois (Wallpaper Engine)
        playBtn.textContent = cur.playing ? '❚❚' : '▶';
        src.textContent = (SOURCE_NAME[cur.source] || cur.source) + (cur.playing ? ' · tocando' : ' · pausado');
        body.classList.toggle('is-paused', !cur.playing);
      }

      let acc = 0;
      function onFrame({ dt }) {
        acc += dt;
        if (acc < 0.25) return;
        acc = 0;
        const cur = V.media.current();
        if (!cur || !cur.track || !o.progress) return;
        const pos = V.media.position();
        const dur = cur.track.duration || 0;
        bar.hidden = pos == null || !dur;
        if (pos == null || !dur) return;
        fill.style.width = Math.min(100, (pos / dur) * 100) + '%';
        tCur.textContent = V.fmtTime(pos);
        tDur.textContent = V.fmtTime(dur);
      }

      const offs = [V.on('media:track', onTrack), V.on('media:state', onState), V.on('frame', onFrame)];
      const cur = V.media.current();
      onTrack(cur);
      onState(cur);
      return { destroy: () => offs.forEach((f) => f()) };
    },
  });
})();
