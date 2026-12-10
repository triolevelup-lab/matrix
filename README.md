# MATRIX SIMULATION 0.3.0-modular

Simulação 3D procedural de uma cidade em grande escala, pensada para rodar no navegador Android. Esta branch (`rebuild/matrix-0.3.0-modular`) entrega o primeiro marco modular descrito no documento de reconstrução.

## Status

- Estrutura modular em ES Modules.
- Three.js 0.160.0 carregado via importmap pelo jsDelivr.
- Cidade procedural com 36 bairros, ruas, edifícios, vegetação e céu dinâmico.
- Streaming de chunks com três qualidades (`low`, `med`, `high`).
- Controles de toque para Android e fallback de teclado/mouse.
- Interface recolhível com minimapa, status e painel de testes.
- Persistência, interiores e ações permanecem marcados como `PLANEJADO` até a Fase 4+.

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
src/collision.js    → colisão externa (mundo) e interna (reservada)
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

## Testes manuais

Abra o painel **DIAGNÓSTICOS** e rode:

- **G1–G5**: dimensões, cotas de zonas, IDs únicos, ocupação espacial válida, determinismo da semente `MATRIX-0001`.
- **F1–F3**: estatísticas do grafo, A* entre bairros opostos, caminho entre entradas de edifícios.

Grupos A–E serão reativados nas Fases 4–6.

## Limitações conhecidas

- Interiores, ações, persistência e import/export JSON serão entregues nas próximas branches.
- Nenhum teste real foi executado em um aparelho Android nesta sessão; o desempenho precisa ser confirmado pelo usuário.
- Saves da versão 0.2.2 permanecem apenas como referência; a importação será implementada em `save.js`.

## Próximas fases

4. `interiors.js` com plantas, cômodos, portas e isolamento interior.
5. `actions.js` com ActionAPI, eventos e StateManager.
6. `save.js` com IndexedDB, exportação/importação e testes A–E.
