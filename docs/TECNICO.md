# Documentação técnica

Estado em 25 de dezembro de 2026, versão 0.2.0. O jogo é jogável do começo ao fim. O que ainda é parcial ou não foi testado está nas seções "Parcial", "Não testado" e "Limitações conhecidas".

## Como o jogo funciona por dentro

A simulação roda em um Web Worker e não sabe onde a câmera está. A cada 0,1 s ela calcula um passo; 1 segundo de simulação vale 1 minuto na cidade. A tela recebe só o retrato do momento e desenha com PixiJS (WebGL 2).

Ninguém deixa de existir por estar fora da tela. A mesma semente com as mesmas ordens dá a mesma partida: os sorteios vêm de geradores próprios, com estado salvo.

| Parte | Arquivos em `src/` | Função |
|---|---|---|
| Laço e mundo | `sim/sim.js`, `core.js`, `worker.js`, `world.js`, `agents.js` | relógio, malha de colisão, prédios, ruas, entidades |
| Mente dos moradores | `sim/mind.js`, `options.js`, `explain.js` | percepção, memória, objetivos, planejamento, explicação em palavras |
| Comportamento das criaturas | `sim/brain.js`, `beasts.js`, `actions.js`, `species.js` | utilidade, planos com alternativas, sentidos por espécie |
| Caminhos | `sim/nav.js`, `climb.js`, `roof.js`, `facade.js` | rotas nas ruas, desvios, escalada, telhados |
| Tropas | `sim/units.js`, `tactics.js`, `police.js` | esquadrões, ordens, recuo e cobertura, chamados à polícia |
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
2. **Lembra.** Até 16 lembranças, cada uma com lugar, hora, certeza e origem (viu, ouviu, contaram, aviso oficial, telefone, deduziu). A certeza cai com o tempo e quando o lugar é visto de novo sem nada lá.
3. **Sente.** Medo, estresse, dor, fome, sede, sono, cansaço e solidão mudam o peso das escolhas, junto com 12 traços de personalidade.
4. **Quer.** 22 objetivos disputam por utilidade: fugir, achar a família, avisar, ajudar, conseguir água, sair da cidade, reunir um grupo e outros.
5. **Planeja.** Um planejador por pré-condições e efeitos (GOAP) encadeia 72 opções concretas ("este prédio", "aquela pessoa", "tal saída") e compara chance, risco, tempo e benefício.
6. **Executa e confere.** O plano é vigiado: porta trancada, ponte caída, transporte suspenso ou perigo no caminho interrompem o passo, a pessoa aprende com isso e replaneja.
7. **Conversa.** Conta o que sabe a quem confia nela, por voz ou telefone. A notícia guarda a data original e pode chegar errada.

O painel **Seleção** mostra tudo isso: o que a pessoa percebe, do que lembra e com que certeza, o que quer, as alternativas que descartou e o motivo.

Criaturas usam outro sistema: 292 ações combináveis, sentidos próprios (cheiro, vibração, calor), lembrança da presa, entradas alternativas e diferenças entre indivíduos.

## O que a versão 0.2.0 acrescentou

| Sistema | O que faz de verdade |
|---|---|
| Transporte | Ônibus, barcos, trens, helicópteros e carros têm lugares contados e ocupantes individuais. Embarcam um a um, podem ser cercados, ficar presos, mudar de ponto, parar por falta de luz ou de tempo de voo |
| Infecção escondida | Incubação, casos sem sintoma, mordida ocultada, contágio por contato, triagem com equipe, leitos, erro e isolamento |
| Som | Tudo calculado pelo jogo, sem gravações. Cada som vem de um acontecimento; a música acompanha a tensão |
| Clima | 9 condições que mudam sozinhas pela latitude, altitude, mês e hora; no frio, a chuva cai como neve. Alteram visão, passo, trânsito, voo, fogo, som e moradores |
| Focos | Seis tipos. Criaturas escolhem o lugar, constroem, alimentam, expandem e defendem. Só aparecem no painel depois que alguém descobre |
| Escalada | Três espécies que sobem conforme o material da fachada, saltam entre telhados e entram pelo alto. Moradores usam telhados como refúgio e podem ser içados |
| Energia | Usinas, linhas, subestações e transformadores com carga e defeitos. Sem luz, falham semáforos, hospitais, água, antenas e equipamentos. Equipes saem para consertar |
| Histórias | Cada pessoa tem trajetória registrada; o jogo escolhe os casos mais marcantes e conta com fatos da partida |
| Conquistas e recordes | 36 conquistas medidas pela simulação; recordes por cidade e modo |
| Desafio do dia | 13 temas. A data gera cidade, ameaças, verba, clima, regras e objetivos, iguais para todos |
| Tutorial | 12 etapas numa cidade pequena; cada uma só avança quando a ação acontece no jogo |
| Tática das tropas | Grupos medem distância e cadência, recuam por lances, dividem alvos e pedem apoio. "Manter posição" é obedecida |
| Polícia por chamado | Moradores telefonam do que viram. A ronda ou viatura mais próxima atende e volta à base |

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
| Falha na rede obriga o governo a mudar de plano | `energia.mjs governo` |
| Tudo ao mesmo tempo, por 15 minutos | `integracao.mjs tudo` |

O último é o cenário pedido: invasão durante uma tempestade, parte da rede caída, região no escuro, foco crescendo sem ser visto, infectados sem sintomas, evacuação por ônibus e helicóptero. A cada segundo uma auditoria (`tests/auditoria.mjs`) procura contradições: alguém em dois lugares, dentro de parede, preso, com lembrança de algo que não tinha como saber, veículo com mais gente que lugares, equipamento ligado sem luz, helicóptero voando com voo suspenso, infecção revelada antes da hora.

## P.M.G.

O P.M.G. mede o tempo de cada passo, o custo das decisões e a memória. Quando falta folga, ele reduz a qualidade do desenho, espaça a atualização de moradores calmos e põe decisões em fila. Nunca apaga pessoas, objetivos, lembranças, laços, infecções, veículos, planos de transporte, prédios ou focos, nem usa a câmera como critério. A aba **P.M.G.** mostra o custo da inteligência e quantas decisões esperam vez.

O teste `integracao.mjs pmg` compara a mesma crise com folga e no aperto máximo.

@@RESULTADOS@@

## Desafio do dia e classificação on-line

A configuração depende só da data do aparelho e de `DAILY_V` (`src/sim/daily.js`). As ordens de quem joga ficam gravadas; `replay(cidade, cenário, ordens)` refaz a partida e `verify` confere a pontuação.

**Não existe servidor de classificação.** A tela diz isso e nada é enviado. Para ligar um, basta informar a URL em `Rank({ url })` (`src/rank.js`). O contrato é:

| Chamada | Corpo ou resposta |
|---|---|
| `GET {url}/desafios/{código}` | `{ "lista": [{ "nome", "pontos", "venceu", "tempo" }] }` |
| `POST {url}/desafios/{código}` | envia `{ "v", "nome", "dia", "codigo", "resultado": { "t", "over" }, "ordens" }` e recebe `{ "posicao" }` |

O servidor deve refazer a partida com `verify` antes de aceitar o resultado. A conferência só é garantida entre navegadores com o mesmo motor de cálculo, e não vale para partidas recarregadas de um jogo salvo.

## Próximas implementações

1. Medir quadros por segundo em placas de vídeo comuns e em celulares.
2. Testar no Firefox e no Safari.
3. Testar a importação on-line com cidades reais e ajustar o que falhar.
4. Salvar também os caminhos em andamento, para a partida recarregada seguir idêntica.
5. Interior visível dos prédios.
