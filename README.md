<div align="center">

# 𝔙𝔦𝔤𝔦𝔩

**Um olho gótico em ASCII que observa você.**
Wallpaper animado para navegador, **Wallpaper Engine** e **Lively**, renderizado em tempo real com WebGL, com widgets personalizáveis e letras de música sincronizadas ao vivo.

![Vigil — olho em ASCII com widgets](docs/screenshot.jpg)

</div>

---

## Sumário

- [O olho](#o-olho)
- [Widgets](#widgets)
- [Música: Spotify e letras ao vivo](#música-spotify-e-letras-ao-vivo)
- [Instalação](#instalação): [navegador](#no-navegador) · [Wallpaper Engine](#no-wallpaper-engine) · [Lively](#no-lively-wallpaper)
- [Atalhos](#atalhos)
- [Como funciona](#como-funciona)
- [Criando um widget](#criando-um-widget)
- [Ideias para o futuro](#ideias-para-o-futuro)

## O olho

O Vigil desenha um olho 3D esférico (esclera com veias, íris fibrosa, pupila, pálpebras, cílios e pele) e converte tudo em caracteres ASCII, quadro a quadro, direto na GPU. O olho segue o cursor, pisca, reage ao que você faz e tem humor próprio.

| Comportamento | Como funciona |
|---|---|
| **Segue o cursor** | Movimentos rápidos (sacadas) e micro-sacadas quando está fixo, como um olho de verdade |
| **Pupila viva** | "Respira" (hippus), contrai rápido e dilata devagar, muda de humor sozinha de tempos em tempos |
| **Reflexo à luz** | Passe o cursor sobre a pupila e ela se contrai |
| **Ameaça** | Movimentos bruscos do mouse ou cliques contraem a pupila, avermelham as veias e disparam glitches |
| **Fenda** | No modo `auto`, a pupila vira fenda vertical quando o olho se sente ameaçado. Também dá pra fixar `redonda` ou `fenda` |
| **Música** | No Wallpaper Engine e no Lively, a pupila pulsa com os graves e batidas fortes causam glitch |
| **Piscadas** | Intervalos aleatórios, às vezes piscada dupla |
| **Tédio e sono** | Sem mexer no mouse, o olho passa a vaguear. Depois de um tempo fica sonolento. Quando você volta, ele leva um susto |
| **Glitch** | Faixas de linhas deslocadas, caracteres embaralhados e aberração cromática. Aperte `G` |

**Personalização** (*⚙ › Olho*):

- **Temas:** Carmesim, Brasa, Absinto, Abismo, Violeta e Osso
- **Caracteres:** Clássico, Denso, Gótico (`†‡`), Blocos (`░▒▓█`) e Binário
- **Ajustes:** tamanho do caractere, escala, glitch, veias, frequência de piscadas, scanlines, limite de FPS e modo de olhar (seguir o cursor, vaguear ou encarar você)

## Widgets

O olho é o wallpaper. Por cima dele ficam **widgets** que você pode ligar, desligar, duplicar, arrastar, redimensionar e configurar.

| Widget | O que mostra |
|---|---|
| **Relógio** | Hora em fonte gótica, data por extenso e fase da lua (com % iluminada). Aceita fuso horário e rótulo, então dá para ter vários relógios |
| **Tocando agora** | Música atual com capa (tingida com o tema, em ASCII ou original), barra de progresso e controles |
| **Letras** | Letra **sincronizada ao vivo**, com a linha atual centralizada e preenchida estilo karaokê |
| **Citação** | Versos de Poe, Augusto dos Anjos, Álvares de Azevedo, Baudelaire, Lovecraft e outros, alternando sozinhos. Aceita citações suas |
| **Clima** | Temperatura, condição, máx./mín., sensação, umidade e vento via [Open-Meteo](https://open-meteo.com/) (sem chave de API) |
| **Visualizador** | Espectro do áudio do sistema em blocos ASCII (Wallpaper Engine / Lively) |
| **Notas** | Um bloco de anotações salvo automaticamente |

Todo widget também tem **escala**, **opacidade do fundo** e **moldura** (com ou sem). Os widgets de música podem se esconder quando nada está tocando.

**Para editar:** abra as configurações (botão `✠` no canto inferior direito ou tecla `S`), vá em *Widgets* e clique em **Mover / redimensionar** (ou aperte `E`). Arraste pela barra superior e redimensione pelo canto inferior direito. Um duplo clique nesse canto volta à altura automática. As posições ficam salvas em fração da tela, então o layout se adapta a outras resoluções. Dá para **exportar e importar** as configurações em JSON na aba *Sobre*.

## Música: Spotify e letras ao vivo

As letras vêm do [LRCLIB](https://lrclib.net), um banco aberto de letras sincronizadas (formato LRC) que não pede chave. O Vigil procura pela faixa exata (título, artista, álbum e duração) e, se não achar, faz uma busca tolerante que remove coisas como "Remastered" e "feat.". Os resultados ficam em cache. Se a sincronia parecer adiantada ou atrasada, ajuste em *⚙ › Música › Ajuste de sincronia*.

De onde vem a música atual (*⚙ › Música › Fonte*):

| Fonte | Precisa de | Letra sincronizada | Controles |
|---|---|---|---|
| **Sistema**, no Wallpaper Engine | Nada: lê o que o Windows está tocando (Spotify, navegador, etc.) | ✅ | — |
| **Sistema**, no Lively | Nada | ⚠️ sem posição da faixa, a letra aparece sem sincronia | — |
| **Spotify Web API** (navegador) | Um app próprio no Spotify Developer (grátis, 2 min) | ✅ | ✅ (Premium) |

### Conectando o Spotify (navegador)

1. Rode `node server.js` e abra **http://127.0.0.1:5173**. O Spotify não aceita `localhost`, só o IP de loopback ou HTTPS.
2. Em [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), crie um app:
   - **Redirect URI:** `http://127.0.0.1:5173/`. O painel mostra o endereço exato com um botão de copiar.
   - **APIs:** marque *Web API*.
3. Copie o **Client ID** e cole em *⚙ › Música › Client ID*.
4. Clique em **Conectar ao Spotify** e autorize.

O login usa **Authorization Code com PKCE**, o fluxo indicado para apps sem backend: não há *client secret*, e o token fica só no `localStorage` do seu navegador.

> Apps em *Development Mode* só funcionam para contas adicionadas em *User Management* no dashboard. Tocar, pausar e pular exigem Spotify Premium.

## Instalação

Não há build nem dependências: é HTML, CSS e JavaScript puros.

```bash
git clone https://github.com/afflictxonn/vigil.git
```

### No navegador

```bash
cd vigil
node server.js        # ou: npm start
```

Abra **http://127.0.0.1:5173** e aperte `F` para tela cheia. Abrir o `index.html` direto (file://) também funciona, exceto o login do Spotify.

### No Wallpaper Engine

O repositório já vem com o `project.json` de um *web wallpaper*.

1. Copie a pasta `vigil` para
   `…\Steam\steamapps\common\wallpaper_engine\projects\myprojects\vigil`
2. Abra o Wallpaper Engine. O **Vigil** aparece na sua lista de wallpapers instalados.
3. Para "Tocando agora" e letras: em *Configurações › Geral*, deixe a **integração de mídia** ligada.
4. Ajuste tema, caracteres, pupila, glitch e **cidade do clima** nas propriedades do wallpaper, na lateral direita do WE.

> O Wallpaper Engine repassa cliques e movimentos do mouse para o wallpaper (o olho te segue pela área de trabalho), mas **não repassa o teclado**. Por isso a cidade do clima é configurada pelas propriedades do WE. O painel `✠` continua funcionando com o mouse.

### No Lively Wallpaper

1. Compacte a pasta `vigil` em `.zip` (o `LivelyInfo.json` vai junto) e arraste para a janela do Lively, ou use **Adicionar wallpaper** e escolha o `index.html`.
2. O áudio reativo e o visualizador funcionam direto. O "Tocando agora" usa a integração de mídia do Lively, que não informa a posição da faixa, então a letra aparece sem sincronia.

## Atalhos

| Tecla | Ação |
|---|---|
| `S` | Abrir/fechar configurações |
| `E` | Modo de edição dos widgets |
| `H` | Esconder/mostrar widgets |
| `F` | Tela cheia |
| `G` | Rajada de glitch |
| Clique | Assusta o olho |
| `Esc` | Fecha o painel e sai da edição |

## Como funciona

A renderização tem **duas passadas** em WebGL 1:

1. **Olho → textura de células.** Um fragment shader roda numa textura do tamanho da grade de caracteres (ex.: 229×82), um texel por célula. Para o centro de cada célula ele calcula a normal de uma esfera, rotaciona pelo olhar (yaw/pitch) e decide se ali há íris, pupila, esclera, pálpebra ou pele. Grava a **luminância** (que escolhe o glifo) e o **"sangue"** (mistura entre a cor base e a cor de destaque).
2. **Células → glifos.** Um segundo shader, em tela cheia, descobre a célula de cada pixel, lê o texel, escolhe o glifo num **atlas** gerado em runtime com canvas 2D e aplica glitch, cintilação e scanlines.

As veias são **isolinhas de ruído com domain warping**. A distância até a isolinha é dividida pelo gradiente, o que mantém as linhas finas e com largura constante. Elas ficam no espaço do globo ocular, então acompanham a rotação do olho. O comportamento (`brain.js`) usa amortecimento exponencial independente de FPS: a pupila contrai com constante de tempo menor do que dilata, como na fisiologia real.

```
js/
├── core/          util.js (eventos, DOM) · store.js (configurações em localStorage)
├── eye/           shaders.js · renderer.js · brain.js (comportamento) · themes.js
├── media/         media.js (fontes de "tocando agora") · spotify.js (PKCE) · lyrics.js (LRCLIB)
├── widgets/       manager.js (layout, arrastar, redimensionar) · um arquivo por widget
├── ui/            panel.js (painel com abas extensíveis) · music-tab.js
├── integrations/  hosts.js (Wallpaper Engine e Lively: áudio, mídia, propriedades)
└── main.js        loop, resize, entrada
server.js          servidor estático sem dependências (127.0.0.1:5173)
project.json       manifesto do Wallpaper Engine
LivelyInfo.json    manifesto do Lively
```

## Criando um widget

Crie `js/widgets/meu-widget.js`, inclua no `index.html` e registre:

```js
Vigil.widgets.define('meu-widget', {
  name: 'Meu widget',
  description: 'Aparece no painel',
  defaults: { w: 300, opts: { texto: 'olá' } },
  options: [{ key: 'texto', label: 'Texto', type: 'text' }], // toggle | select | range | text | textarea
  mount(body, opts, ctx) {
    body.textContent = opts.texto;
    const off = Vigil.on('media:track', (cur) => { /* ... */ }); // eventos: frame, audio, media:track, media:state
    return { destroy: off };                                   // chamado ao remover/remontar
  },
});
```

## Ideias para o futuro

- **Calendário/agenda** (Google Calendar via OAuth) e **contagem regressiva** para datas
- **Monitor do sistema** (CPU, RAM, GPU) por um pequeno serviço local, já que o navegador não acessa esses dados
- **Olhos múltiplos**: vários olhos menores espalhados que seguem o cursor em conjunto
- **Modo "Lua cheia"**: tema e comportamento que mudam sozinhos conforme a fase da lua ou a hora do dia
- **Capa do álbum dentro da íris**: as cores da capa tingindo a íris da música atual
- **Reação a notificações**: o olho se vira para o canto da tela quando chega uma notificação
- **Publicar no Steam Workshop** do Wallpaper Engine

## Versionamento

O projeto segue [SemVer](https://semver.org/lang/pt-BR/). Cada mudança relevante ganha uma **tag** (`vX.Y.Z`). Veja o [CHANGELOG](CHANGELOG.md).

## Créditos

- Letras: [LRCLIB](https://lrclib.net)
- Clima: [Open-Meteo](https://open-meteo.com)
- Fontes: [UnifrakturMaguntia](https://fonts.google.com/specimen/UnifrakturMaguntia), [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) e [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono) (Google Fonts, OFL)

## Licença

[MIT](LICENSE)
