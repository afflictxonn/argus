# Changelog

Todas as mudanças relevantes do Argus. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado
- Modelos prontos **Aflição** e **Pinkie Pie**, que também trazem o layout completo dos widgets
- Tema de cores **Chiclete** (rosa) para o olho
- Design de olho **Ghoul**: esclera negra, íris vermelha em anéis concêntricos, pupila em alvo e veias vermelhas que saem da íris e pulsam; e o modelo pronto **Ghoul**
- **Em volta do olho**, para qualquer design: veias, tentáculos, rachaduras ou chamas, com quantidade e alcance ajustáveis

### Mudado
- O visual padrão agora é a **Aflição**: olho Osso com 20% de opacidade, sem glitch, piscando pouco e com olhar lento, cursor que some quando parado, e letra grande ao centro com o visualizador discreto embaixo. Quem já usa o Argus mantém as próprias configurações
- O modelo **Clássico** (o antigo padrão carmesim) e os demais modelos aplicam o olho clássico completo, em vez de herdar o padrão atual

## [1.0.0] — 2026-12-05

Primeira versão estável, agora com o nome **Argus**.

### Adicionado
- Design de olho **Beast** (íris estriada, anel negro no limbo, pupila dilatada e brilhante, esclera injetada, pele texturizada), ao lado do **Clássico**
- Mudar o tempo da música clicando ou arrastando na barra de progresso, ou clicando numa linha da letra (Spotify)
- Letra em tela cheia (tecla `L`), com fundo, opacidade, tamanho, fonte, alinhamento, espaçamento e elementos configuráveis
- Predefinições: modelos prontos e predefinições próprias salvas no navegador, exportáveis como arquivo `.json` e importáveis
- Novas opções do olho: opacidade, tema personalizado, brilho, contraste, cintilação, vinheta, tamanho da íris e da pupila, abertura das pálpebras, velocidade e alcance do olhar, tempo até o sono e susto ao clicar
- Opção de cursor (mira, seta ou some quando parado) e intervalo de consulta do Spotify
- Desfazer/refazer (`Ctrl+Z`, `Ctrl+Y`) para qualquer mudança de configuração, também por botões no painel
- Visualizador em estilo equalizador de LEDs: blocos segmentados, cores em arco-íris/tema/calor/uma cor, picos flutuantes e reflexo
- Rolagem manual da letra (roda do mouse ou arraste), com retorno automático à linha atual
- Visualizador e pupila reagem à música também no navegador: captura do áudio do PC/guia, microfone ou modo simulado
- Seletor de cor próprio (área de saturação/brilho, matiz, hexadecimal, conta-gotas, cores dos temas e recentes)
- Menus de seleção próprios, com prévia das fontes e dos conjuntos de caracteres e navegação pelo teclado
- Controles de música com ícones (play/pause em destaque) e miniaturas em ASCII no seletor de design do olho
- Personalização completa de cada widget: âncora em 9 pontos da tela ou posição livre, tamanho, opacidade, fonte (incluindo fontes instaladas), peso, alinhamento, espaçamento, cor do texto e de destaque, sombra, estilo/cor/opacidade/desfoque do fundo, cantos, espaçamento interno e borda
- "Aplicar a todos" copia o estilo de um widget para os demais; "Padrão" volta o estilo ao original
- Posição do olho ajustável (controles ou arrastando no modo de edição)
- Painel redesenhado: cartão flutuante com desfoque, abas com ícones, amostras de tema, controles segmentados e grade de âncoras

### Corrigido
- O áudio simulado não mexe mais no olho: antes, com "Pupila reage ao áudio" ligado, cada batida falsa disparava glitch e a tela tremia sem parar
- O glitch por batida (áudio real) ficou limitado a um a cada 1,5 s e proporcional ao glitch configurado
- O aviso flutuante deixava uma mancha borrada na tela depois de sumir
- Widgets sobrepostos borravam o de baixo: o desfoque de fundo agora vem desligado por padrão (continua como opção)
- Capa em ASCII: agora nítida e com as cores da própria capa, em vez de uma mancha vermelha pequena

### Removido
- Aviso "aguardando áudio" do visualizador
- Integração com o Wallpaper Engine (`project.json`, propriedades, mídia e áudio do WE). O Lively continua suportado
- Botão de configurações na tela e atalho `S`: o painel agora abre só com `Shift + Tab`

### Alterado
- O projeto agora se chama **Argus** (antes Vigil). Configurações, login do Spotify e cache de letras salvos com o nome antigo são migrados automaticamente
- O glitch usa as cores do tema em vez de um vermelho fixo
- O título da página passa a ser só "argus"
- Seção "Letra em tela cheia" reorganizada, com miniaturas para o tipo de fundo
- Olho redesenhado de forma mais simples: íris lisa, um único brilho e só o contorno das pálpebras (sem fibras, veias, cílios, poros ou rugas)
- Novo conjunto de caracteres **Mínimo** (`.:-=+*#`) como padrão; caractere 13px, glitch 15% e scanlines desligadas por padrão
- Fonte padrão passa a ser a **Inter** (sans); a gótica continua disponível como opção de fonte em qualquer widget
- Widgets minimalistas: fundo translúcido com cantos arredondados, sem bordas, cantoneiras ou brilhos; rótulos discretos
- Configurações salvas que ainda estavam nos padrões antigos são migradas automaticamente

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

[0.4.0]: https://github.com/afflictxonn/argus/releases/tag/v0.4.0
[0.3.0]: https://github.com/afflictxonn/argus/releases/tag/v0.3.0
[0.2.0]: https://github.com/afflictxonn/argus/releases/tag/v0.2.0
[0.1.0]: https://github.com/afflictxonn/argus/releases/tag/v0.1.0
