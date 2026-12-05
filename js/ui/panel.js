/* Argus — painel de configurações (abre e fecha só com Shift + Tab)
 *
 * Outros módulos podem registrar abas:
 *   V.panel.tab('musica', 'Música', (container) => { ... }, ordem)
 */
(function () {
  'use strict';
  const V = window.Argus;
  const h = V.h;
  const tabs = [];
  let current = 'eye';
  let focusWidget = null;
  let widgetTab = 'content';

  /* ---------- controles reutilizáveis ---------- */
  const C = (V.controls = {
    row(label, control, hint) {
      return h('label', { class: 'ctl' }, h('span', { class: 'ctl__label', text: label }), control, hint ? h('small', { class: 'ctl__hint', text: hint }) : null);
    },
    /** Escolhas: [valor, rótulo, fonte CSS opcional (prévia), dica opcional]. */
    select(label, value, choices, onChange) {
      return h('div', { class: 'ctl' }, h('span', { class: 'ctl__label', text: label }), C.dropdown(value, choices, onChange));
    },
    dropdown(value, choices, onChange) {
      let cur = String(value);
      const find = (v) => choices.find((c) => String(c[0]) === String(v)) || choices[0] || ['', ''];
      const text = h('span', { class: 'dd__text' });
      const btn = h('button', { type: 'button', class: 'dd', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' }, text,
        h('span', { class: 'dd__chev', html: '<svg viewBox="0 0 12 12" width="12" height="12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' }));
      const paint = () => {
        const c = find(cur);
        text.textContent = c[1];
        text.style.fontFamily = c[2] || '';
      };
      paint();
      btn.addEventListener('click', (e) => { e.preventDefault(); if (openDD && openDD.btn === btn) closeDropdown(); else openDropdown(btn, choices, () => cur, (v) => { cur = String(v); paint(); onChange(v); }); });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!openDD) btn.click();
        }
      });
      btn.getValue = () => cur;
      return btn;
    },
    range(label, value, min, max, step, onChange, fmt = (v) => v) {
      const out = h('output', { text: fmt(value) });
      const fill = (r) => r.style.setProperty('--fill', ((r.value - min) / (max - min)) * 100 + '%');
      const r = h('input', {
        type: 'range', min, max, step, value,
        oninput: (e) => { const v = parseFloat(e.target.value); out.textContent = fmt(v); fill(e.target); onChange(v); },
      });
      fill(r);
      return h('label', { class: 'ctl' },
        h('span', { class: 'ctl__top' }, h('span', { class: 'ctl__label', text: label }), out),
        h('div', { class: 'ctl__range' }, r));
    },
    toggle(label, value, onChange) {
      const i = h('input', { type: 'checkbox', checked: !!value, onchange: (e) => onChange(e.target.checked) });
      return h('label', { class: 'ctl ctl--toggle' }, h('span', { class: 'ctl__label', text: label }), i, h('span', { class: 'ctl__switch' }));
    },
    text(label, value, onChange, placeholder, opts = {}) {
      const tag = opts.multiline ? 'textarea' : 'input';
      const i = h(tag, { type: opts.type || 'text', value: value || '', placeholder: placeholder || '', spellcheck: 'false', onchange: (e) => onChange(e.target.value.trim()) });
      return C.row(label, i, opts.hint);
    },
    /** Cor: '' = segue o tema (fallback é uma variável CSS ou um hex). */
    color(label, value, fallback, onChange) {
      const themed = () => {
        if (!fallback || fallback[0] === '#') return fallback || '#000000';
        return getComputedStyle(document.documentElement).getPropertyValue(fallback).trim() || '#ffffff';
      };
      let cur = value || '';
      const dot = h('span', { class: 'cbtn__dot' });
      const code = h('span', { class: 'cbtn__code' });
      const btn = h('button', { type: 'button', class: 'cbtn', 'aria-haspopup': 'dialog' }, dot, code,
        h('span', { class: 'dd__chev', html: '<svg viewBox="0 0 12 12" width="12" height="12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' }));
      const paint = () => {
        dot.style.background = cur || themed();
        code.textContent = cur ? cur.toUpperCase() : 'Tema';
        btn.classList.toggle('is-theme', !cur);
      };
      paint();
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (openDD && openDD.btn === btn) { closeDropdown(); return; }
        openColorPicker(btn, cur, themed, (hex) => { cur = hex; paint(); onChange(hex); });
      });
      return h('div', { class: 'ctl ctl--color' }, h('span', { class: 'ctl__label', text: label }), btn);
    },
    /** Grade de escolhas com amostra de cor (temas). */
    swatches(label, value, items, onChange) {
      const wrap = h('div', { class: 'swatches' });
      items.forEach((it) => {
        const b = h('button', {
          type: 'button', class: 'swatches__item' + (it.value === value ? ' on' : ''), title: it.name,
          style: `--sw-a:${it.a};--sw-b:${it.b}`,
          onclick: () => { wrap.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onChange(it.value); },
        }, h('span', { class: 'swatches__dot' }), h('span', { class: 'swatches__name', text: it.name }));
        wrap.append(b);
      });
      return h('div', { class: 'ctl' }, h('span', { class: 'ctl__label', text: label }), wrap);
    },
    /** Grupo de botões exclusivos (segmentado). */
    segmented(label, value, choices, onChange) {
      const wrap = h('div', { class: 'seg' });
      choices.forEach(([v, l]) => {
        const b = h('button', {
          type: 'button', class: 'seg__btn' + (String(v) === String(value) ? ' on' : ''), text: l,
          onclick: () => { wrap.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onChange(v); },
        });
        wrap.append(b);
      });
      return label ? h('div', { class: 'ctl' }, h('span', { class: 'ctl__label', text: label }), wrap) : wrap;
    },
    /** Blocos com miniatura: items = [{ value, label, cls }]. */
    tiles(label, value, items, onChange) {
      const wrap = h('div', { class: 'tiles' });
      items.forEach((it) => {
        const b = h('button', {
          type: 'button', class: 'tile' + (String(it.value) === String(value) ? ' on' : ''),
          onclick: () => { wrap.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onChange(it.value); },
        }, h('span', { class: 'tile__pv ' + (it.cls || '') }, h('i'), h('i'), h('i')), h('span', { class: 'tile__label', text: it.label }));
        wrap.append(b);
      });
      return h('div', { class: 'ctl' }, label ? h('span', { class: 'ctl__label', text: label }) : null, wrap);
    },
    button(label, onClick, cls = '') {
      return h('button', { class: 'btn ' + cls, type: 'button', text: label, onclick: onClick });
    },
    section(title, ...kids) {
      return h('section', { class: 'psec' }, title ? h('h3', { class: 'psec__title', text: title }) : null, h('div', { class: 'psec__body' }, ...kids));
    },
  });

  /* ---------- dropdown (lista flutuante, no lugar do <select> nativo) ---------- */
  let openDD = null;
  const CHECK = '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function openDropdown(btn, choices, getValue, pick) {
    closeDropdown();
    const list = h('div', { class: 'dd__menu', role: 'listbox', tabindex: '-1' });
    let active = Math.max(0, choices.findIndex((c) => String(c[0]) === String(getValue())));
    const items = choices.map((c, i) => {
      const sel = String(c[0]) === String(getValue());
      const it = h('div', { class: 'dd__opt' + (sel ? ' sel' : ''), role: 'option', 'aria-selected': sel ? 'true' : 'false' },
        h('span', { class: 'dd__check', html: sel ? CHECK : '' }),
        h('span', { class: 'dd__label', text: c[1], style: c[2] ? 'font-family:' + c[2] : null }),
        c[3] ? h('span', { class: 'dd__hint', text: c[3] }) : null);
      it.addEventListener('pointerenter', () => setActive(i, false));
      it.addEventListener('click', () => { pick(c[0]); closeDropdown(); btn.focus({ preventScroll: true }); });
      list.append(it);
      return it;
    });
    // posiciona colado ao botão (abaixo, ou acima se não couber), em coordenadas da janela
    function place() {
      const r = btn.getBoundingClientRect();
      const below = innerHeight - r.bottom - 14, above = r.top - 14;
      const down = below >= Math.min(list.scrollHeight, 300) || below >= above;
      const maxH = Math.max(120, Math.min(300, down ? below : above));
      list.style.maxHeight = maxH + 'px';
      list.style.left = Math.round(r.left) + 'px';
      list.style.width = Math.round(r.width) + 'px';
      const h0 = Math.min(list.scrollHeight, maxH);
      list.style.top = Math.round(down ? r.bottom + 6 : r.top - h0 - 6) + 'px';
      list.classList.toggle('down', down);
      list.classList.toggle('up', !down);
    }
    function setActive(i, scroll) {
      active = (i + items.length) % items.length;
      items.forEach((el, k) => el.classList.toggle('active', k === active));
      if (scroll) {
        // rola só a lista (scrollIntoView rolaria o painel e fecharia o menu)
        const el = items[active];
        if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 5;
        else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 5;
      }
    }
    list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0, true); }
      else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1, true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); items[active].click(); }
      else if (e.key === 'Tab') { e.preventDefault(); closeDropdown(); btn.focus(); }
    });
    document.body.append(list);
    openDD = { btn, list, place };
    place();
    setActive(active, true);
    btn.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    void list.offsetHeight; // força o layout para a transição de entrada rodar
    list.classList.add('show');
    list.focus({ preventScroll: true });
  }
  function closeDropdown() {
    if (!openDD) return false;
    const { btn, list } = openDD;
    openDD = null;
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    list.remove();
    return true;
  }

  /* ---------- seletor de cor ---------- */
  const RECENT_KEY = 'argus:recentColors';
  const hex2rgb = (hx) => { const n = parseInt(hx.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(V.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hh = 0;
    if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(hh * 60 + 360) % 360, mx ? d / mx : 0, mx];
  }
  function hsv2rgb(hh, ss, vv) {
    const c = vv * ss, x = c * (1 - Math.abs(((hh / 60) % 2) - 1)), m = vv - c;
    const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  const normHex = (v) => {
    let t = String(v || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(t)) t = t.split('').map((ch) => ch + ch).join('');
    return /^[0-9a-f]{6}$/i.test(t) ? '#' + t.toLowerCase() : null;
  };
  const recent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(normHex); } catch (e) { return []; } };
  function pushRecent(hx) {
    const list = [hx, ...recent().filter((c) => c !== hx)].slice(0, 8);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch (e) { /* ok */ }
  }

  function openColorPicker(btn, value, themed, pick) {
    closeDropdown();
    const start = normHex(value) || normHex(themed()) || '#ffffff';
    let [H, S, Vv] = rgb2hsv(...hex2rgb(start));
    let isTheme = !value;
    const hexNow = () => rgb2hex(...hsv2rgb(H, S, Vv));

    const svThumb = h('i', { class: 'cp__thumb' });
    const sv = h('div', { class: 'cp__sv' }, svThumb);
    const hueThumb = h('i', { class: 'cp__thumb cp__thumb--hue' });
    const hue = h('div', { class: 'cp__hue' }, hueThumb);
    const prev = h('span', { class: 'cp__prev' });
    const input = h('input', { type: 'text', class: 'cp__hex', spellcheck: 'false', maxlength: '7', 'aria-label': 'Cor em hexadecimal' });
    const eyed = window.EyeDropper ? h('button', { type: 'button', class: 'cp__eyed', title: 'Pegar uma cor da tela', html: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>' }) : null;
    const themeBtn = h('button', { type: 'button', class: 'chip cp__theme' + (isTheme ? ' chip--on' : ''), text: 'Usar a cor do tema' });

    const sw = (hx, title) => h('button', { type: 'button', class: 'cp__sw', title: title || hx.toUpperCase(), style: 'background:' + hx, onclick: () => { setHex(hx, true); commit(); } });
    const hexOf = (c) => rgb2hex(...c.map((v) => v * 255));
    const themeColors = Object.values(V.THEMES).map((t) => [hexOf(t.accent), t.name]);
    const neutrals = ['#000000', '#1a1a1a', '#4d4d4d', '#8c8c8c', '#d0d0d0', '#ffffff'];
    const rec = recent();

    const pop = h('div', { class: 'dd__menu cp', role: 'dialog', 'aria-label': 'Escolher cor', tabindex: '-1' },
      sv, hue,
      h('div', { class: 'cp__row' }, prev, h('span', { class: 'cp__hash', text: '#' }), input, eyed),
      h('div', { class: 'cp__group' }, h('span', { class: 'cp__title', text: 'Temas' }), h('div', { class: 'cp__grid' }, themeColors.map(([hx, n]) => sw(hx, n)), neutrals.map((hx) => sw(hx)))),
      rec.length ? h('div', { class: 'cp__group' }, h('span', { class: 'cp__title', text: 'Recentes' }), h('div', { class: 'cp__grid' }, rec.map((hx) => sw(hx)))) : null,
      themeBtn);

    function paint(fromInput) {
      const hx = hexNow();
      sv.style.setProperty('--cp-hue', 'hsl(' + H + ', 100%, 50%)');
      svThumb.style.left = S * 100 + '%';
      svThumb.style.top = (1 - Vv) * 100 + '%';
      svThumb.style.background = hx;
      hueThumb.style.left = (H / 360) * 100 + '%';
      hueThumb.style.background = 'hsl(' + H + ', 100%, 50%)';
      prev.style.background = hx;
      if (!fromInput) input.value = hx.slice(1).toUpperCase();
      themeBtn.classList.toggle('chip--on', isTheme);
    }
    function setHex(hx, emit) {
      [H, S, Vv] = rgb2hsv(...hex2rgb(hx));
      isTheme = false;
      paint();
      if (emit) pick(hexNow());
    }
    const emitNow = () => { isTheme = false; paint(); pick(hexNow()); };
    const commit = () => { if (!isTheme) pushRecent(hexNow()); };

    function drag(el, onMove) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const move = (ev) => { const r = el.getBoundingClientRect(); onMove(V.clamp((ev.clientX - r.left) / r.width, 0, 1), V.clamp((ev.clientY - r.top) / r.height, 0, 1)); emitNow(); };
        const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); commit(); };
        move(e);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
      });
    }
    drag(sv, (x, y) => { S = x; Vv = 1 - y; });
    drag(hue, (x) => { H = Math.min(359.9, x * 360); });
    input.addEventListener('input', () => { const hx = normHex(input.value); if (hx) { [H, S, Vv] = rgb2hsv(...hex2rgb(hx)); isTheme = false; paint(true); pick(hexNow()); } });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commit(); closeDropdown(); btn.focus(); } });
    input.addEventListener('blur', () => { paint(); commit(); });
    if (eyed) eyed.addEventListener('click', async () => {
      try { const r = await new window.EyeDropper().open(); setHex(normHex(r.sRGBHex) || hexNow(), true); commit(); } catch (e) { /* cancelado */ }
    });
    themeBtn.addEventListener('click', () => {
      isTheme = true;
      [H, S, Vv] = rgb2hsv(...hex2rgb(normHex(themed()) || '#ffffff'));
      paint();
      pick('');
    });
    // teclado na área: setas ajustam saturação/brilho
    sv.tabIndex = 0;
    sv.addEventListener('keydown', (e) => {
      const st = e.shiftKey ? 0.1 : 0.02;
      if (e.key === 'ArrowLeft') S = Math.max(0, S - st); else if (e.key === 'ArrowRight') S = Math.min(1, S + st);
      else if (e.key === 'ArrowUp') Vv = Math.min(1, Vv + st); else if (e.key === 'ArrowDown') Vv = Math.max(0, Vv - st);
      else return;
      e.preventDefault(); emitNow();
    });

    function place() {
      const r = btn.getBoundingClientRect();
      const w = 252;
      pop.style.width = w + 'px';
      pop.style.left = Math.round(V.clamp(r.right - w, 8, innerWidth - w - 8)) + 'px';
      const hgt = pop.offsetHeight || 340;
      const down = innerHeight - r.bottom - 12 >= hgt || r.top < hgt;
      pop.style.top = Math.round(down ? Math.min(r.bottom + 6, innerHeight - hgt - 8) : r.top - hgt - 6) + 'px';
      pop.classList.toggle('up', !down);
    }
    document.body.append(pop);
    paint();
    openDD = { btn, list: pop, place };
    place();
    btn.classList.add('open');
    pop.focus({ preventScroll: true });
  }

  /* ---------- estrutura ---------- */
  const panel = document.getElementById('panel');
  const nav = h('nav', { class: 'panel__tabs' });
  let histUndo, histRedo;
  const content = h('div', { class: 'panel__content' });
  panel.tabIndex = -1;
  panel.append(
    h('header', { class: 'panel__head' },
      h('div', { class: 'panel__brand' },
        h('h2', { class: 'panel__title', text: 'Argus' }),
        h('span', { class: 'panel__sub' }, h('kbd', { text: 'Shift' }), ' + ', h('kbd', { text: 'Tab' }), ' para fechar')),
      h('div', { class: 'panel__hist' },
        histUndo = h('button', { class: 'panel__histbtn', type: 'button', title: 'Desfazer (Ctrl+Z)', 'aria-label': 'Desfazer', html: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>', onclick: () => V.history.undo() }),
        histRedo = h('button', { class: 'panel__histbtn', type: 'button', title: 'Refazer (Ctrl+Y)', 'aria-label': 'Refazer', html: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>', onclick: () => V.history.redo() })),
      h('button', { class: 'panel__close', type: 'button', title: 'Fechar (Esc)', 'aria-label': 'Fechar', text: '✕', onclick: () => api.close() })),
    nav, content);

  function render() {
    closeDropdown();
    const scroll = content.scrollTop;
    nav.innerHTML = '';
    tabs.sort((a, b) => a.order - b.order).forEach((t) => {
      nav.append(h('button', {
        type: 'button', class: 'panel__tab' + (t.id === current ? ' active' : ''),
        onclick: () => { if (current !== t.id) { current = t.id; content.scrollTop = 0; render(); } },
      }, t.icon ? h('span', { class: 'panel__icon', text: t.icon }) : null, h('span', { text: t.label })));
    });
    content.innerHTML = '';
    const t = tabs.find((x) => x.id === current) || tabs[0];
    if (t) t.render(content);
    content.scrollTop = scroll;
  }

  const ICONS = { eye: '◉', music: '♪', widgets: '▦', presets: '✦', about: '⌘' };
  const api = (V.panel = {
    tab(id, label, renderFn, order = 50) {
      const i = tabs.findIndex((t) => t.id === id);
      const t = { id, label, render: renderFn, order, icon: ICONS[id] };
      if (i >= 0) tabs[i] = t; else tabs.push(t);
      if (api.isOpen()) render();
    },
    open(tab) {
      if (tab) current = tab;
      panel.hidden = false;
      requestAnimationFrame(() => { panel.classList.add('open'); panel.focus({ preventScroll: true }); });
      render();
    },
    close() {
      closeDropdown();
      panel.classList.remove('open');
      if (panel.contains(document.activeElement)) document.activeElement.blur();
      setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 320);
    },
    toggle() { api.isOpen() ? api.close() : api.open(); },
    isOpen: () => !panel.hidden && panel.classList.contains('open'),
    refresh() { if (api.isOpen()) render(); },
  });

  /* ---------- aba: Olho ---------- */
  const E = (k) => V.settings.eye[k];
  const setE = (k) => (v) => V.set('eye.' + k, v);
  const pct = (v) => Math.round(v * 100) + '%';
  const hex = (c) => '#' + c.map((v) => Math.round(V.clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');

  /* miniatura em ASCII de cada design, nas cores do tema atual */
  const previewCache = {};
  function eyePreview(style) {
    const t = V.theme();
    const key = style + JSON.stringify(t.accent) + JSON.stringify(t.base) + JSON.stringify(t.bg);
    if (previewCache[key]) return previewCache[key].cloneNode ? cloneCanvas(previewCache[key]) : previewCache[key];
    const beast = style === 'beast', ghoul = style === 'ghoul';
    // 1) desenha o olho num canvas pequeno
    const W = 192, H = 64, src = document.createElement('canvas');
    src.width = W; src.height = H;
    const g = src.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, top = beast || ghoul ? -26 : -18;
    const almond = () => { g.beginPath(); g.moveTo(6, cy); g.quadraticCurveTo(cx, top, W - 6, cy); g.quadraticCurveTo(cx, H - top, 6, cy); g.closePath(); };
    g.save(); almond(); g.clip();
    if (ghoul) return ghoulPreview(g, W, H, cx, cy, almond, t, key);
    const scl = g.createRadialGradient(cx - 14, cy - 8, 4, cx, cy, W / 2);
    scl.addColorStop(0, '#f2f2f2'); scl.addColorStop(0.55, beast ? '#c8c8c8' : '#d6d6d6'); scl.addColorStop(1, beast ? '#702020' : '#555');
    g.fillStyle = scl; g.fillRect(0, 0, W, H);
    if (beast) { // esclera injetada
      g.strokeStyle = 'rgba(220,20,20,.9)'; g.lineWidth = 1.4;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, r0 = 28 + (i % 3) * 3;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.8);
        g.quadraticCurveTo(cx + Math.cos(a + 0.3) * 55, cy + Math.sin(a + 0.3) * 30, cx + Math.cos(a) * 80, cy + Math.sin(a) * 40); g.stroke();
      }
    }
    const R = beast ? 27 : 20;
    if (beast && g.createConicGradient) {
      const con = g.createConicGradient(0, cx, cy);
      for (let i = 0; i <= 12; i++) con.addColorStop(i / 12, i % 2 ? '#d8d8d8' : '#e01818');
      g.fillStyle = con;
    } else {
      const ir = g.createRadialGradient(cx, cy, 2, cx, cy, R);
      ir.addColorStop(0, '#ff5050'); ir.addColorStop(0.75, '#d01010'); ir.addColorStop(1, '#600');
      g.fillStyle = ir;
    }
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.lineWidth = beast ? 5 : 2; g.strokeStyle = '#000'; g.stroke();
    g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, beast ? 15 : 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - (beast ? 3 : 5), cy - (beast ? 3 : 5), beast ? 2.6 : 2.2, 0, Math.PI * 2); g.fill();
    g.restore();
    g.lineWidth = beast ? 4 : 2; g.strokeStyle = beast ? '#000' : '#9a9a9a'; almond(); g.stroke();
    return asciiPreview(g, W, H, t, beast ? ' .:-=+*#%@' : ' .:-=+*#', key);
  }
  // 2) converte o desenho para ASCII colorido nas cores do tema
  function asciiPreview(g, W, H, t, ramp, key) {
    const cols = 64, rows = 18, cw = 2.6, ch = 4.8, dpr = 2;
    const data = g.getImageData(0, 0, W, H).data;
    const out = document.createElement('canvas');
    out.width = cols * cw * dpr; out.height = rows * ch * dpr;
    out.style.width = cols * cw + 'px'; out.style.height = rows * ch + 'px';
    const o = out.getContext('2d');
    o.scale(dpr, dpr);
    o.fillStyle = 'rgb(' + t.bg.map((v) => Math.round(v * 255)).join(',') + ')'; o.fillRect(0, 0, cols * cw, rows * ch);
    o.font = 'bold 5px Consolas, "Cascadia Mono", monospace'; o.textAlign = 'center'; o.textBaseline = 'middle';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = Math.floor((x + 0.5) * W / cols), py = Math.floor((y + 0.5) * H / rows), k = (py * W + px) * 4;
      const r = data[k] / 255, gg = data[k + 1] / 255, b = data[k + 2] / 255;
      const lum = (r + gg + b) / 3, red = V.clamp((r - (gg + b) / 2) * 2, 0, 1);
      const L = Math.max(lum, red * 0.75);
      const ci = Math.min(ramp.length - 1, Math.floor(L * ramp.length));
      if (ci <= 0) continue;
      const col = t.base.map((v, i) => Math.round((v + (t.accent[i] - v) * red) * 255 * (0.45 + 0.75 * L)));
      o.fillStyle = 'rgb(' + col.map((v) => Math.min(255, v)).join(',') + ')';
      o.fillText(ramp[ci], x * cw + cw / 2, y * ch + ch / 2);
    }
    previewCache[key] = out;
    return cloneCanvas(out);
  }
  /* Ghoul (kakugan): esclera preta, íris pequena e incandescente em alvo, veias finas ramificadas */
  function ghoulPreview(g, W, H, cx, cy, almond, t, key) {
    g.fillStyle = '#050505'; g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(cx, cy, 10, cx, cy, 30);
    halo.addColorStop(0, 'rgba(200,0,0,.55)'); halo.addColorStop(1, 'rgba(200,0,0,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e01010'; g.lineWidth = 1.3;
    for (let i = 0; i < 12; i++) {
      let a = (i / 12) * Math.PI * 2 + 0.2, r = 12, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { a += ((i * 7 + k * 3) % 5 - 2) * 0.12; r += 11; x = cx + Math.cos(a) * r * 1.3; y = cy + Math.sin(a) * r * 0.75; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = '#ff2020'; g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#500'; g.beginPath(); g.arc(cx, cy, 6.5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff8080'; g.beginPath(); g.arc(cx, cy, 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx - 5, cy - 4, 1.6, 0, Math.PI * 2); g.fill();
    g.restore();
    g.lineWidth = 2.5; g.strokeStyle = '#a0a0a0'; almond(); g.stroke();
    return asciiPreview(g, W, H, t, ' .:-=+*#%@', key);
  }
  function cloneCanvas(c) {
    const n = document.createElement('canvas');
    n.width = c.width; n.height = c.height; n.style.cssText = c.style.cssText;
    n.getContext('2d').drawImage(c, 0, 0);
    return n;
  }

  api.tab('eye', 'Olho', (c) => {
    const posFmtX = (v) => (Math.abs(v) < 0.005 ? 'centro' : (v < 0 ? '← ' : '→ ') + Math.round(Math.abs(v) * 100) + '%');
    const posFmtY = (v) => (Math.abs(v) < 0.005 ? 'centro' : (v > 0 ? '↑ ' : '↓ ') + Math.round(Math.abs(v) * 100) + '%');
    const signed = (v) => (Math.abs(v) < 0.005 ? 'padrão' : (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) + '%');
    const themes = Object.entries(V.THEMES).map(([k, t]) => ({ value: k, name: t.name, a: hex(t.accent), b: hex(t.base) }));
    themes.push({ value: 'custom', name: 'Personalizado', a: E('customAccent'), b: E('customBase') });
    const custom = E('theme') === 'custom';
    const setStyle = (v) => {
      V.set('eye.style', v);
      // a Beast precisa de mais tons e células menores para os detalhes aparecerem
      if (v === 'beast' || v === 'ghoul') {
        if (E('charset') === 'minimal') V.set('eye.charset', 'classic');
        if (E('cellSize') >= 12) V.set('eye.cellSize', 9);
      }
      // a Ghoul é vermelha: num tema sem cor (Osso), passa para o Carmesim
      if (v === 'ghoul' && E('theme') === 'bone') V.set('eye.theme', 'crimson');
      render();
    };
    c.append(
      C.section('Design',
        h('div', { class: 'designs' },
          [['classic', 'Clássico', 'Limpo e minimalista'], ['beast', 'Beast', 'Detalhado e intenso'], ['ghoul', 'Ghoul', 'Olho negro, íris acesa e veias']].map(([k, n, d]) =>
            h('button', { type: 'button', class: 'designs__item' + (E('style') === k ? ' on' : ''), 'aria-pressed': E('style') === k ? 'true' : 'false', onclick: () => setStyle(k) },
              h('span', { class: 'designs__preview' }, eyePreview(k)),
              h('span', { class: 'designs__meta' },
                h('span', { class: 'designs__text' }, h('strong', { text: n }), h('small', { text: d })),
                h('span', { class: 'designs__radio' }))))),
        h('p', { class: 'hint', title: 'Ao escolher a Beast ou a Ghoul, o conjunto "Mínimo" vira "Clássico" e o caractere passa para 9px. A Ghoul troca o tema Osso pelo Carmesim. Dá para mudar tudo depois.', text: 'A Beast e a Ghoul usam caracteres menores para mostrar os detalhes.' })),
      C.section('Em volta do olho',
        C.select('Efeito', E('around'), [['none', 'Nada'], ['veins', 'Veias'], ['tentacles', 'Tentáculos'], ['cracks', 'Rachaduras'], ['flames', 'Chamas']], (v) => { V.set('eye.around', v); render(); }),
        E('around') !== 'none' ? C.range('Quantidade e alcance', E('aroundAmt'), 0.1, 1, 0.05, setE('aroundAmt'), pct) : null,
        h('p', { class: 'hint', text: 'Funciona com qualquer design. Usa a cor de destaque do tema e reage quando o olho se assusta.' })),
      C.section('Cores',
        C.swatches('Tema', E('theme'), themes, (v) => { V.set('eye.theme', v); if ((v === 'custom') !== custom) render(); }),
        custom ? C.color('Destaque', E('customAccent'), '#db0d17', (v) => V.set('eye.customAccent', v || '#db0d17')) : null,
        custom ? C.color('Base (brilhos, esclera)', E('customBase'), '#ede3de', (v) => V.set('eye.customBase', v || '#ede3de')) : null,
        custom ? C.color('Fundo', E('customBg'), '#040001', (v) => V.set('eye.customBg', v || '#040001')) : null,
        C.range('Opacidade do olho', E('opacity'), 0.05, 1, 0.05, setE('opacity'), pct),
        C.range('Brilho', E('bright'), 0.4, 1.8, 0.05, setE('bright'), pct),
        C.range('Contraste', E('contrast'), 0.5, 2, 0.05, setE('contrast'), pct),
        C.range('Vermelhidão', E('veins'), 0, 1.5, 0.05, setE('veins'), pct)),
      C.section('Caracteres',
        C.select('Conjunto', E('charset'), Object.entries(V.CHARSETS).map(([k, t]) => [k, t.name, null, Array.from(t.chars.trim()).filter((ch, i, a) => a.length <= 10 || i % Math.ceil(a.length / 10) === 0).join('')]), setE('charset')),
        C.range('Tamanho do caractere', E('cellSize'), 5, 24, 1, setE('cellSize'), (v) => v + 'px'),
        C.range('Cintilação', E('flicker'), 0, 0.12, 0.005, setE('flicker'), (v) => Math.round(v * 1000) / 10 + ''),
        C.range('Glitch', E('glitch'), 0, 1, 0.05, setE('glitch'), pct),
        C.toggle('Scanlines', E('scanlines'), setE('scanlines'))),
      C.section('Posição e tamanho',
        C.range('Tamanho do olho', E('scale'), 0.3, 1.8, 0.05, setE('scale'), pct),
        C.range('Horizontal', E('posX'), -1, 1, 0.01, setE('posX'), posFmtX),
        C.range('Vertical', E('posY'), -1, 1, 0.01, setE('posY'), posFmtY),
        C.range('Vinheta', E('vignette'), 0, 1, 0.05, setE('vignette'), pct),
        h('div', { class: 'btnrow' },
          C.button('Centralizar', () => { V.set('eye.posX', 0); V.set('eye.posY', 0); render(); }),
          C.button(V.widgets.isEditing() ? 'Concluir' : 'Arrastar na tela', () => { V.widgets.setEditing(!V.widgets.isEditing()); render(); }, V.widgets.isEditing() ? 'btn--accent' : '')),
        h('p', { class: 'hint', text: 'No modo de edição (tecla E), arraste qualquer ponto vazio da tela para mover o olho.' })),
      C.section('Anatomia',
        C.range('Tamanho da íris', E('iris'), 0.7, 1.4, 0.02, setE('iris'), pct),
        C.range('Tamanho da pupila', E('pupilSize'), -0.35, 0.35, 0.01, setE('pupilSize'), signed),
        C.range('Abertura das pálpebras', E('lid'), 0.6, 1.25, 0.01, setE('lid'), pct),
        C.segmented('Pupila', E('pupilShape'), [['auto', 'Automática'], ['round', 'Redonda'], ['slit', 'Fenda']], setE('pupilShape'))),
      C.section('Comportamento',
        C.segmented('Olhar', E('follow'), [['mouse', 'Seguir cursor'], ['wander', 'Vaguear'], ['stare', 'Encarar']], setE('follow')),
        C.range('Velocidade do olhar', E('gazeSpeed'), 0.3, 2, 0.05, setE('gazeSpeed'), pct),
        C.range('Alcance do olhar', E('gazeRange'), 0.3, 1.5, 0.05, setE('gazeRange'), pct),
        C.range('Piscadas', E('blinkRate'), 0, 3, 0.1, setE('blinkRate'), (v) => (v === 0 ? 'nunca' : v.toFixed(1) + '×')),
        C.segmented('Fica sonolento após', String(E('sleepAfter')), [['0', 'Nunca'], ['15', '15 s'], ['45', '45 s'], ['120', '2 min'], ['300', '5 min']], (v) => V.set('eye.sleepAfter', parseInt(v, 10))),
        C.toggle('Assusta ao clicar', E('clickReact'), setE('clickReact')),
        C.toggle('Pupila reage ao áudio real (Lively ou captura)', E('audioReactive'), (v) => { V.set('eye.audioReactive', v); if (!v && V.brain) V.brain.setAudio(0); })),
      C.section('Desempenho',
        C.segmented('Limite de FPS', String(E('fpsCap')), [['0', 'Livre'], ['60', '60'], ['30', '30'], ['24', '24']], (v) => V.set('eye.fpsCap', parseInt(v, 10)))),
    );
  }, 10);

  /* ---------- aba: Widgets ---------- */
  function optionControl(entry, o) {
    const val = entry.opts[o.key];
    const set = (v) => { V.widgets.setOpt(entry.id, o.key, v); if (o.refresh) render(); };
    switch (o.type) {
      case 'toggle': return C.toggle(o.label, val, set);
      case 'select': return C.select(o.label, val, o.choices, set);
      case 'range': return C.range(o.label, val, o.min, o.max, o.step, set, o.fmt);
      case 'color': return C.color(o.label, val, o.fallback, set);
      case 'textarea': return C.text(o.label, val, set, o.placeholder, { multiline: true });
      default: return C.text(o.label, val, set, o.placeholder, { hint: o.hint });
    }
  }

  const ANCHOR_GRID = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
  function anchorControl(entry) {
    const a = entry.opts.anchor;
    const set = (v) => { V.widgets.setOpt(entry.id, 'anchor', v); render(); };
    return h('div', { class: 'ctl' },
      h('span', { class: 'ctl__label', text: 'Posição na tela' }),
      h('div', { class: 'anchor' },
        h('div', { class: 'anchor__grid' }, ANCHOR_GRID.map((k) =>
          h('button', { type: 'button', class: 'anchor__cell' + (a === k ? ' on' : ''), title: k, 'aria-label': k, onclick: () => set(k) }, h('i')))),
        h('button', { type: 'button', class: 'chip' + (a === 'free' ? ' chip--on' : ''), text: 'Livre', onclick: () => set('free') })));
  }

  function styleGroup(entry, group) {
    return V.widgets.styleOptions
      .filter((o) => o.group === group && o.key !== 'anchor' && (!o.when || o.when(entry.opts)))
      .map((o) => optionControl(entry, o));
  }

  function widgetPanel(entry, def) {
    const subtabs = [['content', 'Conteúdo'], ['position', 'Posição'], ['text', 'Texto'], ['bg', 'Fundo']];
    if (!(def.options || []).length && widgetTab === 'content') widgetTab = 'position';
    const seg = h('div', { class: 'seg seg--tabs' }, subtabs
      .filter(([k]) => k !== 'content' || (def.options || []).length)
      .map(([k, l]) => h('button', { type: 'button', class: 'seg__btn' + (widgetTab === k ? ' on' : ''), text: l, onclick: () => { widgetTab = k; render(); } })));

    let body;
    if (widgetTab === 'content') body = (def.options || []).map((o) => optionControl(entry, o));
    else if (widgetTab === 'position') {
      const free = entry.opts.anchor === 'free';
      body = [anchorControl(entry),
        free ? C.range('Horizontal', entry.x, 0, 1, 0.005, (v) => V.widgets.setPos(entry.id, v, null), pct) : null,
        free ? C.range('Vertical', entry.y, 0, 1, 0.005, (v) => V.widgets.setPos(entry.id, null, v), pct) : null,
        ...styleGroup(entry, 'Posição')];
    } else if (widgetTab === 'text') body = styleGroup(entry, 'Texto');
    else body = styleGroup(entry, 'Fundo');

    return h('div', { class: 'witem__opts' }, seg, h('div', { class: 'witem__group' }, body),
      h('div', { class: 'btnrow btnrow--end' },
        widgetTab !== 'content' ? C.button('Padrão', () => { V.widgets.resetStyle(entry.id); render(); }, 'btn--ghost') : null,
        widgetTab === 'text' || widgetTab === 'bg' ? C.button('Aplicar a todos', () => { V.widgets.copyStyle(entry.id); V.toast('Estilo aplicado a todos os widgets'); }, 'btn--ghost') : null,
        C.button('Remover', () => { V.widgets.remove(entry.id); focusWidget = null; render(); }, 'btn--danger')));
  }

  api.tab('widgets', 'Widgets', (c) => {
    const editing = V.widgets.isEditing();
    c.append(
      h('div', { class: 'btnrow' },
        C.button(editing ? '✓ Concluir edição' : '✥ Mover e redimensionar', () => { V.widgets.setEditing(!editing); render(); }, editing ? 'btn--accent' : ''),
        C.button(V.settings.ui.widgetsHidden ? 'Mostrar todos' : 'Esconder todos', () => { V.widgets.setHidden(!V.settings.ui.widgetsHidden); render(); })),
      h('p', { class: 'hint', text: editing
        ? 'Arraste pela barra do widget, redimensione pelo canto (duplo clique = altura automática). Clique num widget para abrir as opções dele.'
        : 'Clique num widget da lista para personalizar posição, fonte, cores e fundo.' }));

    const list = h('div', { class: 'wlist' });
    V.widgets.entries().forEach((entry) => {
      const def = V.widgets.types[entry.type];
      if (!def) return;
      const open = focusWidget === entry.id;
      list.append(h('div', { class: 'witem' + (open ? ' open' : '') + (entry.enabled ? '' : ' off'), 'data-id': entry.id },
        h('div', { class: 'witem__head' },
          h('button', {
            class: 'witem__name', type: 'button',
            onclick: () => { focusWidget = open ? null : entry.id; render(); },
          }, h('span', { class: 'witem__chev', text: '›' }), h('span', { class: 'witem__text' }, h('strong', { text: def.name }), h('span', { class: 'muted', text: def.description || '' }))),
          C.toggle('', entry.enabled, (on) => { V.widgets.toggle(entry.id, on); render(); })),
        open ? widgetPanel(entry, def) : null));
    });
    c.append(C.section('Seus widgets', list));

    const addSel = C.dropdown(Object.keys(V.widgets.types)[0], Object.entries(V.widgets.types).map(([k, d]) => [k, d.name]), () => {});
    c.append(C.section('Adicionar',
      h('div', { class: 'btnrow' }, h('div', { class: 'grow' }, addSel), C.button('+ Adicionar', () => {
        const e = V.widgets.add(addSel.getValue());
        if (e) { focusWidget = e.id; widgetTab = 'position'; render(); }
      }, 'btn--accent'))));

    c.append(C.section('Layout', h('div', { class: 'btnrow' }, C.button('Restaurar layout padrão', () => {
      if (confirm('Restaurar o layout padrão dos widgets? Suas posições e opções serão perdidas.')) { V.widgets.reset(); render(); }
    }, 'btn--ghost'))));

    if (focusWidget) requestAnimationFrame(() => {
      const el = c.querySelector(`.witem[data-id="${focusWidget}"]`);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }, 20);

  /* ---------- aba: Estilos (predefinições) ---------- */
  api.tab('presets', 'Estilos', (c) => {
    const P = V.presets;
    const dot = (colors) => h('span', { class: 'swatches__dot', style: `--sw-a:${colors[0]};--sw-b:${colors[1]}` });
    const when = (iso) => { try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

    // salvar
    const name = h('input', { type: 'text', placeholder: 'Nome (ex.: Noite vermelha)', spellcheck: 'false' });
    let withLayout = true;
    const doSave = () => { const p = P.save(name.value, withLayout); V.toast('Salvo: ' + p.name); render(); };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
    c.append(C.section('Salvar o design atual',
      C.row('Nome', name),
      C.toggle('Incluir posições e estilos dos widgets', withLayout, (v) => { withLayout = v; }),
      h('div', { class: 'btnrow' }, C.button('Salvar predefinição', doSave, 'btn--accent')),
      h('p', { class: 'hint', text: 'Fica guardada neste navegador. Use "Arquivo" para salvar uma cópia no seu PC.' })));

    // do usuário
    const mine = P.list();
    const list = h('div', { class: 'plist' });
    if (!mine.length) list.append(h('p', { class: 'hint', text: 'Você ainda não salvou nenhuma predefinição.' }));
    mine.forEach((p) => {
      const colors = P.themeColors(V.mergeSettings(V.DEFAULTS.eye, (p.design && p.design.eye) || {}));
      list.append(h('div', { class: 'pitem' },
        h('button', { type: 'button', class: 'pitem__main', title: 'Aplicar', onclick: () => P.apply(p) },
          dot(colors),
          h('span', { class: 'pitem__text' }, h('strong', { text: p.name }),
            h('small', { text: when(p.created) + (p.design && p.design.layout ? ' · com widgets' : '') }))),
        h('div', { class: 'pitem__actions' },
          h('button', { type: 'button', class: 'iconbtn', title: 'Salvar arquivo no PC', text: '⤓', onclick: () => P.exportOne(p) }),
          h('button', { type: 'button', class: 'iconbtn', title: 'Sobrescrever com o design atual', text: '↻', onclick: () => { if (confirm(`Sobrescrever "${p.name}" com o design atual?`)) { P.update(p.id); render(); } } }),
          h('button', { type: 'button', class: 'iconbtn', title: 'Renomear', text: '✎', onclick: () => { const n = prompt('Novo nome:', p.name); if (n) { P.rename(p.id, n); render(); } } }),
          h('button', { type: 'button', class: 'iconbtn iconbtn--danger', title: 'Excluir', text: '✕', onclick: () => { if (confirm(`Excluir "${p.name}"?`)) { P.remove(p.id); render(); } } }))));
    });
    c.append(C.section('Suas predefinições', list,
      h('div', { class: 'btnrow' },
        C.button('Importar de arquivo', () => P.importFiles().then(render)),
        C.button('Salvar todas no PC', () => P.exportAll(), 'btn--ghost'))));

    // prontas
    c.append(C.section('Modelos prontos',
      h('div', { class: 'pgrid' }, P.builtins.map((p) =>
        h('button', { type: 'button', class: 'pcard', onclick: () => P.apply(p) },
          h('span', { class: 'pcard__top' }, dot(p.colors), h('strong', { text: p.name })),
          h('small', { text: p.desc })))),
      h('p', { class: 'hint', text: 'Os modelos mudam o olho e o visual dos widgets, mas mantêm as posições. Os marcados "com widgets" trocam o layout inteiro.' })));
  }, 25);

  /* ---------- aba: Sobre ---------- */
  api.tab('about', 'Sobre', (c) => {
    c.append(
      C.section('Atalhos',
        h('table', { class: 'keys' },
          [[['Shift', 'Tab'], 'Abrir/fechar configurações'], [['Ctrl', 'Z'], 'Desfazer a última mudança'], [['Ctrl', 'Y'], 'Refazer'], [['E'], 'Modo de edição (widgets e olho)'], [['H'], 'Esconder/mostrar widgets'],
            [['L'], 'Letra em tela cheia'], [['F'], 'Tela cheia'], [['G'], 'Rajada de glitch'], [['Clique'], 'Assustar o olho'], [['Esc'], 'Fechar painel / sair da edição']]
            .map(([ks, d]) => h('tr', {}, h('td', {}, ks.map((k, i) => [i ? ' + ' : null, h('kbd', { text: k })])), h('td', { text: d }))))),
      C.section('Interface',
        C.segmented('Cursor', V.settings.ui.cursor, [['crosshair', 'Mira'], ['default', 'Seta'], ['autohide', 'Some parado']], (v) => V.set('ui.cursor', v))),
      C.section('Configurações',
        h('div', { class: 'btnrow' },
          C.button('Exportar', () => {
            const blob = new Blob([JSON.stringify(V.settings, null, 2)], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: 'argus-config.json' });
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }),
          C.button('Importar', () => {
            const inp = h('input', { type: 'file', accept: 'application/json' });
            inp.onchange = async () => {
              try {
                const data = JSON.parse(await inp.files[0].text());
                localStorage.setItem('argus:settings:v1', JSON.stringify(data));
                location.reload();
              } catch (e) { V.toast('Arquivo inválido'); }
            };
            inp.click();
          }),
          C.button('Restaurar tudo', () => {
            if (confirm('Apagar todas as configurações do Argus?')) { V.resetSettings(); location.reload(); }
          }, 'btn--danger'))),
      h('p', { class: 'hint' }, 'Argus — ', h('a', { href: 'https://github.com/afflictxonn/argus', target: '_blank', rel: 'noopener', text: 'github.com/afflictxonn/argus' })));
  }, 90);

  /* ---------- teclado: Shift + Tab é o único acesso ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      api.toggle();
    } else if (e.key === 'Escape' && openDD) {
      e.preventDefault();
      e.stopPropagation();
      const b = openDD.btn;
      closeDropdown();
      b.focus({ preventScroll: true });
    } else if (e.key === 'Escape' && api.isOpen()) {
      e.preventDefault();
      api.close();
    }
  }, true);

  V.on('panel:open', (o) => { if (o && o.focus) focusWidget = o.focus; api.open(o && o.tab); });
  V.on('widgets:select', (id) => {
    if (!api.isOpen()) return;
    if (focusWidget !== id || current !== 'widgets') { focusWidget = id; current = 'widgets'; render(); }
  });
  V.on('widgets:changed', () => api.refresh());
  const histState = (st) => { histUndo.disabled = !st.canUndo; histRedo.disabled = !st.canRedo; };
  histState({ canUndo: false, canRedo: false });
  V.on('history:changed', histState);
  V.on('key', (k) => {
    if (k === 'e') { V.widgets.setEditing(!V.widgets.isEditing()); api.refresh(); }
    else if (k === 'h') { V.widgets.setHidden(!V.settings.ui.widgetsHidden); api.refresh(); }
    else if (k === 'escape' && V.widgets.isEditing()) { V.widgets.setEditing(false); api.refresh(); }
  });
  // ao rolar o painel o menu acompanha o botão; some se o botão sair da área visível
  content.addEventListener('scroll', () => {
    if (!openDD) return;
    const r = openDD.btn.getBoundingClientRect(), c = content.getBoundingClientRect();
    if (r.bottom < c.top || r.top > c.bottom) closeDropdown(); else openDD.place();
  }, { passive: true });
  window.addEventListener('resize', () => closeDropdown());
  document.addEventListener('pointerdown', (e) => {
    if (openDD && !openDD.list.contains(e.target) && !openDD.btn.contains(e.target)) closeDropdown();
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (!api.isOpen() || panel.contains(e.target) || e.target.closest('.widget') || e.target.closest('.dd__menu')) return;
    if (V.widgets.isEditing()) return; // editando: o painel fica aberto enquanto arrasta
    api.close();
  });

  // dica na primeira visita, já que não há botão visível
  if (!V.settings.ui.hintShown) {
    setTimeout(() => { V.toast('Shift + Tab abre as configurações', 5000); V.set('ui.hintShown', true); }, 2500);
  }
})();
