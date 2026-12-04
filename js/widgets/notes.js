/* Widget: bloco de notas (salvo automaticamente) */
(function () {
  'use strict';
  const V = window.Vigil;

  V.widgets.define('notes', {
    name: 'Notas',
    description: 'Um pergaminho para anotações rápidas',
    defaults: { w: 300, h: 180, opts: { text: '', title: 'Grimório' } },
    options: [{ key: 'title', label: 'Título', type: 'text' }],
    mount(body, o, ctx) {
      const ta = V.h('textarea', {
        class: 'notes__area', 'data-interactive': true, spellcheck: 'false',
        placeholder: 'escreva aqui…', value: o.text || '',
      });
      const persist = V.debounce(() => ctx.setOpt('text', ta.value), 400);
      ta.addEventListener('input', persist);
      if (o.title) body.append(V.h('div', { class: 'widget__heading', text: o.title }));
      body.append(ta);
      return {};
    },
  });
})();
