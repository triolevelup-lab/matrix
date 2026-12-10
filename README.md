# MATRIX SIMULATION 0.3.0-modular

Simulação 3D procedural de uma cidade em grande escala, pensada para rodar no navegador Android. Esta branch (`rebuild/matrix-0.3.0-modular`) entrega o primeiro marco modular descrito no documento de reconstrução.

## Status

- Estrutura modular em ES Modules.
- Three.js 0.160.0 carregado via importmap pelo jsDelivr.
- Cidade procedural com 36 bairros, ruas, edifícios, vegetação e céu dinâmico.
- Streaming de chunks com três qualidades (`low`, `med`, `high`).
- Controles de toque para Android e fallback de teclado/mouse.
- Interface recolhível com minimapa, status e painel de testes.
- **Fase 4a — primeira casa com interior** (`src/interiors.js`): uma casa de teste com corredor, sala e quarto, isolamento visual completo do mundo externo, colisão interna e saída com restauração da câmera.
- Persistência, ações e os interiores dos demais edifícios permanecem `PLANEJADO`.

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
src/interiors.js    → casa de teste: seleção, planta lógica, colisores, entrada/saída
src/render.js       → cena Three.js, chunks, materiais compartilhados
src/input.js        → câmera observadora, joystick, toque, teclado
src/ui.js           → HUD, minimapa, painéis, testes manuais
src/tests.js        → grupos G (regressão) e F (navegação)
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
- F: entrar / sair da casa de teste (somente diante da porta).

**Casa de teste (Android e desktop)**
- Painel **STATUS DO MUNDO → IR À CASA DE TESTE** leva a câmera até a porta.
- Perto da porta aparece o botão **ENTRAR NA CASA · F**; dentro, **SAIR DA CASA · F**.

## Casa de teste (Fase 4a)

- **Seleção determinística**: a casa térrea de planta compacta (proporção ≥ 0,8, lado ≤ 40 m) mais próxima da posição inicial da câmera `(0, 420)`. Com a semente `MATRIX-0001` é a **B00966**, no bairro **D22**, com porta voltada para leste. A geração procedural não foi alterada.
- **Marcação externa**: faixa ciano sobre a porta, um poste fino ao lado da entrada e um quadrado ciano no minimapa.
- **Entrada**: só é aceita com a câmera do lado de fora da fachada da porta, a até 3,2 m da entrada real e abaixo de 6 m de altura. Não é possível entrar pelas paredes, pelos fundos nem em voo alto.
- **Planta**: 14 × 11 m (proporcional ao lote de 36 × 35 m), pé-direito de 2,7 m, corredor de 1,8 m, sala (sofá, mesa de centro, estante) e quarto (cama, criado-mudo, guarda-roupa), com passagens de 1,2 m.
- **Isolamento visual**: ao entrar, `externalGroup.visible = false`; sol, luz ambiente e neblina externos são desligados; o fundo fica escuro e o interior tem iluminação própria. Os chunks externos não são carregados, descarregados nem atualizados enquanto a câmera está dentro, e nada é destruído.
- **Continuidade**: o relógio segue avançando; semente, bairros, edifícios e IDs não são tocados.
- **Colisão**: os colisores internos usam o `CollisionWorld` existente. `resolve()` no modo interno passa por `resolveInternalSwept`, que divide o movimento em passos de 12 cm e aplica `resolveInternal` em cada um, e descarta passos que terminariam dentro de um colisor. Dentro da casa a velocidade cai para 4,2 u/s e a altura fica limitada entre 0,9 e 2,0 m (Q e E continuam funcionando).
- **Saída**: o interior é removido e seus materiais e luzes são liberados (a geometria é compartilhada e permanece). O grupo externo volta a ficar visível, a câmera retorna à posição e à orientação de antes da entrada, e o streaming de chunks é retomado.

## Testes manuais

Abra o painel **DIAGNÓSTICOS** e rode:

- **G1–G5**: dimensões, cotas de zonas, IDs únicos, ocupação espacial válida, determinismo da semente `MATRIX-0001`.
- **F1–F3**: estatísticas do grafo, A* entre bairros opostos, caminho entre entradas de edifícios.
- **I1–I10** (casa de teste): identificação, entrada, entrar, exterior suspenso, interior visível, paredes, passagens, relógio, sair, exterior restaurado. I1, I2, I6 e I7 são lógicos. I3–I5 e I8–I10 entram e saem da casa de verdade no navegador e depois devolvem a câmera à posição anterior.

> Estado da verificação nesta entrega: os grupos G, F e I passaram (18/18) executando a página real em Chromium headless **com um substituto mínimo do Three.js** (a CDN não estava acessível no ambiente de desenvolvimento). Isso valida a lógica, o DOM, os eventos, a colisão e o fluxo de entrada e saída, mas **não** a renderização WebGL. A aparência do interior e o desempenho precisam ser conferidos no navegador real pelo botão **TESTE I** e explorando a casa.

Grupos A–E serão reativados nas Fases 4–6.

## Limitações conhecidas

- Apenas a casa de teste tem interior; os demais edifícios continuam sem interior.
- A colisão externa continua limitada às bordas da cidade (a câmera atravessa fachadas por fora, como antes).
- Ações, persistência e import/export JSON serão entregues nas próximas branches.
- Nenhum teste real foi executado em um aparelho Android nesta sessão; o desempenho precisa ser confirmado pelo usuário.
- Saves da versão 0.2.2 permanecem apenas como referência; a importação será implementada em `save.js`.

## Próximas fases

4. `interiors.js`: generalizar a casa de teste para plantas de outros tipos de edifício (4a — casa de teste — entregue).
5. `actions.js` com ActionAPI, eventos e StateManager.
6. `save.js` com IndexedDB, exportação/importação e testes A–E.
