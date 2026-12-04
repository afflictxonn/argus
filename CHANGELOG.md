# Changelog

Todas as mudanças relevantes do Vigil. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em [SemVer](https://semver.org/lang/pt-BR/).

## [0.4.0] — 2026-12-04

### Adicionado
- Integração com o **Wallpaper Engine**: `project.json` com propriedades (tema, caracteres, tamanho, glitch, pupila, olhar, cidade do clima, widgets, botão), áudio reativo, mídia do sistema (título, artista, capa, play/pause e posição, então a letra sincroniza sem precisar do Spotify), pausa e FPS do host
- Integração com o **Lively**: `LivelyInfo.json`, áudio reativo e "tocando agora"
- Pupila pulsa com os graves, batidas fortes causam glitch
- Widget **Visualizador**: espectro em blocos ASCII, espelhado ou não
- Imagem de preview para os hosts

### Corrigido
- A letra passa a sincronizar sozinha quando a posição da faixa chega depois da letra
- A capa é atualizada quando chega depois do título (Wallpaper Engine)

## [0.3.0] — 2026-12-04

### Adicionado
- Núcleo de mídia com múltiplas fontes (Spotify, Sistema), prioridade automática e interpolação da posição da faixa
- Integração com a Spotify Web API via Authorization Code + PKCE (sem backend), com refresh de token, backoff em 429 e controles de reprodução
- Letras via LRCLIB: busca exata e busca tolerante, parser LRC, cache local
- Widget **Tocando agora**: capa tingida, em ASCII ou original, progresso e controles
- Widget **Letras**: letra sincronizada com karaokê, rolagem proporcional quando só existe letra sem tempos, ajuste de sincronia
- Aba *Música* no painel com passo a passo do Spotify
- Opção de esconder widgets de música quando nada está tocando

## [0.2.0] — 2026-12-04

### Adicionado
- Sistema de widgets: ligar/desligar, arrastar, redimensionar, múltiplas instâncias, opções por widget (escala, opacidade, moldura), layout salvo em fração da tela
- Widgets **Relógio** (fonte gótica, data por extenso, fase da lua, fuso), **Citação** (literatura sombria + citações próprias), **Clima** (Open-Meteo) e **Notas**
- Painel de configurações com abas *Olho*, *Widgets* e *Sobre*, extensível por outros módulos
- Exportar/importar configurações em JSON
- Atalhos `S`, `E`, `H` e `Esc`

## [0.1.0] — 2026-12-04

### Adicionado
- Olho 3D esférico renderizado em ASCII com WebGL (duas passadas: olho → células → glifos)
- Esclera com veias que acompanham a rotação, íris fibrosa com colarete e criptas, brilho na córnea, pálpebras, cílios, dobras e pele
- Comportamento: segue o cursor com sacadas e micro-sacadas, pupila que respira, reflexo à luz, reação a cliques e a movimentos bruscos, pupila em fenda quando ameaçado, piscadas (às vezes duplas), tédio, sono e susto
- Efeito de glitch (faixas deslocadas, caracteres embaralhados, aberração cromática), cintilação e scanlines
- 6 temas e 5 conjuntos de caracteres, configurações persistidas em localStorage
- Servidor estático local sem dependências (`node server.js`)

[0.4.0]: https://github.com/afflictxonn/vigil/releases/tag/v0.4.0
[0.3.0]: https://github.com/afflictxonn/vigil/releases/tag/v0.3.0
[0.2.0]: https://github.com/afflictxonn/vigil/releases/tag/v0.2.0
[0.1.0]: https://github.com/afflictxonn/vigil/releases/tag/v0.1.0
