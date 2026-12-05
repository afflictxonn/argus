/* Letras ao vivo (sincronizadas com a posição da música)
 *
 * V.LyricsView(container, opts) é o componente reutilizável: busca a letra da
 * faixa atual, rola até a linha atual e preenche estilo karaokê. É usado pelo
 * widget "Letras" e pela letra em tela cheia (js/ui/lyrics-full.js).
 *   opts = { karaoke, plain, seekable, scrollable, onTrack(cur) }
 * Com `scrollable`, a roda do mouse e o arraste rolam a letra; a rolagem
 * automática pausa e volta sozinha depois de alguns segundos parada.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const h = V.h;

  V.LyricsView = function (container, opts) {
    const o = opts || {};
    const list = h('div', { class: 'ly__list' });
    const box = h('div', { class: 'ly' }, list);
    const status = h('div', { class: 'ly__status' });
    const resume = h('button', { class: 'ly__resume', type: 'button', 'data-interactive': true, hidden: true, text: '↓ Voltar à linha atual' });
    container.append(box, status, resume);

    let lines = [];    // [{ t, el }]
    let mode = 'none'; // synced | plain | none
    let idx = -2;
    let reqId = 0;
    let found = null;  // letra da faixa atual

    const say = (msg) => { status.textContent = msg || ''; status.hidden = !msg; };

    /* ---------- rolagem (automática e manual) ---------- */
    const MANUAL_MS = 5000;
    let curY = 0;          // translateY aplicado à lista
    let manual = false;    // usuário está rolando
    let manualUntil = 0;
    const setY = (y) => { curY = Math.round(y); list.style.transform = `translateY(${curY}px)`; };
    const limits = () => {
      const half = box.clientHeight / 2;
      return { max: half, min: Math.min(half, half - list.scrollHeight) };
    };
    function scrollBy(dy) {
      if (mode === 'none') return;
      if (!manual) { manual = true; box.classList.add('ly--manual'); resume.hidden = false; }
      manualUntil = performance.now() + MANUAL_MS;
      const L = limits();
      setY(V.clamp(curY - dy, L.min, L.max));
    }
    function stopManual() {
      if (!manual) return;
      manual = false;
      box.classList.remove('ly--manual');
      resume.hidden = true;
      recenter();
    }
    resume.addEventListener('click', (e) => { e.stopPropagation(); stopManual(); });
    if (o.scrollable) {
      box.setAttribute('data-interactive', '');
      box.addEventListener('wheel', (e) => {
        if (mode === 'none') return;
        e.preventDefault();
        const k = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? box.clientHeight : 1;
        scrollBy(e.deltaY * k);
      }, { passive: false });
      // arrastar (mouse ou toque); um arraste não conta como clique na linha
      let drag = null;
      box.addEventListener('pointerdown', (e) => {
        if (mode === 'none' || e.button > 0) return;
        drag = { y: e.clientY, moved: false, id: e.pointerId };
      });
      box.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.abs(dy) < 6) return;
        if (!drag.moved) { drag.moved = true; try { box.setPointerCapture(drag.id); } catch (err) { /* ok */ } }
        drag.y = e.clientY;
        scrollBy(-dy);
      });
      const end = () => { if (drag && drag.moved) { box.addEventListener('click', (ev) => ev.stopPropagation(), { capture: true, once: true }); } drag = null; };
      box.addEventListener('pointerup', end);
      box.addEventListener('pointercancel', () => { drag = null; });
    }

    async function onTrack(cur) {
      const my = ++reqId;
      found = null;
      list.innerHTML = '';
      setY(0);
      manual = false; box.classList.remove('ly--manual'); resume.hidden = true;
      lines = []; mode = 'none'; idx = -2;
      const t = cur && cur.track;
      if (o.onTrack) o.onTrack(cur);
      if (!t) { say('em silêncio…'); return; }
      say('procurando a letra…');
      let res;
      try { res = await V.lyrics.get(t); }
      catch (e) { if (my === reqId) say('não foi possível buscar a letra'); return; }
      if (my !== reqId) return;

      if (res.instrumental) { say('♪ instrumental ♪'); return; }
      found = res;
      render();
    }

    function render() {
      const res = found;
      list.innerHTML = '';
      setY(0);
      lines = []; idx = -2;
      if (res.synced && res.synced.length && V.media.position() != null) {
        mode = 'synced';
        lines = res.synced.map((l) => {
          const el = h('div', { class: 'ly__line', text: l.text || '♪' });
          // clicar numa linha pula para ela (quando a fonte permite)
          if (o.seekable) {
            el.setAttribute('data-interactive', '');
            el.addEventListener('click', () => { if (V.media.canSeek()) V.media.seek(l.t - (V.settings.media.lyricsOffset || 0)); });
          }
          return { t: l.t, el };
        });
        box.classList.toggle('ly--seekable', !!o.seekable);
        list.append(...lines.map((l) => l.el));
        say('');
      } else if (o.plain !== false && (res.plain || (res.synced && res.synced.length))) {
        mode = 'plain';
        const text = res.plain || res.synced.map((l) => l.text).join('\n');
        list.append(...text.split('\n').map((ln) => h('div', { class: 'ly__line ly__line--plain', text: ln || ' ' })));
        say('');
      } else {
        say('nenhuma letra encontrada');
      }
    }

    function center(el) {
      if (manual) return;
      setY(box.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2));
    }
    function recenter() {
      if (mode === 'synced') { if (idx >= 0 && lines[idx]) center(lines[idx].el); else if (lines[0]) center(lines[0].el); }
      else if (mode === 'plain') plainScroll();
    }
    function plainScroll() {
      // sem tempos: rola proporcionalmente ao progresso da faixa
      const cur = V.media.current();
      const pos = V.media.position();
      const dur = cur && cur.track && cur.track.duration;
      if (!dur || pos == null || manual) return;
      const max = Math.max(0, list.scrollHeight - box.clientHeight);
      setY(-max * Math.min(1, pos / dur));
    }

    function onFrame() {
      if (mode === 'none') return;
      if (manual && performance.now() > manualUntil) stopManual();
      const pos = V.media.position();
      if (pos == null) return;
      // a posição chegou depois da letra: sincroniza
      if (mode === 'plain' && found && found.synced && found.synced.length) { render(); return; }
      if (mode === 'plain') { plainScroll(); return; }
      const p = pos + (V.settings.media.lyricsOffset || 0);
      let i = -1;
      // busca binária: última linha com t <= p
      let lo = 0, hi = lines.length - 1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (lines[m].t <= p) { i = m; lo = m + 1; } else hi = m - 1; }
      if (i !== idx) {
        lines.forEach((l, k) => {
          l.el.classList.toggle('active', k === i);
          l.el.classList.toggle('past', k < i);
          l.el.classList.toggle('near', Math.abs(k - i) === 1);
        });
        idx = i;
        if (i >= 0) center(lines[i].el); else if (lines[0]) center(lines[0].el);
      }
      if (o.karaoke !== false && i >= 0) {
        const a = lines[i].t, b = lines[i + 1] ? lines[i + 1].t : a + 4000;
        const k = V.clamp((p - a) / Math.max(1, Math.min(b - a, 6000)), 0, 1);
        lines[i].el.style.setProperty('--p', (k * 100).toFixed(1) + '%');
      } else if (i >= 0) lines[i].el.style.setProperty('--p', '100%');
    }

    // ao redimensionar (tela cheia, fonte maior), recentraliza
    const relayout = () => { if (!manual) recenter(); };
    const ro = window.ResizeObserver ? new ResizeObserver(relayout) : null;
    if (ro) ro.observe(box);

    const offs = [V.on('media:track', onTrack), V.on('frame', onFrame)];
    onTrack(V.media.current());
    return {
      relayout,
      destroy() { reqId++; offs.forEach((f) => f()); if (ro) ro.disconnect(); box.remove(); status.remove(); resume.remove(); },
    };
  };

  V.widgets.define('lyrics', {
    name: 'Letras',
    description: 'Letra sincronizada da música atual (LRCLIB)',
    defaults: { w: 540, h: 250, opts: { textAlign: 'center', karaoke: true, plain: true, autohide: true, seekable: true, scrollable: true, maxBtn: true } },
    options: [
      { key: 'autohide', label: 'Esconder quando nada estiver tocando', type: 'toggle' },
      { key: 'karaoke', label: 'Preencher a linha atual (karaokê)', type: 'toggle' },
      { key: 'plain', label: 'Mostrar letra sem sincronia quando não houver', type: 'toggle' },
      { key: 'seekable', label: 'Clicar numa linha pula para ela', type: 'toggle' },
      { key: 'scrollable', label: 'Rolar a letra com a roda do mouse', type: 'toggle' },
      { key: 'maxBtn', label: 'Botão de tela cheia', type: 'toggle' },
    ],
    mount(body, o, ctx) {
      const view = V.LyricsView(body, {
        karaoke: o.karaoke, plain: o.plain, seekable: o.seekable, scrollable: o.scrollable,
        onTrack: (cur) => ctx.el.classList.toggle('widget--idle', !!o.autohide && !(cur && cur.track)),
      });
      if (o.maxBtn) {
        body.append(h('button', {
          class: 'ly__max', type: 'button', 'data-interactive': true, title: 'Letra em tela cheia (L)', 'aria-label': 'Letra em tela cheia',
          html: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 2h4v4M6 14H2v-4M14 2l-5 5M2 14l5-5"/></svg>',
          onclick: () => V.lyricsFull && V.lyricsFull.open(),
        }));
      }
      return { destroy: () => view.destroy() };
    },
  });
})();
