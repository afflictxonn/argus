/* Widget: tocando agora */
(function () {
  'use strict';
  const V = window.Argus;
  const h = V.h;
  const RAMP = ' .:-=+*#%@';

  /** Desenha a capa em ASCII colorido (cada caractere com a cor daquele pedaço da capa).
   *  Precisa de CORS para ler os pixels; o Spotify e data: URLs permitem. */
  function asciiCover(img, out) {
    const S = 264, cols = 36, rows = 22;       // caracteres são mais altos que largos
    const cw = S / cols, ch = S / rows;
    const src = document.createElement('canvas');
    src.width = cols; src.height = rows;
    const x = src.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, cols, rows);
    const d = x.getImageData(0, 0, cols, rows).data;
    out.width = S; out.height = S;
    const g = out.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    g.font = 'bold ' + Math.round(ch * 1.05) + 'px Consolas, "Cascadia Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let y = 0; y < rows; y++) {
      for (let i = 0; i < cols; i++) {
        const k = (y * cols + i) * 4;
        const r = d[k], gg = d[k + 1], b = d[k + 2];
        const l = (0.3 * r + 0.59 * gg + 0.11 * b) / 255;
        const ci = Math.min(RAMP.length - 1, Math.floor(Math.pow(l, 0.8) * RAMP.length));
        if (ci <= 0) continue;
        // clareia a cor para o caractere fino não sumir no preto
        const m = Math.max(r, gg, b, 1), boost = Math.min(2.2, 235 / m);
        g.fillStyle = 'rgb(' + [r, gg, b].map((v) => Math.round(Math.min(255, v * boost))).join(',') + ')';
        g.fillText(RAMP[ci], i * cw + cw / 2, y * ch + ch / 2 + 0.5);
      }
    }
  }

  const SOURCE_NAME = { spotify: 'Spotify', system: 'Sistema' };

  V.widgets.define('nowplaying', {
    name: 'Tocando agora',
    description: 'Música atual com capa, progresso e controles',
    defaults: { w: 410, opts: { cover: 'tinted', progress: true, controls: true, lyricsBtn: true, autohide: false } },
    options: [
      { key: 'autohide', label: 'Esconder quando nada estiver tocando', type: 'toggle' },
      { key: 'cover', label: 'Capa', type: 'select', choices: [['tinted', 'Tingida com o tema'], ['ascii', 'ASCII'], ['natural', 'Original'], ['none', 'Sem capa']] },
      { key: 'progress', label: 'Barra de progresso', type: 'toggle' },
      { key: 'controls', label: 'Controles (Spotify Premium)', type: 'toggle' },
      { key: 'lyricsBtn', label: 'Botão de letra em tela cheia', type: 'toggle' },
    ],
    mount(body, o, ctx) {
      const img = h('img', { class: 'np__img', alt: '', referrerpolicy: 'no-referrer' });
      const asc = h('canvas', { class: 'np__ascii' });
      const cover = h('div', { class: 'np__cover np__cover--' + o.cover }, img, asc);
      const title = h('div', { class: 'np__title' });
      const artist = h('div', { class: 'np__artist' });
      const album = h('div', { class: 'np__album' });
      const fill = h('div', { class: 'np__fill' });
      const tCur = h('span'), tDur = h('span');
      const track = h('div', { class: 'np__track' }, fill, h('div', { class: 'np__knob' }));
      const hit = h('div', { class: 'np__hit', 'data-interactive': true, title: 'Clique ou arraste para mudar o tempo' }, track);
      const bar = h('div', { class: 'np__progress' }, hit, h('div', { class: 'np__times' }, tCur, tDur));
      let dragging = false;
      const fracAt = (ev) => { const r = track.getBoundingClientRect(); return V.clamp((ev.clientX - r.left) / r.width, 0, 1); };
      const preview = (f) => {
        const dur = (V.media.current() && V.media.current().track.duration) || 0;
        fill.style.width = f * 100 + '%';
        track.style.setProperty('--np-pos', f * 100 + '%');
        tCur.textContent = V.fmtTime(f * dur);
      };
      hit.addEventListener('pointerdown', (e) => {
        if (!V.media.canSeek()) return;
        e.preventDefault();
        e.stopPropagation();
        hit.setPointerCapture(e.pointerId);
        dragging = true;
        bar.classList.add('seeking');
        preview(fracAt(e));
      });
      hit.addEventListener('pointermove', (e) => { if (dragging) preview(fracAt(e)); });
      const release = (e) => {
        if (!dragging) return;
        dragging = false;
        bar.classList.remove('seeking');
        const cur = V.media.current();
        if (cur && cur.track && cur.track.duration) V.media.seek(fracAt(e) * cur.track.duration);
      };
      hit.addEventListener('pointerup', release);
      hit.addEventListener('pointercancel', () => { dragging = false; bar.classList.remove('seeking'); });
      const I = V.ICONS;
      const btn = (icon, act, label, cls = '') => h('button', { class: 'np__btn ' + cls, type: 'button', 'data-interactive': true, title: label, 'aria-label': label, html: icon, onclick: () => V.media.control(act) });
      const playBtn = btn(I.play, 'toggle', 'Tocar/pausar', 'np__btn--play');
      const lyrBtn = o.lyricsBtn ? h('button', { class: 'np__btn np__btn--lyrics', type: 'button', 'data-interactive': true, title: 'Letra em tela cheia (L)', 'aria-label': 'Letra em tela cheia', html: I.lyrics + '<span>Letra</span>', onclick: () => V.lyricsFull && V.lyricsFull.toggle() }) : null;
      const controls = h('div', { class: 'np__controls' }, btn(I.prev, 'prev', 'Anterior'), playBtn, btn(I.next, 'next', 'Próxima'));
      const actions = h('div', { class: 'np__actions' }, controls, lyrBtn);
      const src = h('div', { class: 'np__src' });
      const meta = h('div', { class: 'np__meta' }, src, title, artist, album, o.progress ? bar : null, actions);
      if (!o.controls) controls.remove();
      const empty = h('div', { class: 'np__empty' },
        h('div', { class: 'np__silence', text: 'nada tocando' }),
        h('div', { class: 'muted small', text: 'Conecte o Spotify em Shift + Tab › Música, ou use no Lively.' }));
      const wrap = h('div', { class: 'np' }, o.cover !== 'none' ? cover : null, meta);
      body.append(wrap, empty);

      let lastArt = '';
      function toAscii(url) {
        const probe = new Image();
        probe.crossOrigin = 'anonymous';
        const fallback = () => cover.classList.replace('np__cover--ascii', 'np__cover--tinted');
        probe.onload = () => {
          if (url !== lastArt) return;
          try { asciiCover(probe, asc); cover.classList.replace('np__cover--tinted', 'np__cover--ascii'); }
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
          asc.width = asc.width; // limpa
          if (t.art) img.src = t.art; else img.removeAttribute('src');
          if (t.art && o.cover === 'ascii') toAscii(t.art);
          cover.classList.toggle('no-art', !t.art);
        }
        controls.hidden = !V.media.canControl();
        bar.classList.toggle('can-seek', V.media.canSeek());
        ctx.relayout();
      }

      function onState(cur) {
        if (!cur || !cur.track) return;
        if ((cur.track.art || '') !== lastArt) onTrack(cur); // capa chegou depois do título
        playBtn.innerHTML = cur.playing ? V.ICONS.pause : V.ICONS.play;
        playBtn.classList.toggle('is-playing', !!cur.playing);
        src.textContent = (SOURCE_NAME[cur.source] || cur.source) + (cur.playing ? ' · tocando' : ' · pausado');
        body.classList.toggle('is-paused', !cur.playing);
      }

      let acc = 0;
      function onFrame({ dt }) {
        acc += dt;
        if (acc < 0.25) return;
        acc = 0;
        const cur = V.media.current();
        if (!cur || !cur.track || !o.progress || dragging) return;
        bar.classList.toggle('can-seek', V.media.canSeek());
        const pos = V.media.position();
        const dur = cur.track.duration || 0;
        bar.hidden = pos == null || !dur;
        if (pos == null || !dur) return;
        fill.style.width = Math.min(100, (pos / dur) * 100) + '%';
        track.style.setProperty('--np-pos', Math.min(100, (pos / dur) * 100) + '%');
        tCur.textContent = V.fmtTime(pos);
        tDur.textContent = V.fmtTime(dur);
      }

      const offs = [V.on('media:track', onTrack), V.on('media:state', onState), V.on('frame', onFrame), V.on('media:seek', () => { acc = 1; })];
      const cur = V.media.current();
      onTrack(cur);
      onState(cur);
      return { destroy: () => offs.forEach((f) => f()) };
    },
  });
})();
