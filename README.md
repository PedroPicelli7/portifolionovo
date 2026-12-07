# Pedro Picelli — Portfólio

Um tour em 3D por um PC em que cada componente conta uma parte da minha história. Abre com a visão de pódio da F1 (eu no P1, com holofotes e confete). Ao rolar, o sistema liga e a câmera percorre a placa-mãe: trilhas luminosas levam dados do processador, que sou eu, até cada peça.

## Visualizar

O site usa módulos JavaScript, então precisa de um servidor local (abrir o `index.html` direto do disco não carrega a cena 3D):

```bash
npx serve .
```

Na Vercel funciona sem configuração: é um site estático, sem etapa de build.

## Capítulos

| # | Componente | Conteúdo |
|---|------------|----------|
| 00 | Pódio | Abertura: foto no P1, tarja de transmissão e dados rápidos |
| 01 | Processador | Quem sou eu; os 8 núcleos são minhas qualidades |
| 02 | Memória RAM | Tecnologias, um pente por área |
| 03 | Placa de vídeo | O que eu construo: sites, aplicativos e experiências 3D |
| 04 | Saídas | Mídia da igreja: telão (HDMI), iluminação (DMX) e transmissão (LIVE) |
| 05 | SSD | Projetos em cards 3D clicáveis |
| 06 | BIOS | Trajetória em formato de boot log |
| 07 | Conecte-se | Contato, com o PC inteiro ao fundo |

## Arquivos

- `index.html`: todo o conteúdo, legível mesmo sem a cena 3D.
- `styles.css`: tema, capítulos, painéis e regras para celular.
- `story.js`: lê a rolagem, mostra os textos (`data-show="início,fim"`), atualiza o índice, a barra de progresso e o projeto da frente.
- `app.js`: a cena 3D (three.js): pódio, placa-mãe, componentes, trilhas, pulsos de dados, cards e roteiro da câmera.
- `assets/vendor/`: three.js r170 e módulos de ambiente e pós-processamento, com a licença MIT.
- `assets/pedro.webp`, `assets/icon.svg`, `assets/fonts/`: foto, ícone e fontes Geist.

## Personalizar

- **Textos e projetos**: edite `index.html`. Cada `<article class="project">` vira um card 3D; as cores vêm de `data-color` e `data-ink`.
- **Texto gravado no processador**: função `cpu()` em `app.js`.
- **Posição da câmera em cada capítulo**: objeto `VIEWS` e função `chapterPose()` em `app.js`.
- **Duração de cada capítulo**: `--len` em cada `<section class="chapter">`.
- **Cores**: variáveis no início de `styles.css` e constantes `LIME`, `VIOLET` e `RED` em `app.js`.

## Qualidade

Testado em 1440×900, 1280×680, 390×844 e 360×640:

- nenhum texto cortado e sem rolagem horizontal;
- fontes de no mínimo 12 px e áreas de toque de no mínimo 44 px;
- nenhuma violação WCAG 2.1 AA no axe-core;
- navegação por teclado: o conteúdo focado aparece e só o projeto visível entra na ordem do Tab;
- sem JavaScript, todo o conteúdo aparece (projetos em lista); com movimento reduzido, confete, pulsos e ventoinhas param.

## Contato

[LinkedIn](https://www.linkedin.com/in/pedropicelli/) · [GitHub](https://github.com/PedroPicelli7) · [WhatsApp](https://wa.me/5519989767179)
