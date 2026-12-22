# Documentação técnica

Estado em 22 de dezembro de 2026, versão 0.1.0. O jogo é jogável do começo ao fim, mas o projeto **não está completo**: veja "Parcial" e "Pendente".

## Como o jogo funciona por dentro

A simulação roda em um Web Worker e não sabe onde a câmera está. A cada 0,1 s ela calcula um passo; 1 segundo de simulação vale 1 minuto na cidade. A tela recebe só o retrato do momento e desenha com PixiJS (WebGL 2).

Ninguém deixa de existir por estar fora da tela. O P.M.G. pode reduzir a frequência de decisão de moradores calmos e a qualidade do desenho, mas nunca apaga entidades nem usa a câmera como critério.

| Parte | Arquivos | Função |
|---|---|---|
| Simulação | `src/sim/sim.js`, `world.js`, `agents.js`, `core.js`, `worker.js` | relógio, malha de colisão, prédios, ruas, pessoas |
| Inteligência | `src/sim/brain.js`, `actions.js`, `species.js` | escolha por utilidade, árvores de passos, estados, memória, personalidade |
| Caminhos | `src/sim/nav.js` | rotas pela malha de ruas, desvio local, campos de distância |
| Veículos | `src/sim/vehicles.js` | trânsito, engarrafamento, abandono, emergências |
| Tropas | `src/sim/units.js` | esquadrões, 10 ordens, aeronaves, barcos |
| Equipamentos | `src/sim/catalog.js`, `equip.js` | 525 itens em 25 categorias, desbloqueio, efeitos |
| Destruição | `src/sim/combat.js` | explosões, fogo, fumaça, desabamento, pontes, árvores |
| Governo | `src/sim/gov.js`, `scenarios.js` | medidas, pesquisa, campanha, modos, vitória e nota |
| P.M.G. | `src/sim/governor.js` | mede e ajusta o processamento |
| Salvamento | `src/sim/save.js`, `src/store.js` | blocos de estado no IndexedDB; só regrava o que mudou |
| Desenho e câmera | `src/render/` | malhas dos prédios, sprites, efeitos, câmera |
| Interface | `src/ui/` | menus, painéis, editor de mapas, editor de cenários |
| Importação | `src/import/geo.js`, `image.js` | OpenStreetMap e imagens |
| Dados | `dist/cities/`, `tools/` | cidades prontas e scripts que as geraram |

`index.html` carrega `dist/zar.js`, gerado a partir de `src/` por `npm run build`.

## Concluído e testado

| Área | O que funciona |
|---|---|
| Cidades | 16 cidades com ruas, prédios, água, pontes e relevo reais: de Hallstatt (364 prédios) a Nova York (103.132) |
| Moradores | 196 ações no total das espécies, 12 traços de personalidade, memória de perigos, abrigos, comida e família |
| Ameaças | 14 espécies hostis com ações próprias, combinadas à vontade; surgem nas bordas, no centro, na água, por infecção, por mutação ou em pontos marcados |
| Trânsito | 8 tipos de veículo civil e de emergência; engarrafam, batem quando o motorista foge em pânico, atropelam ameaças, são abandonados e bloqueiam a rua |
| Defesa | 525 equipamentos; cada um foi acionado e o efeito conferido |
| Tropas | 10 ordens e áreas de atuação desenhadas no mapa |
| Destruição | prédios, muros, pontes e árvores caem; destroços mudam as rotas; o fogo se espalha |
| Câmera | 8 modos, aproximação, giro, inclinação, arraste e acompanhamento; 11 camadas de mapa |
| Modos | Campanha (10 missões), Sandbox, Simulação livre, Defesa, Sobrevivência, Invasão alienígena, Multiespécies, Personalizado e Editor de cenários |
| Mapas | importação por imagem e editor de correção |
| Salvamento | manual e automático (a cada minuto); o estado recarregado é idêntico ao salvo |

## Parcial

- **Importação on-line por nome:** a conversão foi testada com uma resposta simulada do OpenStreetMap. A busca real não pôde ser feita, porque o ambiente de desenvolvimento bloqueia esses endereços.
- **Importação por imagem:** foi testada com um mapa desenhado, de cores definidas. Fotos aéreas exigem mais correção no editor. A imagem não informa alturas, então o jogo as estima.
- **Transporte de tropas:** veículos de transporte trazem um esquadrão junto. Embarcar e desembarcar durante a partida não existe.
- **Escalada:** humanos sobem em prédios por dentro. Nenhuma criatura escala paredes por fora.
- **Regiões distantes:** a simulação delas não é trocada por médias. Cada pessoa continua individual, com atualização menos frequente quando está calma. Só o desenho e as camadas do mapa usam contagem agregada.
- **Cercas, muros e postes reais:** não vêm nos dados. Muros e cercas existem quando o jogador os constrói.
- **Prédios:** portas, janelas e fachadas são geradas pelo jogo; os dados trazem contorno, altura e, em parte, o uso.

## Pendente

- Interior visível dos prédios.
- Som. A especificação não pede, mas o jogo está mudo.
- Ampliar o repertório de ações de 196 para mais de 500.
- Teste em placa de vídeo comum, Firefox, Safari e celulares reais.

## Problemas conhecidos

- Em cidades muito espalhadas, como Brasília e Banff, os zumbis errantes demoram a alcançar as primeiras pessoas. Em 90 segundos de simulação morderam 0 pessoas em Brasília e 3 em Banff.
- Em Veneza, o mapa tem passagens por baixo de prédios. Quem passa por elas aparece sob o telhado.
- Veneza quase não tem trânsito, porque a cidade real quase não tem ruas para carros.
- Em 8×, Nova York não acompanha a velocidade pedida: a média medida sustenta cerca de 5×. O P.M.G. reduz a frequência de atualização, e isso aparece na aba P.M.G.

## Testes

Executados em 22 de dezembro de 2026 no Chromium. `npm test` roda 20 grupos. Os 19 de antes do ajuste para celular passaram todos; depois dele repeti os grupos de celular, controles, mapa e editor, que também passaram.

### Os 14 passos de jogabilidade

Feitos por cliques em um navegador de verdade, em Paraty, Holambra e Veneza. Todos passaram nas três cidades, na versão entregue. Números de Paraty:

| Passo | Resultado |
|---|---|
| 1. Abrir uma cidade | Paraty, 4.220 prédios |
| 2. Iniciar a simulação | relógio de 4,8 s para 24,2 s |
| 3. Humanos caminham sozinhos | 145 de 145 moradores na rua mudaram de lugar |
| 4. Veículos circulam | 76 de 134 andaram; os outros estavam estacionados ou parados |
| 5. Iniciar uma invasão | 70 zumbis ativos |
| 6. Zumbis procuram humanos | até 17 perseguindo ao mesmo tempo (35 em Holambra, 25 em Veneza) |
| 7. Humanos reagem e fogem | 6 de 6 moradores com um zumbi a menos de 25 m reagiram (3 de 3 em Holambra, 12 de 12 em Veneza) |
| 8. Ninguém atravessa construções | 4.016 posições conferidas, 0 dentro de parede |
| 9. Aproximar e afastar | 2.789 m, 49 m, 265 m |
| 10. Mudar o ângulo | inclinação e giro alterados |
| 11. Usar recurso de defesa | metralhadora instalada e míssil lançado |
| 12. Ver as consequências | 32 disparos, 8 hostis eliminados, 12 prédios atingidos |
| 13. Pausar e retomar | relógio parou e voltou |
| 14. Salvar, recarregar a página e carregar | estado idêntico |

O que falhou antes e como foi resolvido:

- **Passo 6, Holambra:** os zumbis surgiam no meio do mapa, longe das casas. Agora surgem no centro povoado, e o teste observa por mais tempo.
- **Passo 8, Veneza:** o teste contava passagens cobertas reais como parede. Agora elas são contadas à parte.
- **Passo 7, Holambra:** o teste exigia um número fixo de pessoas fugindo, o que depende de quantas cruzam com zumbis. Medi o comportamento, vi que todos os que cruzavam reagiam, e o critério passou a ser a proporção de quem reage (mínimo de 80%).

### Regras da simulação

| Verificação | Resultado |
|---|---|
| Batidas no trânsito | nenhuma em 2,5 min de cidade calma; em cidades sob ataque, de 2 a 26 |
| Colisão | 0 violações em 116.805 posições; 0 de 203 carros dentro de prédio |
| Câmera não influencia | resultado idêntico com câmeras diferentes após 90 s |
| Fora da tela | 500 de 500 moradores continuam existindo e 319 se deslocaram |
| Salvamento incremental | 9 de 9 blocos sem mudança não foram regravados |
| Ponte destruída | a rota passou de 1 para 28 trechos |
| Evacuação | 221 de 400 saíram em 4 minutos |
| Incêndio | espalhou-se para 7 prédios e os bombeiros apagaram |
| Reação ao perigo | 3 de 3 em Holambra, 13 de 13 em Paraty e 28 de 28 em Veneza |
| Mutação | 5 criaturas mudaram de espécie sem criar nem apagar ninguém |
| Vitória | partida encerrada com nota e continuada depois |
| Equipamentos | 525 de 525 com efeito medido |
| Espécies hostis | 14 de 14 com ações próprias |

### Interface

| Verificação | Resultado |
|---|---|
| Importação por imagem | 71 de 71 prédios, 59 trechos de rua, 5 de ponte |
| Conversão do OpenStreetMap (resposta simulada) | 567 de 567 prédios; ninguém sobre o rio |
| Editor de mapas e de cenários | todas as ferramentas; o mapa criado é jogável |
| Governo e tropas | 6 de 6 medidas e 10 de 10 ordens mudam a simulação |
| Celular simulado (iPhone 13 em pé e deitado, Pixel 7) | mover, aproximar, girar e inclinar com os dedos; 7 de 7 painéis cabem na tela; toque instala equipamento |

### Desempenho da simulação

Medido sem desenho, em um servidor de 4 núcleos. O orçamento é de 100 ms por passo em 1× e 12,5 ms em 8×.

| Cidade | Moradores | Hostis | Média por passo | 95% até | Pior passo | Memória |
|---|---|---|---|---|---|---|
| Paraty | 600 | 80 | 0,8 ms | 2,0 ms | 13 ms | 25 MB |
| Veneza | 2.600 | 200 | 2,2 ms | 4,1 ms | 11 ms | 83 MB |
| Rio de Janeiro | 6.500 | 400 | 5,0 ms | 8,9 ms | 16 ms | 141 MB |
| São Paulo | 12.000 | 600 | 8,3 ms | 13,9 ms | 26 ms | 158 MB |
| Nova York | 18.000 | 900 | 18,5 ms | 34,2 ms | 77 ms | 314 MB |

Os quadros por segundo só foram medidos em um desenhista por software, sem placa de vídeo (cerca de 10 por segundo). Esse número não representa um computador comum.

## Próximas implementações

1. Testar a importação on-line com cidades reais e ajustar o que falhar.
2. Medir quadros por segundo em placas de vídeo comuns e em celulares.
3. Melhorar a busca dos zumbis em cidades espalhadas.
4. Escalada de paredes por criaturas.
5. Embarque e desembarque de tropas.
6. Som.
