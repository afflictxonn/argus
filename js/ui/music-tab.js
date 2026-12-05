/* Argus — aba "Música" do painel (fonte, Spotify, letras) */
(function () {
  'use strict';
  const V = window.Argus;
  const h = V.h;
  const C = V.controls;

  V.panel.tab('music', 'Música', (c) => {
    const m = V.settings.media;
    const cur = V.media.current();
    const isFile = location.protocol === 'file:';

    c.append(C.section('Fonte',
      C.select('De onde vem a música', m.source, [
        ['auto', 'Automático'],
        ['system', 'Sistema (Lively)'],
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

    /* ---------- Letra em tela cheia ---------- */
    const F = V.settings.lyricsFull;
    const setF = (k, re) => (v) => { V.set('lyricsFull.' + k, v); if (re) V.panel.refresh(); };
    const pct = (v) => Math.round(v * 100) + '%';
    const fonts = Object.entries(V.FONTS || {}).filter(([k]) => k !== 'custom').map(([k, f]) => [k, f[0], f[1]]);
    const isOpen = V.lyricsFull.isOpen();
    c.append(C.section('Letra em tela cheia',
      h('div', { class: 'lfhero' },
        h('div', { class: 'lfhero__pv lfpv--' + F.bg + ' lfpv--' + F.align },
          h('i'), h('i', { class: 'on' }), h('i')),
        h('div', { class: 'lfhero__text' },
          h('strong', { text: 'Letra em tela cheia' }),
          h('small', {}, 'Abra pelos widgets de música ou com ', h('kbd', { text: 'L' }))),
        C.button(isOpen ? 'Fechar' : 'Abrir', () => { V.lyricsFull.toggle(); V.panel.close(); }, 'btn--accent lfhero__btn')),
      C.tiles('Fundo', F.bg, [
        { value: 'blur', label: 'Desfocado', cls: 'lfpv--blur' },
        { value: 'dim', label: 'Escurecido', cls: 'lfpv--dim' },
        { value: 'cover', label: 'Capa', cls: 'lfpv--cover' },
        { value: 'solid', label: 'Sólido', cls: 'lfpv--solid' },
        { value: 'transparent', label: 'Nenhum', cls: 'lfpv--transparent' },
      ], setF('bg', true)),
      F.bg === 'solid' || F.bg === 'dim' || F.bg === 'blur' ? C.color('Cor do fundo', F.bgColor, '#000000', (v) => V.set('lyricsFull.bgColor', v || '#000000')) : null,
      F.bg !== 'transparent' ? C.range(F.bg === 'cover' ? 'Intensidade da capa' : 'Opacidade do fundo', F.bgAlpha, 0, 1, 0.05, setF('bgAlpha'), pct) : null));

    c.append(C.section('Texto da letra',
      C.select('Fonte', F.family, fonts, setF('family')),
      C.range('Tamanho', F.size, 0.5, 2.5, 0.05, setF('size'), pct),
      C.range('Espaçamento entre linhas', F.lineGap, 0.5, 2.5, 0.05, setF('lineGap'), pct),
      C.segmented('Alinhamento', F.align, [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']], setF('align', true)),
      C.toggle('Karaokê (preenche a linha atual)', F.karaoke, setF('karaoke'))));

    c.append(C.section('Exibir na tela cheia',
      C.toggle('Capa, título e artista', F.header, setF('header')),
      C.toggle('Barra de progresso clicável', F.progress, setF('progress')),
      C.toggle('Fechar quando nada estiver tocando', F.autoClose, setF('autoClose'))));

    /* ---------- Áudio (visualizador e pupila) ---------- */
    const AC = V.audioCapture;
    const src = AC.active();
    const lively = V.host === 'lively';
    const status = lively ? 'Lively: áudio do sistema' : src === 'system' ? 'Capturando o áudio compartilhado' : src === 'mic' ? 'Ouvindo o microfone' : m.audioSim ? 'Simulado enquanto a música toca' : 'Sem áudio';
    c.append(C.section('Áudio do visualizador',
      h('div', { class: 'audiostat' + (lively || src ? ' on' : '') },
        h('span', { class: 'audiostat__dot' }), h('span', { text: status }),
        src ? C.button('Parar', () => { AC.stop(); V.panel.refresh(); }, 'btn--ghost audiostat__stop') : null),
      lively ? null : h('div', { class: 'srcgrid' },
        h('button', { type: 'button', class: 'srccard' + (src === 'system' ? ' on' : ''), disabled: !AC.supported(), onclick: () => AC.start('system').then(() => V.panel.refresh()) },
          h('span', { class: 'srccard__icon', text: '🖥' }), h('strong', { text: 'Áudio do PC' }), h('small', { text: 'O som real da música' })),
        h('button', { type: 'button', class: 'srccard' + (src === 'mic' ? ' on' : ''), onclick: () => AC.start('mic').then(() => V.panel.refresh()) },
          h('span', { class: 'srccard__icon', text: '🎙' }), h('strong', { text: 'Microfone' }), h('small', { text: 'Som do ambiente' }))),
      lively ? null : h('details', { class: 'howto' },
        h('summary', { text: 'Como capturar o áudio do PC' }),
        h('ol', {},
          h('li', {}, 'Clique em ', h('em', { text: 'Áudio do PC' }), '.'),
          h('li', {}, 'Na janela do navegador, escolha ', h('em', { text: 'Tela inteira' }), ' e marque ', h('em', { text: 'Compartilhar áudio do sistema' }), '. Ou escolha a guia do Spotify Web e marque ', h('em', { text: 'Compartilhar áudio da guia' }), '.'),
          h('li', {}, 'Nada é gravado nem enviado: o som é só analisado aqui. O navegador pede de novo a cada vez que a página é aberta.'))),
      C.toggle('Simular quando não houver áudio', m.audioSim, (v) => { V.set('media.audioSim', v); V.panel.refresh(); })));

    c.append(C.section('Spotify: atualização',
      C.segmented('Consultar o Spotify a cada', String(m.pollMs || 3000), [['1000', '1 s'], ['2000', '2 s'], ['3000', '3 s'], ['5000', '5 s']], (v) => V.set('media.pollMs', parseInt(v, 10))),
      h('p', { class: 'hint', text: 'Intervalos menores deixam título e posição mais em dia, mas fazem mais requisições à API.' })));
  }, 15);

  V.on('spotify:status', () => V.panel.refresh());
  V.on('audio:source', () => V.panel.refresh());
})();
