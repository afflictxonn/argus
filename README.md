<div align="center">

# Argus

**Um olho em ASCII que observa você.** O nome vem de Argos Panoptes, o gigante de cem olhos que nunca dormia.
Wallpaper animado para navegador e **Lively**, renderizado em tempo real com WebGL, com widgets personalizáveis e letras de música sincronizadas ao vivo.

![Argus — olho em ASCII com widgets](docs/screenshot.jpg)

</div>

---

## Sumário

- [O olho](#o-olho)
- [Widgets](#widgets)
- [Música: Spotify e letras ao vivo](#música-spotify-e-letras-ao-vivo)
- [Instalação](#instalação): [navegador](#no-navegador) · [Lively](#no-lively-wallpaper)
- [Atalhos](#atalhos)
- [Como funciona](#como-funciona)
- [Criando um widget](#criando-um-widget)
- [Ideias para o futuro](#ideias-para-o-futuro)

## O olho

O Argus desenha um olho 3D esférico e converte tudo em caracteres ASCII, quadro a quadro, direto na GPU. O olho segue o cursor, pisca, reage ao que você faz e tem humor próprio.

Há dois designs:

- **Clássico**: minimalista, com íris lisa, um brilho e só o contorno das pálpebras.
- **Beast**: íris enorme com estrias vermelhas, anel negro no limbo, pupila dilatada e brilhante, esclera injetada e pele texturizada. Fica melhor com caracteres menores.
- **Ghoul**: esclera negra e lustrosa, íris vermelha em anéis, pupila em alvo e veias vermelhas que saem da íris e pulsam.
- **Em volta do olho** (vale para qualquer design): veias, tentáculos, rachaduras ou chamas, com quantidade e alcance ajustáveis.

| Comportamento | Como funciona |
|---|---|
| **Segue o cursor** | Movimentos rápidos (sacadas) e micro-sacadas quando está fixo, como um olho de verdade |
| **Pupila viva** | "Respira" (hippus), contrai rápido e dilata devagar, muda de humor sozinha de tempos em tempos |
| **Reflexo à luz** | Passe o cursor sobre a pupila e ela se contrai |
| **Ameaça** | Movimentos bruscos do mouse ou cliques contraem a pupila, avermelham o olho e disparam glitches |
| **Fenda** | No modo `auto`, a pupila vira fenda vertical quando o olho se sente ameaçado. Também dá pra fixar `redonda` ou `fenda` |
| **Música** | No Lively, a pupila pulsa com os graves e batidas fortes causam glitch |
| **Piscadas** | Intervalos aleatórios, às vezes piscada dupla |
| **Tédio e sono** | Sem mexer no mouse, o olho passa a vaguear. Depois de um tempo fica sonolento. Quando você volta, ele leva um susto |
| **Glitch** | Faixas de linhas deslocadas, caracteres embaralhados e aberração cromática. Aperte `G` |

**Personalização** (`Shift + Tab` › *Olho*):

- **Temas:** Carmesim, Brasa, Absinto, Abismo, Violeta, Osso, Chiclete ou **Personalizado** (escolha destaque, base e fundo)
- **Caracteres:** Mínimo (padrão), Clássico, Denso, Gótico (`†‡`), Blocos (`░▒▓█`) e Binário
- **Posição e tamanho:** mova o olho para qualquer ponto da tela pelos controles ou arrastando no modo de edição (`E`)
- **Cores:** opacidade do olho, brilho, contraste e vermelhidão
- **Anatomia:** tamanho da íris e da pupila, abertura das pálpebras e formato da pupila
- **Comportamento:** modo de olhar (seguir o cursor, vaguear ou encarar), velocidade e alcance do olhar, piscadas, tempo até ficar sonolento e susto ao clicar
- **Efeitos:** tamanho do caractere, cintilação, glitch (sempre nas cores do tema), scanlines, vinheta e limite de FPS

### Predefinições

Na aba *Estilos* há modelos prontos: **Aflição** (o visual padrão) e **Pinkie Pie**, que também trazem o layout dos widgets, e Ghoul, Clássico, Beast, Fantasma, Abismo, Absinto e Violeta, que mudam só o visual; e você pode **salvar o design atual** como predefinição, com ou sem as posições dos widgets. As predefinições ficam guardadas no navegador e podem ser **salvas como arquivo `.json` no seu PC** (uma por vez ou todas juntas) e importadas de volta, inclusive em outro computador. Dados pessoais, como o login do Spotify, nunca entram nesses arquivos.

## Widgets

O olho é o wallpaper. Por cima dele ficam **widgets** que você pode ligar, desligar, duplicar, arrastar, redimensionar e configurar.

| Widget | O que mostra |
|---|---|
| **Relógio** | Hora, data por extenso e fase da lua opcional (com % iluminada). Aceita fuso horário e rótulo, então dá para ter vários relógios |
| **Tocando agora** | Música atual com capa (tingida com o tema, em ASCII colorido ou original), barra de progresso clicável e controles |
| **Letras** | Letra **sincronizada ao vivo**, com a linha atual centralizada e preenchida estilo karaokê |
| **Citação** | Versos de Poe, Augusto dos Anjos, Álvares de Azevedo, Baudelaire, Lovecraft e outros, alternando sozinhos. Aceita citações suas |
| **Clima** | Temperatura, condição, máx./mín., sensação, umidade e vento via [Open-Meteo](https://open-meteo.com/) (sem chave de API) |
| **Visualizador** | Equalizador de LEDs (arco-íris, tema, calor ou uma cor, com picos e reflexo) ou em blocos ASCII: no Lively vem pronto; no navegador, capture o áudio do PC (compartilhando a tela ou a guia com áudio), use o microfone ou deixe o modo simulado, que pulsa enquanto a música toca |
| **Notas** | Um bloco de anotações salvo automaticamente |

Todo widget também pode ser personalizado:

| Grupo | Opções |
|---|---|
| **Posição** | Ancorar em um dos 9 pontos da tela (cantos, bordas, centro) com distância da borda, ou posição livre por arraste/coordenadas · tamanho · opacidade |
| **Texto** | Fonte (Inter, Space Grotesk, Cormorant, Mono, Gótica, do sistema ou qualquer fonte instalada) · peso · alinhamento · espaçamento entre letras · cor do texto · cor de destaque · sombra |
| **Fundo** | Translúcido, sólido ou sem fundo · cor · opacidade · desfoque opcional do que fica atrás · cantos arredondados · espaçamento interno · borda e cor da borda |

O estilo de um widget pode ser **aplicado a todos** com um clique. Os widgets de música podem se esconder quando nada está tocando.

**Para editar:** abra as configurações com `Shift + Tab` (não há botão na tela), vá em *Widgets* e clique em **Mover e redimensionar** (ou aperte `E`). Arraste pela barra superior e redimensione pelo canto inferior direito. Um duplo clique nesse canto volta à altura automática. As posições ficam salvas em fração da tela, então o layout se adapta a outras resoluções. Dá para **exportar e importar** as configurações em JSON na aba *Sobre*.

## Música: Spotify e letras ao vivo

As letras vêm do [LRCLIB](https://lrclib.net), um banco aberto de letras sincronizadas (formato LRC) que não pede chave. O Argus procura pela faixa exata (título, artista, álbum e duração) e, se não achar, faz uma busca tolerante que remove coisas como "Remastered" e "feat.". Os resultados ficam em cache. Se a sincronia parecer adiantada ou atrasada, ajuste em *Música › Ajuste de sincronia*.

- **Mudar o tempo da música:** clique ou arraste na barra de progresso do "Tocando agora" ou da letra em tela cheia, ou clique numa linha da letra para pular até ela (Spotify).
- **Rolar a letra:** use a roda do mouse ou arraste. A letra volta sozinha para a linha atual depois de alguns segundos, ou na hora pelo botão *Voltar à linha atual*.
- **Letra em tela cheia:** botão no widget de letras, botão *Letra* no "Tocando agora" ou tecla `L`. Em *Música › Letra em tela cheia* dá para escolher o fundo (desfocado, escurecido, capa do álbum, cor sólida ou transparente), a opacidade, o tamanho, a fonte, o alinhamento e o espaçamento das linhas, além de mostrar ou esconder capa, barra de progresso e karaokê.

De onde vem a música atual (*Música › Fonte*):

| Fonte | Precisa de | Letra sincronizada | Controles |
|---|---|---|---|
| **Sistema**, no Lively | Nada | ⚠️ sem posição da faixa, a letra aparece sem sincronia | — |
| **Spotify Web API** (navegador) | Um app próprio no Spotify Developer (grátis, 2 min) | ✅ | ✅ (Premium) |

### Conectando o Spotify (navegador)

1. Rode `node server.js` e abra **http://127.0.0.1:5173**. O Spotify não aceita `localhost`, só o IP de loopback ou HTTPS.
2. Em [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), crie um app:
   - **Redirect URI:** `http://127.0.0.1:5173/`. O painel mostra o endereço exato com um botão de copiar.
   - **APIs:** marque *Web API*.
3. Copie o **Client ID** e cole em *Música › Client ID*.
4. Clique em **Conectar ao Spotify** e autorize.

O login usa **Authorization Code com PKCE**, o fluxo indicado para apps sem backend: não há *client secret*, e o token fica só no `localStorage` do seu navegador.

> Apps em *Development Mode* só funcionam para contas adicionadas em *User Management* no dashboard. Tocar, pausar e pular exigem Spotify Premium.

## Instalação

Não há build nem dependências: é HTML, CSS e JavaScript puros.

```bash
git clone https://github.com/afflictxonn/argus.git
```

### No navegador

```bash
cd argus
node server.js        # ou: npm start
```

Abra **http://127.0.0.1:5173** e aperte `F` para tela cheia. Abrir o `index.html` direto (file://) também funciona, exceto o login do Spotify.

### No Lively Wallpaper

1. Compacte a pasta `argus` em `.zip` (o `LivelyInfo.json` vai junto) e arraste para a janela do Lively, ou use **Adicionar wallpaper** e escolha o `index.html`.
2. O áudio reativo e o visualizador funcionam direto. O "Tocando agora" usa a integração de mídia do Lively, que não informa a posição da faixa, então a letra aparece sem sincronia.

## Atalhos

| Tecla | Ação |
|---|---|
| `Shift` + `Tab` | Abrir/fechar configurações (único acesso ao painel) |
| `Ctrl` + `Z` | Desfazer a última mudança de configuração |
| `Ctrl` + `Y` ou `Ctrl` + `Shift` + `Z` | Refazer |
| `E` | Modo de edição: mover widgets e o olho |
| `H` | Esconder/mostrar widgets |
| `L` | Letra em tela cheia |
| `F` | Tela cheia |
| `G` | Rajada de glitch |
| Clique | Assusta o olho |
| `Esc` | Fecha o painel e sai da edição |

## Como funciona

A renderização tem **duas passadas** em WebGL 1:

1. **Olho → textura de células.** Um fragment shader roda numa textura do tamanho da grade de caracteres (ex.: 229×82), um texel por célula. Para o centro de cada célula ele calcula a normal de uma esfera, rotaciona pelo olhar (yaw/pitch) e decide se ali há íris, pupila, esclera, pálpebra ou pele. Grava a **luminância** (que escolhe o glifo) e o **"sangue"** (mistura entre a cor base e a cor de destaque).
2. **Células → glifos.** Um segundo shader, em tela cheia, descobre a célula de cada pixel, lê o texel, escolhe o glifo num **atlas** gerado em runtime com canvas 2D e aplica glitch, cintilação e scanlines.

O comportamento (`brain.js`) usa amortecimento exponencial independente de FPS: a pupila contrai com constante de tempo menor do que dilata, como na fisiologia real.

```
js/
├── core/          util.js (eventos, DOM) · store.js (configurações em localStorage)
├── eye/           shaders.js · renderer.js · brain.js (comportamento) · themes.js
├── media/         media.js (fontes de "tocando agora") · spotify.js (PKCE) · lyrics.js (LRCLIB)
├── widgets/       manager.js (layout, arrastar, redimensionar) · um arquivo por widget
├── ui/            panel.js (painel com abas extensíveis) · music-tab.js
├── integrations/  hosts.js (Lively: áudio e mídia)
└── main.js        loop, resize, entrada
server.js          servidor estático sem dependências (127.0.0.1:5173)
LivelyInfo.json    manifesto do Lively
```

## Criando um widget

Crie `js/widgets/meu-widget.js`, inclua no `index.html` e registre:

```js
Argus.widgets.define('meu-widget', {
  name: 'Meu widget',
  description: 'Aparece no painel',
  defaults: { w: 300, opts: { texto: 'olá' } },
  options: [{ key: 'texto', label: 'Texto', type: 'text' }], // toggle | select | range | text | textarea
  mount(body, opts, ctx) {
    body.textContent = opts.texto;
    const off = Argus.on('media:track', (cur) => { /* ... */ }); // eventos: frame, audio, media:track, media:state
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

## Versionamento

O projeto segue [SemVer](https://semver.org/lang/pt-BR/). Cada mudança relevante ganha uma **tag** (`vX.Y.Z`). Veja o [CHANGELOG](CHANGELOG.md).

## Créditos

- Letras: [LRCLIB](https://lrclib.net)
- Clima: [Open-Meteo](https://open-meteo.com)
- Fontes: [Inter](https://fonts.google.com/specimen/Inter), [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk), [UnifrakturMaguntia](https://fonts.google.com/specimen/UnifrakturMaguntia), [Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) e [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono) (Google Fonts, OFL)

## Licença

[MIT](LICENSE)
