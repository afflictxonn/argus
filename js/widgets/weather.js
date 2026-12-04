/* Widget: clima via Open-Meteo (gratuito, sem chave de API) */
(function () {
  'use strict';
  const V = window.Vigil;

  // Códigos WMO -> [ícone, descrição]
  const WMO = {
    0: ['☼', 'Céu limpo'], 1: ['☼', 'Quase limpo'], 2: ['☁', 'Parcialmente nublado'], 3: ['☁', 'Encoberto'],
    45: ['≋', 'Névoa'], 48: ['≋', 'Névoa com geada'],
    51: ['⁂', 'Garoa fraca'], 53: ['⁂', 'Garoa'], 55: ['⁂', 'Garoa forte'], 56: ['⁂', 'Garoa congelante'], 57: ['⁂', 'Garoa congelante'],
    61: ['☂', 'Chuva fraca'], 63: ['☂', 'Chuva'], 65: ['☂', 'Chuva forte'], 66: ['☂', 'Chuva congelante'], 67: ['☂', 'Chuva congelante'],
    71: ['❄', 'Neve fraca'], 73: ['❄', 'Neve'], 75: ['❄', 'Neve forte'], 77: ['❄', 'Grãos de neve'],
    80: ['☂', 'Pancadas de chuva'], 81: ['☂', 'Pancadas fortes'], 82: ['☂', 'Pancadas violentas'],
    85: ['❄', 'Pancadas de neve'], 86: ['❄', 'Pancadas de neve'],
    95: ['ϟ', 'Tempestade'], 96: ['ϟ', 'Tempestade com granizo'], 99: ['ϟ', 'Tempestade com granizo'],
  };

  async function geocode(city) {
    const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=pt&name=' + encodeURIComponent(city));
    if (!r.ok) throw new Error('geocoding ' + r.status);
    const j = await r.json();
    if (!j.results || !j.results.length) throw new Error('Cidade não encontrada');
    const g = j.results[0];
    return { q: city, lat: g.latitude, lon: g.longitude, name: g.name, admin: g.admin1 || g.country || '' };
  }

  V.widgets.define('weather', {
    name: 'Clima',
    description: 'Tempo atual e máx./mín. do dia (Open-Meteo)',
    defaults: { w: 280, opts: { city: '', unit: 'c', geo: null } },
    options: [
      { key: 'city', label: 'Cidade', type: 'text', placeholder: 'ex.: São Paulo' },
      { key: 'unit', label: 'Unidade', type: 'select', choices: [['c', '°C'], ['f', '°F']] },
    ],
    mount(body, o, ctx) {
      body.append(V.h('div', { class: 'muted', text: o.city ? 'Consultando os céus…' : 'Defina sua cidade nas configurações (⚙).' }));
      if (!o.city) return {};
      let dead = false;

      async function load() {
        try {
          let geo = o.geo;
          if (!geo || geo.q !== o.city) { geo = await geocode(o.city); ctx.setOpt('geo', geo); }
          const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + geo.lat + '&longitude=' + geo.lon +
            '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
            '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1' +
            (o.unit === 'f' ? '&temperature_unit=fahrenheit' : '');
          const r = await fetch(u);
          if (!r.ok) throw new Error('forecast ' + r.status);
          const j = await r.json();
          if (dead) return;
          const c = j.current, d = j.daily;
          const [icon, desc] = WMO[c.weather_code] || ['?', '—'];
          const night = c.is_day === 0 && (c.weather_code <= 1);
          const deg = '°';
          body.innerHTML = '';
          body.append(
            V.h('div', { class: 'weather__place', text: geo.name + (geo.admin && geo.admin !== geo.name ? ' · ' + geo.admin : '') }),
            V.h('div', { class: 'weather__main' },
              V.h('span', { class: 'weather__icon', text: (night ? '☾' : icon) + '︎' }),
              V.h('span', { class: 'weather__temp', text: Math.round(c.temperature_2m) + deg })),
            V.h('div', { class: 'weather__desc', text: night ? 'Noite limpa' : desc }),
            V.h('div', { class: 'weather__meta' },
              `↑ ${Math.round(d.temperature_2m_max[0])}${deg}  ↓ ${Math.round(d.temperature_2m_min[0])}${deg}  ·  sensação ${Math.round(c.apparent_temperature)}${deg}`),
            V.h('div', { class: 'weather__meta' }, `umidade ${c.relative_humidity_2m}%  ·  vento ${Math.round(c.wind_speed_10m)} km/h`));
          ctx.relayout();
        } catch (e) {
          if (dead) return;
          body.innerHTML = '';
          body.append(V.h('div', { class: 'muted', text: 'Os céus não responderam: ' + e.message }));
        }
      }
      load();
      const iv = setInterval(load, 15 * 60000);
      return { destroy: () => { dead = true; clearInterval(iv); } };
    },
  });
})();
