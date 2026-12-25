# Z.A.R. — Urban Threat Simulation

Jogo de estratégia e simulação que roda inteiro no navegador. Você é o governo e a defesa de uma cidade real vista de cima. Os moradores vivem sozinhos: trabalham, comem, dirigem, lembram do que viram, conversam, fogem, se escondem e procuram a família. Você não controla ninguém diretamente, só o sistema que os protege.

## Como jogar

1. Baixe o projeto (botão **Code → Download ZIP** no GitHub) e extraia a pasta.
2. Dê dois cliques em `index.html`.

Não precisa instalar nada, nem de servidor, conta ou internet. Só a busca de cidades novas pelo nome usa internet. É preciso um navegador atual com WebGL 2; o jogo foi testado no Chromium.

No celular, use o jogo por um link: abrir o `index.html` de dentro de um ZIP não funciona bem em Android e iPhone.

**Primeira vez?** Escolha **Tutorial** no menu. São 12 passos jogados de verdade, numa cidade pequena. Dá para pular, recomeçar e repetir qualquer um.

**Quer ir direto?** **Nova partida → Sandbox → Paraty → Abrir**. Depois, aba **Ameaças → Iniciar invasão**, e aba **Defesa** para escolher um equipamento e clicar no mapa.

| Ação | Mouse e teclado | Toque |
|---|---|---|
| Mover o mapa | arrastar, W A S D | um dedo |
| Aproximar | roda | dois dedos |
| Girar e inclinar | botão direito + arrastar, Q E R F | girar dois dedos; subir ou descer os dois juntos inclina |
| Selecionar, acompanhar | clique, clique duplo | toque |
| Enviar tropas | botão direito | aba Tropas → Avançar |
| Pausar, velocidade | Espaço, 1 2 3 4 | barra inferior |
| Ligar e desligar o som | M | botão do alto-falante |

## O que tem

**Pessoas que pensam por conta própria**

- Cada morador só sabe o que viu, ouviu ou alguém contou. Lembra de perigos, abrigos, comida e família, e pode estar errado.
- Tem personalidade, necessidades, medo, laços e um objetivo. Compara alternativas, monta um plano de vários passos e muda de ideia quando a situação muda.
- Quem vê um perigo e consegue se proteger manda mensagem a parentes e amigos. A notícia corre pela cidade, perde certeza a cada repasse e para quando falta sinal de telefone.
- Quem vê uma criatura avisa na hora as pessoas que estão junto. Se ela some de vista, ninguém age como se o perigo tivesse acabado.
- Quem sabe de criaturas por perto muda o dia: evita passeio, volta para casa, espera notícias. Quem tem mais coragem arrisca mais.
- Quem dirige desvia do perigo de que ficou sabendo, dá meia-volta ao ver criaturas na rua e só dirige mal quando está com medo. Quem chama uma ambulância espera por ela.
- Clique em alguém para ver o que a pessoa sente, lembra, pretende fazer, por que escolheu aquilo e o que descartou.
- Acompanhe a história de cada um: de onde saiu, o que viveu e como terminou.

**Ameaças que se adaptam**

- 17 espécies hostis com sentidos e táticas próprios. Três escalam paredes e entram pelo alto.
- Seis tipos de foco, de infestações a bases alienígenas, que nascem onde ninguém olha, crescem, se espalham e geram criaturas.
- Infecção escondida: a pessoa pode não ter sintomas, ou esconder a mordida.

**Uma cidade que funciona**

- 16 cidades reais, de Hallstatt (364 prédios) a Nova York (103 mil prédios).
- Rede elétrica com usina, subestações e transformadores. Sem luz, caem semáforos, hospitais, telefones, bombas de água e equipamentos.
- Clima que muda sozinho, conforme a cidade e o mês. Neblina, tempestade e neve atrapalham quem anda, dirige, voa e enxerga.
- Ônibus, barcos, trens, helicópteros e ambulâncias que embarcam gente de verdade, um por um, e podem ser cercados, engarrafar ou levar alguém infectado.
- Moradores telefonam para a polícia quando veem algo, e a patrulha mais próxima atende. Se as criaturas já saíram dali, ela pergunta aos moradores para onde foram.

**Para jogar**

- 539 equipamentos, 10 ordens de tropa, medidas de governo e pesquisa.
- Campanha com 13 missões, 7 modos, editor de cenários e editor de mapas.
- **Desafio do dia:** a mesma cidade, as mesmas ameaças e as mesmas regras para todo mundo naquela data.
- 36 conquistas, que só saem por algo que aconteceu na partida, e recordes por cidade e modo.
- Som gerado pelo próprio jogo: ambiente, criaturas, armas, clima e música que acompanha a tensão.
- Importação de cidades pelo nome, por arquivo do OpenStreetMap ou por imagem.
- Partidas salvas no próprio navegador.

O que está pronto, o que é parcial e o que falta está em [docs/TECNICO.md](docs/TECNICO.md).

## Desenvolvimento

```
npm install
npm run build   # gera dist/zar.js a partir de src/
npm test        # simulação e navegador (precisa do Playwright com Chromium)
```

`npm test -- sim` roda só a simulação; `npm test -- navegador`, só a interface.

## Créditos e licenças

- Mapas: © OpenStreetMap contributors e Overture Maps Foundation, sob [ODbL](https://opendatacommons.org/licenses/odbl/). Os arquivos em `dist/cities` são derivados desses dados e seguem a mesma licença.
- Relevo: Terrain Tiles (Mapzen, AWS Open Data).
- Desenho: [PixiJS](https://pixijs.com) (MIT) e [earcut](https://github.com/mapbox/earcut) (ISC).

O projeto foi inspirado no gênero de *Zombies Aren't Real*. Não usa código, imagens nem textos daquele jogo.
