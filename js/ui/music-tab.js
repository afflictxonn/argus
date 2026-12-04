/* Vigil — aba "Música" do painel (fonte, Spotify, letras) */
(function () {
  'use strict';
  const V = window.Vigil;
  const h = V.h;
  const C = V.controls;

  V.panel.tab('music', 'Música', (c) => {
    const m = V.settings.media;
    const cur = V.media.current();
    const isFile = location.protocol === 'file:';

    c.append(C.section('Fonte',
      C.select('De onde vem a música', m.source, [
        ['auto', 'Automático'],
        ['system', 'Sistema (Wallpaper Engine / Lively)'],
        ['spotify', 'Spotify Web API'],
        ['off', 'Desligado'],
      ], (v) => V.set('media.source', v)),
      h('p', { class: 'muted small', text: cur && cur.track
        ? `Agora: ${cur.track.artist} — ${cur.track.title} (${cur.source})`
        : 'Nada tocando no momento.' })));

    /* ---------- Spotify ---------- */
    const connected = V.spotify.connected();
    const uri = V.spotify.redirectUri();
    const copy = () => {
      (navigator.clipboard ? navigator.clipboard.writeText(uri) : Promise.reject())
        .then(() => V.toast('Redirect URI copiado'))
        .catch(() => V.toast(uri, 6000));
    };
    const sp = C.section('Spotify',
      h('div', { class: 'status ' + (connected ? 'status--on' : '') }, connected ? '● conectado' : '○ desconectado'),
      C.text('Client ID', m.spotifyClientId, (v) => { V.set('media.spotifyClientId', v); V.panel.refresh(); }, 'cole aqui o Client ID do seu app'),
      h('label', { class: 'ctl' }, h('span', { class: 'ctl__label', text: 'Redirect URI (registre igualzinho no app)' }),
        h('div', { class: 'copyrow' }, h('code', { text: isFile ? '— abra via http://127.0.0.1 —' : uri }), isFile ? null : C.button('Copiar', copy))),
      h('div', { class: 'btnrow' },
        connected
          ? C.button('Desconectar', () => { V.spotify.logout(); V.panel.refresh(); }, 'btn--danger')
          : C.button('Conectar ao Spotify', () => V.spotify.login(), 'btn--accent'),
        connected ? C.button('Atualizar agora', () => V.spotify.refreshNow()) : null),
      h('details', { class: 'howto', open: !connected && !m.spotifyClientId },
        h('summary', { text: 'Como configurar (2 minutos)' }),
        h('ol', {},
          h('li', {}, 'Acesse ', h('a', { href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener', text: 'developer.spotify.com/dashboard' }), ' e crie um app.'),
          h('li', {}, 'Em ', h('em', { text: 'Redirect URIs' }), ', adicione o endereço acima e marque ', h('em', { text: 'Web API' }), '.'),
          h('li', {}, 'Copie o ', h('em', { text: 'Client ID' }), ' e cole no campo acima. Não é preciso Client Secret.'),
          h('li', {}, 'Clique em ', h('em', { text: 'Conectar ao Spotify' }), ' e autorize.')),
        h('p', { class: 'muted small', text: 'Apps em modo de desenvolvimento só funcionam para as contas cadastradas em User Management no dashboard. Os controles de tocar/pausar/pular exigem Premium. O token fica só no localStorage deste navegador.' }),
        isFile ? h('p', { class: 'warn small', text: 'Você abriu o arquivo direto (file://). Rode "node server.js" e acesse http://127.0.0.1:5173 para poder conectar.' }) : null));
    c.append(sp);

    /* ---------- Letras ---------- */
    c.append(C.section('Letras',
      C.range('Ajuste de sincronia', m.lyricsOffset, -3000, 3000, 50,
        (v) => V.set('media.lyricsOffset', v),
        (v) => (v > 0 ? '+' : '') + (v / 1000).toFixed(2) + 's'),
      h('p', { class: 'muted small' }, 'Valores positivos adiantam a letra. Letras de ',
        h('a', { href: 'https://lrclib.net', target: '_blank', rel: 'noopener', text: 'LRCLIB' }), ', banco aberto e colaborativo.')));
  }, 15);

  V.on('spotify:status', () => V.panel.refresh());
})();
