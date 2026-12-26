# Documentação técnica

Estado em 26 de dezembro de 2026, versão 0.2.0. O jogo é jogável do começo ao fim. O que ainda é parcial ou não foi testado está nas seções "Parcial", "Não testado" e "Limitações conhecidas".

## Como o jogo funciona por dentro

A simulação roda em um Web Worker e não sabe onde a câmera está. A cada 0,1 s ela calcula um passo; 1 segundo de simulação vale 1 minuto na cidade. A tela recebe só o retrato do momento e desenha com PixiJS (WebGL 2).

Ninguém deixa de existir por estar fora da tela. A mesma semente com as mesmas ordens dá a mesma partida, em qualquer navegador: os sorteios vêm de geradores próprios, com estado salvo, e as contas de seno, potência e afins são feitas por `sim/num.js`, porque as do navegador variam no último dígito de um para outro.

| Parte | Arquivos em `src/` | Função |
|---|---|---|
| Laço e mundo | `sim/sim.js`, `core.js`, `worker.js`, `world.js`, `agents.js`, `num.js` | relógio, malha de colisão, prédios, ruas, entidades, matemática igual em todo navegador |
| Mente dos moradores | `sim/mind.js`, `options.js`, `news.js`, `drive.js`, `explain.js` | percepção, memória, objetivos, planejamento, recados entre conhecidos, decisões ao volante, explicação em palavras |
| Comportamento das criaturas | `sim/brain.js`, `beasts.js`, `actions.js`, `species.js` | utilidade, planos com alternativas, sentidos por espécie |
| Caminhos | `sim/nav.js`, `climb.js`, `roof.js`, `facade.js` | rotas nas ruas, desvios, escalada, telhados |
| Tropas | `sim/units.js`, `tactics.js`, `assault.js`, `police.js` | esquadrões, ordens, recuo e cobertura, ataque a ninhos difíceis de alcançar, chamados à polícia |
| Transporte e trânsito | `sim/transport.js`, `vehicles.js`, `fleet.js` | linhas de evacuação, embarque, carros, serviços de emergência |
| Infecção | `sim/infection.js` | incubação, sintomas, contágio, triagem, isolamento |
| Focos | `sim/nests.js`, `nestdata.js` | ninhos, crescimento, expansão, descoberta |
| Energia | `sim/grid.js`, `power.js`, `blackout.js`, `gridview.js` | rede da cidade, cargas, defeitos, efeitos do apagão, consertos |
| Clima | `sim/weather.js` | estado do tempo por cidade, mês e hora |
| Equipamentos e destruição | `sim/catalog.js`, `equip.js`, `combat.js` | 539 itens, explosões, fogo, desabamentos |
| Governo e modos | `sim/gov.js`, `scenarios.js`, `daily.js`, `feats.js`, `replay.js` | medidas, campanha, desafio do dia, conquistas, conferência de partidas |
| Histórias | `sim/story.js` | trajetória de cada pessoa e casos marcantes |
| P.M.G. | `sim/governor.js` | mede e ajusta o processamento |
| Salvamento | `sim/save.js`, `store.js`, `progress.js` | partidas em blocos no IndexedDB, conquistas e recordes |
| Som | `audio/`, `sim/soundscape.js` | síntese, mistura, música em camadas |
| Desenho | `render/` | malhas, sprites, efeitos, câmera, rede elétrica |
| Interface | `ui/` | menus, painéis, tutorial, editores |
| Importação | `import/geo.js`, `image.js` | OpenStreetMap e imagens |
| Classificação on-line | `rank.js` | só a ligação; não existe servidor |

`index.html` carrega `dist/zar.js`, gerado a partir de `src/` por `npm run build`.

## Como um morador decide

1. **Percebe** só o que alcança: visão limitada por paredes, distância, escuridão, neblina e direção; audição com distância e tipo de barulho.
2. **Lembra.** Até 16 lembranças, cada uma com lugar, hora, certeza e origem (viu, ouviu, contaram, aviso oficial, telefone, deduziu). A certeza cai com o tempo e quando o lugar é visto de novo sem nada lá. Uma criatura que só saiu de vista continua preocupando por um ou dois minutos; se o corpo dela está no chão, a preocupação passa logo. O que a pessoa viu pesa mais do que o que contaram a ela.
3. **Sente.** Medo, estresse, dor, fome, sede, sono, cansaço e solidão mudam o peso das escolhas, junto com 12 traços de personalidade.
4. **Quer.** 22 objetivos disputam por utilidade: fugir, achar a família, avisar, ajudar, conseguir água, sair da cidade, reunir um grupo e outros.
5. **Planeja.** Um planejador por pré-condições e efeitos (GOAP) encadeia 72 opções concretas ("este prédio", "aquela pessoa", "tal saída") e compara chance, risco, tempo e benefício.
   Antes de se decidir, refaz de cabeça o caminho até o destino. Se ele passa pelo perigo ou é bem mais longo do que parecia, a escolha muda.
6. **Executa e confere.** O plano é vigiado: porta trancada, ponte caída, transporte suspenso ou perigo no caminho interrompem o passo, a pessoa aprende com isso e replaneja. Quem acabou de falhar não insiste na mesma coisa.
7. **Conversa.** Conta o que sabe a quem confia nela, por voz ou telefone. A notícia guarda a data original e pode chegar errada.
8. **Avisa os conhecidos.** Quem soube de um perigo e está a salvo manda mensagem à família e aos amigos. Cada repasse chega com menos certeza. Sem sinal de telefone nada sai, e por isso um apagão atrasa a notícia.
9. **Toma cuidado.** Quem sabe de um perigo distante continua a vida com cautela: evita passeio, não vai trabalhar perto de criaturas, volta para casa ou espera notícias. Quem tem mais coragem se cuida menos.

Alguns comportamentos que os testes verificam:

- foge pela ponta da quadra que o afasta da criatura, e em linha reta quando há campo aberto;
- não telefona na rua com uma criatura por perto e não repete à polícia o que já contou;
- entra no prédio junto com quem lidera e corre quando essa pessoa corre;
- avisa na hora quem está junto e ainda não viu a criatura, por exemplo a pessoa que vai à frente, de costas para ela;
- termina o que começou: ao repensar no meio do plano e chegar à mesma escolha, continua do passo em que estava;
- se topou com criaturas a caminho de um lugar, procura abrigo antes de tentar de novo o mesmo caminho;
- criança sozinha na rua que sabe de um perigo sério procura um prédio em vez de seguir a rotina;
- de dentro de casa, olha pela janela se ainda há perigo na rua;
- para descer de um telhado, vai até a porta da escada;
- ao volante, desvia dos perigos de que ficou sabendo, dá meia-volta quando vê criaturas na rua e guarda na memória onde a rua está fechada para carros. Só acelera por cima de uma criatura quando não sobra saída;
- quando a cidade é evacuada só por ordem, dirige com calma e respeita o sinal; com medo ou com criaturas por perto, acelera e freia tarde;
- já a salvo, quem viu a criatura liga para a polícia; quem viu do carro liga pelo viva-voz depois de se afastar;
- quem chamou a ambulância espera por ela no lugar combinado, e quem aceitou uma carona não desiste no meio do caminho, a não ser que apareça perigo;
- só passeia em parques aos quais dá para chegar a pé sem uma volta enorme;
- só procura quem dá para alcançar a pé, e corrige o que sabia quando o parente não está onde imaginava;
- mora, trabalha e tem amigos em lugares com vaga e ligados por rua.

O painel **Seleção** mostra tudo isso: o que a pessoa percebe, do que lembra e com que certeza, o que quer, as alternativas que descartou e o motivo.

Criaturas usam outro sistema: 297 ações combináveis (as dos moradores incluídas), sentidos próprios (cheiro, vibração, calor), lembrança da presa, entradas alternativas e diferenças entre indivíduos. A fome cresce enquanto não há presa e faz a criatura desistir da tocaia e procurar outro bairro; quem falha várias vezes muda de plano.

- Matilhas, harpias e abissais não entram em prédios: só se interessam por quem está ao ar livre.
- Harpias caçam em bando e fazem ninho em telhados altos para o padrão da cidade.
- Escavadores andam por baixo do chão, sentem passos e atacam o piso dos prédios. Enquanto estão enterrados, ninguém os acerta.
- Aranhas e abissais trocam de lugar quando a espera não rende.

## O que a versão 0.2.0 acrescentou

| Sistema | O que faz de verdade |
|---|---|
| Transporte | Ônibus, barcos, trens, helicópteros e carros têm lugares contados e ocupantes individuais. Embarcam um a um, podem ser cercados, ficar presos, mudar de ponto, parar por falta de luz ou de tempo de voo. Contornam esquinas em que um prédio avança sobre a pista |
| Infecção escondida | Incubação, casos sem sintoma, mordida ocultada, contágio por contato, triagem com equipe, leitos, erro e isolamento |
| Som | Tudo calculado pelo jogo, sem gravações. Cada som vem de um acontecimento; a música acompanha a tensão |
| Clima | 9 condições que mudam sozinhas pela latitude, altitude, mês e hora; no frio, a chuva cai como neve. Alteram visão, passo, trânsito, voo, fogo, som e moradores |
| Focos | Seis tipos. Criaturas escolhem o lugar, constroem, alimentam, expandem e defendem. Só aparecem no painel depois de descobertos: por morador, tropa, sensor, desaparecimentos repetidos ou pelo rastro das criaturas abatidas. Tropas a pé atacam todos os tipos: lançam cargas nos túneis da colmeia e sobem pelo prédio até o ninho no telhado |
| Escalada | Três espécies que sobem conforme o material da fachada, saltam entre telhados e entram pelo alto. Moradores usam telhados como refúgio e podem ser içados |
| Energia | Usinas, linhas, subestações e transformadores com carga e defeitos. Sem luz, falham semáforos, hospitais, água, antenas e equipamentos. Equipes saem para consertar |
| Histórias | Cada pessoa tem trajetória registrada; o jogo escolhe os casos mais marcantes e conta com fatos da partida |
| Conquistas e recordes | 36 conquistas medidas pela simulação; recordes por cidade e modo |
| Desafio do dia | 13 temas. A data gera cidade, ameaças, verba, clima, regras e objetivos, iguais para todos |
| Tutorial | 12 etapas numa cidade pequena; cada uma só avança quando a ação acontece no jogo |
| Tática das tropas | Grupos medem distância e cadência, recuam por lances, dividem alvos e pedem apoio. Na ordem Perseguir, quem lidera reavalia o destino a cada 4 s e o grupo vai pela mesma rua. Morteiros sobre rodas abrem distância até poderem atirar. "Manter posição" é obedecida |
| Notícia e cautela | Quem está a salvo manda mensagem a quem conhece; cada repasse perde certeza. Quem sabe de perigo muda o dia: fica em casa, troca o caminho, desiste do passeio, dá meia-volta no carro |
| Polícia por chamado | Moradores telefonam do que viram. A ronda ou viatura mais próxima atende. Se as criaturas já saíram dali, a equipe pergunta a quem está por perto e segue a indicação; se as vê ao longe, vai atrás. Quando a volta de carro é absurda, faz a pé o que falta |

## Integração entre os sistemas

Nada aqui é roteiro. Cada situação nasce das regras e tem um teste que a provoca e confere.

| Situação | Onde é conferida |
|---|---|
| Pessoa infectada embarca no ônibus de evacuação e se transforma a bordo | `infection.mjs embarque` |
| Triagem barra suspeitos antes do embarque | `infection.mjs triagem embarque` |
| Falta de energia desliga equipamentos e enfraquece abrigos | `energia.mjs equipamentos emergencia` |
| Tempestade mantém helicópteros no chão | `clima.mjs voo` |
| Ninho cresce onde ninguém passa | `ninhos.mjs fundar crias` |
| Criatura escala até um telhado que parecia seguro | `escalada.mjs telhados gente` |
| Rua bloqueada atrasa ou desvia a evacuação | `transport.mjs bloqueio` |
| Morador encontra um ninho e avisa os outros | `ninhos.mjs descobrir` |
| Falta de sinal de telefone atrasa a notícia do perigo | `intel.mjs noticia` |
| Notícia recebida por telefone muda o caminho de quem dirige | `intel.mjs volante` |
| Falha na rede obriga o governo a mudar de plano | `energia.mjs governo` |
| Tudo ao mesmo tempo, por 15 minutos | `integracao.mjs tudo` |

O último é o cenário pedido: invasão durante uma tempestade, parte da rede caída, região no escuro, foco crescendo sem ser visto, infectados sem sintomas, evacuação por ônibus e helicóptero. A cada segundo uma auditoria (`tests/auditoria.mjs`) procura contradições: alguém em dois lugares, dentro de parede, preso, com lembrança de algo que não tinha como saber, veículo com mais gente que lugares, equipamento ligado sem luz, helicóptero voando com voo suspenso, infecção revelada antes da hora.

## P.M.G.

O P.M.G. mede o tempo de cada passo, o custo das decisões e a memória. Quando falta folga, ele reduz a qualidade do desenho, espaça a atualização de moradores calmos e põe decisões em fila. Nunca apaga pessoas, objetivos, lembranças, laços, infecções, veículos, planos de transporte, prédios ou focos, nem usa a câmera como critério. A aba **P.M.G.** mostra o custo da inteligência e quantas decisões esperam vez.

O teste `integracao.mjs pmg` compara a mesma crise com folga e no aperto máximo.

## Situação

### Funcionando e testado

Todos os sistemas da tabela "O que a versão 0.2.0 acrescentou", além do que já existia na 0.1.0: 16 cidades, campanha de 13 missões, 7 modos, destruição, governo, editores, importação e jogo salvo. Partidas salvas na versão 0.1.0 abrem e são convertidas.

### Parcial

- **Troca de imagem por vista aérea.** A importação por imagem reconhece cores e pede conferência de quem joga. Funcionou com imagens de teste; nenhuma foto aérea real foi usada.
- **Classificação on-line.** O jogo sabe enviar e conferir resultados. Falta um servidor.
- **Interior dos prédios.** Quem está dentro tem lugar, companhia e ameaças, mas o interior não é desenhado.

### Não testado

- Celular ou tablet de verdade. As telas foram conferidas em tamanhos de celular e com toque simulado.
- Placa de vídeo comum, Firefox e Safari. Só foi usado o Chromium, sem placa de vídeo.
- Importação on-line com o serviço real do OpenStreetMap. Os testes usam respostas gravadas.
- Som ouvido por uma pessoa. Volume, frequência, repetição e ordem dos sons foram medidos por programa.

### Limitações conhecidas

- Uma partida recarregada começa no mesmo estado, mas segue um pouco diferente da original: os caminhos em andamento são recalculados.
- Em Brasília e Banff, zumbis lentos demoram a encontrar moradores: as distâncias são grandes.
- O trem de Brasília chega de uma saída a 3,7 km do centro.
- Hallstatt tem uma única estrada. Numa evacuação ela congestiona, como aconteceria de verdade.
- Neve forte deixa a evacuação bem mais lenta.
- A maioria dos infectados ainda se transforma, mesmo com tratamento.
- O número de veículos em circulação tem teto (2.600 nas maiores cidades). Em São Paulo ele é atingido logo no começo do expediente, e quem fica sem carro escolhe outro jeito de ir.
- Num impasse de trânsito, um carro atravessa o outro por alguns instantes para desfazer o nó; quem tem sirene faz isso mais cedo. Os outros carros não se afastam para abrir passagem.
- Um mapa com milhares de pessoas numa máquina lenta faz o P.M.G. pôr decisões em fila: elas acontecem, mas com algum atraso.

## Testes

```
npm test                 # tudo
npm test -- sim          # só a simulação
npm test -- navegador    # só o que precisa de navegador
node tests/clima.mjs voo # um grupo de um arquivo
```

| Arquivo | O que confere |
|---|---|
| `core.mjs` | contas iguais em todo navegador, câmera sem efeito, vida fora da tela, colisão, fogo, evacuação, jogo salvo, partidas antigas |
| `intel.mjs` | rotina, memória, família, objetivos, diferenças entre pessoas, limites da percepção, aviso a quem está junto, planos levados até o fim, não insistir no caminho perigoso, planos possíveis no dia a dia e na crise, reação diante da criatura, recados e cautela, decisões ao volante |
| `criaturas.mjs` | nenhuma espécie fica parada para sempre quando não há presa; tocaia no alto; ataque por baixo do chão |
| `species.mjs`, `equipment.mjs` | as 17 espécies hostis e os 539 equipamentos, um a um |
| `taticas.mjs`, `policia.mjs` | decisões das tropas; chamados à polícia, busca por criaturas que já saíram do lugar, resposta a pé |
| `transport.mjs` | embarque, lotação, cerco, panes, bloqueios, famílias, tropas, linhas em 16 cidades |
| `infection.mjs` | incubação, sintomas, contágio, triagem, isolamento, transformação a bordo |
| `clima.mjs`, `energia.mjs`, `ninhos.mjs`, `escalada.mjs` | cada sistema e seus efeitos nos outros |
| `historias.mjs`, `conquistas.mjs`, `desafio.mjs`, `tutorial.mjs` | histórias só com fatos, conquistas por mérito, desafio igual para todos, 12 etapas |
| `integracao.mjs` | tudo ao mesmo tempo, com auditoria; jogo salvo no meio da crise; P.M.G. sem apagar mentes |
| `play.mjs`, `phone.mjs`, `ui.mjs`, `som.mjs` | o jogo no navegador, em tela grande e de celular; nenhum botão pode ser recriado enquanto alguém clica; a mesma partida é idêntica no Node e no Chromium |

`tests/robo.mjs` é um jogador automático que só usa ordens que uma pessoa poderia dar.

### Critérios que mudaram nesta versão

O jogo mudou e alguns testes antigos deixaram de medir o que interessava. Os ajustes foram estes:

- Clima fixo em céu limpo nos testes que não são sobre clima.
- `core`: evacuação usa o ponto de ônibus de emergência e 5 minutos; comparação entre regiões usa a média de 6 partidas; campanha passou de 10 para 13 missões; a vitória envia tropas a cada 30 s, porque os ataques aéreos que o teste usava antes o jogo recusa.
- `species`: até três partidas por espécie, porque o resultado depende de sorteio.
- `equipment`: um item sem efeito numa cena é testado em até outras duas (nas últimas execuções, nenhum precisou); 14 s a mais para itens que chegam de caminhão ou transportam pessoas; itens de remover destroços usam o prédio desabado quando não há destroço solto.
- `intel`: na rotina, não conta quem estava de costas para a criatura; na memória, o caminho decidido antes é refeito; a formação de grupos soma três partidas (mais de 5 grupos), porque uma só pode não ter ninguém para liderar; o juízo diante da criatura usa seis partidas em vez de três; na crise, bastam 8 grupos entrando juntos num prédio (antes 16), porque menos gente precisa fugir em grupo.
- `integracao conhecimento`: soma duas partidas. Quem soube de perigo a menos de 250 m precisa agir (60% ou mais), já estar protegido num prédio ou ter saído por fome ou sede extrema (88% somando os três). Quem espera a tempestade em casa não conta como "fora da rotina". Antes o teste exigia reação de quem soube de qualquer distância, e as mensagens de telefone passaram a levar notícias para bem mais longe.
- `policia`: o chamado é acompanhado até a última criatura cair, por no máximo 330 s, e exige 80% delas abatidas (antes parava quando a ronda voltava à base e exigia 60%). Ninguém pode ligar mais de 5 vezes.
- `criaturas tocaia`: soma três partidas em vez de uma.
- `criaturas escava`: o critério foi definido depois de medir a versão antiga e a nova; o ataque ao piso é medido em partidas noturnas.
- `infection`: o embarque usa passageiros com incubação longa e espera até 330 s pelo ônibus; a triagem usa um posto lotado.
- `transport`: com a linha suspensa, conta só quem embarca nela (carona no carro de um parente não vale); até 580 s para o ônibus ir a um prédio distante e voltar, 560 s para a área segura, e até 3 viagens para reunir a família, que recebe a ordem de sair (sem motivo nenhum, ela desistia no caminho).
- `clima voo`: 30 moradores ao lado do heliponto.
- `ninhos`: o lugar é sorteado, então cada situação procura uma partida em que ela possa acontecer (árvores por perto, chão livre para o sensor).
- `energia`: consertos em até 4 partidas e sabotagem em até 3; semáforos contam a partir de 2 s depois do apagão.
- `escalada`: tentativas em que os moradores fugiram antes não contam; o resgate soma 6 partidas; a emboscada começa com a aranha já à espera; o jogo salvo é conferido em até 4 partidas.
- `historias`: só moradores entram no caderno de favoritos; os avisos são contados por até 5 minutos, com quem está mais perto do perigo.
- `conquistas`: a contagem é conferida com 15 criaturas abatidas ou mais.
- `ui`: a tela de conquistas usa 24 criaturas e a do desafio, outro dia do calendário. Nas histórias, o teste da trajetória escolhe alguém que saiu do lugar; quem ficou parado é conferido à parte. No clima, a luz da tempestade é medida fora do clarão dos relâmpagos. No tutorial, o prédio é escolhido de novo se esvaziar antes do clique.
- `play`: pessoas em telhados são contadas à parte.
- Auditoria: ignora mordida antiga, pública e já curada; quem mora ou trabalha num prédio cheio ainda pode se apertar para entrar, até o dobro da lotação.

## Desempenho

Tempo de cada passo da simulação, em milissegundos, com 4 núcleos e sem placa de vídeo. O passo precisa caber em 100 ms na velocidade 1x.

| Cidade | Moradores | Criaturas | 0.1.0: média e 95% | 0.2.0: média e 95% | Velocidade máxima na 0.2.0 |
|---|---|---|---|---|---|
| Paraty | 600 | 80 | 1,2 e 2,5 | 2,2 e 4,6 | cerca de 45x |
| Veneza | 2.600 | 200 | 4,5 e 8,3 | 4,9 e 12,3 | cerca de 20x |
| Rio de Janeiro | 6.500 | 400 | 7,2 e 13,1 | 9,0 e 17,4 | cerca de 11x |
| São Paulo | 12.000 | 600 | 12,3 e 20,1 | 15,1 e 27,8 | cerca de 7x |
| Nova York | 18.000 | 900 | 21,9 e 38,5 | 20,9 e 40,4 | cerca de 5x |

Médias de três medições de cada versão, feitas uma depois da outra na mesma máquina (`node tests/perf.mjs`), sem contar o desenho. "95%" quer dizer que 95 em cada 100 passos levam até esse tempo. O jogo oferece até 8x: nesta máquina, São Paulo e Nova York cheias não alcançam o 8x, e a partida só corre um pouco mais devagar do que o pedido.

## Como experimentar cada novidade

| Novidade | Como ver |
|---|---|
| Inteligência | Toque numa pessoa. A ficha mostra o que ela percebe, lembra, quer e descartou. Solte uma invasão perto e veja o plano mudar. Depois toque em alguém a algumas quadras: em uma ou duas horas do jogo, deve ter recebido uma mensagem e mudado o dia |
| Transporte | **Defesa → Evacuação → Ponto de ônibus de emergência**. As linhas aparecem em **Cidade** |
| Infecção escondida | **Ameaças → Iniciar invasão**, origem **Infecção entre moradores**. Instale um **Posto de triagem** e acompanhe os casos em **Cidade** |
| Som | Botão do alto-falante ou tecla **M** |
| Clima | Modo **Sandbox**: **Cidade → Clima → Mudar o tempo** |
| Focos | Campanha, missão 11 ("Raízes"), ou, no **Sandbox**, **Ameaças → Criar ninho** |
| Escalada | Campanha, missão 12 ("Paredes não bastam"), ou **Ameaças → Iniciar invasão** com **Aranha de fachada** |
| Energia | Campanha, missão 13 ("Às escuras"), ou **Cidade → Energia** no **Sandbox** |
| Histórias | **Estatísticas → Histórias** e **Linha do tempo** |
| Conquistas, desafio e tutorial | Menu inicial |
| P.M.G. | Aba **P.M.G.** |


## Desafio do dia e classificação on-line

A configuração depende só da data do aparelho e de `DAILY_V` (`src/sim/daily.js`). As ordens de quem joga ficam gravadas; `replay(cidade, cenário, ordens)` refaz a partida e `verify` confere a pontuação.

**Não existe servidor de classificação.** A tela diz isso e nada é enviado. Para ligar um, basta informar a URL em `Rank({ url })` (`src/rank.js`). O contrato é:

| Chamada | Corpo ou resposta |
|---|---|
| `GET {url}/desafios/{código}` | `{ "lista": [{ "nome", "pontos", "venceu", "tempo" }] }` |
| `POST {url}/desafios/{código}` | envia `{ "v", "nome", "dia", "codigo", "resultado": { "t", "over" }, "ordens" }` e recebe `{ "posicao" }` |

O servidor deve refazer a partida com `verify` antes de aceitar o resultado. Isso pode levar um minuto ou mais numa cidade grande; por isso o envio espera até 3 minutos (`sendMs`) e a consulta, 8 segundos. A conferência vale entre navegadores diferentes (o teste compara o Node com o Chromium, passo a passo), mas não para partidas recarregadas de um jogo salvo.

## Próximas implementações

1. Medir quadros por segundo em placas de vídeo comuns e em celulares.
2. Testar no Firefox e no Safari.
3. Testar a importação on-line com cidades reais e ajustar o que falhar.
4. Salvar também os caminhos em andamento, para a partida recarregada seguir idêntica.
5. Interior visível dos prédios.
