# Pedro Picelli — Portfólio

Uma volta em 3D pela minha história. A rolagem é o acelerador: as luzes de largada apagam, a câmera dispara até a minha foto e depois visita cada núcleo de uma rede que conecta tudo ao meu perfil: código, palco (mídia da igreja), projetos, trajetória e contato.

## Visualizar

O site usa módulos JavaScript, então precisa de um servidor local (abrir o `index.html` direto do disco não carrega a cena 3D). Na pasta do projeto:

```bash
npx serve .
```

ou

```bash
python3 -m http.server
```

Na Vercel funciona sem configuração: é um site estático, sem etapa de build.

## Capítulos

| # | Capítulo | Na tela | Na cena 3D |
|---|----------|---------|------------|
| 01 | Largada | Luzes de largada e nome | A rede vista de longe |
| 02 | Visão do piloto | "Sou Pedro. Movido a ideias." | Voo em alta velocidade até a foto, que passa e some |
| 03 | Quem sou eu | Texto, qualidades e telemetria | Foto no centro com qualidades em órbita |
| 04 | Código + IA | Sites, aplicativos e IA | Núcleo com tecnologias conectadas |
| 05 | Palco | Telão, iluminação e transmissão | Telão animado, feixes de luz e nó "ao vivo" |
| 06 | Garagem | Projeto da frente | Cards 3D clicáveis |
| 07 | Trajetória | Etec, FAM e estágio | Corrente de setores |
| 08 | Bandeirada | Contato | A rede inteira, com nós de contato clicáveis |

## Arquivos

- `index.html`: todo o conteúdo, legível mesmo sem a cena 3D.
- `styles.css`: tema, painel de onboard, capítulos e regras para celular.
- `story.js`: lê a rolagem, mostra os textos (`data-show="início,fim"`), acende as luzes e atualiza o painel.
- `app.js`: a cena 3D (three.js): rede, foto, núcleos, cards, pulsos, rastros de velocidade e roteiro da câmera.
- `assets/vendor/`: three.js r170 e os módulos de pós-processamento (brilho), com a licença MIT.
- `assets/pedro.webp`, `assets/icon.svg`, `assets/fonts/`: foto, ícone e fontes Geist.

## Personalizar

- **Textos e projetos**: edite `index.html`. Cada `<article class="project">` vira um card 3D; as cores do card vêm de `data-color` e `data-ink`.
- **Telemetria**: ajuste os valores em `data-value` (0 a 100) no capítulo "Quem sou eu".
- **Qualidades em órbita e itens dos núcleos**: listas em `center()`, `codeHub()`, `stageHub()`, `careerHub()` e `contactHub()`, em `app.js`.
- **Duração de cada capítulo**: `--len` em cada `<section class="chapter">` (quanto maior, mais rolagem).
- **Cores**: variáveis no início de `styles.css` e constantes `LIME`, `VIOLET` e `RED` em `app.js`.

## Acessibilidade

- Sem WebGL, a cena não aparece e a página mostra todo o conteúdo, com os projetos em lista.
- Com "movimento reduzido" ativado no sistema, desfoques, granulado, rastros e animações contínuas são desligados.
- Todos os links da cena 3D também existem como links comuns na página.

## Contato

[LinkedIn](https://www.linkedin.com/in/pedropicelli/) · [GitHub](https://github.com/PedroPicelli7) · [WhatsApp](https://wa.me/5519989767179)
