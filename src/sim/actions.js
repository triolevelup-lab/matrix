// Biblioteca de ações. Cada linha: domínio | nome | utilidade | plano | objetivo
//   utilidade: soma de produtos de características (0..1); "!x" = 1-x. Compilada uma vez, sem eval.
//   plano: passos em sequência separados por ";". Alternativas dentro do passo com "/": se a primeira falhar tenta a próxima (seletor).
export const FEAT = ['coragem', 'medo', 'inteligencia', 'curiosidade', 'agressividade', 'sociabilidade', 'lealdade', 'sobrevivencia', 'lideranca', 'adaptacao', 'ajuda', 'experiencia',
  'fome', 'sono', 'solidao', 'tedio', 'noite', 'expediente', 'estudante', 'motorista', 'toque', 'ordemabrigo', 'ordemevac', 'emcasa', 'dentro', 'familia', 'famlonge', 'famperto', 'luto', 'ameaca', 'horda', 'colado', 'abrigo', 'zona', 'evac', 'soldado', 'policia', 'machucado', 'infectado', 'vizinhoferido', 'fogo', 'carro', 'armado', 'grupo', 'lider', 'multidao', 'porta', 'barricada', 'predioperto', 'parque', 'agua', 'destroco', 'lembraperigo', 'cansaco', 'bloqueado',
  'presa', 'presadentro', 'barulho', 'faro', 'soldadoperto', 'isolada', 'bando', 'comandante', 'longeagua', 'recarga', 'vida', 'corpo', 'sede', 'estresse', 'rastro', 'luz', 'chuva', 'mautempo', 'frio', 'calor', 'neve', 'ninho', 'guarda', 'ninholonge', 'ninhoperigo', 'carga', 'fundar', 'escala', 'alto', 'salto', 'telhado', 'presaalta', 'rede', 'escuro', 'trabalholonge', 'ruadecarro', 'genteperto'];
export const TRAITS = FEAT.slice(0, 12);
export const DOM = ['rotina', 'alerta', 'panico', 'abrigo', 'evacuacao', 'ferido', 'infectado', 'zumbi', 'espreita', 'alien', 'comando', 'nave', 'tita', 'fera', 'escava', 'voador', 'aquatico', 'fauna', 'trepa'];
const SRC = `
rotina|Trabalhar|.1+expediente*1.25-toque*2-fome*.3|in:work:180-420|viver
rotina|Voltar para casa|noite*.6+sono*.5+toque*1.6-emcasa*1.5|in:home:80-200/drive:home|viver
rotina|Dormir|noite*1.05+sono*1.25-fome*.3-expediente*.4|in:home:260-440;fx:dormir|viver
rotina|Cozinhar e comer em casa|fome*1.15+emcasa*.25|in:home:40-90;fx:comer|viver
rotina|Comprar comida no mercado|fome*1.2-toque-noite*.3|in:food:15-45;fx:comer|viver
rotina|Lanchar na rua|fome*.95+tedio*.25-toque-chuva*.3-mautempo*.4|in:shop:12-30;fx:comer|viver
rotina|Estocar comida em casa|lembraperigo*.6+fome*.4+inteligencia*.2-toque|in:food:15-30;in:home:30-60;fx:estocar|viver
rotina|Fazer compras|tedio*.6+sociabilidade*.2-noite*.6-toque-mautempo*.6|in:shop:25-70;fx:lazer|viver
rotina|Olhar vitrines|tedio*.55+curiosidade*.3-noite*.6-toque-chuva*.6-mautempo*.5|go:shop;wait:10-25;fx:lazer|viver
rotina|Passear no parque|parque*tedio*1.1+parque*.2-noite*.8-toque-chuva*1.3-mautempo*.8-frio*.4|go:park;wait:25-70;fx:lazer|viver
rotina|Correr para se exercitar|parque*.3+coragem*.25+tedio*.4-cansaco-noite*.6-toque-chuva*.8-mautempo*.8-calor*.6|go:park:run;go:rua:run;fx:lazer|viver
rotina|Sentar e descansar|cansaco*1.2+sono*.2-toque-chuva*.9-mautempo*.8-frio*.5|go:rua;wait:20-60;fx:descansar|viver
rotina|Observar a água|agua*tedio*.9+agua*.15-noite*.4-toque-chuva*.9-mautempo*.8|go:agua;wait:20-60;fx:lazer|viver
rotina|Ir a um lugar de lazer|tedio*.9+sociabilidade*.2+noite*.1-toque|in:fun:50-140;fx:lazer|viver
rotina|Encontrar amigos à noite|noite*solidao*.9+noite*sociabilidade*.35-sono*.6-toque|in:fun:60-160;fx:social|viver
rotina|Conversar com alguém na rua|genteperto*solidao*.8+genteperto*sociabilidade*.35-toque-chuva*.8-mautempo*.7-frio*.3|talk:12-30;fx:social|viver
rotina|Visitar um amigo|solidao*1+sociabilidade*.25-noite*.3-toque|in:amigo:60-150;fx:social|viver
rotina|Visitar a família|famlonge*.4+famlonge*lealdade*.4+famlonge*solidao*.4-toque|in:familia:60-150;fx:social|viver
rotina|Telefonar para a família|familia*lealdade*.45+familia*solidao*.3|fx:telefonar;wait:6-14|viver
rotina|Ir à escola|estudante*expediente*1.4-toque*2|in:school:160-340|viver
rotina|Ir ao templo|solidao*.3+luto*.7+medo*.1-toque|in:church:40-100;fx:social|viver
rotina|Resolver algo em órgão público|expediente*.25+curiosidade*.1-toque*2|in:civic:25-70|viver
rotina|Ir ao médico|machucado*2.2|in:medical:40-100;fx:tratar|viver
rotina|Explorar outro bairro|curiosidade*.65+tedio*.3-noite*.6-toque-medo*.2-chuva*.6-mautempo*.8|go:longe;wait:8-20;fx:lazer|viver
rotina|Caminhar sem rumo|tedio*.45+.1-noite*.4-toque-chuva*.8-mautempo*.8|go:rua;go:rua;fx:lazer|viver
rotina|Fotografar de um prédio alto|curiosidade*.4+tedio*.3-noite*.5-toque-chuva*.5-mautempo*.6|in:alto:15-40;fx:lazer|viver
rotina|Dirigir para o trabalho|expediente*trabalholonge*1.7-toque*2|drive:work;in:work:180-420|viver
rotina|Dirigir até outro bairro|ruadecarro*curiosidade*.3+ruadecarro*tedio*.4-noite*.2-toque-mautempo*.8|drive:longe;go:rua;fx:lazer|viver
rotina|Dirigir ônibus ou entregas|motorista*expediente*ruadecarro*1.9-toque*2|drive:longe:onibus;drive:longe:onibus;fx:trabalhar|viver
rotina|Dar carona a um familiar|familia*carro*.35+lealdade*.2-toque|drive:familia;in:familia:30-80;fx:social|viver
rotina|Cuidar da calçada de casa|emcasa*.3+tedio*.3-noite-toque*.5-chuva*.8-mautempo*.8|go:home;wait:20-50;fx:limpar|viver
rotina|Remover destroços da rua|destroco*ajuda*1.3+destroco*.3-toque|go:destroco;wait:15-30;fx:limpar|ajudar
rotina|Socorrer uma pessoa ferida|vizinhoferido*ajuda*2+vizinhoferido*.3|go:ferido:run;wait:6-10;fx:socorrer|ajudar
rotina|Reunir um grupo de vizinhos|genteperto*lideranca*sociabilidade*.8+genteperto*lembraperigo*lideranca*.5-toque|talk:8-16;fx:formargrupo|ajudar
rotina|Acompanhar o grupo|grupo*.75+lealdade*grupo*.3|follow:lider:30-80|viver
rotina|Fazer ronda comunitária|lembraperigo*coragem*1.1+lideranca*lembraperigo*.4-toque|go:rua;wait:5-10;go:rua;fx:vigiar|ajudar
rotina|Reforçar portas de casa|lembraperigo*.7+inteligencia*lembraperigo*.6+ordemabrigo*.4|in:home:20-40;fx:barricar;in:home:30-60|sobreviver
rotina|Procurar familiar desaparecido|famlonge*lembraperigo*1.3+famlonge*lealdade*.2|go:familia:run;fx:reunir|reunir
rotina|Lamentar uma perda|luto*1|in:church:40-90/in:home:40-90;fx:lutar|viver
rotina|Doar sangue e ajudar no hospital|ajuda*.35+vizinhoferido*.3-noite*.4-toque|in:medical:40-80;fx:voluntario|ajudar
rotina|Obedecer ao toque de recolher|toque*2.2+toque*noite*.5|in:home:120-260|sobreviver
rotina|Desafiar o toque de recolher|toque*agressividade*1.9+toque*curiosidade*.4-medo*.5|go:rua;wait:10-20;fx:lazer|viver
rotina|Alimentar animais no parque|parque*ajuda*.5+tedio*.2-noite*.6-toque-chuva*.9-mautempo*.8|go:park;wait:15-30;fx:social|viver
rotina|Voltar ao último abrigo seguro|abrigo*lembraperigo*.8+abrigo*medo*.3|in:abrigo:60-140|sobreviver
alerta|Investigar o barulho|curiosidade*.9+coragem*.5-medo*.7-ameaca*1.2|go:barulho;wait:3-6;fx:vigiar|sobreviver
alerta|Avisar os vizinhos|sociabilidade*.6+ajuda*.6+lideranca*.3|fx:avisar;go:rua:run|ajudar
alerta|Telefonar para a família e combinar encontro|familia*lealdade*.9+inteligencia*.2|fx:telefonar;in:home:40-90|reunir
alerta|Ir para casa rapidamente|sobrevivencia*.5+medo*.4+.2|in:home:60-140/in:perto:60-120|sobreviver
alerta|Buscar um familiar|famlonge*lealdade*1.1|go:familia:run;fx:reunir;in:home:60-120|reunir
alerta|Espiar pela janela|dentro*curiosidade*.6+dentro*.4|wait:6-14;fx:vigiar|sobreviver
alerta|Trancar a porta|dentro*.6+dentro*inteligencia*.5|fx:barricar;wait:20-50|sobreviver
alerta|Improvisar uma arma|coragem*.5+agressividade*.6+experiencia*.4-armado*3|in:perto:6-12;fx:armar|defender
alerta|Procurar a polícia|policia*.6+medo*.2+sobrevivencia*.3|in:police:40-100/go:soldado:run|sobreviver
alerta|Subir para observar|inteligencia*.4+curiosidade*.4+predioperto*.2|in:alto:15-40;fx:vigiar|sobreviver
alerta|Ir ao abrigo conhecido|abrigo*.9+zona*.8+ordemabrigo*.8|in:zona:80-200/in:abrigo:60-160|sobreviver
alerta|Deixar o carro pronto|carro*.7+inteligencia*.2+medo*.2|go:carro;wait:5-12;drive:seguro|sobreviver
alerta|Formar grupo para se mover|lideranca*.8+multidao*.4|fx:formargrupo;go:seguro|ajudar
alerta|Seguir quem sabe o caminho|grupo*.8+multidao*.3-lideranca*.5|follow:lider:20-50/go:seguro|sobreviver
alerta|Afastar-se com calma|sobrevivencia*.5+inteligencia*.3+ameaca*.5|go:seguro|sobreviver
alerta|Continuar como se nada fosse|!medo*.6-ameaca*2-experiencia*.4|go:rua;wait:5-15|viver
alerta|Fazer estoque às pressas|inteligencia*.5+adaptacao*.3-ameaca*1.2-toque*.3|in:food:10-20;in:home:60-120;fx:estocar|sobreviver
alerta|Ir ao ponto de evacuação cedo|evac*.7+ordemevac*1.5+sobrevivencia*evac*.4|go:evac:run;fx:evacuar|evacuar
alerta|Ficar em silêncio e escutar|medo*.4+dentro*.5|wait:10-25|sobreviver
alerta|Oferecer abrigo a estranhos|emcasa*ajuda*1+dentro*ajuda*.3|fx:avisar;wait:20-40;fx:barricar|ajudar
panico|Fugir pela rua|.55+sobrevivencia*.3+ameaca*.2|flee:run|sobreviver
panico|Fugir por ruas secundárias|inteligencia*.6+lembraperigo*.3+bloqueado*.5|flee:alt|sobreviver
panico|Contornar o bloqueio|bloqueado*1.5+adaptacao*.4*bloqueado|go:contorno:run;flee:run|sobreviver
panico|Entrar no prédio mais próximo|predioperto*.8+colado*.5+medo*.2|in:perto:60-160|sobreviver
panico|Correr para casa|familia*.2+sobrevivencia*.2+lealdade*.2-ameaca*.2|in:home:80-200/in:perto:60-120|sobreviver
panico|Correr ao abrigo que conhece|abrigo*.85+experiencia*.3|in:abrigo:80-200/in:perto:60-120|sobreviver
panico|Correr para a zona segura|zona*1.25+ordemabrigo*.5|in:zona:120-300|sobreviver
panico|Correr para a evacuação|evac*.95+ordemevac*.7|go:evac:run;fx:evacuar|evacuar
panico|Correr até os soldados|soldado*1.1+policia*.4|go:soldado:run;wait:10-25|sobreviver
panico|Esconder-se num beco|!horda*.3+inteligencia*.3+!colado*.2|go:beco:run;hide:20-60|sobreviver
panico|Pegar um carro e fugir|carro*1.05+adaptacao*.3-colado*.6|go:carro:run;drive:fuga|sobreviver
panico|Sair da cidade a pé|sobrevivencia*.4-horda*.2+coragem*.1|go:saida:run;fx:sairdacidade|sobreviver
panico|Buscar um familiar em perigo|famlonge*lealdade*1.2+famlonge*coragem*.4-colado*.5|go:familia:run;fx:reunir;in:perto:60-120|reunir
panico|Proteger um familiar|famperto*lealdade*.9+famperto*coragem*.6-horda*.6|fight:8|defender
panico|Enfrentar a ameaça|colado*coragem*.9+agressividade*.4+armado*.5-horda*.9-medo*.5|fight:10|defender
panico|Golpear e correr|colado*.6+armado*.3+agressividade*.2-horda*.4|fight:2;flee:run|sobreviver
panico|Atrair a ameaça para longe|coragem*ajuda*1.1+famperto*coragem*.4-medo*.6|fx:gritar;flee:isca|ajudar
panico|Gritar por socorro|medo*.5+sociabilidade*.3+colado*.2|fx:gritar;flee:run|sobreviver
panico|Liderar a fuga do grupo|lideranca*1.1+multidao*.2-medo*.4|fx:formargrupo;flee:run|ajudar
panico|Seguir o líder|grupo*.95-lideranca*.4|follow:lider:15-40/flee:run|sobreviver
panico|Subir num prédio alto|predioperto*.3+inteligencia*.3+experiencia*.2-colado*.4|in:alto:80-200;fx:sinalizar|sobreviver
panico|Atravessar a ponte|agua*.5+inteligencia*.2|go:ponte:run;flee:run|sobreviver
panico|Congelar de medo|medo*.75-coragem*.6-experiencia*.5-colado*.1|wait:2-5|sobreviver
panico|Levantar um ferido e levá-lo junto|vizinhoferido*ajuda*1.3+vizinhoferido*coragem*.2-colado*.6|go:ferido:run;fx:socorrer;flee:run|ajudar
panico|Bloquear a rua com objetos|inteligencia*.4+adaptacao*.4+ajuda*.2-colado*1.2-horda*.1|fx:bloquear;flee:run|ajudar
panico|Pegar uma arma e se defender|experiencia*.4+coragem*.3+agressividade*.3-armado*3-colado*.4|in:perto:4-8;fx:armar;in:perto:40-80|defender
panico|Refugiar-se no hospital|machucado*1+.1|in:medical:60-160/in:perto:60-120|sobreviver
panico|Refugiar-se na delegacia|policia*.4+sobrevivencia*.3|in:police:80-200/in:perto:60-120|sobreviver
panico|Separar-se da multidão|multidao*inteligencia*.7+multidao*!sociabilidade*.3|flee:alt|sobreviver
panico|Fugir do fogo|fogo*1.6|flee:run|sobreviver
abrigo|Ficar em silêncio|.5+medo*.3+inteligencia*.2|wait:20-60|sobreviver
abrigo|Bloquear a porta com móveis|porta*.7+inteligencia*.4+adaptacao*.2-barricada*1.2|fx:barricar;wait:15-30|sobreviver
abrigo|Vigiar pela janela|coragem*.3+experiencia*.4+curiosidade*.2|wait:15-30;fx:vigiar|sobreviver
abrigo|Cuidar dos feridos do prédio|vizinhoferido*ajuda*1.4+vizinhoferido*.3|wait:8-15;fx:socorrer|ajudar
abrigo|Acalmar as pessoas|lideranca*.5+sociabilidade*.4+multidao*.2|wait:8-16;fx:acalmar|ajudar
abrigo|Racionar comida|fome*.6+inteligencia*.2|wait:10-20;fx:racionar|sobreviver
abrigo|Dormir em turnos|sono*.9-ameaca*.5|wait:60-120;fx:dormir|sobreviver
abrigo|Chamar resgate|soldado*.3+medo*.3+sociabilidade*.2|fx:sinalizar;wait:20-40|sobreviver
abrigo|Defender a porta|porta*coragem*.8+porta*armado*.8+porta*agressividade*.4-porta*horda*.4|fx:defenderporta;wait:4-8|defender
abrigo|Fugir pelos fundos|porta*horda*.6+porta*sobrevivencia*.4+porta*adaptacao*.3-barricada*.5|fx:sair;flee:run|sobreviver
abrigo|Sair do prédio em chamas|fogo*2.5|fx:sair;flee:run|sobreviver
abrigo|Apagar o princípio de incêndio|fogo*coragem*1.6+fogo*ajuda*1|wait:4-8;fx:apagar|ajudar
abrigo|Sair em busca de comida|fome*1.1+coragem*.2-ameaca*1.3-ordemabrigo*.5|in:food:10-20;fx:comer;in:perto:60-120|sobreviver
abrigo|Mudar para a zona segura|zona*.8+ordemabrigo*.4-ameaca*1.4|in:zona:120-300|sobreviver
abrigo|Ir para a evacuação|evac*.6+ordemevac*1.1-ameaca*1.2|go:evac:run;fx:evacuar|evacuar
abrigo|Procurar a família lá fora|famlonge*lealdade*.9+famlonge*coragem*.3-ameaca*1.1|go:familia:run;fx:reunir;in:home:60-120|reunir
abrigo|Voltar à vida normal|.2+coragem*.2-ameaca*3-lembraperigo*.25|fx:sair;go:rua;fx:normalizar|viver
evacuacao|Ir direto ao ponto de evacuação|1|go:evac:run;fx:evacuar|evacuar
evacuacao|Buscar a família antes de sair|famlonge*lealdade*1.6|go:familia:run;fx:reunir;go:evac:run;fx:evacuar|reunir
evacuacao|Evacuar de carro|carro*1.1+motorista*.3|go:carro:run;drive:saida;fx:sairdacidade|evacuar
evacuacao|Ajudar alguém lento a evacuar|ajuda*multidao*.9+vizinhoferido*ajuda*.6|go:ferido;fx:socorrer;go:evac;fx:evacuar|ajudar
evacuacao|Recusar-se a sair|agressividade*.6+!medo*.4-ameaca*1.5|in:home:60-140|sobreviver
evacuacao|Guiar o grupo à evacuação|lideranca*1.2+grupo*.2|fx:formargrupo;go:evac;fx:evacuar|ajudar
ferido|Mancar até o hospital|1-colado*.5|in:medical:60-120;fx:tratar/in:perto:40-90|sobreviver
ferido|Estancar o sangramento|inteligencia*.6+experiencia*.6-colado*1|wait:6-12;fx:estancar|sobreviver
ferido|Pedir socorro|sociabilidade*.7+soldado*.4|fx:gritar;wait:8-16|sobreviver
ferido|Arrastar-se até um prédio|predioperto*.7+colado*.5|in:perto:60-120|sobreviver
infectado|Esconder a mordida|medo*.7+!ajuda*.5|in:home:60-120/in:perto:60-120|viver
infectado|Isolar-se por conta própria|ajuda*1+inteligencia*.4|go:isolado;wait:60-120|ajudar
infectado|Buscar tratamento|inteligencia*.6+sobrevivencia*.6|in:medical:60-120;fx:tratar|sobreviver
infectado|Despedir-se da família|lealdade*.9+familia*.3|go:familia;fx:telefonar;wait:10-20|reunir
infectado|Procurar contenção biológica|soldado*.6+inteligencia*.4|go:soldado;wait:20-40|sobreviver
zumbi|Perseguir a presa vista|presa*2.2|chase|
zumbi|Arrebentar a porta|presadentro*1.5+barulho*.1|breach|
zumbi|Invadir o prédio aberto|presadentro*porta*1.9|enter|
zumbi|Gritar para chamar a horda|recarga*presa*3|scream;chase|
zumbi|Seguir o barulho|barulho*1.3|noise;search:4-9|
zumbi|Seguir a horda|bando*.8|herd:10-20|
zumbi|Farejar gente nas ruas|faro*.9|sniff|
zumbi|Comer um corpo|corpo*!vida*1.6|feed:6-10|
zumbi|Vagar|.35|roam|
zumbi|Ficar parado cambaleando|.22|rest:4-12|
espreita|Emboscar um isolado|presa*isolada*2.6|chase|
espreita|Seguir a presa de longe|presa*!isolada*1.7|stalk:8-16|
espreita|Recuar para longe dos soldados|soldadoperto*2.2+!vida*.8|retreat|
espreita|Contornar as defesas|faro*.8+soldadoperto*.4|flank|
espreita|Entrar em prédio pouco protegido|presadentro*1.6-soldadoperto|breach|
espreita|Esperar no escuro|noite*.4+.2-fome*.4|lurk:15-40|
espreita|Guiar a horda|bando*.9*faro|scream;sniff|
alien|Atirar em posição coberta|presa*1.9|shoot:8|
alien|Avançar com o esquadrão|faro*1+bando*.3|sniff|
alien|Sequestrar um civil|presa*isolada*1.7+presa*.3-soldadoperto*1.2|abduct|
alien|Caçar soldados|soldadoperto*2|shoot:10|
alien|Recuar para se recompor|!vida*1.6|retreat|
alien|Reagrupar com o comandante|comandante*.9-presa*.5|regroup|
alien|Saquear um prédio|presadentro*1.3|breach|
alien|Investigar atividade|barulho*.8|noise|
alien|Plantar um sinalizador|recarga*.8-presa|beacon:6|
alien|Patrulhar o território|.4|roam|
comando|Dominar uma mente|recarga*presa*3|mind|
comando|Coordenar o ataque|bando*1.1+.2|command:8-14|
comando|Curar os aliados|bando*!vida*1+bando*.5|healband:6|
comando|Manter distância|soldadoperto*2|retreat|
comando|Atirar|presa*1.2|shoot:5|
comando|Acompanhar o avanço|faro*.8|sniff|
nave|Atacar construções|presadentro*1+faro*.5|strafe:12|
nave|Caçar tropas|soldadoperto*2.2|shoot:10|
nave|Sobrevoar multidões|faro*1+presa*1|strafe:10|
nave|Ganhar altitude e recuar|!vida*1.8|retreat|
nave|Patrulhar o céu|.4|roam|
tita|Demolir o prédio à frente|presadentro*1+.5|demolish|
tita|Avançar sobre a multidão|presa*1.6|chase|
tita|Esmagar defesas|soldadoperto*2|chase|
tita|Marchar para o centro|faro*.9+.3|sniff|
tita|Rugir|recarga*.7|scream|
fera|Cercar a presa|presa*bando*2|surround|
fera|Atacar em matilha|presa*bando*1.7+presa*.3|chase|
fera|Recuar por estar sozinho|!bando*1.1+!vida*.8-presa*isolada*.5-!bando*fome*1.1|rejoin/retreat/lurk:12-26|
fera|Perseguir isolado|presa*isolada*1.9|chase|
fera|Seguir a matilha|bando*.8|herd:8-16|
fera|Farejar|faro*.9|sniff|
fera|Descansar escondido|.25|lurk:10-24|
escava|Cavar até o barulho|barulho*1.6|tunnel:noise|
escava|Emergir sob a multidão|faro*1.1+presa*.6|tunnel:prey|
escava|Atacar na superfície|presa*1.7|chase|
escava|Minar as fundações|presadentro*1.2|demolish|
escava|Repousar no subsolo|!vida*1.2+.2|rest:8-20|
voador|Mergulhar sobre a presa|presa*2|chase|
voador|Circular à procura|.6|circle:6-14|
voador|Seguir o bando|bando*.7|herd:6-12|
voador|Fugir da antiaérea|soldadoperto*!vida*2.4|retreat|
voador|Voar até a aglomeração|faro*1.1|sniff|
aquatico|Atacar na margem|presa*2-longeagua*.8|chase|
aquatico|Voltar para a água|longeagua*1.6+!vida*.5|towater|
aquatico|Rondar a margem|.5+fome*.4|swim|
aquatico|Espreitar submerso|.4-fome*.8|lurk:10-30|
aquatico|Invadir a orla|faro*1-longeagua|sniff|
fauna|Fugir do perigo|ameaca*3|flee:run|
fauna|Pastar|.5|rest:10-30|
fauna|Procurar área verde|.35+parque*.1|go:park|
fauna|Vagar em grupo|.3+grupo*.2|roam|
fauna|Procurar água|agua*.4|go:agua;rest:6-12|
rotina|Beber água em casa|sede*1.05+sede*emcasa*.4|in:home:10-22;fx:beber|viver
rotina|Parar para beber algo|sede*1.1-toque-noite*.3|in:food:8-18;fx:beber|viver
rotina|Beber água na praça|sede*agua*.75-toque|go:agua;wait:3-8;fx:beber|viver
rotina|Tirar um cochilo|sono*.8-expediente*.6-noite*.2|in:home:60-120;fx:dormir|viver
rotina|Espairecer para aliviar a tensão|estresse*1.1-toque-noite*.3|go:park/go:rua;wait:20-40;fx:lazer|viver
zumbi|Procurar onde viu a presa|rastro*1.7|hunt|
zumbi|Vasculhar a área|rastro*.6+.2|search:8-14|
zumbi|Avançar pelas ruas|.42+!faro*.2|migrate|
zumbi|Ir até a claridade|luz*1.05|tolight;search:6-12|
espreita|Procurar a presa perdida|rastro*1.6|hunt|
espreita|Avançar sem ser visto|.34+!faro*.25|migrate|
espreita|Armar emboscada perto de um abrigo|presadentro*1.1+noite*.3|ambush:20-40|
fera|Rastrear a presa perdida|rastro*1.7|hunt|
fera|Explorar o território|.34+!faro*.25|migrate|
alien|Vasculhar o último contato|rastro*1.2|hunt|
alien|Avançar para o próximo setor|.42+!faro*.25|migrate|
aquatico|Procurar a presa na margem|rastro*1.2-longeagua|hunt|
rotina|Esperar a chuva passar|chuva*1.6*!dentro+mautempo*1.5*dentro-expediente*.15|in:aqui:20-60|viver
rotina|Procurar um lugar fresco|calor*1.35-noite*.5|in:aqui:25-70;fx:beber|viver
rotina|Aquecer-se em casa|frio*1.25*!emcasa+frio*.7*emcasa|in:home:50-120|viver
rotina|Brincar na neve|neve*estudante*.8+neve*curiosidade*.25-frio*.5-chuva*.8-noite-toque-mautempo|go:park;wait:20-50;fx:lazer|viver
zumbi|Defender a infestação|ninhoperigo*2.3|todefend;search:4-8|
zumbi|Rondar a infestação|ninho*guarda*.75|nestguard:12-24|
zumbi|Voltar para a infestação|ninholonge*.6|nesthome|
zumbi|Arrastar um corpo para a infestação|carga*1.75|haulbody|
zumbi|Amontoar-se e iniciar uma infestação|fundar*1.6-soldadoperto|found|
espreita|Defender a infestação|ninhoperigo*2|todefend;search:4-8|
espreita|Vigiar a infestação de longe|ninho*guarda*.9|nestguard:12-24|
espreita|Voltar para a infestação|ninholonge*.5|nesthome|
espreita|Arrastar um corpo para a infestação|carga*1.6|haulbody|
espreita|Escolher um prédio para a infestação|fundar*1.7-soldadoperto*1.2|found|
fera|Defender o ninho|ninhoperigo*2.6|todefend;search:4-8|
fera|Vigiar o ninho|ninho*guarda*.9|nestguard:12-24|
fera|Voltar para o ninho|ninholonge*.9|nesthome|
fera|Arrastar a presa para o ninho|carga*2.1|haulbody|
fera|Preparar um ninho|fundar*1.7-soldadoperto|found|
escava|Defender a colmeia|ninhoperigo*2.4|todefend;search:4-8|
escava|Escavar em volta da colmeia|ninho*guarda*.7|nestguard:12-24|
escava|Voltar para a colmeia|ninholonge*.7|nesthome|
escava|Levar alimento para a colmeia|carga*1.8|haulbody|
escava|Escavar uma nova colmeia|fundar*1.8|found|
alien|Defender a base|ninhoperigo*2.4|todefend;search:4-8|
alien|Proteger o perímetro da base|ninho*guarda*.85|nestguard:12-24|
alien|Retornar à base|ninholonge*.45+!vida*ninho*.9|nesthome|
alien|Levar amostras para a base|carga*1.4|haulbody|
alien|Montar uma base|fundar*1.7-soldadoperto*.8|found|
comando|Comandar a partir da base|ninho*.85-presa*.3|nestguard:12-24|
comando|Retornar à base|ninholonge*.8+!vida*ninho|nesthome|
comando|Escolher o lugar de uma base|fundar*1.9-soldadoperto*.5|found|
nave|Proteger a base|ninhoperigo*2.2|todefend;search:4-8|
voador|Defender o ninho|ninhoperigo*2.5|todefend;search:4-8|
voador|Circular sobre o ninho|ninho*guarda*.85|nestguard:12-24|
voador|Voltar para o ninho|ninholonge*.8|nesthome|
voador|Levar a presa para o ninho|carga*2|haulbody|
voador|Preparar um ninho no telhado|fundar*2.9-presa*.8|found|
aquatico|Defender a zona de reprodução|ninhoperigo*2.4|todefend;search:4-8|
aquatico|Rondar a zona de reprodução|ninho*guarda*.8|nestguard:12-24|
aquatico|Voltar para a zona de reprodução|ninholonge*.7|nesthome|
aquatico|Arrastar a presa até os ovos|carga*1.9|haulbody|
aquatico|Desovar na margem|fundar*1.7|found|
zumbi|Escalar até a janela de cima|presadentro*escala*2.5|scale|
zumbi|Alcançar quem está no telhado|presaalta*2.9|uphunt|
zumbi|Cair sobre a presa|salto*3.2|pounce;chase|
zumbi|Avançar pelos telhados|alto*faro|rooftrail:12-24|
zumbi|Descer para a rua|alto*.55|descend|
alien|Infiltrar-se pelo alto|presadentro*escala*2.2|scale|
alien|Alcançar quem está no telhado|presaalta*1.6|uphunt|
alien|Atirar do alto|alto*presa*2.6|roofshoot:8-14|
alien|Ocupar um ponto alto|telhado*.7+telhado*soldadoperto*1.4-alto-fome*.25|perch:20-45|
alien|Observar do alto|alto*.8-alto*fome*.9|perch:14-30|
alien|Passar pelos telhados|alto*faro*1.05|rooftrail:16-30|
alien|Recuar para o alto|telhado*!vida*1.9|hideup:8-16|
trepa|Saltar sobre a presa|salto*3.4|pounce;chase|
trepa|Acompanhar a presa pelo alto|alto*presa*!salto*1.9|rooftrail:12-20|
trepa|Perseguir a presa|presa*1.7-alto*.5|chase|
trepa|Escalar e invadir pelo alto|presadentro*escala*2.5|scale|
trepa|Arrombar a porta|presadentro*1.2-alto*.4|breach|
trepa|Entrar pela porta aberta|presadentro*porta*1.7|enter|
trepa|Alcançar quem está no telhado|presaalta*3.1|uphunt|
trepa|Subir para emboscar|telhado*.75+telhado*noite*.2-presa*.5-telhado*fome*.42|perch:18-40|
trepa|Esperar no alto|alto*.85-alto*fome*.95|perch:14-30|
trepa|Seguir pelos telhados|alto*faro*1.15|rooftrail:20-40|
trepa|Recuar para o alto|telhado*!vida*1.9+telhado*soldadoperto*.8|hideup:8-16|
trepa|Procurar a presa perdida|rastro*1.5|hunt|
trepa|Investigar o barulho|barulho*.9|noise|
trepa|Farejar|faro*.8|sniff|
trepa|Explorar o território|.34+!faro*.25|migrate|
trepa|Comer|corpo*!vida*1.4|feed:6-10|
trepa|Defender o ninho|ninhoperigo*2.6|todefend;search:4-8|
trepa|Vigiar o ninho|ninho*guarda*.9|nestguard:12-24|
trepa|Voltar para o ninho|ninholonge*.9|nesthome|
trepa|Arrastar a presa para o ninho|carga*2.1|haulbody|
trepa|Preparar um ninho|fundar*3.2-presa*1.5-soldadoperto|found|
alien|Cortar a energia da região|rede*1.05+rede*noite*.5-presa*1.1-soldadoperto*.5|sabota|
nave|Atacar a rede elétrica|rede*1.05-presa*.5-soldadoperto*.6|sabota|
tita|Destruir a subestação|rede*1.75-presadentro*.25-presa*.6|sabota|
escava|Procurar alimento em outro bairro|.3+!faro*.25-presa|migrate|
rotina|Voltar para casa por precaução|lembraperigo*1.7+lembraperigo*medo*.8+lembraperigo*familia*.4-emcasa*3-dentro*lembraperigo*1.2-dentro*.05|in:home:50-120/drive:home|sobreviver
rotina|Acompanhar as notícias em casa|emcasa*lembraperigo*2.2+emcasa*lembraperigo*curiosidade*.8+emcasa*lembraperigo*medo|in:aqui:35-90;fx:noticias|sobreviver
rotina|Esperar notícias sem sair dali|dentro*lembraperigo*1.7+dentro*lembraperigo*medo-emcasa*2|in:aqui:30-70;fx:noticias|sobreviver
rotina|Entrar em algum lugar e esperar notícias|lembraperigo*1.2+lembraperigo*medo*.6-dentro*3|in:perto:40-90;fx:noticias|sobreviver
`;
const FI = Object.fromEntries(FEAT.map((f, i) => [f, i]));
export function compile(expr) {
  const terms = [], re = /([+-]?)([^+-]+)/g; let m;
  while ((m = re.exec(expr))) { let w = m[1] === '-' ? -1 : 1; const f = []; for (let p of m[2].split('*')) { p = p.trim(); if (/^[\d.]+$/.test(p)) { w *= +p; continue; } const inv = p[0] === '!'; if (inv) p = p.slice(1); if (!(p in FI)) throw new Error('característica desconhecida: ' + p); f.push(inv ? ~FI[p] : FI[p]); } terms.push({ w, f }); }
  return terms;
}
export const score = (terms, F) => { let s = 0; for (let i = 0; i < terms.length; i++) { const t = terms[i]; let v = t.w; for (let k = 0; k < t.f.length; k++) { const j = t.f[k]; v *= j < 0 ? 1 - F[~j] : F[j]; } s += v; } return s; };
const parseStep = s => s.split('/').map(a => { const p = a.split(':'), op = p[0]; let lo = 0, hi = 0, sel = '', gait = ''; for (const q of p.slice(1)) { const r = /^(\d+)(?:-(\d+))?$/.exec(q); if (r) { lo = +r[1]; hi = +(r[2] || r[1]); } else if (['run', 'alt', 'isca', 'onibus'].includes(q)) gait = q; else sel = q; } return { op, sel, lo, hi, gait }; });
export const ACTIONS = SRC.trim().split('\n').map((l, id) => { const [dom, name, util, plan, goal] = l.split('|'); return { id, dom, name, util, terms: compile(util), steps: plan.split(';').map(parseStep), goal: goal || '' }; });
export const BYDOM = Object.fromEntries(DOM.map(d => [d, ACTIONS.filter(a => a.dom === d)]));
export const F_ = FI;
