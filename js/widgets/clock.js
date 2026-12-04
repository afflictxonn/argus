/* Widget: relógio + data + fase da lua */
(function () {
  'use strict';
  const V = window.Vigil;

  const MOON = [
    ['○', 'Lua Nova'], ['☽', 'Crescente'], ['◐', 'Quarto Crescente'], ['◕', 'Crescente Gibosa'],
    ['●', 'Lua Cheia'], ['◔', 'Minguante Gibosa'], ['◑', 'Quarto Minguante'], ['☾', 'Minguante'],
  ];

  V.moonPhase = (date) => {
    const syn = 29.530588853;
    const ref = Date.UTC(2000, 0, 6, 18, 14); // lua nova de referência
    let age = ((date.getTime() - ref) / 86400000) % syn;
    if (age < 0) age += syn;
    const idx = Math.floor((age / syn) * 8 + 0.5) % 8;
    const lit = Math.round(((1 - Math.cos((2 * Math.PI * age) / syn)) / 2) * 100);
    return { age, lit, glyph: MOON[idx][0], name: MOON[idx][1] };
  };

  function formatter(opts, extra) {
    try { return new Intl.DateTimeFormat('pt-BR', { ...extra, timeZone: opts.tz || undefined }); }
    catch (e) { return new Intl.DateTimeFormat('pt-BR', extra); } // fuso inválido
  }

  V.widgets.define('clock', {
    name: 'Relógio',
    description: 'Hora, data e fase da lua',
    defaults: { w: 330, opts: { seconds: false, h12: false, date: true, moon: true, font: 'gothic', tz: '', label: '' } },
    options: [
      { key: 'font', label: 'Fonte', type: 'select', choices: [['gothic', 'Gótica'], ['serif', 'Serifada'], ['mono', 'Mono']] },
      { key: 'seconds', label: 'Mostrar segundos', type: 'toggle' },
      { key: 'h12', label: 'Formato 12h', type: 'toggle' },
      { key: 'date', label: 'Mostrar data', type: 'toggle' },
      { key: 'moon', label: 'Fase da lua', type: 'toggle' },
      { key: 'tz', label: 'Fuso (ex.: Europe/London)', type: 'text', placeholder: 'local' },
      { key: 'label', label: 'Rótulo', type: 'text', placeholder: 'opcional' },
    ],
    mount(body, o) {
      const timeF = formatter(o, { hour: '2-digit', minute: '2-digit', second: o.seconds ? '2-digit' : undefined, hour12: !!o.h12 });
      const dateF = formatter(o, { weekday: 'long', day: 'numeric', month: 'long' });
      const label = o.label ? V.h('div', { class: 'clock__label', text: o.label }) : null;
      const time = V.h('div', { class: 'clock__time font-' + o.font });
      const date = V.h('div', { class: 'clock__date' });
      const moon = V.h('div', { class: 'clock__moon' });
      body.append(...[label, time, o.date && date, o.moon && moon].filter(Boolean));

      function tick() {
        const now = new Date();
        time.textContent = timeF.format(now);
        if (o.date) date.textContent = dateF.format(now);
        if (o.moon) {
          const m = V.moonPhase(now);
          moon.textContent = `${m.glyph}  ${m.name} · ${m.lit}%`;
        }
      }
      tick();
      const iv = setInterval(tick, 1000);
      return { destroy: () => clearInterval(iv) };
    },
  });
})();
