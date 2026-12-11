# MATRIX SIMULATION 0.3.0-modular

Simulação 3D procedural de uma cidade em grande escala, pensada para rodar no navegador Android. Esta branch (`rebuild/matrix-0.3.0-modular`) entrega o primeiro marco modular descrito no documento de reconstrução.

## Status

- Estrutura modular em ES Modules.
- Three.js 0.160.0 carregado via importmap pelo jsDelivr.
- Cidade procedural com 36 bairros, ruas, edifícios, vegetação e céu dinâmico.
- Streaming de chunks com três qualidades (`low`, `med`, `high`).
- Controles de toque para Android e fallback de teclado/mouse.
- Interface recolhível com minimapa, status e painel de testes.
- **Fase 4a — primeira casa com interior**: casa de referência B00966, validada visualmente pelo usuário.
- **Fase 4b — interiores por modelos reutilizáveis** (`src/interiors.js`): `house_basic` para **todas as casas** (116) e `residential_multifloor` para **todos os apartamentos (197) e torres residenciais (192)**, com vários pavimentos, troca de andar e entrada em qualquer edifício compatível.
- Lojas, comércio, quiosques, escritórios, galpões, instituições e terminais **ainda não têm interior** (modelos previstos, não implementados).
- **Fase 5 — vida autônoma (fundação)**: Adão (`NPC-000001`) e Eva (`NPC-000002`) como indivíduos com personalidade, necessidades, memória, relações, decisões próprias, conversas em português, reprodução com consentimento mútuo, gestação, nascimento, genética e escolha de nomes pelos pais. Persistência própria da população, controles de tempo (pausa, 1×, 10×, 100×) e painel POPULAÇÃO.
- Economia, profissões, veículos funcionais, governo e demais sistemas sociais permanecem `PLANEJADO`.

## Como publicar no GitHub Pages

1. Faça o merge desta branch em `main` após a revisão.
2. Vá em **Settings → Pages**.
3. Selecione **Deploy from a branch**, branch `main`, pasta `/root`.
4. Salve. Em 1 a 3 minutos a aplicação fica disponível em `https://triolevelup-lab.github.io/matrix/`.
5. Para testar a branch antes do merge, publique temporariamente a partir de `rebuild/matrix-0.3.0-modular`.

O arquivo `.nojekyll` está presente para impedir qualquer pós-processamento do Jekyll.

## Estrutura de arquivos

```
index.html          → shell HTML, importmap, tela de carregamento, HUD
style.css           → estilo compacto responsivo para Android e desktop
.nojekyll           → impede processamento pelo Jekyll no GitHub Pages
src/core.js         → constantes, RNG, EventBus, relógio e utilitários
src/world.js        → geração determinística, EntityRegistry, WorldQuery
src/nav.js          → grafo viário + A*
src/collision.js    → colisão externa (mundo) e interna (resolveInternal + varredura em passos)
src/interiors.js    → biblioteca de modelos de interior, pavimentos, busca de entradas, entrada/saída
src/render.js       → cena Three.js, chunks, materiais compartilhados, pavimento interior instanciado
src/input.js        → câmera observadora, joystick, toque, teclado
src/ui.js           → HUD, minimapa, painéis, testes manuais
src/tests.js        → grupos G (regressão), F (navegação), I (interiores) e N (via npc_tests.js)
src/npc_time.js     → calendário de vida acumulado, velocidades da simulação (sincroniza o MatrixClock)
src/npc_person.js   → estrutura universal do indivíduo, personalidade, genética, fases, fundadores
src/npc_memory.js   → memória de curto prazo e episódica com limites e retenção
src/npc_brain.js    → percepção, necessidades, emoções, ações candidatas, utilidade, aprendizado
src/npc_actions.js  → execução das ações (viagens, descanso, cuidado, visitas, aproximação)
src/npc_social.js   → relações multidimensionais e sistema de conversa (convite, turnos, efeitos)
src/npc_dialogue.js → gerador local de falas em português (sem rede nem modelo de linguagem)
src/npc_reproduction.js → condições, consentimento, gestação, nascimento, herança, nomes
src/npc_navigation.js   → rotas externas (grade do lote + A* viário) e grafo interno das plantas
src/npcs.js         → PopulationManager: registro, ciclo, eventos, consultas espaciais, save
src/npc_persistence.js  → localStorage versionado e isolado, com tratamento de erros
src/npc_render.js   → humanoides low-poly, animações, nomes acima da cabeça
src/npc_ui.js       → painel POPULAÇÃO, depuração individual, histórico, velocidade, reinício
src/npc_tests.js    → grupo N (lógico + ao vivo)
src/boot.js         → etapas de inicialização e loop principal
```

## Controles

**Android**
- Joystick esquerdo: mover (24 u/s).
- Botões ▲ / ▼ direitos: subir/descer (20 u/s).
- Arrastar na tela: olhar (0,0045 rad/px).
- Pinça com dois dedos: zoom.
- Toque no minimapa: teleporte entre bairros.
- Botões `½×` / `1×` / `2×`: multiplicador de velocidade.

**Desktop**
- WASD: mover.
- Q / E: descer / subir.
- Shift: duplicar velocidade.
- Arrastar com o botão esquerdo: olhar.
- Roda do mouse: zoom.
- F: entrar / sair (diante da porta de qualquer casa, apartamento ou torre residencial; dentro, sai de qualquer andar).
- PageUp / PageDown, + / − (teclado numérico ou principal): subir / descer um andar.

**Interiores (Android e desktop)**
- Diante da porta de um edifício compatível aparece **ENTRAR · F** com tipo, ID, bairro e número de andares.
- Dentro, um painel compacto mostra `ID · TIPO · BAIRRO`, `ANDAR n / N · CÔMODO` e os botões **−**, **+** e **SAIR · F**.
- Painel **STATUS DO MUNDO**: atalhos até a porta dos edifícios de teste (casa B00966, sobrado, apartamento, torre), também marcados em ciano no minimapa e junto à porta.

## Interiores por modelos reutilizáveis (Fases 4a e 4b)

Não existe um interior escrito à mão por edifício. `src/interiors.js` define uma **biblioteca de modelos**; cada edifício compatível recebe uma **instância lógica leve** do modelo do seu tipo, parametrizada pelas dimensões, pelo lado da entrada, pela quantidade de pavimentos e por variações determinísticas (semente + ID).

| Tipo | Modelo | Edifícios (MATRIX-0001) |
|---|---|---|
| `casa` | `house_basic` | 116 (41 térreas, 75 com 2–8 andares) |
| `apartamento` | `residential_multifloor` | 197 (3–8 andares, 100 com elevador) |
| `torre_residencial` | `residential_multifloor` | 192 (10–30 andares, todas com elevador) |
| `loja`, `comercio`, `quiosque` | `commercial_shop` (previsto) | sem interior |
| `escritorio` | `office_building` (previsto) | sem interior |
| `galpao` | `industrial_hall` (previsto) | sem interior |
| `instituicao` | `public_institution` (previsto) | sem interior |
| `terminal` | `transport_terminal` (previsto) | sem interior |

**`house_basic`**: evolução direta da casa B00966. Corredor central a partir da porta, sala e quarto na frente e, quando a profundidade permite (≥ 10 m) ou a casa tem mais de um andar, cozinha e banheiro (ou escada) nos fundos. Pavimentos superiores repetem a estrutura com dois quartos, banheiro e escada; a porta externa existe apenas no térreo. Interior entre 10 × 8 m e 14 × 11 m, proporcional ao lote. Variações: planta espelhada, cores de paredes e pisos, sofá, tapete e conjuntos de móveis (estante ou rack com TV e planta; cama na frente ou nos fundos; escrivaninha; mesa na cozinha).

**`residential_multifloor`**: pavimento-tipo com hall central, núcleo de escada nos fundos (mais elevador quando o edifício tem `elevator`) e quatro apartamentos por andar (`Apto 101` a `Apto 104` no 1º andar, `Apto 2301` a `2304` no 23º), cada um com sala (bancada, sofá) e quarto (cama, criado-mudo, guarda-roupa), ligados por uma passagem. Pavimento de 16 × 14 m a 24 × 20 m. Cada andar varia cores, pisos, móveis e uma faixa de identificação na parede do núcleo; a estrutura é idêntica em todos os andares.

**Entrada dinâmica**: a cada 150 ms o controlador examina apenas os edifícios indexados nos 3 × 3 chunks em volta da câmera (no máximo 8 nos testes, de 1.317), e só quando a câmera está abaixo de 6 m. A entrada exige estar do lado de fora da fachada da porta, a até 3,2 m da entrada real. A casa B00966 continua como referência: mesmas dimensões (14 × 11 m), corredor, sala e quarto, agora com cozinha e banheiro nos fundos por ter 11 m de profundidade.

**Sob demanda**: nenhuma planta é gerada na inicialização. Ao entrar, cria-se (ou reaproveita-se, cache de 8) a instância do edifício e gera-se somente a planta do pavimento atual; ao trocar de andar, a planta e o visual do pavimento anterior são substituídos. **Somente um pavimento de um edifício existe na cena por vez.**

**Renderização**: as caixas do pavimento são agrupadas por material em `InstancedMesh` sobre a geometria de cubo compartilhada (ex.: térreo da torre de teste = 98 caixas em 23 malhas). Os materiais ficam no cache compartilhado do renderizador (um por material + cor) e **não** são liberados ao sair; as luzes internas são criadas uma vez e reaproveitadas. Ao trocar de andar ou sair, apenas as `InstancedMesh` do pavimento são liberadas.

**Isolamento**: o comportamento validado na Fase 4a é mantido em todos os edifícios: `externalGroup.visible = false`, sol, ambiente e neblina desligados, fundo escuro, streaming suspenso sem descarregar nada, relógio avançando. Ao sair, de qualquer andar, a câmera volta à posição e orientação externas anteriores e a cidade é restaurada.

**Pavimentos e colisão**: o andar `n` fica em `y = n × 3,1 m` (mesma altura de pavimento dos dados do mundo); os colisores do andar só valem nessa faixa e a câmera fica limitada a `base + 0,9` … `base + 2,0 m`. A troca é instantânea pela interface: a câmera chega ao lado da escada (casas) ou diante do núcleo (prédios). Colisão pelo `CollisionWorld` existente, com a varredura em passos curtos da Fase 4a.

**Preparação para agentes futuros**: cada planta expõe `rooms` (id, nome, retângulos local e mundial, apartamento), `routes` (sequências de pontos do ponto de chegada até cada cômodo), `entrance`, `spawn`/`arrival`, `stairs`/`elevator` e `roomAt(x, z)`. Nenhum NPC foi implementado.

## População autônoma (Fase 5)

**Indivíduos.** Todos são criados pela mesma `createPerson()`: identificador permanente (`NPC-000001`…), nome, sexo, data de nascimento no calendário simulado, fase da vida (recém-nascido, bebê, criança, adolescente, adulto, idoso), genoma (alelos de olhos e cabelo, altura potencial, tom de pele, compleição, predisposições de personalidade), aparência, 14 traços de personalidade de 0 a 1, necessidades, emoções, localização lógica (rua, ou edifício + andar + cômodo), casa, relações, memória, histórico pessoal e gestação. Adão e Eva não têm código especial; são os dois primeiros registros. Começam em casas separadas e vizinhas (B00966 e B00964, no D22), **sem nenhuma relação predefinida**.

**Cérebro.** A cada decisão (por evento ou a cada ~20 minutos simulados), o indivíduo percebe o que é observável ao redor (pessoas a até 40 m na rua ou no mesmo andar, construções próximas, escuridão), gera ações candidatas (descansar, voltar para casa, explorar, entrar em uma construção, observar, buscar companhia, aproximar-se, iniciar conversa, evitar alguém, cuidar de criança, acompanhar o responsável, brincar) e calcula a utilidade de cada uma como uma soma de fatores nomeados: déficits de necessidades × traços de personalidade, relação e lembranças sobre a pessoa envolvida, novidade do lugar, distância, viés aprendido e uma pequena variação aleatória (±0,04). A ação atual recebe inércia; outra só a interrompe quando supera o valor dela por uma margem que depende da paciência e da impulsividade. Cada decisão guarda os fatores, a justificativa e as alternativas (visíveis no painel). **Não existe agenda por horário**: a hora só entra como escuridão percebida (teste N8).

**Aprendizado.** Cada ação concluída gera uma valência; o viés da ação (e da pessoa, nas interações) se ajusta com taxa 0,15, limitado a ±0,6. Familiaridade com quadras e bairros reduz a novidade. Experiências mudam lentamente a personalidade (mais na infância). Nenhuma rede neural ou serviço externo.

**Memória.** Curto prazo (14 itens, expiram em 8 h simuladas), episódica (80 itens, retenção por importância e recência; marcos fixados nunca são descartados) e social (relações). Cada pessoa só sabe o que viveu, observou ou ouviu de alguém (assunto “acontecimentos” transfere uma lembrança marcada como “ouvida”).

**Relações e conversas.** Cada pessoa tem sua visão de cada outra em 10 dimensões (conhecimento, familiaridade, confiança, amizade, afinidade, afeto, atração romântica, respeito, rivalidade, ressentimento). Os ganhos se aproximam de tetos próprios do par (compatibilidade de personalidade e química determinística), então nem todo par vira casal; as relações esfriam sem contato. A conversa começa com um convite que o outro aceita ou recusa com base no próprio estado; segue em turnos alternados (assunto escolhido por quem fala: apresentação, ambiente, acontecimentos, perguntas, preferências, sentimentos, discordância, onde mora, romance, formar família) com falas em português geradas a partir do contexto real; a reação de quem ouve altera as relações dos dois e entra na memória de cada um. Romance e família só existem entre adultos sem parentesco próximo.

**Reprodução.** Exige, ao mesmo tempo: dois adultos de perfis reprodutivos compatíveis, saúde, relacionamento ativo, ausência de parentesco próximo, consentimento registrado pelos dois em uma conversa (cada um decide pela própria intenção) e reavaliado no momento, intervalo após parto e estarem juntos. Então há uma chance diária ligada à fertilidade por idade. A gestação dura 270 dias **simulados** (configurável) e progride pelo calendário. No parto, a gestação é removida antes de criar o bebê (sem duplicatas), um novo ID é alocado, os pais são registrados, o sexo é sorteado, cada alelo vem de um genitor, as predisposições são a média dos pais com variação, e o nome é escolhido combinando o gosto dos dois (estilos derivados da personalidade) e excluindo qualquer nome já usado. O histórico registra quem propôs o nome. Recém-nascidos e bebês ficam no colo de quem cuida e dependem de cuidado; crianças acompanham o responsável e brincam por perto.

**Navegação.** Externa: busca em grade de 1,5 m dentro da quadra (contorna os edifícios) até a faixa lateral da rua, A* do `nav.js` entre cruzamentos e o caminho inverso no destino. 300 rotas aleatórias verificadas sem cruzar edifícios. Interna: grafo construído a partir das rotas das plantas de `interiors.js` (portas, passagens, eixo do corredor/hall), com troca de andar por escada ou elevador. O `InteriorController` e a câmera nunca são usados pelos NPCs. Veículos: interface reservada que responde “não implementado”.

**Renderização.** Humanoides montados com 4 geometrias compartilhadas e materiais em cache por cor; proporções por sexo, compleição e fase (bebê tem modelo próprio, carregado no colo); cabelo (curto, médio, longo, coque, cacheado, raspado), barba, roupas (calça, bermuda, vestido). Animações: caminhada, parada, virada, sentar para descansar, gestos e aceno de cabeça ao falar, braços ao carregar bebê. Nome acima da cabeça (com a fala atual durante conversas) em sprite com teste de profundidade. Na rua, só aparecem NPCs na rua a até 260 m; com a câmera dentro de um edifício, só os NPCs daquele edifício e andar.

**Tempo.** O calendário (`npc_time.js`) é a fonte de verdade: ano de 12 meses de 30 dias. 1× mantém a velocidade original do relógio (6 min simulados por segundo). 10× e 100× aceleram tudo de forma consistente; a população processa no máximo 24 passos por quadro e acumula o excedente (nada é perdido). Idade e gestação usam datas absolutas, independentes do tamanho do passo.

**Persistência.** `localStorage`, chave `matrix.population.v1:<semente>`, salvamento a cada 30 s e ao sair da página. Salva apenas dados lógicos. Dados corrompidos ganham cópia de segurança e a população é recriada; versões mais novas são ignoradas; sem armazenamento, funciona só na sessão (aviso no painel). **REINICIAR POPULAÇÃO** pede um segundo toque em 5 s e não altera a cidade.

**Painel POPULAÇÃO.** Velocidade (PAUSAR, 1×, 10×, 100×), data simulada, contadores, lista (nome, idade, fase, bairro, local, emoção, intenção), detalhe individual (identidade, genética, gestação, última decisão com fatores e alternativas, último convite recebido, necessidades, personalidade, relações por dimensão, memórias, aprendizado, histórico pessoal), botão OBSERVAR (leva a câmera livre para perto) e histórico (marcos ou tudo).

**Simulações de referência (sem interface, Node).** Com a semente padrão, Adão e Eva se conheceram no 1º dia, iniciaram um relacionamento no 2º ano e tiveram o primeiro filho no 3º ano. Com outras sementes, o casal se formou entre o 5º e o 6º mês, houve recusas de formar família e segundas gestações. Esses desfechos não são garantidos: dependem da compatibilidade, da química do par e das interações.

## Testes manuais

Abra o painel **DIAGNÓSTICOS** e rode:

- **G1–G5**: dimensões, cotas de zonas, IDs únicos, ocupação espacial válida, determinismo da semente `MATRIX-0001`.
- **F1–F3**: estatísticas do grafo, A* entre bairros opostos, caminho entre entradas de edifícios.
- **I1–I10** (casa de referência B00966, preservados): identificação, entrada, entrar, exterior suspenso, interior visível, paredes, passagens, relógio, sair, exterior restaurado.
- **I11–I20** (lógicos): modelo correto por tipo; `house_basic` em todas as 116 casas (estrutura de todos os pavimentos testados, circulação completa em 40+); duas casas de dimensões diferentes; as quatro orientações de entrada (casa e apartamento); consistência determinística e variação; sobrado com escada em todos os andares; apartamento multiandar (e os 197 apartamentos); torre residencial (e as 192 torres); colisões separadas por pavimento; identificação dinâmica pela busca local.
- **I21–I23** (no navegador): troca de andares na torre com um único pavimento na cena; saída a partir de um andar superior; isolamento em um segundo edifício, liberação das malhas de cada pavimento e materiais não duplicados na reentrada.

- **N1–N18** (lógicos, população isolada em memória): fundadores e IDs, unicidade de IDs e nomes, personalidade e sua influência, geração/avaliação de possibilidades, necessidades, memória influenciando decisões, interrupção, ausência de agenda por horário, memória independente e limites, percepção/convite/recusa/conversa/relações, condições e consentimento da reprodução, gestação/nascimento/nome/genética, crescimento e anos de simulação, rotas externas sem atravessar construções, navegação interna com escada e elevador, persistência (recarga, corrupção, versão, reinício), calendário/pausa/aceleração, veículos como etapa futura.
- **N20–N22** (no navegador): modelos e nomes visíveis, câmera intocada pelos NPCs, NPCs externos ocultos no interior.

Para cada pavimento validado, os testes conferem: tudo dentro dos limites do edifício (inclusive porta e móveis), início e chegada fora de colisores, todos os cômodos alcançáveis caminhando com o `CollisionWorld` real, e nenhuma parede atravessável (externas, do corredor/hall, divisórias). Os testes foram sabotados de propósito (porta bloqueada, parede ou divisória removida, escada obstruída) para confirmar que acusam a falha.

> Estado da verificação da Fase 5: G, F, I e N passaram (**52/52**) na página real em Chromium headless **com um substituto mínimo do Three.js**, e os 40 testes lógicos também no Node. Os testes N foram sabotados (sem consentimento, nascimento duplicado, agenda oculta, memória não restaurada) para confirmar que acusam a falha. **A aparência dos humanoides, das etiquetas e o desempenho em WebGL real não foram verificados** e precisam ser conferidos no navegador.
>
> Estado anterior (Fase 4b): G, F e I passaram (**31/31**) executando a página real em Chromium headless **com um substituto mínimo do Three.js** (a CDN não está acessível no ambiente de desenvolvimento), e os testes lógicos também passaram no Node. Isso valida lógica, plantas, colisão, DOM, eventos, troca de andares e liberação de recursos, mas **não** a renderização WebGL real das `InstancedMesh` nem o desempenho. A aparência dos novos interiores precisa ser conferida no navegador real (botão **TESTE I** e os atalhos SOBRADO / APTO / TORRE).

Grupos A–E serão reativados nas Fases 4–6.

## Limitações conhecidas

- Apenas casas, apartamentos e torres residenciais têm interior. Os demais tipos aguardam seus modelos.
- A troca de andar é instantânea pela interface; escadas e elevadores são representações visuais, sem animação.
- **Gerações seguintes**: a reprodução bloqueia parentesco próximo (pais, filhos, irmãos, meios-irmãos, avós, netos, tios e sobrinhos). Como todos os descendentes de Adão e Eva são irmãos entre si, a segunda geração não forma casais reprodutivos sem a chegada de pessoas sem parentesco — um mecanismo que ainda não existe (ver próximas fases).
- Não há morte nem envelhecimento com perda de saúde; fome e hidratação estão previstas, mas desativadas até existir um sistema de recursos.
- A caminhada visual é de 2,2 m/s em 1×, o que equivale a cerca de 22 m por hora simulada: a vida dos NPCs é local, em escala de bairro.
- Os NPCs atravessam portas e escadas por grafos lógicos; não há portas animadas nem colisão física entre NPCs (apenas separação suave).
- A colisão externa continua limitada às bordas da cidade (a câmera atravessa fachadas por fora, como antes).
- Ações, persistência e import/export JSON serão entregues nas próximas branches.
- Nenhum teste real foi executado em um aparelho Android nesta sessão; o desempenho precisa ser confirmado pelo usuário.
- Saves da versão 0.2.2 permanecem apenas como referência; a importação será implementada em `save.js`.

## Próximas fases

4. Interiores: 4a (casa de teste) e 4b (modelos `house_basic` e `residential_multifloor`) entregues; próximos: `commercial_shop`, `office_building`, `industrial_hall`, `public_institution`, `transport_terminal`.
5. Vida autônoma: fundação entregue (Adão e Eva). Próximos: chegada de novos habitantes sem parentesco, envelhecimento e mortalidade, recursos (fome/hidratação), profissões, veículos.
6. `actions.js` com ActionAPI, eventos e StateManager.
7. `save.js` com IndexedDB, exportação/importação e testes A–E.
