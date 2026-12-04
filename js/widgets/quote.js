/* Widget: citações sombrias (domínio público / trechos curtos) */
(function () {
  'use strict';
  const V = window.Vigil;

  const QUOTES = [
    ['E se tu olhares, durante muito tempo, para um abismo, o abismo também olha para dentro de ti.', 'Friedrich Nietzsche'],
    ['Tudo o que vemos ou parecemos não passa de um sonho dentro de um sonho.', 'Edgar Allan Poe'],
    ['Fitando a escuridão, longamente fiquei ali, imaginando, temendo, duvidando…', 'Edgar Allan Poe, “O Corvo”'],
    ['Tornei-me insano, com longos intervalos de horrível sanidade.', 'Edgar Allan Poe'],
    ['O beijo, amigo, é a véspera do escarro, / A mão que afaga é a mesma que apedreja.', 'Augusto dos Anjos'],
    ['Vês?! Ninguém assistiu ao formidável / Enterro de tua última quimera.', 'Augusto dos Anjos'],
    ['Eu, filho do carbono e do amoníaco, / Monstro de escuridão e rutilância…', 'Augusto dos Anjos'],
    ['Se eu morresse amanhã, viria ao menos / Fechar meus olhos minha triste irmã.', 'Álvares de Azevedo'],
    ['A emoção mais antiga e mais forte da humanidade é o medo, e o medo mais antigo e mais forte é o medo do desconhecido.', 'H. P. Lovecraft'],
    ['Não está morto o que pode eternamente jazer, e em estranhas eras até a morte pode morrer.', 'H. P. Lovecraft'],
    ['Hipócrita leitor, meu semelhante, meu irmão!', 'Charles Baudelaire'],
    ['Ó Morte, velho capitão, é tempo! Levantemos âncora!', 'Charles Baudelaire'],
    ['Cuidado, pois não tenho medo e, portanto, sou poderoso.', 'Mary Shelley, “Frankenstein”'],
    ['Escutem-nos — as crianças da noite. Que música elas fazem!', 'Bram Stoker, “Drácula”'],
  ];
  V.QUOTES = QUOTES;

  V.widgets.define('quote', {
    name: 'Citação',
    description: 'Versos e frases sombrias que se alternam',
    defaults: { w: 380, opts: { minutes: 5, custom: '' } },
    options: [
      { key: 'minutes', label: 'Trocar a cada (min)', type: 'range', min: 1, max: 60, step: 1 },
      { key: 'custom', label: 'Suas citações (uma por linha, "texto — autor")', type: 'textarea' },
    ],
    mount(body, o) {
      const extra = String(o.custom || '').split('\n').map((l) => l.trim()).filter(Boolean)
        .map((l) => { const i = l.lastIndexOf(' — '); return i > 0 ? [l.slice(0, i), l.slice(i + 3)] : [l, '']; });
      const pool = extra.length ? extra : QUOTES;
      const text = V.h('blockquote', { class: 'quote__text' });
      const who = V.h('div', { class: 'quote__who' });
      body.append(text, who);
      let i = Math.floor(Math.random() * pool.length);
      function show() {
        body.classList.add('fading');
        setTimeout(() => {
          const [t, a] = pool[i % pool.length];
          text.innerHTML = '';
          t.split(' / ').forEach((ln, k) => { if (k) text.append(V.h('br')); text.append(ln); });
          who.textContent = a ? '— ' + a : '';
          body.classList.remove('fading');
          i++;
        }, 600);
      }
      show();
      const iv = setInterval(show, Math.max(1, o.minutes) * 60000);
      return { destroy: () => clearInterval(iv) };
    },
  });
})();
