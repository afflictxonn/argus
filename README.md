<div align="center">

# 𝔙𝔦𝔤𝔦𝔩

**Um olho gótico em ASCII que observa você.**
Wallpaper animado para navegador, Wallpaper Engine e Lively, renderizado em tempo real com WebGL.

![Vigil — olho em ASCII](docs/eye.jpg)

</div>

---

## O que é

O Vigil desenha um olho 3D esférico (esclera com veias, íris fibrosa, pupila, pálpebras, cílios e pele) e o converte em caracteres ASCII, quadro a quadro, direto na GPU. O olho segue o cursor, pisca, reage ao que você faz e tem humor próprio.

### O olho

| Comportamento | Como funciona |
|---|---|
| **Segue o cursor** | Movimentos rápidos (sacadas) e micro-sacadas quando está fixo, como um olho de verdade |
| **Pupila viva** | "Respira" (hippus), contrai rápido e dilata devagar, muda de humor sozinha de tempos em tempos |
| **Reflexo à luz** | Passe o cursor sobre a pupila e ela se contrai |
| **Ameaça** | Movimentos bruscos do mouse ou cliques contraem a pupila, avermelham as veias e disparam glitches |
| **Fenda** | No modo `auto`, a pupila vira fenda vertical quando o olho se sente ameaçado. Também dá pra fixar `redonda` ou `fenda` |
| **Piscadas** | Intervalos aleatórios, às vezes piscada dupla |
| **Tédio e sono** | Sem mexer no mouse, o olho passa a vaguear. Depois de um tempo fica sonolento. Quando você volta, ele leva um susto |
| **Glitch** | Faixas de linhas deslocadas, caracteres embaralhados e aberração cromática. Aperte `G` |

### Personalização do olho

- **Temas:** Carmesim, Brasa, Absinto, Abismo, Violeta e Osso
- **Caracteres:** Clássico, Denso, Gótico (`†‡`), Blocos (`░▒▓█`) e Binário
- **Ajustes:** tamanho do caractere, intensidade de glitch e veias, frequência de piscadas, escala, scanlines, limite de FPS e modo de olhar (seguir o mouse, vaguear ou encarar)

## Widgets

O olho é o wallpaper. Por cima dele ficam **widgets** que você pode ligar, desligar, arrastar, redimensionar e configurar.

| Widget | O que mostra |
|---|---|
| **Relógio** | Hora em fonte gótica, data por extenso e fase da lua (com % iluminada). Aceita fuso horário e rótulo, então dá para ter vários relógios |
| **Citação** | Versos de Poe, Augusto dos Anjos, Álvares de Azevedo, Baudelaire, Lovecraft e outros, alternando sozinhos. Aceita citações suas |
| **Clima** | Temperatura, condição, máx./mín., sensação, umidade e vento via [Open-Meteo](https://open-meteo.com/) (sem chave de API) |
| **Notas** | Um bloco de anotações salvo automaticamente |
| **Tocando agora** | Música atual com capa (tingida com o tema, em ASCII ou original), barra de progresso e controles |
| **Letras** | Letra **sincronizada ao vivo**, com a linha atual centralizada e preenchida estilo karaokê |

Todo widget também tem **escala**, **opacidade do fundo** e **moldura** (com ou sem).

**Para editar:** abra as configurações (botão `✠` no canto inferior direito ou tecla `S`), vá em *Widgets* e clique em **Mover / redimensionar** (ou aperte `E`). Arraste pela barra superior e redimensione pelo canto inferior direito. Um duplo clique nesse canto volta à altura automática. Posições ficam salvas em fração da tela, então o layout se adapta a outras resoluções.

Dá para **exportar e importar** todas as configurações em JSON na aba *Sobre*.

## Música: Spotify e letras ao vivo

As letras vêm do [LRCLIB](https://lrclib.net), um banco aberto de letras sincronizadas (formato LRC) que não pede chave. O Vigil procura pela faixa exata (título, artista, álbum e duração) e, se não achar, faz uma busca tolerante que remove coisas como "Remastered" e "feat.". Os resultados ficam em cache. Se a sincronia parecer adiantada ou atrasada, ajuste em *⚙ › Música › Ajuste de sincronia*.

De onde vem a música atual (*⚙ › Música › Fonte*):

| Fonte | Precisa de | Letras sincronizadas | Controles |
|---|---|---|---|
| **Spotify Web API** | App próprio no Spotify Developer (grátis, 2 min) e abrir via `http://127.0.0.1:5173` ou HTTPS | ✅ | ✅ (Premium) |
| **Sistema** (Wallpaper Engine / Lively) | Nada: lê o que o Windows está tocando | ✅ no Wallpaper Engine | — |

### Conectando o Spotify

1. Rode `node server.js` e abra **http://127.0.0.1:5173**. O Spotify não aceita `localhost`, só o IP de loopback ou HTTPS.
2. Em [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), crie um app:
   - **Redirect URI:** `http://127.0.0.1:5173/`. O painel mostra o endereço exato com um botão de copiar.
   - **APIs:** marque *Web API*.
3. Copie o **Client ID** e cole em *⚙ › Música › Client ID*.
4. Clique em **Conectar ao Spotify** e autorize.

O login usa **Authorization Code com PKCE**, o fluxo indicado para apps sem backend: não há *client secret*, e o token fica só no `localStorage` do seu navegador.

> Apps em *Development Mode* só funcionam para contas adicionadas em *User Management* no dashboard. Tocar, pausar e pular exigem Spotify Premium.

## Como rodar

Não há build nem dependências: é HTML, CSS e JavaScript puros.

```bash
git clone https://github.com/afflictxonn/vigil.git
cd vigil
node server.js        # ou: npm start
```

Abra **http://127.0.0.1:5173**. Em tela cheia (`F`) já funciona como wallpaper.

> Abrir o `index.html` direto (file://) também funciona para o olho. O servidor local só é necessário para o login do Spotify.

### Atalhos (navegador)

| Tecla | Ação |
|---|---|
| `S` | Abrir/fechar configurações |
| `E` | Modo de edição dos widgets |
| `H` | Esconder/mostrar widgets |
| `F` | Tela cheia |
| `G` | Rajada de glitch |
| Clique | Assusta o olho |
| `Esc` | Fecha o painel e sai da edição |

## Como funciona (técnico)

A renderização tem **duas passadas** em WebGL 1:

1. **Olho → textura de células.** Um fragment shader roda numa textura do tamanho da grade de caracteres (ex.: 229×82), um texel por célula. Para o centro de cada célula ele calcula a normal de uma esfera, rotaciona pelo olhar (yaw/pitch) e decide se ali há íris, pupila, esclera, pálpebra ou pele. Grava a **luminância** (que escolhe o glifo) e o **"sangue"** (mistura entre a cor base e a cor de destaque).
2. **Células → glifos.** Um segundo shader, em tela cheia, descobre a célula de cada pixel, lê o texel, escolhe o glifo num **atlas** gerado em runtime com canvas 2D e aplica glitch, cintilação e scanlines.

As veias são **isolinhas de ruído com domain warping**. A distância até a isolinha é dividida pelo gradiente, o que mantém as linhas finas e com largura constante. Elas ficam no espaço do globo ocular, então acompanham a rotação do olho.

```
js/
├── core/      util.js (eventos, DOM) · store.js (configurações em localStorage)
├── eye/       shaders.js · renderer.js · brain.js (comportamento) · themes.js
├── media/     media.js (fontes de "tocando agora") · spotify.js (PKCE) · lyrics.js (LRCLIB)
├── widgets/   manager.js (layout, arrastar, redimensionar) · um arquivo por widget
├── ui/        panel.js (painel de configurações com abas extensíveis)
└── main.js    loop, resize, entrada
server.js      servidor estático sem dependências (127.0.0.1:5173)
```

### Criando um widget

Crie `js/widgets/meu-widget.js`, inclua no `index.html` e registre:

```js
Vigil.widgets.define('meu-widget', {
  name: 'Meu widget',
  description: 'Aparece no painel',
  defaults: { w: 300, opts: { texto: 'olá' } },
  options: [{ key: 'texto', label: 'Texto', type: 'text' }], // toggle | select | range | text | textarea
  mount(body, opts, ctx) {
    body.textContent = opts.texto;
    const iv = setInterval(() => {}, 1000);
    return { destroy: () => clearInterval(iv) };            // chamado ao remover/remontar
  },
});
```

## Versionamento

O projeto segue [SemVer](https://semver.org/lang/pt-BR/). Cada mudança relevante ganha uma **tag** (`vX.Y.Z`). Veja o [CHANGELOG](CHANGELOG.md).

## Licença

[MIT](LICENSE)
