# Z.A.R. — Urban Threat Simulation

Jogo de estratégia e simulação que roda inteiro no navegador. Você é o governo e a defesa de uma cidade real vista de cima. Os moradores vivem sozinhos: trabalham, comem, dirigem, fogem, se escondem e ajudam a família. Você não controla ninguém diretamente, só o sistema que os protege.

## Como jogar

1. Baixe o projeto (botão **Code → Download ZIP** no GitHub) e extraia a pasta.
2. Dê dois cliques em `index.html`.

Não precisa instalar nada, nem de servidor, conta ou internet. Só a busca de cidades novas pelo nome usa internet. É preciso um navegador atual com WebGL 2; o jogo foi testado no Chromium.

No celular, use o jogo por um link: abrir o `index.html` de dentro de um ZIP não funciona bem em Android e iPhone.

Para começar rápido: **Nova partida → Sandbox → Paraty → Abrir**. Depois, aba **Ameaças → Iniciar invasão**, e aba **Defesa** para escolher um equipamento e clicar no mapa.

| Ação | Mouse e teclado | Toque |
|---|---|---|
| Mover o mapa | arrastar, W A S D | um dedo |
| Aproximar | roda | dois dedos |
| Girar e inclinar | botão direito + arrastar, Q E R F | girar dois dedos; subir ou descer os dois juntos inclina |
| Selecionar, acompanhar | clique, clique duplo | toque |
| Enviar tropas | botão direito | aba Tropas → Avançar |
| Pausar, velocidade | Espaço, 1 2 3 4 | barra inferior |

## O que tem

- 16 cidades reais, de Hallstatt (364 prédios) a Nova York (103 mil prédios).
- Importação de cidades pelo nome, por arquivo do OpenStreetMap ou por imagem, e um editor para corrigir o mapa.
- 14 espécies hostis com comportamentos próprios, mais humanos, zylar, sintéticos e fauna.
- 525 equipamentos, 10 ordens de tropa, medidas de governo e pesquisa.
- Explosões, incêndios que se espalham, desabamentos, ruas bloqueadas e pontes que caem.
- Campanha com 10 missões, mais 7 modos e um editor de cenários.
- Partidas salvas no próprio navegador.

O que está pronto, o que é parcial e o que falta está em [docs/TECNICO.md](docs/TECNICO.md).

## Desenvolvimento

```
npm install
npm run build   # gera dist/zar.js a partir de src/
npm test        # simulação e navegador (precisa do Playwright com Chromium)
```

## Créditos e licenças

- Mapas: © OpenStreetMap contributors e Overture Maps Foundation, sob [ODbL](https://opendatacommons.org/licenses/odbl/). Os arquivos em `dist/cities` são derivados desses dados e seguem a mesma licença.
- Relevo: Terrain Tiles (Mapzen, AWS Open Data).
- Desenho: [PixiJS](https://pixijs.com) (MIT) e [earcut](https://github.com/mapbox/earcut) (ISC).

O projeto foi inspirado no gênero de *Zombies Aren't Real*. Não usa código, imagens nem textos daquele jogo.
