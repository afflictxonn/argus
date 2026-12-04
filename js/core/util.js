/* Vigil — utilitários, DOM helper e barramento de eventos */
(function () {
  'use strict';
  const V = (window.Vigil = window.Vigil || {});

  V.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  V.lerp = (a, b, t) => a + (b - a) * t;
  V.rand = (a, b) => a + Math.random() * (b - a);
  /** Aproximação exponencial independente de framerate. */
  V.damp = (cur, target, lambda, dt) => V.lerp(cur, target, 1 - Math.exp(-lambda * dt));
  V.seed = Math.random() * 97.0;

  V.debounce = (fn, ms) => {
    let t = 0;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  };

  /* ---------- barramento de eventos ---------- */
  const handlers = {};
  V.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); return () => V.off(ev, fn); };
  V.off = (ev, fn) => {
    const l = handlers[ev];
    if (!l) return;
    const i = l.indexOf(fn);
    if (i >= 0) l.splice(i, 1);
  };
  V.emit = (ev, data) => {
    (handlers[ev] || []).slice().forEach((fn) => {
      try { fn(data); } catch (e) { console.error('[vigil]', ev, e); }
    });
  };

  /* ---------- helper de DOM ---------- */
  V.h = (tag, props, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return e;
  };

  V.fmtTime = (ms) => {
    if (!isFinite(ms) || ms < 0) ms = 0;
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  let toastTimer = 0;
  V.toast = (msg, ms = 2600) => {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  };
})();
