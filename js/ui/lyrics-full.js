/* Argus — letra maximizada (tela cheia)
 *
 * Abre pelo botão nos widgets "Letras"/"Tocando agora", pela tecla L ou pela aba
 * Música do painel. Aparência em V.settings.lyricsFull (fundo, fonte, tamanho…).
 */
(function () {
  'use strict';
  const V = window.Argus;
  const h = V.h;
  const S = () => V.settings.lyricsFull;

  const art = h('img', { class: 'lyfull__art', alt: '', referrerpolicy: 'no-referrer' });
  const bg = h('div', { class: 'lyfull__bg' }, art);
  const cover = h('img', { class: 'lyfull__cover', alt: '', referrerpolicy: 'no-referrer' });
  const title = h('div', { class: 'lyfull__title' });
  const artist = h('div', { class: 'lyfull__artist' });
  const close = h('button', { class: 'lyfull__close', type: 'button', title: 'Fechar (L ou Esc)', 'aria-label': 'Fechar', text: '✕', onclick: () => api.close() });
  const head = h('header', { class: 'lyfull__head' }, cover, h('div', { class: 'lyfull__meta' }, title, artist));
  const body = h('div', { class: 'lyfull__body' });

  // barra de progresso clicável
  const fill = h('div', { class: 'lyfull__fill' });
  const track = h('div', { class: 'lyfull__track' }, fill);
  const hit = h('div', { class: 'lyfull__hit' }, track);
  const tCur = h('span'), tDur = h('span');
  const btn = (icon, act, label, cls = '') => h('button', { class: 'lyfull__btn ' + cls, type: 'button', title: label, 'aria-label': label, html: icon, onclick: () => V.media.control(act) });
  const playBtn = btn(V.ICONS.play, 'toggle', 'Tocar/pausar', 'lyfull__btn--play');
  const controls = h('div', { class: 'lyfull__controls' }, btn(V.ICONS.prev, 'prev', 'Anterior'), playBtn, btn(V.ICONS.next, 'next', 'Próxima'));
  const foot = h('footer', { class: 'lyfull__foot' }, h('div', { class: 'lyfull__times' }, tCur, hit, tDur), controls);

  const root = h('div', { id: 'lyfull', class: 'lyfull', hidden: true, role: 'dialog', 'aria-label': 'Letra em tela cheia' }, bg, close, head, body, foot);
  document.body.append(root);

  let view = null;
  let dragging = false;
  const fracAt = (ev) => { const r = track.getBoundingClientRect(); return V.clamp((ev.clientX - r.left) / r.width, 0, 1); };
  hit.addEventListener('pointerdown', (e) => {
    if (!V.media.canSeek()) return;
    e.preventDefault();
    hit.setPointerCapture(e.pointerId);
    dragging = true;
    fill.style.width = fracAt(e) * 100 + '%';
  });
  hit.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const f = fracAt(e);
    fill.style.width = f * 100 + '%';
    const cur = V.media.current();
    if (cur && cur.track) tCur.textContent = V.fmtTime(f * (cur.track.duration || 0));
  });
  hit.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    const cur = V.media.current();
    if (cur && cur.track && cur.track.duration) V.media.seek(fracAt(e) * cur.track.duration);
  });
  hit.addEventListener('pointercancel', () => { dragging = false; });
  // duplo clique no fundo fecha
  root.addEventListener('dblclick', (e) => { if (e.target === root || e.target === body || e.target === bg) api.close(); });

  function applyLook() {
    const s = S();
    const st = root.style;
    root.className = 'lyfull lyfull--' + s.bg + ' lyfull--' + s.align + (s.header ? '' : ' lyfull--nohead') + (s.progress ? '' : ' lyfull--noprogress');
    if (!root.hidden) root.classList.add('open');
    const m = /^#?([0-9a-f]{6})$/i.exec(s.bgColor || '');
    const n = m ? parseInt(m[1], 16) : 0;
    st.setProperty('--lf-bg', `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${s.bgAlpha})`);
    st.setProperty('--lf-alpha', s.bgAlpha);
    st.setProperty('--lf-size', s.size);
    st.setProperty('--lf-gap', s.lineGap);
    const fonts = V.FONTS || {};
    st.setProperty('--lf-font', (fonts[s.family] && fonts[s.family][1]) || 'var(--font-sans)');
  }

  function onTrack(cur) {
    const t = cur && cur.track;
    title.textContent = t ? t.title : 'Nada tocando';
    artist.textContent = t ? t.artist : '';
    if (t && t.art) { cover.src = t.art; art.src = t.art; cover.hidden = false; }
    else { cover.removeAttribute('src'); art.removeAttribute('src'); cover.hidden = true; }
    if (!t && S().autoClose && api.isOpen()) api.close();
  }
  function onState(cur) {
    playBtn.innerHTML = cur && cur.playing ? V.ICONS.pause : V.ICONS.play;
    controls.hidden = !V.media.canControl();
    root.classList.toggle('can-seek', V.media.canSeek());
  }
  let acc = 0;
  function onFrame({ dt }) {
    if (root.hidden || dragging) return;
    acc += dt;
    if (acc < 0.25) return;
    acc = 0;
    const cur = V.media.current();
    const pos = V.media.position();
    const dur = cur && cur.track && cur.track.duration;
    foot.classList.toggle('no-pos', pos == null || !dur);
    if (pos == null || !dur) return;
    fill.style.width = Math.min(100, (pos / dur) * 100) + '%';
    tCur.textContent = V.fmtTime(pos);
    tDur.textContent = V.fmtTime(dur);
  }

  function mountView() {
    if (view) view.destroy();
    const s = S();
    view = V.LyricsView(body, { karaoke: s.karaoke, plain: true, seekable: true, scrollable: true });
  }

  const api = (V.lyricsFull = {
    open() {
      if (!root.hidden) return;
      root.hidden = false;
      applyLook();
      mountView();
      const cur = V.media.current();
      onTrack(cur); onState(cur);
      acc = 1;
      requestAnimationFrame(() => root.classList.add('open'));
      document.body.classList.add('lyrics-full');
    },
    close() {
      if (root.hidden) return;
      root.classList.remove('open');
      document.body.classList.remove('lyrics-full');
      setTimeout(() => {
        if (root.classList.contains('open')) return;
        root.hidden = true;
        if (view) { view.destroy(); view = null; }
      }, 350);
    },
    toggle() { api.isOpen() ? api.close() : api.open(); },
    isOpen: () => !root.hidden && root.classList.contains('open'),
  });

  V.on('media:track', onTrack);
  V.on('media:state', onState);
  V.on('media:seek', () => { acc = 1; });
  V.on('frame', onFrame);
  V.on('settings:lyricsFull', ({ path }) => {
    if (root.hidden) return;
    applyLook();
    if (path === '*' || path === 'lyricsFull.karaoke') mountView();
    else if (view) requestAnimationFrame(() => view.relayout());
  });
  V.on('key', (k) => {
    if (k === 'l') api.toggle();
    else if (k === 'escape') api.close();
  });
})();
