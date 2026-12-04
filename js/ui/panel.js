/* Vigil — painel de configurações (gaveta lateral com abas extensíveis)
 *
 * Outros módulos podem registrar abas:
 *   V.panel.tab('musica', 'Música', (container) => { ... }, ordem)
 */
(function () {
  'use strict';
  const V = window.Vigil;
  const h = V.h;
  const tabs = [];
  let current = 'eye';
  let focusWidget = null;

  /* ---------- controles reutilizáveis ---------- */
  const C = (V.controls = {
    row(label, control, hint) {
      return h('label', { class: 'ctl' }, h('span', { class: 'ctl__label', text: label }), control, hint ? h('small', { class: 'ctl__hint', text: hint }) : null);
    },
    select(label, value, choices, onChange) {
      const s = h('select', { onchange: (e) => onChange(e.target.value) },
        choices.map(([v, l]) => h('option', { value: v, text: l, selected: String(v) === String(value) })));
      s.value = value;
      return C.row(label, s);
    },
    range(label, value, min, max, step, onChange, fmt = (v) => v) {
      const out = h('output', { text: fmt(value) });
      const r = h('input', {
        type: 'range', min, max, step, value,
        oninput: (e) => { const v = parseFloat(e.target.value); out.textContent = fmt(v); onChange(v); },
      });
      return C.row(label, h('div', { class: 'ctl__range' }, r, out));
    },
    toggle(label, value, onChange) {
      const i = h('input', { type: 'checkbox', checked: !!value, onchange: (e) => onChange(e.target.checked) });
      return h('label', { class: 'ctl ctl--toggle' }, i, h('span', { class: 'ctl__switch' }), h('span', { class: 'ctl__label', text: label }));
    },
    text(label, value, onChange, placeholder, opts = {}) {
      const tag = opts.multiline ? 'textarea' : 'input';
      const i = h(tag, { type: opts.type || 'text', value: value || '', placeholder: placeholder || '', spellcheck: 'false', onchange: (e) => onChange(e.target.value.trim()) });
      return C.row(label, i, opts.hint);
    },
    button(label, onClick, cls = '') {
      return h('button', { class: 'btn ' + cls, type: 'button', text: label, onclick: onClick });
    },
    section(title, ...kids) {
      return h('section', { class: 'psec' }, h('h3', { class: 'psec__title', text: title }), ...kids);
    },
  });

  /* ---------- estrutura ---------- */
  const panel = document.getElementById('panel');
  const nav = h('nav', { class: 'panel__tabs' });
  const content = h('div', { class: 'panel__content' });
  panel.append(
    h('header', { class: 'panel__head' },
      h('h2', { class: 'panel__title', text: 'Vigil' }),
      h('button', { class: 'panel__close', title: 'Fechar (Esc)', text: '✕', onclick: () => api.close() })),
    nav, content);

  function render() {
    nav.innerHTML = '';
    tabs.sort((a, b) => a.order - b.order).forEach((t) => {
      nav.append(h('button', { class: 'panel__tab' + (t.id === current ? ' active' : ''), text: t.label, onclick: () => { current = t.id; render(); } }));
    });
    content.innerHTML = '';
    const t = tabs.find((x) => x.id === current) || tabs[0];
    if (t) t.render(content);
  }

  const api = (V.panel = {
    tab(id, label, renderFn, order = 50) {
      const i = tabs.findIndex((t) => t.id === id);
      const t = { id, label, render: renderFn, order };
      if (i >= 0) tabs[i] = t; else tabs.push(t);
      if (api.isOpen()) render();
    },
    open(tab) {
      if (tab) current = tab;
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('open'));
      render();
    },
    close() {
      panel.classList.remove('open');
      focusWidget = null;
      setTimeout(() => { if (!panel.classList.contains('open')) panel.hidden = true; }, 260);
    },
    toggle() { api.isOpen() ? api.close() : api.open(); },
    isOpen: () => !panel.hidden && panel.classList.contains('open'),
    refresh() { if (api.isOpen()) render(); },
  });

  /* ---------- aba: Olho ---------- */
  const E = (k) => V.settings.eye[k];
  const setE = (k) => (v) => V.set('eye.' + k, v);
  const pct = (v) => Math.round(v * 100) + '%';

  api.tab('eye', 'Olho', (c) => {
    c.append(
      C.section('Aparência',
        C.select('Tema', E('theme'), Object.entries(V.THEMES).map(([k, t]) => [k, t.name]), setE('theme')),
        C.select('Caracteres', E('charset'), Object.entries(V.CHARSETS).map(([k, t]) => [k, t.name]), setE('charset')),
        C.range('Tamanho do caractere', E('cellSize'), 6, 24, 1, setE('cellSize'), (v) => v + 'px'),
        C.range('Escala do olho', E('scale'), 0.5, 1.8, 0.05, setE('scale'), pct),
        C.toggle('Scanlines', E('scanlines'), setE('scanlines'))),
      C.section('Comportamento',
        C.select('Olhar', E('follow'), [['mouse', 'Seguir o cursor'], ['wander', 'Vaguear'], ['stare', 'Encarar você']], setE('follow')),
        C.select('Pupila', E('pupilShape'), [['auto', 'Automática (fenda ao se assustar)'], ['round', 'Redonda'], ['slit', 'Fenda']], setE('pupilShape')),
        C.range('Glitch', E('glitch'), 0, 1, 0.05, setE('glitch'), pct),
        C.range('Veias', E('veins'), 0, 1.5, 0.05, setE('veins'), pct),
        C.range('Piscadas', E('blinkRate'), 0, 3, 0.1, setE('blinkRate'), (v) => (v === 0 ? 'nunca' : v.toFixed(1) + '×')),
        C.toggle('Pupila reage ao áudio (Wallpaper Engine / Lively)', E('audioReactive'), setE('audioReactive'))),
      C.section('Desempenho',
        C.select('Limite de FPS', String(E('fpsCap')), [['0', 'Sem limite'], ['60', '60'], ['30', '30'], ['24', '24']], (v) => V.set('eye.fpsCap', parseInt(v, 10)))),
    );
  }, 10);

  /* ---------- aba: Widgets ---------- */
  function optionControl(entry, o) {
    const val = entry.opts[o.key];
    const set = (v) => V.widgets.setOpt(entry.id, o.key, v);
    switch (o.type) {
      case 'toggle': return C.toggle(o.label, val, set);
      case 'select': return C.select(o.label, val, o.choices, set);
      case 'range': return C.range(o.label, val, o.min, o.max, o.step, set, o.fmt);
      case 'textarea': return C.text(o.label, val, set, o.placeholder, { multiline: true });
      default: return C.text(o.label, val, set, o.placeholder, { hint: o.hint });
    }
  }

  api.tab('widgets', 'Widgets', (c) => {
    const editing = V.widgets.isEditing();
    c.append(
      h('div', { class: 'btnrow' },
        C.button(editing ? '✓ Concluir edição' : '✥ Mover / redimensionar', () => { V.widgets.setEditing(!editing); render(); }, editing ? 'btn--accent' : ''),
        C.button(V.settings.ui.widgetsHidden ? 'Mostrar widgets' : 'Esconder widgets', () => { V.widgets.setHidden(!V.settings.ui.widgetsHidden); render(); })),
      h('p', { class: 'muted small', text: 'No modo de edição, arraste pela barra superior e redimensione pelo canto inferior direito (duplo clique no canto = altura automática).' }));

    const list = h('div', { class: 'wlist' });
    V.widgets.entries().forEach((entry) => {
      const def = V.widgets.types[entry.type];
      if (!def) return;
      const open = focusWidget === entry.id;
      const opts = h('div', { class: 'witem__opts', hidden: !open },
        (def.options || []).map((o) => optionControl(entry, o)),
        h('div', { class: 'witem__common' }, V.widgets.commonOptions.map((o) => optionControl(entry, o))),
        C.button('Remover widget', () => { V.widgets.remove(entry.id); render(); }, 'btn--danger'));
      const item = h('div', { class: 'witem' + (open ? ' open' : ''), 'data-id': entry.id },
        h('div', { class: 'witem__head' },
          C.toggle('', entry.enabled, (on) => V.widgets.toggle(entry.id, on)),
          h('button', {
            class: 'witem__name', type: 'button',
            onclick: () => { focusWidget = open ? null : entry.id; render(); },
          }, h('strong', { text: def.name }), h('span', { class: 'muted', text: def.description || '' }), h('span', { class: 'witem__chev', text: open ? '▾' : '▸' }))),
        opts);
      list.append(item);
    });
    c.append(C.section('Seus widgets', list));

    const addSel = h('select', {}, Object.entries(V.widgets.types).map(([k, d]) => h('option', { value: k, text: d.name })));
    c.append(C.section('Adicionar',
      h('div', { class: 'btnrow' }, addSel, C.button('+ Adicionar', () => {
        const e = V.widgets.add(addSel.value);
        if (e) { focusWidget = e.id; render(); }
      }, 'btn--accent'))));

    c.append(C.section('Layout', C.button('Restaurar layout padrão', () => {
      if (confirm('Restaurar o layout padrão dos widgets? Suas posições e opções serão perdidas.')) { V.widgets.reset(); render(); }
    })));

    if (focusWidget) requestAnimationFrame(() => {
      const el = c.querySelector(`.witem[data-id="${focusWidget}"]`);
      if (el) el.scrollIntoView({ block: 'nearest' });
    });
  }, 20);

  /* ---------- aba: Sobre ---------- */
  api.tab('about', 'Sobre', (c) => {
    c.append(
      C.section('Atalhos (navegador)',
        h('table', { class: 'keys' },
          [['S', 'Abrir/fechar configurações'], ['E', 'Modo de edição dos widgets'], ['H', 'Esconder/mostrar widgets'],
            ['F', 'Tela cheia'], ['G', 'Rajada de glitch'], ['Clique', 'Assustar o olho'], ['Esc', 'Fechar painel']]
            .map(([k, d]) => h('tr', {}, h('td', {}, h('kbd', { text: k })), h('td', { text: d }))))),
      C.section('Configurações',
        h('div', { class: 'btnrow' },
          C.toggle('Mostrar botão ✠ no canto', V.settings.ui.showGear, (v) => { V.set('ui.showGear', v); applyGear(); })),
        h('div', { class: 'btnrow' },
          C.button('Exportar', () => {
            const blob = new Blob([JSON.stringify(V.settings, null, 2)], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: 'vigil-config.json' });
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }),
          C.button('Importar', () => {
            const inp = h('input', { type: 'file', accept: 'application/json' });
            inp.onchange = async () => {
              try {
                const data = JSON.parse(await inp.files[0].text());
                localStorage.setItem('vigil:settings:v1', JSON.stringify(data));
                location.reload();
              } catch (e) { V.toast('Arquivo inválido'); }
            };
            inp.click();
          }),
          C.button('Restaurar tudo', () => {
            if (confirm('Apagar todas as configurações do Vigil?')) { V.resetSettings(); location.reload(); }
          }, 'btn--danger'))),
      h('p', { class: 'muted small' }, 'Vigil — ', h('a', { href: 'https://github.com/afflictxonn/vigil', target: '_blank', rel: 'noopener', text: 'github.com/afflictxonn/vigil' })));
  }, 90);

  /* ---------- botão, teclado ---------- */
  const gear = document.getElementById('gear');
  function applyGear() { gear.hidden = !V.settings.ui.showGear; }
  gear.addEventListener('click', () => api.toggle());
  applyGear();

  V.on('panel:open', (o) => { if (o && o.focus) focusWidget = o.focus; api.open(o && o.tab); });
  V.on('key', (k) => {
    if (k === 's') api.toggle();
    else if (k === 'e') { V.widgets.setEditing(!V.widgets.isEditing()); api.refresh(); }
    else if (k === 'h') { V.widgets.setHidden(!V.settings.ui.widgetsHidden); api.refresh(); }
    else if (k === 'escape') { if (V.widgets.isEditing()) V.widgets.setEditing(false); api.close(); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (api.isOpen() && !panel.contains(e.target) && e.target !== gear && !e.target.closest('.widget')) api.close();
  });
})();
