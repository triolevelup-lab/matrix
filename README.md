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
- Persistência e ações permanecem `PLANEJADO`.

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
src/tests.js        → grupos G (regressão), F (navegação) e I (interiores)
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

## Testes manuais

Abra o painel **DIAGNÓSTICOS** e rode:

- **G1–G5**: dimensões, cotas de zonas, IDs únicos, ocupação espacial válida, determinismo da semente `MATRIX-0001`.
- **F1–F3**: estatísticas do grafo, A* entre bairros opostos, caminho entre entradas de edifícios.
- **I1–I10** (casa de referência B00966, preservados): identificação, entrada, entrar, exterior suspenso, interior visível, paredes, passagens, relógio, sair, exterior restaurado.
- **I11–I20** (lógicos): modelo correto por tipo; `house_basic` em todas as 116 casas (estrutura de todos os pavimentos testados, circulação completa em 40+); duas casas de dimensões diferentes; as quatro orientações de entrada (casa e apartamento); consistência determinística e variação; sobrado com escada em todos os andares; apartamento multiandar (e os 197 apartamentos); torre residencial (e as 192 torres); colisões separadas por pavimento; identificação dinâmica pela busca local.
- **I21–I23** (no navegador): troca de andares na torre com um único pavimento na cena; saída a partir de um andar superior; isolamento em um segundo edifício, liberação das malhas de cada pavimento e materiais não duplicados na reentrada.

Para cada pavimento validado, os testes conferem: tudo dentro dos limites do edifício (inclusive porta e móveis), início e chegada fora de colisores, todos os cômodos alcançáveis caminhando com o `CollisionWorld` real, e nenhuma parede atravessável (externas, do corredor/hall, divisórias). Os testes foram sabotados de propósito (porta bloqueada, parede ou divisória removida, escada obstruída) para confirmar que acusam a falha.

> Estado da verificação nesta entrega: G, F e I passaram (**31/31**) executando a página real em Chromium headless **com um substituto mínimo do Three.js** (a CDN não está acessível no ambiente de desenvolvimento), e os testes lógicos também passaram no Node. Isso valida lógica, plantas, colisão, DOM, eventos, troca de andares e liberação de recursos, mas **não** a renderização WebGL real das `InstancedMesh` nem o desempenho. A aparência dos novos interiores precisa ser conferida no navegador real (botão **TESTE I** e os atalhos SOBRADO / APTO / TORRE).

Grupos A–E serão reativados nas Fases 4–6.

## Limitações conhecidas

- Apenas casas, apartamentos e torres residenciais têm interior. Os demais tipos aguardam seus modelos.
- A troca de andar é instantânea pela interface; escadas e elevadores são representações visuais, sem animação.
- A colisão externa continua limitada às bordas da cidade (a câmera atravessa fachadas por fora, como antes).
- Ações, persistência e import/export JSON serão entregues nas próximas branches.
- Nenhum teste real foi executado em um aparelho Android nesta sessão; o desempenho precisa ser confirmado pelo usuário.
- Saves da versão 0.2.2 permanecem apenas como referência; a importação será implementada em `save.js`.

## Próximas fases

4. Interiores: 4a (casa de teste) e 4b (modelos `house_basic` e `residential_multifloor`) entregues; próximos: `commercial_shop`, `office_building`, `industrial_hall`, `public_institution`, `transport_terminal`.
5. `actions.js` com ActionAPI, eventos e StateManager.
6. `save.js` com IndexedDB, exportação/importação e testes A–E.
