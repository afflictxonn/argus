# Changelog

Todas as mudanças relevantes do Vigil. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em [SemVer](https://semver.org/lang/pt-BR/).

## [0.1.0] — 2026-12-04

### Adicionado
- Olho 3D esférico renderizado em ASCII com WebGL (duas passadas: olho → células → glifos)
- Esclera com veias que acompanham a rotação, íris fibrosa com colarete e criptas, brilho na córnea, pálpebras, cílios, dobras e pele
- Comportamento: segue o cursor com sacadas e micro-sacadas, pupila que respira, reflexo à luz, reação a cliques e a movimentos bruscos, pupila em fenda quando ameaçado, piscadas (às vezes duplas), tédio, sono e susto
- Efeito de glitch (faixas deslocadas, caracteres embaralhados, aberração cromática), cintilação e scanlines
- 6 temas e 5 conjuntos de caracteres, configurações persistidas em localStorage
- Servidor estático local sem dependências (`node server.js`)

[0.1.0]: https://github.com/afflictxonn/vigil/releases/tag/v0.1.0
