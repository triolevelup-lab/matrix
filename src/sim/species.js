// Catálogo de espécies. "fac" é a facção (independente da cor); "dom" é o domínio de comportamento; "mv" o tipo de locomoção.
export const MV = { CITY: 0, HOSTILE: 1, FLY: 2, WATER: 3, AMPHIB: 4, BURROW: 5, CRUSH: 6 };
export const FAC = { CITY: 0, ARMY: 1, ZOMBIE: 2, ALIEN: 3, MONSTER: 4, WILD: 5 };
export const FAC_NAME = ['População', 'Defesa', 'Zumbis', 'Alienígenas', 'Monstros', 'Fauna neutra'];
const S = (key, name, grp, fac, dom, mv, o) => ({ key, name, grp, fac, dom, mv, speed: 1.6, run: 4, hp: 100, dmg: 0, reach: 1.6, rof: 1, sight: 45, hear: 60, infect: 0, int: .5, size: 1, armor: 0, bdmg: 0, color: 0xffffff, desc: '', ...o });
export const SPECIES = [
  S('humano', 'Humanos', 'civil', 0, 'civil', 0, { int: .8, color: 0xffffff, dmg: 9, desc: 'Planejam, cooperam, usam ferramentas e lembram.' }),
  S('zylar', 'Zylar (alienígenas residentes)', 'civil', 0, 'civil', 0, { int: .95, hp: 80, run: 3.6, sight: 60, color: 0xb9a7ff, dmg: 7, telepath: 1, desc: 'Pacíficos. Avisam uns aos outros por telepatia a grande distância.' }),
  S('sintetico', 'Sintéticos', 'civil', 0, 'civil', 0, { int: .85, hp: 160, run: 4.4, color: 0x9fe8ff, dmg: 14, immune: 1, noneed: 1, desc: 'Androides. Imunes a infecção e sem fome, mas frágeis a pulso eletromagnético.', emp: 1 }),
  S('errante', 'Zumbi errante', 'hostil', 2, 'zumbi', 1, { speed: 1.1, run: 2.7, hp: 70, dmg: 16, sight: 38, hear: 110, smell: 480, infect: .55, int: .1, bdmg: 5, color: 0x5dd43c, desc: 'Lento e numeroso. Persegue o que vê e segue o barulho.' }),
  S('corredor', 'Zumbi corredor', 'hostil', 2, 'zumbi', 1, { speed: 1.6, run: 5, hp: 50, dmg: 13, sight: 48, hear: 120, smell: 560, infect: .5, int: .15, bdmg: 3, color: 0x9cf03a, desc: 'Infectado recente, rápido e frágil.' }),
  S('bruto', 'Zumbi bruto', 'hostil', 2, 'zumbi', 6, { speed: 1, run: 2.4, hp: 650, dmg: 45, reach: 2.4, sight: 40, hear: 90, smell: 420, infect: .3, int: .12, bdmg: 45, size: 1.9, armor: .25, color: 0x2f9e4a, desc: 'Arrebenta portas, muros e carros.' }),
  S('gritador', 'Zumbi gritador', 'hostil', 2, 'zumbi', 1, { speed: 1.3, run: 3.4, hp: 60, dmg: 8, sight: 65, hear: 140, smell: 640, infect: .3, int: .3, bdmg: 2, color: 0xd6ff5a, scream: 1, desc: 'Grita ao ver presas e atrai a horda inteira.' }),
  S('espreitador', 'Zumbi espreitador', 'hostil', 2, 'espreita', 1, { speed: 1.8, run: 5.4, hp: 110, dmg: 26, sight: 60, hear: 130, smell: 900, infect: .7, int: .65, bdmg: 9, color: 0x0fb58c, desc: 'Variante inteligente: evita soldados, contorna defesas e embosca isolados.' }),
  S('saqueador', 'Saqueador alienígena', 'hostil', 3, 'alien', 1, { speed: 1.9, run: 3.8, hp: 130, dmg: 20, reach: 42, rof: 1.1, sight: 75, smell: 900, int: .75, bdmg: 8, armor: .15, color: 0xff5de0, ranged: 1, emp: 1, desc: 'Infantaria que atira, busca cobertura e sequestra civis.' }),
  S('disco', 'Disco voador', 'hostil', 3, 'nave', 2, { speed: 12, run: 20, hp: 800, dmg: 60, reach: 70, rof: 2.2, sight: 160, int: .7, bdmg: 90, size: 5, armor: .3, alt: 45, splash: 5, color: 0xd07bff, ranged: 1, emp: 1, desc: 'Nave que sobrevoa a cidade e dispara feixes em prédios e tropas.' }),
  S('cerebral', 'Cerebral', 'hostil', 3, 'comando', 1, { speed: 1.5, run: 3, hp: 180, dmg: 12, reach: 50, rof: 2, sight: 95, int: 1, armor: .1, color: 0xff9bf0, ranged: 1, mind: 1, emp: 1, desc: 'Coordena o ataque alienígena e domina a mente de quem chega perto.' }),
  S('marchador', 'Marchador', 'hostil', 3, 'tita', 6, { speed: 3, run: 5, hp: 2600, dmg: 90, reach: 85, rof: 3, sight: 130, int: .6, bdmg: 220, size: 6, armor: .45, splash: 7, color: 0xa04bff, ranged: 1, emp: 1, desc: 'Trípode pesado que derruba prédios.' }),
  S('matilha', 'Caçador de matilha', 'hostil', 4, 'fera', 1, { speed: 2.4, run: 7, hp: 85, dmg: 18, sight: 70, hear: 100, smell: 900, int: .5, bdmg: 3, color: 0xff7a45, desc: 'Caça em grupo, cerca a presa e recua quando fica sozinho.' }),
  S('escavador', 'Escavador', 'hostil', 4, 'escava', 5, { speed: 2, run: 3.6, hp: 420, dmg: 55, reach: 3, sight: 20, hear: 180, int: .35, bdmg: 70, size: 2, armor: .3, color: 0xc98a4b, desc: 'Cava por baixo de prédios e muros e emerge embaixo do barulho.' }),
  S('colosso', 'Colosso', 'hostil', 4, 'tita', 6, { speed: 2.2, run: 4, hp: 6500, dmg: 160, reach: 9, rof: 2.4, sight: 110, int: .25, bdmg: 420, size: 9, armor: .5, splash: 8, color: 0xff3d3d, desc: 'Monstro gigante que abre caminho pela cidade.' }),
  S('harpia', 'Harpia', 'hostil', 4, 'voador', 2, { speed: 6, run: 13, hp: 65, dmg: 20, reach: 2.4, sight: 110, smell: 900, int: .4, bdmg: 0, size: 1.3, alt: 18, color: 0xffc43d, desc: 'Voa sobre obstáculos, mergulha em quem está na rua e não entra em prédios.' }),
  S('abissal', 'Abissal', 'hostil', 4, 'aquatico', 4, { speed: 2.4, run: 5, hp: 240, dmg: 34, reach: 2.4, sight: 55, smell: 1200, int: .35, bdmg: 14, size: 1.7, armor: .2, color: 0x2fc4ff, desc: 'Nada rápido, ataca nas margens e perde força longe da água.' }),
  S('cervo', 'Animais silvestres', 'neutro', 5, 'fauna', 0, { speed: 1.2, run: 6.5, hp: 45, sight: 50, int: .2, color: 0xcaa27a, desc: 'Fauna neutra. Foge de qualquer perigo e não toma partido.' }),
  // unidades de defesa (também são entidades com corpo e vida próprios)
  S('soldado', 'Infantaria', 'unidade', 1, 'tropa', 0, { speed: 2.2, run: 4.6, hp: 130, sight: 90, int: .8, armor: .2, color: 0x4da3ff, desc: 'Tropa a pé.' }),
  S('policial', 'Polícia', 'unidade', 1, 'tropa', 0, { speed: 2.2, run: 4.6, hp: 110, sight: 80, int: .8, armor: .1, color: 0x2b6dff, desc: 'Resposta urbana.' }),
  S('medico', 'Equipe médica', 'unidade', 1, 'tropa', 0, { speed: 2.4, run: 4.8, hp: 100, sight: 60, int: .9, color: 0xff6b6b, role: 'med', desc: 'Trata feridos e infectados.' }),
  S('engenheiro', 'Engenharia', 'unidade', 1, 'tropa', 0, { speed: 2.2, run: 4.4, hp: 110, sight: 60, int: .9, color: 0xffb74d, role: 'eng', desc: 'Remove destroços e repara estruturas.' }),
  S('bombeiro', 'Bombeiros', 'unidade', 1, 'tropa', 0, { speed: 2.3, run: 4.6, hp: 120, sight: 60, int: .8, color: 0xff8a3d, role: 'fire', desc: 'Apaga incêndios e resgata pessoas.' }),
  S('blindado', 'Veículo de combate', 'unidade', 1, 'tropa', 6, { speed: 7, run: 12, hp: 900, sight: 120, int: .8, armor: .55, size: 3.2, vehicle: 1, color: 0x6fb3ff, desc: 'Veículo terrestre.' }),
  S('helicoptero', 'Helicóptero', 'unidade', 1, 'tropa', 2, { speed: 20, run: 32, hp: 420, sight: 200, int: .8, armor: .25, size: 4, alt: 38, vehicle: 1, color: 0x8fd0ff, desc: 'Aeronave de asa rotativa.' }),
  S('aviao', 'Avião', 'unidade', 1, 'tropa', 2, { speed: 55, run: 80, hp: 380, sight: 260, int: .8, armor: .2, size: 5, alt: 90, vehicle: 1, color: 0xbfe3ff, desc: 'Aeronave de asa fixa.' }),
  S('drone', 'Drone', 'unidade', 1, 'tropa', 2, { speed: 11, run: 18, hp: 45, sight: 130, int: .6, size: 1.2, alt: 25, vehicle: 1, color: 0x7dffea, desc: 'Aeronave pequena não tripulada.' }),
  S('barco', 'Embarcação', 'unidade', 1, 'tropa', 3, { speed: 8, run: 13, hp: 700, sight: 160, int: .7, armor: .35, size: 4, vehicle: 1, color: 0x59c1c9, desc: 'Opera somente na água.' }),
  S('capsula', 'Cápsula de fuga', 'unidade', 1, 'tropa', 2, { speed: 0, run: 0, hp: 300, sight: 40, int: .5, armor: .4, size: 2, vehicle: 1, color: 0xf0f4ff, desc: 'Sobe na vertical com poucos passageiros.' }),
  S('cabine', 'Cabine orbital', 'unidade', 1, 'tropa', 2, { speed: 0, run: 0, hp: 2600, sight: 40, int: .5, armor: .5, size: 6, vehicle: 1, color: 0xbfe3ff, desc: 'Cabine de grande porte que sobe na vertical.' }),
  // focos: entidades fixas que as próprias ameaças fundam (nests.js). weak = quanto cada tipo de dano rende contra elas
  S('infestacao', 'Infestação', 'ninho', 2, 'ninho', 1, { speed: 0, run: 0, hp: 800, sight: 0, hear: 0, int: 0, size: 4, armor: .1, nest: 1, color: 0x9be05a, weak: { fogo: 2.4, bio: 1.4, acido: 1.3, bala: .8 }, desc: 'Tecido vivo que toma um prédio e contamina os vizinhos. Queima com facilidade.' }),
  S('ninho', 'Ninho', 'ninho', 4, 'ninho', 1, { speed: 0, run: 0, hp: 620, sight: 0, hear: 0, int: 0, size: 4, nest: 1, color: 0xffa25a, weak: { fogo: 2.2, sonico: 1.6 }, desc: 'Abrigo de feras na mata, em ruínas ou no alto de um prédio. Fogo e som forte funcionam bem.' }),
  S('colmeia', 'Colmeia', 'ninho', 4, 'ninho', 1, { speed: 0, run: 0, hp: 1100, sight: 0, hear: 0, int: 0, size: 5, armor: .55, nest: 1, color: 0xe0a53a, weak: { gas: 3, explosivo: 1.5, agua: 5, gelo: 1.4 }, desc: 'Fica sob o chão até amadurecer: só sensor sísmico a encontra cedo. Escava fundações. Gás e explosivos alcançam o interior.' }),
  S('base', 'Base alienígena', 'ninho', 3, 'ninho', 1, { speed: 0, run: 0, hp: 1500, sight: 0, hear: 0, int: 0, size: 7, armor: .35, nest: 1, emp: 1, color: 0xe07bff, weak: { eletrico: 1.9 }, desc: 'Desmonta prédios vizinhos para crescer e, madura, cala telefones e sensores. Vulnerável a pulso eletromagnético.' }),
  S('desova', 'Zona de reprodução', 'ninho', 4, 'ninho', 1, { speed: 0, run: 0, hp: 700, sight: 0, hear: 0, int: 0, size: 5, armor: .1, nest: 1, color: 0x4fe0ff, weak: { gelo: 2.4, eletrico: 2, acido: 1.4, fogo: .5 }, desc: 'Bancos de ovos na margem. Cresce com chuva e umidade e para no frio.' }),
  S('broto', 'Estrutura de expansão', 'ninho', 4, 'ninho', 1, { speed: 0, run: 0, hp: 320, sight: 0, hear: 0, int: 0, size: 2.5, nest: 1, color: 0xff7ad9, weak: { fogo: 1.6, explosivo: 1.3 }, desc: 'Ligada a um foco maior. Se amadurecer, vira um foco completo.' }),
];
export const SP = Object.fromEntries(SPECIES.map((s, i) => [s.key, i]));
SPECIES.forEach((s, i) => s.i = i);
export const NEST = Uint8Array.from(SPECIES, s => s.nest ? 1 : 0); // consulta rápida: é um foco fixo?
// quem ataca quem
export const HOSTILE = [[0,0,1,1,1,0],[0,0,1,1,1,0],[1,1,0,1,1,1],[1,1,1,0,1,0],[1,1,1,1,0,1],[0,0,0,0,0,0]];
