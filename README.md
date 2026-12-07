# Pedro Picelli — Portfólio

Portfólio pessoal com projetos de desenvolvimento web, formação e contatos. Feito com HTML, CSS e JavaScript, com layout responsivo e animações que respeitam a preferência por movimento reduzido.

## Visualizar

Abra `index.html` no navegador. O conteúdo funciona sem instalar dependências e também sem JavaScript; o script adiciona as animações de entrada.

## Arquivos

- `index.html`: apresentação, cinco projetos, formação e contatos.
- `styles.css`: tema, tipografia, layout e regras para telas menores.
- `script.js`: animações ao rolar a página.
- `scene.js`: cena 3D em WebGL puro, sem bibliotecas (veja abaixo).
- `assets/pedro.webp`: foto do perfil.
- `assets/icon.svg`: ícone da aba.
- `assets/fonts/`: fontes locais Geist e Geist Mono, com suas licenças.

## Personalizar

Edite os textos e links em `index.html`. Cada `<article class="project-card">` representa um projeto. Se adicionar ou remover projetos, atualize também os contadores da navegação e dos cartões.

As cores principais estão nas variáveis `--background`, `--foreground` e `--primary`, no início de `styles.css`. O tempo das animações fica em `duration`, no arquivo `script.js`.

## Cena 3D

Cerca de 9 mil partículas (5 mil no celular) mudam de forma conforme a rolagem: esfera no início, galáxia nos projetos, nó no "Sobre mim" e a palavra "olá." no contato. O cursor afasta as partículas, e um clique fora de links gera uma onda de choque.

- Para trocar a palavra do contato, altere `text("olá.")` em `scene.js`.
- Posição, tamanho e brilho de cada etapa ficam em `desktopFrames` e `mobileFrames`.
- Sem WebGL, o canvas é removido e o site continua igual. Com movimento reduzido, a esfera aparece parada.

## Publicar

Este é um site estático: publique a pasta principal do repositório, mantendo `index.html`, `styles.css`, `script.js`, `scene.js` e `assets/` juntos. Não há etapa de compilação nem dependência de um servidor de aplicação.

Use o endereço definitivo da hospedagem no QR code do currículo.

## Projetos

- [BaseMKT](https://base-mkt.vercel.app/auth.html)
- [PHLOX — E-commerce 3D](https://ecommerce-3d-demo.vercel.app)
- [InfinityPass](https://infinitypass-lp.vercel.app)
- [Elcomerc](https://elcomerc.vercel.app)
- [Portfólio anterior](https://portifolio-pearl-seven-21.vercel.app)

## Contato

[LinkedIn](https://www.linkedin.com/in/pedropicelli/) · [GitHub](https://github.com/PedroPicelli7) · [WhatsApp](https://wa.me/5519989767179)
