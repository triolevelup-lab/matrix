// Catálogo de equipamentos (dados). Números são parâmetros de balanceamento do jogo, sem relação com armamento real.
// colunas: nome;tipo;custo;alcance;dano;área;recarga(s);munição;precisão;resistência;implantação(s);nível;dano-tipo;extras
export const CATS = ['Armas de defesa', 'Infantaria', 'Torres automáticas', 'Vigilância', 'Contenção', 'Armas pesadas', 'Artilharia', 'Morteiros', 'Mísseis', 'Defesa aérea', 'Veículos militares', 'Blindados', 'Tanques', 'Helicópteros', 'Aeronaves', 'Bombardeiros', 'Drones', 'Defesa naval', 'Armas experimentais', 'Tecnologia futurista', 'Evacuação', 'Sistemas médicos', 'Contenção biológica', 'Combate a incêndio', 'Emergência'];
export const CATK = ['defesa', 'infantaria', 'torre', 'vigia', 'contencao', 'pesada', 'artilharia', 'morteiro', 'missil', 'antiaerea', 'veiculo', 'blindado', 'tanque', 'heli', 'aviao', 'bombardeiro', 'drone', 'naval', 'experimental', 'futuro', 'evac', 'medico', 'bio', 'fogo', 'emergencia'];
const T = [`
Posto de guarda;torre;60;45;14;0;.9;120;.72;180;3;1;bala;
Ninho de atirador;torre;95;130;75;0;3.2;30;.95;90;4;1;bala;pierce=1
Guarita dupla;torre;110;55;13;0;.45;260;.7;260;5;1;bala;
Barricada armada;torre;85;32;24;0;1.1;80;.6;520;4;1;bala;
Lança-redes;torre;70;30;4;3;4;24;.85;150;3;1;impacto;slow=6
Canhão de água fixo;torre;90;38;5;3;.6;300;.8;240;4;1;agua;push=5
Besta de cerco;torre;65;60;42;0;2.6;40;.82;140;3;1;bala;silent=1
Estação de granadas;torre;140;55;48;5;4.5;30;.7;200;5;2;explosivo;
Holofote ofuscante;campo;80;34;0;0;1;0;1;120;3;1;luz;slow=.45,dur=0
Cerca elétrica pulsante;campo;130;12;14;0;1.4;0;1;260;5;2;eletrico;stun=.4
Posto de espingardas;torre;100;24;18;0;1.3;120;.75;240;4;1;bala;cone=5
Lança-chamas fixo;torre;150;20;16;3;.4;200;.9;220;5;2;fogo;burn=5
Metralhadora de tripé;torre;150;75;16;0;.22;600;.62;200;6;2;bala;
Torre de vigia guarnecida;torre;170;95;22;0;.8;220;.8;320;8;2;bala;alto=9
Rifle pesado antimaterial;torre;210;170;190;0;5.5;24;.93;130;6;3;bala;pierce=3
Lança-pregos a ar;torre;55;28;11;0;.35;300;.66;110;2;1;bala;silent=1
Bunker de esquina;torre;260;60;19;0;.5;500;.72;1300;12;2;bala;
Catapulta de entulho;artilharia;75;120;55;4;8;20;.55;200;5;1;impacto;minr=35
Armadilha de óleo quente;armadilha;45;5;30;5;6;6;1;80;2;1;fogo;slow=5
Projetor sônico portátil;campo;160;26;6;0;1.8;0;1;160;4;2;sonico;repel=3
Sentinela de portão;torre;125;40;28;0;.75;160;.8;420;5;1;bala;
`, `
Patrulha urbana;esquadra;80;45;11;0;.8;120;.7;0;4;1;bala;n=4,sp=policial
Esquadrão de fuzileiros;esquadra;150;70;17;0;.55;210;.7;0;5;1;bala;n=6
Dupla de atiradores de elite;esquadra;170;170;95;0;3;40;.95;0;5;2;bala;n=2,pierce=1
Tropa de choque;esquadra;140;18;22;0;1;90;.8;0;4;1;impacto;n=5,hpm=1.9,push=3
Grupo de metralhadoras;esquadra;200;80;13;0;.2;700;.55;0;6;2;bala;n=3
Granadeiros;esquadra;210;60;45;5;3.8;24;.72;0;6;2;explosivo;n=4
Lança-chamas de assalto;esquadra;190;16;14;3;.4;150;.9;0;5;2;fogo;n=3,burn=5
Paraquedistas;esquadra;240;75;18;0;.5;180;.74;0;1;3;bala;n=6
Forças especiais;esquadra;320;85;30;0;.45;240;.88;0;3;3;bala;n=5,hpm=1.4,silent=1
Batedores rápidos;esquadra;110;55;12;0;.7;120;.68;0;2;1;bala;n=3,spm=1.6
Caçadores de monstros;esquadra;280;110;210;0;6;14;.88;0;6;3;explosivo;n=2,pierce=2
Guarda da ponte;esquadra;130;60;15;0;.6;200;.72;0;4;1;bala;n=5,hpm=1.2
Milícia voluntária;esquadra;60;38;8;0;1.1;70;.5;0;3;1;bala;n=7,hpm=.7
Reservistas;esquadra;100;60;12;0;.75;140;.6;0;8;1;bala;n=8,hpm=.85
Infantaria mecanizada;esquadra;290;78;20;0;.42;300;.74;0;8;3;bala;n=8,hpm=1.3
Equipe antitanque;esquadra;260;140;260;4;8;10;.85;0;6;3;explosivo;n=2
Sapadores;esquadra;160;40;13;0;.8;100;.65;0;5;2;bala;n=4,role=eng
Guarda de honra blindada;esquadra;220;50;24;0;.7;180;.76;0;6;2;bala;n=4,hpm=2.4,spm=.8
Companhia de defesa civil;esquadra;90;25;9;0;1;60;.6;0;4;1;bala;n=6,role=med
Operadores de escudo;esquadra;175;12;30;0;1.2;999;.9;0;4;2;impacto;n=4,hpm=3,push=4
Exotropa pesada;esquadra;520;95;55;2;.8;300;.82;0;10;5;plasma;n=3,hpm=4
`, `
Torre leve Sentinela;torre;120;60;12;0;.3;400;.7;220;5;1;bala;
Torre média Vigília;torre;220;80;20;0;.28;600;.74;360;7;2;bala;
Torre pesada Baluarte;torre;420;95;38;0;.3;800;.76;700;10;3;bala;
Torre de precisão;torre;300;190;130;0;2.6;60;.97;240;8;3;bala;pierce=2
Torre rotativa Vendaval;torre;480;70;14;0;.07;2400;.55;420;10;3;bala;
Torre incendiária;torre;260;26;18;4;.35;400;.92;340;7;2;fogo;burn=7
Torre criogênica;torre;300;42;7;4;.9;300;.88;300;8;3;gelo;slow=5
Torre de arco elétrico;torre;340;36;30;0;1.1;0;1;320;8;3;eletrico;chain=5,stun=.5
Torre de granadas;torre;280;85;42;5;2.4;120;.74;320;8;2;explosivo;
Torre sônica;torre;270;40;12;6;1.6;0;1;280;7;3;sonico;push=6,stun=.6
Torre de ácido;torre;290;45;10;4;2.2;90;.86;300;8;3;acido;haz=8
Torre escopeta;torre;170;22;22;0;.8;260;.8;380;6;2;bala;cone=7
Torre furtiva;torre;230;65;26;0;.7;300;.82;160;6;2;bala;silent=1
Torre laser;torre;460;110;24;0;.18;0;.96;300;10;4;laser;pierce=1
Torre dupla antitropa;torre;320;72;16;0;.14;1200;.66;440;8;2;bala;
Torre de dardos tranquilizantes;torre;150;55;3;0;1.4;150;.88;180;5;1;bio;stun=7,silent=1
Torre compacta de telhado;torre;190;90;18;0;.45;400;.78;150;4;2;bala;alto=12
Torre de flechas pesadas;torre;140;100;60;0;2.2;120;.86;200;5;1;bala;silent=1,pierce=2
Torre de rebites;torre;130;34;9;0;.12;900;.58;260;5;1;bala;
Torre de plasma;torre;620;85;70;3;1.1;0;.9;460;12;4;plasma;
Torre multimíssil;torre;700;150;65;4;1.6;160;.92;420;12;4;explosivo;air=1
`, `
Câmera urbana;sensor;25;90;0;0;2;0;1;40;1;1;nenhum;
Rede de câmeras;sensor;70;180;0;0;2;0;1;60;3;1;nenhum;
Radar terrestre;sensor;160;400;0;0;3;0;1;160;6;2;nenhum;acc=.08
Sirene de alerta;alerta;60;350;0;0;30;0;1;80;2;1;nenhum;st=1
Sirene regional;alerta;140;900;0;0;45;0;1;120;4;2;nenhum;st=1
Rádio comunitária;alerta;45;600;0;0;60;0;1;0;1;1;nenhum;mem=1
Balão de observação;sensor;210;650;0;0;3;0;1;90;8;2;nenhum;acc=.05
Torre de observação;sensor;110;260;0;0;2;0;1;220;6;1;nenhum;acc=.04
Sensor sísmico;sensor;130;300;0;0;2;0;1;110;4;2;nenhum;sub=1
Detector térmico;sensor;120;220;0;0;2;0;1;80;3;2;nenhum;ind=1
Drone vigia fixo;sensor;180;500;0;0;2;0;1;50;2;2;nenhum;acc=.06
Satélite tático;sensor;520;3000;0;0;4;0;1;200;15;4;nenhum;acc=.05,dur=180
Sonar portuário;sensor;150;450;0;0;2;0;1;140;5;2;nenhum;aqua=1
Microfones direcionais;sensor;55;140;0;0;1;0;1;40;2;1;nenhum;ind=1
Designador de alvos;sensor;260;200;0;0;1;0;1;120;4;3;nenhum;acc=.18
Projetor de sinalizador;campo;40;80;0;0;1;0;1;40;1;1;luz;dur=60,mark=1
Central de inteligência;sensor;400;900;0;0;3;0;1;400;14;3;nenhum;acc=.1,ind=1
Alto-falantes de orientação;alerta;80;450;0;0;20;0;1;90;3;1;nenhum;calm=1
Mensagem nacional;alerta;240;99999;0;0;120;0;1;0;1;3;nenhum;mem=1,st=1
Patrulha de reconhecimento;esquadra;90;50;10;0;.9;80;.7;0;3;1;bala;n=2,spm=1.7,watch=1
Radar orbital;sensor;900;9000;0;0;5;0;1;300;20;5;nenhum;acc=.12,ind=1,dur=240
`, `
Cerca metálica;barreira;30;60;0;0;0;0;1;160;2;1;nenhum;
Muro de concreto;barreira;90;60;0;0;0;0;1;700;6;1;nenhum;
Muralha reforçada;barreira;240;60;0;0;0;0;1;2200;14;3;nenhum;
Barreira de ônibus;barreira;70;30;0;0;0;0;1;520;3;1;nenhum;
Arame farpado;armadilha;25;8;5;8;1;400;1;120;1;1;corte;slow=1.5
Faixa de espinhos;armadilha;40;6;18;6;1.2;120;1;160;2;1;corte;
Portão de controle;barreira;110;20;0;0;0;0;1;900;5;2;nenhum;gate=1
Zona segura pequena;zona;180;45;0;0;0;0;1;700;8;1;nenhum;cap=250
Zona segura média;zona;420;80;0;0;0;0;1;1300;14;2;nenhum;cap=900
Fortaleza civil;zona;1100;130;0;0;0;0;1;2800;24;4;nenhum;cap=3000
Campo minado;armadilha;120;14;110;6;0;10;1;60;4;2;explosivo;
Minas saltadoras;armadilha;160;12;70;9;0;14;1;60;4;2;bala;
Fosso;barreira;60;40;0;0;0;0;1;3000;10;1;nenhum;
Barricada improvisada;barreira;12;25;0;0;0;0;1;80;1;1;nenhum;
Barreira inflável;barreira;45;45;0;0;0;0;1;220;1;2;nenhum;
Muro eletrificado;barreira;200;50;18;0;1;0;1;800;8;3;eletrico;zap=1
Espuma imobilizadora;ataque;80;900;2;12;10;3;1;0;1;2;gelo;slow=14
Campo de contenção;campo;380;30;0;0;1;0;1;600;10;4;energia;slow=.25,dur=0
Bloqueio de ponte;barreira;65;18;0;0;0;0;1;1000;3;1;nenhum;
Rede de aço rápida;ataque;55;600;3;7;6;4;1;0;1;1;impacto;stun=6
Carga de demolição controlada;ataque;150;400;160;9;12;2;1;0;5;2;explosivo;bmul=4
`, `
Metralhadora pesada fixa;torre;260;110;34;0;.16;900;.66;300;7;2;bala;
Lançador de foguetes;torre;320;130;90;6;5;36;.78;260;7;3;explosivo;
Canhão automático;torre;440;120;46;2;.4;500;.72;520;9;3;explosivo;
Canhão sem recuo;torre;300;150;170;4;7;24;.84;260;7;3;explosivo;
Lança-granadas automático;torre;360;95;38;5;.9;300;.66;300;8;3;explosivo;
Projetor de napalm;torre;380;60;22;8;4;40;.8;320;8;3;fogo;burn=9,haz=12
Canhão de estilhaços;torre;340;45;26;0;1.6;160;.8;420;8;2;bala;cone=12
Lança-foguetes de saturação;artilharia;560;420;48;6;16;8;.55;320;10;3;explosivo;minr=60,salvo=8
Canhão de trilhos urbano;torre;900;320;420;0;8;30;.98;420;14;4;bala;pierce=8
Metralhadora de seis canos;torre;520;85;19;0;.05;4000;.5;380;9;3;bala;
Arpão pesado;torre;230;70;150;0;6;30;.9;300;6;2;impacto;stun=3
Lança-termite;torre;410;55;30;4;3;60;.86;280;7;3;fogo;burn=14
Canhão de concussão;torre;390;65;40;8;4.5;60;.88;360;8;3;sonico;push=12,stun=1.5
Bateria de foguetes portátil;ataque;180;500;60;7;14;3;.7;0;3;2;explosivo;count=5,spread=16
Serra de disco balística;torre;280;50;65;0;1.8;140;.84;280;6;2;corte;pierce=5
Canhão de sal grosso;torre;150;26;12;0;1;200;.84;260;4;1;bala;cone=9,stun=.4
Lançador de cargas ocas;torre;350;115;300;2;9;18;.88;260;7;3;explosivo;
Metralhadora antimotim;torre;200;60;7;0;.18;900;.72;260;5;2;bala;push=2
Canhão de cadeia 30;torre;610;140;58;2;.25;700;.74;600;11;4;explosivo;air=1
Lança-arpéus de contenção;torre;240;48;20;3;2.8;80;.88;260;6;2;impacto;slow=8
Fornalha móvel;torre;470;30;34;5;.3;500;.94;900;10;4;fogo;burn=10
`, `
Obuseiro leve;artilharia;380;600;120;9;9;40;.7;320;9;2;explosivo;minr=90
Obuseiro médio;artilharia;620;1100;190;13;12;36;.68;420;12;3;explosivo;minr=140
Obuseiro pesado;artilharia;980;1800;320;18;18;24;.66;520;16;4;explosivo;minr=220
Foguetes múltiplos;artilharia;1100;1500;95;9;30;48;.5;420;14;4;explosivo;minr=200,salvo=12
Obus incendiário;artilharia;560;900;60;14;14;28;.66;360;11;3;fogo;minr=120,haz=16
Obus de fumaça;artilharia;240;700;0;22;12;40;.7;300;8;2;fumaca;minr=80,haz=24
Obus guiado;artilharia;1300;2200;260;8;14;30;.98;420;15;4;explosivo;minr=150
Canhão de campanha;artilharia;300;450;95;7;6;60;.74;300;8;2;explosivo;minr=60
Artilharia de estilhaços;artilharia;520;800;70;20;10;40;.68;360;10;3;bala;minr=110
Canhão ferroviário;artilharia;1900;3200;640;26;34;12;.7;900;26;5;explosivo;minr=350
Obus perfurante;artilharia;720;1000;420;5;16;24;.82;400;12;3;impacto;minr=130,bmul=2.5
Artilharia criogênica;artilharia;760;850;30;16;14;26;.72;360;12;4;gelo;minr=120,slow=9
Obus eletromagnético;artilharia;690;950;40;20;18;20;.74;340;12;4;emp;minr=120
Barragem de apoio;barragem;420;5000;85;9;45;2;.5;0;6;2;explosivo;count=10,spread=45
Barragem rolante;barragem;760;6000;110;10;70;2;.6;0;8;3;explosivo;count=16,line=120
Fogo de contrabateria;barragem;540;6000;160;8;50;2;.9;0;5;3;explosivo;count=5,spread=10
Obus de fragmentação dirigido;artilharia;830;1200;105;15;11;34;.84;380;12;4;bala;minr=140,smart=1
Artilharia leve aerotransportada;artilharia;460;550;88;8;7;44;.72;240;2;3;explosivo;minr=70
Obus de gás lacrimogêneo;artilharia;260;500;2;16;11;36;.72;280;8;2;gas;minr=70,haz=14,stun=1
Bateria automática 155;artilharia;1500;2000;230;14;6;60;.76;600;18;5;explosivo;minr=200
Canhão de defesa costeira;artilharia;1200;1600;300;12;13;30;.8;900;18;4;explosivo;minr=80,aqua=1
`, `
Morteiro leve;morteiro;150;260;52;6;5;50;.68;160;4;1;explosivo;minr=30
Morteiro médio;morteiro;260;420;85;8;7;44;.68;200;6;2;explosivo;minr=45
Morteiro pesado;morteiro;430;620;140;11;10;36;.66;280;9;3;explosivo;minr=60
Morteiro incendiário;morteiro;320;400;38;9;8;36;.68;200;6;2;fogo;minr=45,haz=14
Morteiro de gás;morteiro;300;380;4;14;11;30;.7;200;6;2;gas;minr=45,haz=16
Morteiro triplo;morteiro;520;420;66;7;8;90;.6;260;8;3;explosivo;minr=45,salvo=3
Morteiro de iluminação;morteiro;90;500;0;40;18;30;.8;140;4;1;luz;minr=40,haz=30
Morteiro automático;morteiro;680;380;58;6;1.8;160;.62;300;9;4;explosivo;minr=45
Morteiro guiado;morteiro;610;700;150;6;9;30;.97;240;8;4;explosivo;minr=40
Morteiro de espuma;morteiro;280;340;0;12;10;30;.74;180;6;2;gelo;minr=40,slow=12
Morteiro de fragmentação;morteiro;350;420;48;13;7;44;.7;200;6;2;bala;minr=50
Morteiro silencioso;morteiro;290;300;70;6;6;40;.72;160;5;3;explosivo;minr=30,silent=1
Morteiro sobre rodas;morteiro;390;450;92;8;6;48;.7;340;3;3;explosivo;minr=45
Morteiro sônico;morteiro;420;360;14;15;9;30;.76;200;7;4;sonico;minr=40,stun=2.5
Morteiro ácido;morteiro;370;380;12;10;9;32;.7;200;7;3;acido;minr=45,haz=18
Morteiro de cimento rápido;morteiro;440;300;0;8;20;16;.8;220;8;3;impacto;minr=30,wall=1
Morteiro de isca sonora;morteiro;180;480;0;0;14;24;.86;150;5;2;isca;minr=40,lure=1
Salva de morteiros;barragem;240;1500;60;7;35;3;.55;0;3;2;explosivo;count=7,spread=26
Morteiro de água;morteiro;210;320;0;12;6;60;.76;180;5;1;agua;minr=25
Morteiro de precisão urbana;morteiro;470;500;110;4;8;40;.94;200;7;3;explosivo;minr=40,smart=1
Morteiro antiquimérico;morteiro;740;560;330;5;13;20;.84;260;10;4;explosivo;minr=60
`, `
Míssil leve;ataque;160;4000;130;8;12;4;.95;0;2;2;explosivo;
Míssil médio;ataque;320;8000;260;14;20;3;.95;0;3;3;explosivo;
Míssil pesado;ataque;620;15000;520;22;35;2;.95;0;5;4;explosivo;
Míssil de cruzeiro;ataque;880;30000;720;18;50;2;.99;0;8;4;explosivo;bmul=1.6
Míssil perfurador;ataque;540;9000;900;6;30;2;.98;0;4;4;impacto;bmul=3
Míssil incendiário;ataque;360;8000;90;20;28;3;.94;0;4;3;fogo;haz=20
Míssil termobárico;ataque;980;12000;460;32;60;1;.94;0;6;5;explosivo;push=14
Míssil de fragmentos;ataque;420;8000;75;10;26;3;.9;0;4;3;explosivo;count=9,spread=30
Míssil de pulso;ataque;450;9000;60;34;40;2;.95;0;4;4;emp;
Míssil criogênico;ataque;480;8000;35;24;32;2;.95;0;4;4;gelo;slow=14
Míssil antinave;ataque;400;9000;700;5;22;3;.97;0;2;3;explosivo;air=2
Míssil de gás;ataque;300;7000;5;24;34;2;.94;0;4;3;gas;haz=22
Míssil sônico;ataque;390;8000;40;26;30;2;.95;0;3;4;sonico;stun=5,push=10
Par de mísseis táticos;ataque;500;9000;210;12;30;2;.93;0;3;3;explosivo;count=2,spread=14
Míssil de baixa colateral;ataque;430;8000;240;6;20;4;.99;0;3;4;explosivo;smart=1,bmul=.15
Míssil isca;ataque;120;6000;0;4;25;4;.95;0;2;2;isca;lure=2
Enxame de microfoguetes;ataque;680;7000;45;5;32;2;.88;0;3;4;explosivo;count=24,spread=48
Míssil de fumaça;ataque;110;6000;0;30;20;4;.95;0;2;1;fumaca;haz=30
Míssil hipersônico;ataque;1500;40000;1100;16;70;1;.995;0;1;5;impacto;bmul=2
Míssil naval;ataque;560;20000;380;15;28;3;.96;0;5;4;explosivo;aqua=1
Míssil de saturação total;ataque;2400;30000;600;24;150;1;.9;0;12;5;explosivo;count=8,spread=90
`, `
Canhão antiaéreo leve;torre;180;150;22;2;.4;400;.66;260;6;2;explosivo;air=2
Canhão antiaéreo duplo;torre;300;180;26;3;.24;700;.64;340;8;2;explosivo;air=2
Bateria antiaérea pesada;torre;560;280;90;9;1.6;160;.7;460;12;3;explosivo;air=2
Lançador antiaéreo portátil;torre;240;260;210;4;7;16;.88;160;4;2;explosivo;air=2
Bateria de mísseis de área;torre;980;700;380;9;8;40;.92;460;16;4;explosivo;air=2
Laser antidrone;torre;420;200;30;0;.2;0;.96;260;8;3;laser;air=2
Metralhadora antiaérea;torre;210;120;18;0;.1;1400;.56;280;6;2;bala;air=1
Interceptador de curto alcance;torre;640;320;160;5;2.6;90;.9;380;10;3;explosivo;air=2
Rede antiaérea;torre;200;90;8;5;4;40;.82;220;6;2;impacto;air=2,stun=4
Cúpula de interceptação;torre;1600;900;300;8;3;120;.96;700;20;5;explosivo;air=2
Pulso antinave;torre;760;240;140;10;5;0;.94;360;12;4;emp;air=2
Holofotes antiaéreos;campo;110;160;0;0;1;0;1;160;4;1;luz;air=2,slow=.5,dur=0
Canhão de flak urbano;torre;390;210;48;10;1.1;300;.6;360;9;3;explosivo;air=2
Atirador antiaéreo de telhado;torre;260;300;170;0;4.5;30;.94;140;5;3;bala;air=1,alto=14,pierce=1
Balões de barragem;campo;140;70;12;0;1.5;0;1;200;6;1;corte;air=2,slow=.4,dur=0
Míssil terra-ar móvel;veiculo;720;420;260;6;6;24;.92;600;6;4;explosivo;air=2
Torre antiaérea sônica;torre;450;130;20;14;2;0;.98;300;9;4;sonico;air=2,stun=2
Canhão eletromagnético antinave;torre;1250;500;620;0;7;40;.97;480;15;5;bala;air=2,pierce=3
Drone caça-harpias;drone;210;60;24;0;.4;400;.8;80;2;2;bala;air=2,dur=180
Feixe antinave de plasma;torre;1400;360;260;4;2.6;0;.95;520;16;5;plasma;air=2
Rajada antiaérea de emergência;barragem;280;5000;70;12;40;3;.7;0;2;2;explosivo;air=2,count=8,spread=40
`, `
Viatura de patrulha;veiculo;90;45;12;0;.5;200;.7;320;2;1;bala;spm=1.5
Jipe com metralhadora;veiculo;160;75;17;0;.24;500;.62;380;2;1;bala;spm=1.6
Caminhão de tropas;veiculo;190;40;10;0;.8;150;.6;620;4;2;bala;carry=8
Carro de choque;veiculo;170;22;14;0;1;0;.8;900;3;1;impacto;push=5
Caminhão com canhão de água;veiculo;200;45;6;4;.5;900;.85;700;4;2;agua;push=5
Motos de reconhecimento;veiculo;80;35;9;0;.6;120;.64;160;1;1;bala;n=3,spm=2
Caminhão lança-foguetes;veiculo;640;500;80;8;14;40;.6;480;7;3;explosivo;minr=80,salvo=6
Viatura de comando;veiculo;300;50;10;0;.6;200;.7;560;5;3;bala;aura=1
Trator de barricadas;veiculo;210;12;30;0;1.2;0;1;1100;5;2;impacto;eng=1
Caminhão guincho;veiculo;130;14;0;0;0;0;1;520;3;1;nenhum;eng=1
Caminhão de munição;veiculo;180;30;0;0;0;0;1;420;4;2;nenhum;supply=1
Quadriciclo de assalto;veiculo;120;50;14;0;.35;300;.6;240;1;1;bala;n=2,spm=1.8
Veículo de barragem sonora;veiculo;260;42;9;0;1.5;0;1;460;4;3;sonico;push=6,stun=.6
Lança-chamas sobre rodas;veiculo;320;24;18;4;.35;500;.92;640;5;3;fogo;burn=7
Veículo de apoio médico;veiculo;240;25;0;0;2;0;1;520;4;2;cura;heal=9
Furgão tático;veiculo;150;55;15;0;.5;260;.7;460;2;2;bala;silent=1
Caminhão antimina;veiculo;230;10;60;0;1.4;0;1;1400;5;2;impacto;
Veículo de guerra eletrônica;veiculo;480;80;25;8;3;0;.98;440;6;4;emp;
Bugue artilhado;veiculo;200;85;22;0;.3;420;.58;260;2;2;bala;spm=2
Lançador de morteiro móvel;veiculo;430;360;78;8;6;50;.7;480;5;3;explosivo;minr=45
Caravana de defesa;veiculo;520;60;16;0;.4;400;.66;600;6;3;bala;n=3
`, `
Blindado de transporte;blindado;360;65;22;0;.3;600;.68;1600;6;2;bala;carry=6
Blindado de combate;blindado;520;95;44;2;.5;400;.76;1900;8;3;explosivo;
Blindado de reconhecimento;blindado;310;90;28;0;.32;500;.74;1000;4;2;bala;spm=1.5
Blindado lança-mísseis;blindado;780;300;240;6;8;24;.9;1500;9;4;explosivo;air=1
Blindado incendiário;blindado;560;28;24;5;.3;600;.92;2000;8;3;fogo;burn=9
Blindado antidistúrbio;blindado;280;30;8;0;.5;400;.8;1700;5;2;impacto;push=5
Blindado médico;blindado;400;28;0;0;1.6;0;1;1800;7;3;cura;heal=14
Blindado de engenharia;blindado;420;12;50;0;1.4;0;1;2200;8;3;impacto;eng=1
Blindado antiaéreo;blindado;640;190;30;3;.22;800;.68;1500;8;3;explosivo;air=1
Blindado pesado sobre rodas;blindado;860;130;150;6;3.5;60;.82;2600;11;4;explosivo;
Blindado anfíbio;blindado;470;75;26;0;.32;500;.7;1500;7;3;bala;amph=1
Blindado de choque elétrico;blindado;610;24;28;0;1;0;1;1900;8;4;eletrico;chain=6,stun=.7
Blindado de comando;blindado;690;70;24;0;.35;400;.74;2100;9;4;bala;aura=1
Blindado porta-morteiro;blindado;720;500;110;9;7;50;.72;1700;9;4;explosivo;minr=60
Blindado criogênico;blindado;740;38;10;6;.8;400;.9;1900;9;4;gelo;slow=6
Blindado leve de rua;blindado;240;55;16;0;.28;400;.66;900;4;1;bala;
Blindado de assalto duplo;blindado;980;110;60;2;.35;600;.76;2400;11;4;explosivo;
Blindado furtivo;blindado;840;100;85;0;1.6;120;.9;1500;8;4;bala;silent=1,pierce=2
Blindado ferroviário urbano;blindado;1200;120;70;3;.5;800;.74;4200;16;4;explosivo;spm=.7
Blindado de resgate;blindado;390;40;14;0;.5;300;.7;2000;7;3;bala;carry=4,heal=4
Blindado de energia;blindado;1500;130;95;3;.9;0;.92;2800;14;5;plasma;
`, `
Tanque leve;tanque;620;120;140;5;4;60;.82;2600;8;3;explosivo;spm=1.2
Tanque principal;tanque;1000;170;260;7;5;50;.86;4200;12;4;explosivo;
Tanque pesado;tanque;1500;180;380;9;7;40;.84;6800;16;5;explosivo;spm=.7
Tanque lança-chamas;tanque;880;34;34;6;.3;700;.94;4000;12;4;fogo;burn=11
Tanque de artilharia;tanque;1200;900;220;13;11;40;.7;2600;13;4;explosivo;minr=120
Tanque antiaéreo;tanque;940;230;36;4;.18;1200;.7;2800;11;4;explosivo;air=1
Tanque de demolição;tanque;900;45;420;8;9;24;.8;4600;12;4;impacto;bmul=3
Tanque sônico;tanque;1250;60;40;12;2.4;0;.98;3600;13;5;sonico;push=10,stun=1.6
Tanque de trilhos;tanque;1900;400;760;0;9;40;.97;4200;17;5;bala;pierce=10
Tanque anfíbio;tanque;760;110;130;5;4.4;50;.8;2800;9;3;explosivo;amph=1
Tanque caça-monstros;tanque;1350;220;620;3;8;30;.92;3600;14;5;impacto;
Tanque duplo canhão;tanque;1650;160;210;7;2.8;90;.8;5400;16;5;explosivo;
Tanque antigo reformado;tanque;420;95;95;4;6;40;.66;2000;8;2;explosivo;spm=.8
Tanque porta-minas;tanque;820;12;120;7;3;60;1;3400;11;4;explosivo;
Tanque de plasma;tanque;2100;170;320;8;4.2;0;.9;5200;18;5;plasma;
Tanque limpa-ruas;tanque;700;16;90;0;.9;0;1;5000;10;3;impacto;eng=1
Tanque laser;tanque;1750;240;60;0;.22;0;.97;3800;16;5;laser;pierce=2
Tanque criogênico;tanque;1180;70;18;8;1;600;.9;3800;13;4;gelo;slow=8
Tanque remoto leve;tanque;540;80;60;3;2;120;.78;1300;5;3;explosivo;spm=1.5
Tanque escudo;tanque;1420;70;50;0;.8;300;.8;9500;16;5;bala;spm=.6
Tanque metralhador;tanque;860;105;24;0;.08;3000;.6;3600;11;4;bala;
`, `
Helicóptero de ataque;heli;780;160;26;0;.09;1600;.62;420;4;3;bala;dur=150,air=1
Helicóptero de foguetes;heli;920;220;95;7;2.4;60;.76;420;4;4;explosivo;dur=130
Helicóptero de transporte;heli;460;60;12;0;.4;300;.6;520;5;2;bala;dur=160,carry=10
Helicóptero médico;heli;420;40;0;0;2;0;1;380;4;2;cura;dur=170,heal=12
Helicóptero de observação;heli;260;50;0;0;1;0;1;240;2;2;nenhum;dur=260,watch=1
Helicóptero antinave;heli;860;320;240;5;6;20;.9;420;4;4;explosivo;dur=140,air=2
Helicóptero de água;heli;380;30;0;14;5;24;.95;420;4;2;agua;dur=200,fire=1
Helicóptero pesado;heli;1300;200;60;4;.5;500;.76;900;6;5;explosivo;dur=150,air=1
Helicóptero furtivo;heli;1150;190;150;0;2.2;80;.93;360;3;5;bala;dur=170,silent=1,pierce=2
Helicóptero incendiário;heli;700;60;30;9;3;50;.84;420;5;3;fogo;dur=120,haz=10
Helicóptero de atiradores;heli;540;260;110;0;2;60;.94;320;4;3;bala;dur=180,pierce=1
Helicóptero sônico;heli;890;80;18;14;2.6;0;.96;400;5;4;sonico;dur=140,stun=2,push=6
Helicóptero de resgate civil;heli;500;45;0;0;0;0;1;460;4;2;nenhum;dur=200,evac=12
Helicóptero leve urbano;heli;330;95;14;0;.18;700;.64;240;2;2;bala;dur=170
Helicóptero lança-redes;heli;410;55;5;7;4;30;.88;300;3;3;impacto;dur=150,stun=6
Helicóptero de bombas;heli;980;40;210;12;6;16;.8;480;5;4;explosivo;dur=120
Helicóptero de gás;heli;560;45;3;14;6;18;.85;360;4;3;gas;dur=130,haz=14
Helicóptero porta-drones;heli;1050;120;20;0;.5;400;.74;520;6;5;bala;dur=180,drones=3
Helicóptero de pulso;heli;1200;130;70;12;5;0;.96;420;5;5;emp;dur=140
Helicóptero laser;heli;1550;230;34;0;.16;0;.95;440;6;5;laser;dur=160,air=1
Helicóptero de iluminação;heli;240;90;0;0;1;0;1;260;2;1;luz;dur=240,mark=1,slow=.7
`, `
Avião de ataque leve;aviao;420;260;60;4;1.1;160;.74;300;4;2;explosivo;dur=60
Caça interceptador;aviao;700;520;280;5;4;12;.92;360;2;3;explosivo;dur=70,air=2
Caça multifunção;aviao;1100;420;210;8;3;24;.9;420;3;4;explosivo;dur=80,air=1
Canhoneiro orbital;aviao;1500;380;90;6;.8;300;.88;700;8;5;explosivo;dur=110,smart=1
Avião de reconhecimento;aviao;300;400;0;0;1;0;1;260;3;2;nenhum;dur=150,watch=1
Avião-tanque de água;aviao;520;60;0;26;9;6;.94;420;6;3;agua;dur=90,fire=1
Avião antidistúrbio;aviao;380;140;3;20;8;8;.9;300;4;2;gas;dur=70,haz=14
Avião de guerra eletrônica;aviao;900;420;55;26;8;0;.95;360;5;4;emp;dur=100
Caça furtivo;aviao;1700;520;440;7;4;14;.97;380;3;5;explosivo;dur=90,air=1,silent=1
Avião de metralhamento;aviao;640;200;30;0;.05;900;.6;380;4;3;bala;dur=60
Avião de carga;aviao;350;60;0;0;0;0;1;520;6;2;nenhum;dur=60,drop=400
Avião de treinamento armado;aviao;240;160;18;0;.16;500;.58;200;3;1;bala;dur=80
Avião de foguetes;aviao;760;300;75;6;.7;60;.72;380;4;3;explosivo;dur=60
Avião de fumaça;aviao;180;80;0;28;5;10;.95;240;3;1;fumaca;dur=60,haz=30
Avião de folhetos;aviao;90;300;0;0;4;0;1;180;2;1;nenhum;dur=80,mem=1
Caça supersônico;aviao;1300;600;350;6;3.2;16;.93;400;1;5;explosivo;dur=60,air=2
Avião caça-monstros;aviao;1450;340;800;5;7;8;.9;460;5;5;impacto;dur=80
Avião semeador de espuma;aviao;480;70;0;24;6;12;.94;300;5;3;gelo;dur=70,slow=10
Avião laser;aviao;1850;420;70;0;.25;0;.95;460;6;5;laser;dur=90,air=1
Avião de napalm;aviao;820;80;40;16;4;10;.88;380;5;4;fogo;dur=60,haz=16
Avião de alerta aéreo;aviao;950;700;0;0;1;0;1;420;8;4;nenhum;dur=200,watch=1,aura=1
`, `
Bombardeio simples;bombardeio;300;9000;160;12;40;3;.8;0;6;2;explosivo;count=4,line=60
Bombardeio em tapete;bombardeio;900;20000;190;14;90;2;.7;0;9;4;explosivo;count=14,line=260
Bombardeio de precisão;bombardeio;620;15000;420;10;50;3;.98;0;6;4;explosivo;count=1,line=0
Bombardeio incendiário;bombardeio;560;12000;50;16;60;2;.76;0;7;3;fogo;count=7,line=140,haz=18
Bombardeio de fragmentação;bombardeio;520;12000;60;10;55;2;.6;0;7;3;bala;count=20,line=120
Bomba antiestrutura;bombardeio;700;15000;1500;10;70;2;.95;0;8;4;impacto;count=1,line=0,bmul=2.6
Bombardeio criogênico;bombardeio;680;14000;30;20;70;2;.8;0;7;4;gelo;count=5,line=120,slow=12
Bombardeio de pulso;bombardeio;740;14000;70;30;80;2;.8;0;7;4;emp;count=3,line=140
Bombardeio de espuma;bombardeio;430;12000;0;18;50;3;.8;0;6;3;gelo;count=6,line=130,slow=16
Bombardeio noturno;bombardeio;480;14000;180;12;45;3;.82;0;4;3;explosivo;count=5,line=90,silent=1
Superbomba;bombardeio;2200;30000;1400;44;200;1;.95;0;14;5;explosivo;count=1,line=0,push=20
Bombardeio de estilhaço seletivo;bombardeio;880;15000;90;16;70;2;.86;0;7;4;bala;count=6,line=110,smart=1
Bombardeio sônico;bombardeio;600;14000;45;28;60;2;.84;0;6;4;sonico;count=3,line=120,stun=5
Bombardeio de sal;bombardeio;210;9000;25;14;40;3;.7;0;5;1;impacto;count=5,line=80,stun=1.5
Bombardeio de barreiras;bombardeio;520;12000;0;0;70;2;.95;0;7;3;impacto;count=6,line=70,wall=1
Bombardeio de saturação leve;bombardeio;680;15000;75;8;60;3;.6;0;6;3;explosivo;count=18,line=160
Bombardeio termobárico;bombardeio;1300;20000;360;30;120;1;.86;0;9;5;explosivo;count=3,line=110,push=12
Bombardeio de ácido;bombardeio;640;12000;14;16;60;2;.78;0;7;4;acido;count=6,line=130,haz=22
Bombardeio de água;bombardeio;260;9000;0;22;30;4;.85;0;5;2;agua;count=5,line=110
Bombardeio de iscas;bombardeio;230;12000;0;0;45;3;.9;0;4;2;isca;count=3,line=150,lure=1
Bombardeiro estratégico;bombardeio;3000;40000;520;24;240;1;.8;0;16;5;explosivo;count=16,line=420
`, `
Drone de vigilância;drone;60;40;0;0;1;0;1;45;1;1;nenhum;dur=300,watch=1
Drone armado leve;drone;130;55;11;0;.3;300;.7;60;1;2;bala;dur=180
Drone granadeiro;drone;170;30;55;5;4;12;.86;60;1;2;explosivo;dur=150
Drone kamikaze;drone;90;600;210;7;0;1;.95;40;1;2;explosivo;dur=90,kami=1
Enxame de drones;drone;420;50;9;0;.25;200;.66;35;2;3;bala;n=8,dur=140
Drone atirador;drone;260;170;80;0;2.2;50;.93;60;1;3;bala;dur=180,pierce=1
Drone médico;drone;150;25;0;0;2;0;1;55;1;2;cura;dur=220,heal=6
Drone bombeiro;drone;140;25;0;9;3;40;.95;60;1;2;agua;dur=220,fire=1
Drone de carga;drone;110;30;0;0;0;0;1;80;1;1;nenhum;dur=90,drop=130
Drone taser;drone;160;28;8;0;1.6;120;.9;60;1;2;eletrico;dur=180,stun=3
Drone incendiário;drone;190;26;14;4;.5;120;.88;60;1;3;fogo;dur=140,burn=6
Drone isca;drone;75;60;0;0;4;0;1;70;1;1;isca;dur=160,lure=1
Drone de escolta pesado;drone;480;95;30;0;.3;500;.78;260;3;4;bala;dur=240,air=1
Drone de demolição;drone;240;500;520;6;0;1;.96;50;1;3;impacto;dur=90,kami=1,bmul=3
Drone laser;drone;560;120;22;0;.25;0;.95;90;2;4;laser;dur=200,air=1
Drone de pulso;drone;330;60;45;9;5;30;.95;60;1;4;emp;dur=160
Drone alto-falante;drone;85;250;0;0;10;0;1;50;1;1;nenhum;dur=240,calm=1
Drone engenheiro;drone;200;20;0;0;0;0;1;70;1;3;nenhum;dur=260,eng=1
Enxame kamikaze;drone;520;700;130;6;0;1;.92;35;2;4;explosivo;n=6,dur=90,kami=1
Drone de gás;drone;220;30;2;9;6;14;.9;60;1;3;gas;dur=150,haz=10
Drone caçador autônomo;drone;900;140;65;2;.8;400;.9;180;3;5;plasma;dur=300,air=1
`, `
Lancha de patrulha;barco;180;80;16;0;.3;500;.68;420;4;1;bala;
Lancha de resgate;barco;160;25;0;0;0;0;1;380;4;1;nenhum;evac=10
Corveta costeira;barco;760;300;120;7;4;90;.8;1800;10;3;explosivo;air=1
Fragata;barco;1500;600;200;9;4.5;120;.86;3600;16;4;explosivo;air=1
Encouraçado;barco;2800;1400;480;20;12;80;.78;9000;26;5;explosivo;minr=80
Barcaça de artilharia;barco;920;900;160;12;10;60;.7;1600;12;4;explosivo;minr=100
Lancha de mísseis;barco;840;520;300;8;8;24;.92;700;7;4;explosivo;air=1
Barco bombeiro;barco;240;70;0;10;.8;900;.92;700;5;2;agua;fire=1
Boia sonar;sensor;60;260;0;0;2;0;1;80;2;1;nenhum;aqua=1
Minas aquáticas;armadilha;140;16;220;9;0;8;1;60;5;2;explosivo;aqua=1
Torpedos costeiros;torre;460;260;420;5;9;24;.88;340;9;3;explosivo;aqua=1
Rede submersa;armadilha;80;14;4;12;1.5;200;1;300;3;1;impacto;aqua=1,slow=4
Balsa de evacuação;evac;320;60;0;0;0;0;1;900;8;2;nenhum;cap=60,every=30,aqua=1
Lancha sônica;barco;430;60;14;12;2;0;.97;520;6;3;sonico;stun=2,push=5
Submarino de patrulha;barco;1250;240;380;5;8;40;.9;2200;12;5;explosivo;silent=1
Plataforma antiaérea flutuante;barco;880;380;70;8;1.2;300;.76;1500;11;4;explosivo;air=2
Barreira flutuante;barreira;90;50;0;0;0;0;1;900;5;1;nenhum;aqua=1
Lancha lança-chamas;barco;390;32;22;5;.35;500;.92;560;6;3;fogo;burn=8
Navio-hospital;barco;980;120;0;0;1.5;0;1;2600;14;4;cura;heal=18
Drone aquático;barco;260;70;28;0;.6;300;.82;180;2;3;bala;spm=1.6
Navio de trilhos;barco;3200;1800;980;4;10;60;.98;5200;24;5;bala;pierce=12
`, `
Canhão gravitacional;torre;1300;90;60;14;6;0;.95;420;14;5;gravidade;pull=9,stun=1
Emissor de micro-ondas;torre;780;48;14;5;.4;0;.96;320;10;4;fogo;burn=3
Bobina de alta tensão;torre;840;55;55;0;1.4;0;1;420;11;4;eletrico;chain=10,stun=.8
Projetor de confusão;torre;690;70;0;6;5;0;.95;300;9;4;mente;conf=10
Congelador de área;campo;920;38;5;0;1;0;1;420;12;4;gelo;slow=.2,dur=0
Canhão de nanofilamento;torre;1100;80;240;0;3;120;.95;320;12;5;corte;pierce=14
Lançador de esporos inibidores;ataque;520;5000;12;20;40;2;.95;0;4;4;bio;haz=18,stun=2
Repulsor cinético;campo;880;32;10;0;2;0;1;600;11;4;impacto;repel=8
Bomba de singularidade;ataque;2600;12000;900;28;180;1;.97;0;8;5;gravidade;pull=22
Raio de desaceleração;torre;560;120;2;6;1.2;0;.97;280;8;3;gelo;slow=9
Canhão de som focado;torre;620;160;65;0;2.4;0;.95;300;9;4;sonico;pierce=6,stun=1
Emissor de feromônio;isca;210;220;0;0;8;0;1;160;4;2;isca;dur=90
Bomba de pressão negativa;ataque;1200;9000;380;18;80;1;.96;0;5;5;sonico;pull=12,bmul=2
Holograma de multidão;isca;330;320;0;0;5;0;1;90;3;3;isca;dur=60
Canhão de espelhos solares;torre;740;260;45;2;1;0;.9;260;10;4;laser;dia=1
Munição inteligente;suprimento;450;99999;0;0;120;2;1;0;1;4;nenhum;acc=.15,dur=90
Acelerador de partículas móvel;torre;2300;420;700;2;7;0;.98;520;18;5;laser;pierce=20
Névoa condutora;ataque;480;6000;9;24;45;2;.95;0;3;4;eletrico;haz=14,stun=1
Pulso temporal;ataque;1700;9000;0;42;120;1;1;0;2;5;energia;stun=14
Gerador de vórtice;campo;1250;30;16;0;1.2;0;1;420;13;5;gravidade;pull=4,dur=60
Protótipo Ômega;torre;3600;300;420;12;3.4;0;.93;1500;28;5;plasma;air=1
`, `
Escudo de energia;campo;980;45;0;0;1;0;1;1600;12;4;energia;shield=.35,dur=0
Cúpula protetora;campo;2400;110;0;0;1;0;1;5200;22;5;energia;shield=.65,dur=0
Robôs sentinela;esquadra;740;80;32;0;.4;600;.84;0;8;4;laser;n=4,hpm=3
Exoesqueletos de resgate;esquadra;560;20;30;0;1;999;.9;0;7;4;impacto;n=4,hpm=2.6,role=med
Satélite de ataque;ataque;1900;99999;640;12;70;2;.99;0;2;5;laser;
Feixe orbital contínuo;barragem;2700;99999;210;8;140;1;.98;0;3;5;laser;count=14,line=170
Nanorreparadores;reparo;620;80;60;0;1;0;1;0;4;4;nenhum;dur=45
Fábrica de drones;fabrica;1500;150;12;0;.3;200;.72;900;18;5;bala;every=18
Muro de luz sólida;barreira;520;70;0;0;0;0;1;3600;1;5;nenhum;
Teleporte de emergência;evac;2100;50;0;0;0;0;1;700;12;5;nenhum;cap=40,every=10
Mecha de assalto;tanque;2900;150;130;5;.9;900;.88;11000;20;5;plasma;air=1
Mecha de cerco;tanque;3300;600;520;14;9;60;.84;8200;22;5;explosivo;minr=70
Torre de fóton;torre;1450;220;48;0;.12;0;.97;520;15;5;laser;air=1
Lança de plasma orbital;ataque;2200;99999;880;20;110;1;.98;0;2;5;plasma;
Rede neural de defesa;suprimento;1300;99999;0;0;200;1;1;0;6;5;nenhum;rof=.3,dur=120
Drones de blindagem;drone;980;60;0;0;1;0;1;320;3;5;energia;dur=200,shield=.3,n=2
Sentinela quântica;sensor;1100;1600;0;0;2;0;1;420;12;5;nenhum;acc=.14,ind=1,sub=1
Cápsula de assalto;esquadra;1350;100;48;2;.5;400;.86;0;2;5;plasma;n=5,hpm=3,impact=80
Canhão de antimatéria;torre;4200;500;1500;18;14;0;.97;900;30;5;plasma;air=1
Inibidor alienígena;campo;1150;90;8;0;1.5;0;1;600;13;4;emp;stun=1,dur=0
Colônia de nanorrobôs;ataque;1600;12000;35;16;90;1;.98;0;4;5;corte;haz=30,smart=1
`, `
Ponto de ônibus de emergência;evac;120;45;0;0;0;0;1;300;5;1;nenhum;cap=30,every=30
Terminal de evacuação;evac;320;60;0;0;0;0;1;800;10;2;nenhum;cap=80,every=35
Heliponto de resgate;evac;420;45;0;0;0;0;1;420;8;2;nenhum;cap=16,every=14
Trem de evacuação;evac;900;70;0;0;0;0;1;1200;16;3;nenhum;cap=300,every=70
Comboio escoltado;evac;520;55;0;0;0;0;1;900;9;3;nenhum;cap=60,every=22,guard=4
Ponte aérea;evac;1500;80;0;0;0;0;1;900;14;4;nenhum;cap=120,every=26
Van comunitária;evac;60;30;0;0;0;0;1;160;2;1;nenhum;cap=10,every=24
Caminhões abertos;evac;150;45;0;0;0;0;1;340;4;1;nenhum;cap=45,every=40
Rota sinalizada;alerta;50;800;0;0;30;0;1;0;1;1;nenhum;evacmem=1
Centro de triagem;evac;260;50;0;0;0;0;1;520;8;2;nenhum;cap=40,every=28,heal=6,staff=2,beds=10
Abrigo de trânsito;zona;210;38;0;0;0;0;1;520;6;1;nenhum;cap=180
Equipe de resgate porta a porta;esquadra;140;20;10;0;1;80;.6;0;4;1;bala;n=4,order=evacuar
Ônibus blindado;evac;460;45;0;0;0;0;1;1600;7;3;nenhum;cap=50,every=20
Avião de repatriação;evac;1900;90;0;0;0;0;1;1100;20;5;nenhum;cap=400,every=60
Guias comunitários;esquadra;70;15;6;0;1;40;.5;0;2;1;bala;n=5,hpm=.8,order=escoltar
Barcos voluntários;evac;110;40;0;0;0;0;1;260;4;1;nenhum;cap=24,every=26,aqua=1
Passarela de emergência;ponte;160;60;0;0;0;0;1;500;8;2;nenhum;
Ponte modular;ponte;380;120;0;0;0;0;1;1400;12;3;nenhum;
Cápsulas de fuga;evac;1300;40;0;0;0;0;1;600;10;5;nenhum;cap=25,every=6
Elevador orbital de emergência;evac;4000;90;0;0;0;0;1;2600;30;5;nenhum;cap=900,every=45
Mensagem de evacuação localizada;alerta;75;500;0;0;25;0;1;0;1;1;nenhum;evacst=1
`, `
Posto de primeiros socorros;medico;80;30;0;0;1;0;1;160;3;1;cura;heal=4
Tenda médica;medico;160;40;0;0;1;0;1;240;5;1;cura;heal=8
Hospital de campanha;medico;460;70;0;0;1;0;1;700;12;2;cura;heal=14,cure=.03
Unidade de terapia móvel;medico;380;45;0;0;1;0;1;420;6;3;cura;heal=24
Ambulância de campo;veiculo;170;25;0;0;1.6;0;1;420;3;1;cura;heal=8,spm=1.4
Equipe de paramédicos;esquadra;120;20;0;0;1.5;999;1;0;3;1;cura;n=3,role=med
Cirurgiões de guerra;esquadra;300;25;0;0;.8;999;1;0;5;3;cura;n=3,role=med,hpm=1.3
Kit de adrenalina;ataque;60;3000;0;14;15;5;1;0;1;1;cura;healb=40,speed=20
Spray regenerativo;ataque;140;4000;0;22;25;4;1;0;1;2;cura;healb=90
Nanomedicina;ataque;700;9000;0;45;60;2;1;0;2;5;cura;healb=400,cure=.8
Estação de descanso;medico;70;35;0;0;2;0;1;180;3;1;cura;heal=2,calm=1
Banco de sangue;medico;220;80;0;0;1;0;1;320;7;2;cura;heal=5
Quarentena hospitalar;medico;520;50;0;0;1;0;1;900;11;3;cura;heal=6,cure=.08
Vacina emergencial;vacina;600;99999;0;0;180;1;1;0;20;3;bio;res=.35
Vacina avançada;vacina;1500;99999;0;0;300;1;1;0;30;5;bio;res=.7
Soro antizumbi;ataque;520;6000;0;12;40;3;1;0;2;4;bio;revert=.5
Soro concentrado;ataque;1400;9000;0;24;90;1;1;0;3;5;bio;revert=.85
Pílulas calmantes;ataque;45;3000;0;30;20;5;1;0;1;1;cura;calm=1
Estimulante de combate;ataque;180;5000;0;25;45;3;1;0;1;3;cura;rofu=20
Robô cirurgião;medico;880;40;0;0;1;0;1;520;10;5;cura;heal=60,cure=.12
Farmácia de campanha;medico;130;55;0;0;1.5;0;1;260;4;1;cura;heal=5,food=1
`, `
Cordão sanitário;barreira;140;80;0;0;0;0;1;380;4;1;nenhum;gate=1
Zona de quarentena;zona;360;60;0;0;0;0;1;1100;10;2;bio;cap=300,quar=1
Descontaminação química;campo;240;28;6;0;1;0;1;300;6;2;bio;dur=0,cure=.05
Equipe de contenção;esquadra;230;30;20;0;.7;160;.8;0;5;2;bio;n=4,hpm=1.3,cure=.2
Lança-chamas sanitário;torre;310;22;26;4;.35;400;.94;360;7;3;fogo;burn=8
Névoa esterilizante;ataque;280;5000;16;22;35;3;.95;0;3;3;bio;haz=16
Agente viricida;ataque;620;9000;60;26;60;2;.95;0;4;4;bio;haz=12
Barreira de ozônio;campo;420;24;12;0;1;0;1;360;8;3;bio;dur=0,slow=.6
Laboratório móvel;pesquisa;700;30;0;0;1;0;1;600;14;3;bio;sci=2
Laboratório de alto nível;pesquisa;1800;40;0;0;1;0;1;1400;24;5;bio;sci=6
Sirenes de quarentena;alerta;90;400;0;0;30;0;1;110;3;1;nenhum;st=2
Drones farejadores;drone;260;60;6;0;1;200;.85;60;2;3;bio;dur=240,watch=1,n=2
Incinerador de campo;campo;340;14;24;0;.8;0;1;520;8;3;fogo;dur=0
Isca biológica;isca;120;260;0;0;6;0;1;120;2;1;isca;dur=75
Armadilha viral;armadilha;200;10;45;8;0;10;1;90;4;3;bio;
Cápsula de isolamento;ataque;170;4000;0;4;18;4;1;0;1;2;energia;stun=25
Dissolvente de tecido morto;torre;540;50;34;4;1.5;160;.9;320;9;4;bio;haz=6
Purificador atmosférico;campo;460;120;0;0;1;0;1;420;9;3;nenhum;clean=1,dur=0
Agentes de rastreio;esquadra;150;25;8;0;1;60;.6;0;3;2;bala;n=3,watch=1,spm=1.3
Bomba antiviral;bombardeio;1500;15000;150;34;150;1;.92;0;8;5;bio;count=3,line=120
Muro sanitário reforçado;barreira;320;70;0;0;0;0;1;2600;9;3;nenhum;gate=1
`, `
Equipe de bombeiros;esquadra;110;18;0;6;1;400;1;0;3;1;agua;n=4,role=fire
Caminhão-pipa;veiculo;160;40;0;8;1;600;.95;600;3;1;agua;fire=1
Autobomba escada;veiculo;260;55;0;11;.8;900;.96;900;4;2;agua;fire=1
Hidrante automático;torre;90;35;1;6;1.2;999;.95;260;4;1;agua;fire=1,push=2
Rede de aspersores;campo;150;45;0;0;1;0;1;240;5;1;agua;dur=0,fire=1
Lançamento de água;ataque;120;6000;0;24;15;5;.95;0;3;1;agua;
Espuma antichamas;ataque;200;6000;0;34;22;4;.95;0;3;2;agua;slow=2
Aeronave de combate a fogo;bombardeio;340;12000;0;28;30;3;.9;0;5;2;agua;count=6,line=170
Aceiro emergencial;limpeza;90;30;0;0;10;4;1;0;4;1;nenhum;trees=1
Torre de resfriamento;campo;280;80;0;0;1;0;1;360;8;2;agua;dur=0,fire=2
Robô bombeiro;veiculo;420;30;0;9;.7;999;.97;1500;4;3;agua;fire=1
Granadas extintoras;ataque;50;1500;0;12;8;8;.95;0;1;1;agua;
Brigada voluntária;esquadra;55;12;0;4;1.4;120;.9;0;2;1;agua;n=5,role=fire,hpm=.8
Bomba de vácuo de oxigênio;ataque;480;8000;20;26;50;2;.95;0;3;4;agua;stun=2
Supressor atmosférico;campo;700;150;0;0;1;0;1;420;11;4;agua;dur=0,fire=3
Drone de espuma pesado;drone;320;30;0;14;3;60;.96;160;2;3;agua;dur=240,fire=1
Motobomba portátil;torre;60;28;0;5;1;500;.92;140;2;1;agua;fire=1
Manta corta-fogo gigante;ataque;160;3000;0;16;20;3;1;0;2;2;agua;stun=1
Chuva artificial;clima;900;99999;0;0;240;1;1;0;10;4;agua;dur=60
Trator de aceiro;veiculo;240;12;18;0;1.3;0;1;1300;5;2;impacto;eng=1,fire=1
Projetor de gelo seco;torre;300;45;4;8;1.4;300;.94;300;6;3;gelo;slow=4,fire=1
`, `
Suprimentos aéreos;suprimento;80;5000;0;0;60;3;1;0;4;1;nenhum;money=220
Pacote de munição;suprimento;70;5000;0;60;40;4;1;0;2;1;nenhum;ammo=1
Gerador de emergência;energia;260;140;0;0;1;0;1;420;7;2;nenhum;gen=3200,fuel=900
Reforços nacionais;esquadra;600;75;18;0;.5;240;.72;0;10;3;bala;n=14
Ajuda internacional;suprimento;300;99999;0;0;300;1;1;0;20;3;nenhum;money=1100
Equipe de demolição;limpeza;100;22;0;0;12;5;1;0;3;1;nenhum;
Remoção pesada de destroços;limpeza;240;60;0;0;25;3;1;0;6;2;nenhum;
Reparo estrutural;reparo;180;35;30;0;15;3;1;0;5;1;nenhum;dur=30
Reconstrução acelerada;reparo;700;90;80;0;60;2;1;0;12;4;nenhum;dur=50,rebuild=1
Isca sonora;isca;40;180;0;0;4;0;1;60;1;1;isca;dur=45
Fogos de artifício;isca;30;260;0;0;2;0;1;30;1;1;isca;dur=20
Cortina de fumaça;ataque;50;3000;0;20;15;5;1;0;1;1;fumaca;haz=35
Sinalizadores aéreos;ataque;35;4000;0;50;12;6;1;0;1;1;luz;haz=50,mark=1
Distribuição de alimentos;ataque;60;3000;0;60;30;4;1;0;2;1;comida;
Apagão estratégico;clima;150;99999;0;0;120;1;1;0;1;2;nenhum;dark=1,dur=60
Pulso de rádio geral;alerta;110;1500;0;0;40;0;1;0;1;2;nenhum;mem=1,calm=1
Congelamento de contas emergencial;suprimento;0;99999;0;0;400;1;1;0;1;1;nenhum;money=350
Resgate psicológico;ataque;70;3000;0;70;25;4;1;0;2;1;cura;calm=1,healb=5
Kit de barricadas para moradores;ataque;90;3000;0;45;25;4;1;0;2;1;nenhum;barr=70
Distribuição de armas a civis;ataque;170;3000;0;40;45;3;1;0;3;2;nenhum;arm=1
Último recurso;ataque;5000;99999;2600;95;600;1;.99;0;20;5;explosivo;push=30,haz=20
`];
export const KIND = { torre: 'Instalação de tiro direto', esquadra: 'Tropa a pé', artilharia: 'Instalação de tiro curvo', morteiro: 'Instalação de tiro curvo', ataque: 'Ataque sob demanda', barragem: 'Barragem sob demanda', bombardeio: 'Passagem aérea', barreira: 'Barreira (arraste)', armadilha: 'Armadilha', sensor: 'Sensor', alerta: 'Comunicação', campo: 'Campo de efeito', zona: 'Zona segura murada', veiculo: 'Veículo', blindado: 'Blindado', tanque: 'Tanque', heli: 'Helicóptero', aviao: 'Avião', drone: 'Drone', barco: 'Embarcação (na água)', evac: 'Ponto de evacuação', medico: 'Instalação médica', isca: 'Isca', suprimento: 'Apoio imediato', reparo: 'Reparo', limpeza: 'Remoção de destroços', vacina: 'Campanha de vacinação', triagem: 'Posto de triagem', isolamento: 'Tenda de isolamento', energia: 'Energia de emergência', cabo: 'Cabo elétrico (arraste)', pesquisa: 'Instalação de apoio', fabrica: 'Fábrica', ponte: 'Ponte (arraste)', clima: 'Efeito regional' };
// itens criados depois da primeira versão: ficam no fim para não mudar os números guardados em jogos salvos
const EXTRA = [[21, `
Posto de triagem;triagem;90;14;0;0;1;0;0;420;8;1;nenhum;staff=2,beds=8
Tenda de isolamento;isolamento;70;10;0;0;1;0;0;300;6;1;nenhum;beds=20
`], [3, `
Sensor de fachada;sensor;110;170;0;0;1.5;0;1;70;3;2;nenhum;esc=1
`], [4, `
Grades nas janelas altas;ataque;100;3000;0;45;25;4;1;0;2;1;nenhum;topb=80
Película antiescalada;ataque;140;3000;0;40;30;3;1;0;3;2;nenhum;coat=300
Arame farpado de cobertura;ataque;95;3000;0;40;25;4;1;0;2;1;nenhum;spike=150
Muro com concertina;barreira;120;55;11;0;1;0;1;760;7;2;corte;cut=1
`], [24, `
Equipe de eletricistas;esquadra;140;14;0;0;0;999;1;0;6;1;nenhum;n=3,role=ele
Gerador móvel a diesel;energia;130;100;0;0;1;0;1;240;5;1;nenhum;gen=1400,fuel=600
Banco de baterias;energia;190;90;0;0;1;0;1;220;5;2;nenhum;gen=1000,fuel=240,bat=1
Torre de iluminação;energia;55;70;0;0;1;0;1;150;4;1;nenhum;luz=70,fuel=900
Painéis solares com bateria;energia;170;80;0;0;1;0;1;180;7;2;nenhum;gen=600,fuel=320,sol=1
Subestação móvel;energia;420;300;0;0;1;0;1;700;14;3;nenhum;sub=1
Cabo provisório;cabo;70;420;0;0;1;0;1;120;6;1;nenhum;
`]];
export const CATALOG = []; [...T.map((t, c) => [c, t]), ...EXTRA].forEach(([c, t]) => t.trim().split('\n').forEach(l => { const p = l.split(';'), x = {}; if (p[13]) for (const e of p[13].split(',')) { const [k, v] = e.split('='); x[k] = v === undefined ? 1 : isNaN(+v) ? v : +v; } CATALOG.push({ id: CATALOG.length, name: p[0], cat: c, kind: p[1], cost: +p[2], range: +p[3], dmg: +p[4], aoe: +p[5], reload: +p[6], ammo: +p[7], acc: +p[8], hp: +p[9], deploy: +p[10], tier: +p[11], dt: p[12], x }); }));
export const dps = e => e.dmg ? Math.round(e.dmg * (e.x.count || e.x.salvo || 1) * (e.x.n || 1) / Math.max(.05, ['ataque', 'barragem', 'bombardeio'].includes(e.kind) ? 1 : e.reload || 1)) : 0;
