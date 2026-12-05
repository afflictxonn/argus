/* Argus — desfazer / refazer (Ctrl+Z, Ctrl+Y ou Ctrl+Shift+Z)
 *
 * Guarda fotos das configurações inteiras (olho, widgets, letra, interface…).
 * Mudanças em sequência — arrastar um slider, mover um widget — viram um passo
 * só: o passo fecha depois de um instante sem mudanças.
 */
(function () {
  'use strict';
  const V = window.Argus;
  const LIMIT = 100;
  const IDLE_MS = 600;
  const IGNORE = /^ui\.hintShown$/; // mudanças que não contam como passo

  const past = [], future = [];
  let committed = null;  // última foto estável
  let grouping = false;
  let timer = 0;
  let restoring = false;
  let armed = false;

  const snap = () => JSON.stringify(V.settings);
  const changed = () => V.emit('history:changed', { canUndo: past.length > 0, canRedo: future.length > 0 });

  function settle() {
    clearTimeout(timer);
    if (grouping) { grouping = false; committed = snap(); }
  }

  function mark(path) {
    if (!armed || restoring || (path && IGNORE.test(path))) return;
    if (!grouping) {
      if (committed === snap()) return; // nada mudou de fato
      past.push(committed);
      if (past.length > LIMIT) past.shift();
      future.length = 0;
      grouping = true;
      changed();
    }
    clearTimeout(timer);
    timer = setTimeout(settle, IDLE_MS);
  }

  function apply(json) {
    restoring = true;
    try {
      const prev = V.settings;
      const next = JSON.parse(json);
      V.settings = next;
      V.save();
      V.emit('settings', { path: '*' });
      V.emit('settings:eye', { path: '*' });
      V.emit('settings:lyricsFull', { path: '*' });
      V.emit('settings:media', { path: '*' });
      V.emit('settings:ui', { path: 'ui.cursor' });
      if (V.widgets) {
        if (JSON.stringify(prev.layout) !== JSON.stringify(next.layout)) V.widgets.load(next.layout || []);
        if (!!prev.ui.widgetsHidden !== !!next.ui.widgetsHidden) V.widgets.setHidden(next.ui.widgetsHidden);
      }
      if (V.panel) V.panel.refresh();
    } finally {
      restoring = false;
      committed = snap();
    }
  }

  const api = (V.history = {
    mark,
    canUndo: () => past.length > 0 || grouping,
    canRedo: () => future.length > 0,
    undo() {
      settle();
      if (!past.length) { V.toast('Nada para desfazer'); return; }
      future.push(snap());
      apply(past.pop());
      changed();
      V.toast('Desfeito  ·  Ctrl+Y refaz', 1400);
    },
    redo() {
      settle();
      if (!future.length) { V.toast('Nada para refazer'); return; }
      past.push(snap());
      apply(future.pop());
      changed();
      V.toast('Refeito', 1200);
    },
  });

  // só começa a gravar depois da inicialização (widgets normalizam o layout ao montar)
  const arm = () => { if (armed) return; armed = true; committed = snap(); changed(); };
  V.on('ready', () => setTimeout(arm, 2500));
  setTimeout(arm, 5000);

  window.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    // dentro de campos de texto, o desfazer é o do próprio campo
    if (e.target.closest && e.target.closest('input[type=text], input:not([type]), textarea, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); api.undo(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); api.redo(); }
  });
})();
