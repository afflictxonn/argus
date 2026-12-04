/* Widget: letras ao vivo (sincronizadas com a posição da música) */
(function () {
  'use strict';
  const V = window.Vigil;
  const h = V.h;

  V.widgets.define('lyrics', {
    name: 'Letras',
    description: 'Letra sincronizada da música atual (LRCLIB)',
    defaults: { w: 540, h: 250, opts: { align: 'center', karaoke: true, plain: true, font: 'serif', autohide: true } },
    options: [
      { key: 'autohide', label: 'Esconder quando nada estiver tocando', type: 'toggle' },
      { key: 'align', label: 'Alinhamento', type: 'select', choices: [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']] },
      { key: 'font', label: 'Fonte', type: 'select', choices: [['serif', 'Serifada'], ['gothic', 'Gótica'], ['mono', 'Mono']] },
      { key: 'karaoke', label: 'Preencher a linha atual (karaokê)', type: 'toggle' },
      { key: 'plain', label: 'Mostrar letra sem sincronia quando não houver', type: 'toggle' },
    ],
    mount(body, o, ctx) {
      const list = h('div', { class: 'ly__list' });
      const box = h('div', { class: `ly ly--${o.align} ly--${o.font}` }, list);
      const status = h('div', { class: 'ly__status' });
      body.append(box, status);

      let lines = [];   // [{ t, el }]
      let mode = 'none'; // synced | plain | none
      let idx = -2;
      let reqId = 0;
      let found = null;  // letra da faixa atual

      const say = (msg) => { status.textContent = msg || ''; status.hidden = !msg; };

      async function onTrack(cur) {
        const my = ++reqId;
        found = null;
        list.innerHTML = '';
        list.style.transform = '';
        lines = []; mode = 'none'; idx = -2;
        const t = cur && cur.track;
        ctx.el.classList.toggle('widget--idle', !!o.autohide && !t);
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
        list.style.transform = '';
        lines = []; idx = -2;
        if (res.synced && res.synced.length && V.media.position() != null) {
          mode = 'synced';
          lines = res.synced.map((l) => ({ t: l.t, el: h('div', { class: 'ly__line', text: l.text }) }));
          list.append(...lines.map((l) => l.el));
          say('');
        } else if (o.plain && (res.plain || (res.synced && res.synced.length))) {
          mode = 'plain';
          const text = res.plain || res.synced.map((l) => l.text).join('\n');
          list.append(...text.split('\n').map((ln) => h('div', { class: 'ly__line ly__line--plain', text: ln || ' ' })));
          say('');
        } else {
          say('nenhuma letra encontrada');
        }
      }

      function center(el) {
        const y = box.clientHeight / 2 - (el.offsetTop + el.offsetHeight / 2);
        list.style.transform = `translateY(${Math.round(y)}px)`;
      }

      function onFrame() {
        if (mode === 'none') return;
        const pos = V.media.position();
        if (pos == null) return;
        // a posição chegou depois da letra (comum no Wallpaper Engine): sincroniza
        if (mode === 'plain' && found && found.synced && found.synced.length) { render(); return; }
        if (mode === 'plain') {
          // sem tempos: rola proporcionalmente ao progresso da faixa
          const cur = V.media.current();
          const dur = cur && cur.track && cur.track.duration;
          if (!dur) return;
          const max = Math.max(0, list.scrollHeight - box.clientHeight);
          list.style.transform = `translateY(${-Math.round(max * Math.min(1, pos / dur))}px)`;
          return;
        }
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
        if (o.karaoke && i >= 0) {
          const a = lines[i].t, b = lines[i + 1] ? lines[i + 1].t : a + 4000;
          const k = V.clamp((p - a) / Math.max(1, Math.min(b - a, 6000)), 0, 1);
          lines[i].el.style.setProperty('--p', (k * 100).toFixed(1) + '%');
        }
      }

      const offs = [V.on('media:track', onTrack), V.on('frame', onFrame)];
      onTrack(V.media.current());
      return { destroy: () => { reqId++; offs.forEach((f) => f()); } };
    },
  });
})();
