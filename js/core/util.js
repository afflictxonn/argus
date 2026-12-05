/* Argus — utilitários, DOM helper e barramento de eventos */
(function () {
  'use strict';
  const V = (window.Argus = window.Argus || {});

  // o projeto se chamava "Vigil": copia as chaves antigas do localStorage uma vez
  try {
    const OLD = 'vig' + 'il:';
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(OLD) === 0) {
        const nk = 'argus:' + k.slice(OLD.length);
        if (localStorage.getItem(nk) == null) localStorage.setItem(nk, localStorage.getItem(k));
      }
    }
  } catch (e) { /* modo privado / sem storage */ }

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
      try { fn(data); } catch (e) { console.error('[argus]', ev, e); }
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

  /* ---------- ícones (SVG, herdam a cor do texto) ---------- */
  const svg = (body, vb = '0 0 24 24') => '<svg viewBox="' + vb + '" width="1em" height="1em" aria-hidden="true" focusable="false">' + body + '</svg>';
  V.ICONS = {
    play: svg('<path fill="currentColor" d="M8 5.6v12.8c0 .8.9 1.3 1.6.8l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.3C8.9 4.3 8 4.8 8 5.6z"/>'),
    pause: svg('<rect fill="currentColor" x="6.5" y="5" width="4" height="14" rx="1.3"/><rect fill="currentColor" x="13.5" y="5" width="4" height="14" rx="1.3"/>'),
    prev: svg('<rect fill="currentColor" x="4.5" y="5" width="2.6" height="14" rx="1.1"/><path fill="currentColor" d="M19.5 6.2v11.6c0 .8-.9 1.3-1.6.8l-9-5.8c-.6-.4-.6-1.3 0-1.7l9-5.8c.7-.4 1.6.1 1.6.9z"/>'),
    next: svg('<rect fill="currentColor" x="16.9" y="5" width="2.6" height="14" rx="1.1"/><path fill="currentColor" d="M4.5 6.2v11.6c0 .8.9 1.3 1.6.8l9-5.8c.6-.4.6-1.3 0-1.7l-9-5.8c-.7-.4-1.6.1-1.6.9z"/>'),
    lyrics: svg('<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h11M4 11h8M4 16h5"/><path d="M17 17.5V8.5l4-1.2"/></g><circle fill="currentColor" cx="15.2" cy="17.6" r="2.3"/>'),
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
