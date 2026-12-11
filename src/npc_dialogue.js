// npc_dialogue.js · MATRIX 0.3.0-modular · schema 3
// Gerador local de falas em português. Não há rede nem modelo de linguagem: cada fala é montada a
// partir do assunto escolhido, da intenção (abrir, responder bem/mal, aceitar/recusar), do tom da
// personalidade de quem fala e do contexto real (nomes, lugar, hora, lembranças, preferências).

const end=sex=>sex==='F'?'a':'o';
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

export function toneOf(personality){
  if(personality.aggressiveness>.55||personality.patience<.25)return'rispido';
  if(personality.extroversion>.62)return'expansivo';
  if(personality.extroversion<.38)return'reservado';
  if(personality.empathy>.65)return'gentil';
  return'neutro';
}

export function timePhrase(hour){
  if(hour>=5&&hour<12)return{noun:'a manhã',adv:'pela manhã'};
  if(hour>=12&&hour<18)return{noun:'a tarde',adv:'à tarde'};
  if(hour>=18&&hour<23)return{noun:'a noite',adv:'à noite'};
  return{noun:'a madrugada',adv:'de madrugada'};
}

export function feelingWord(label,sex){
  const e=end(sex);
  return{contente:'contente',tranquilo:'tranquil'+e,animado:'animad'+e,cansado:'cansad'+e,solitario:'solitári'+e,tenso:'tens'+e,entediado:'entediad'+e,triste:'triste'}[label]||'bem';
}

export const ACTIVITY_PHRASES={explore:'explorar lugares novos',visit_building:'conhecer construções por dentro',observe:'observar a cidade com calma',rest:'descansar em casa',converse:'conversar com as pessoas',play:'brincar',care_child:'cuidar da família'};

// Modelos por assunto e intenção. {self} quem fala, {other} quem ouve, {a} terminação de gênero de
// quem fala, {ao} de quem ouve. Demais campos vêm do contexto.
const T={
  apresentacao:{
    open:{expansivo:['Olá! Que bom encontrar alguém por aqui! Eu sou {self}.'],reservado:['Oi. Sou {self}.','Hum, oi... eu me chamo {self}.'],rispido:['Ei. Sou {self}.'],any:['Olá! Eu sou {self}. Acho que ainda não nos conhecemos.','Oi, tudo bem? Meu nome é {self}.']},
    pos:{any:['Prazer, {other}. Eu me chamo {self}.','Oi, {other}! Meu nome é {self}.','{self}. Prazer em conhecer você, {other}.']},
    neg:{any:['Ah... oi. Sou {self}.','{self}. Certo.']}
  },
  ambiente:{
    open:{any:['{timeNounCap} está calma por aqui, não acha?','O que você acha de {place}? Ainda estou conhecendo.','Reparou como {place} fica diferente {timeAdv}?','Gosto de andar por {place}.'],rispido:['Esse lugar ({place}) não tem nada de especial.']},
    pos:{any:['É verdade, também gosto daqui.','Concordo. Tem um clima bom.','Não tinha reparado, mas faz sentido.']},
    neg:{any:['Hum... não acho nada demais.','Prefiro outros lugares, sinceramente.']}
  },
  acontecimentos:{
    open:{any:['Sabe o que aconteceu? {memory}','Fiquei pensando numa coisa: {memory}','Você soube? {memory}']},
    pos:{any:['Sério? Eu não sabia disso.','Que interessante! Obrigad{ao} por me contar.']},
    neg:{any:['Hum. Tanto faz.','Não me interessa muito.']}
  },
  pergunta:{
    open:{any:['O que você mais gosta de fazer, {other}?','Do que você gosta nos seus dias?','Me conta: o que te deixa animad{ao}?']},
    pos:{any:['Gosto de {activity}.','Ultimamente, {activity} tem me feito bem.','Acho que {activity}. E você?']},
    neg:{any:['Prefiro não falar disso agora.','Sei lá... {activity}, talvez.']}
  },
  preferencias:{
    open:{any:['Tenho gostado de {activity}.','Para mim, nada como {activity}.','Descobri que gosto de {activity}.']},
    pos:{any:['Que legal! Eu também gosto.','Faz sentido, combina com você.']},
    neg:{any:['Não é muito o meu estilo.','Eu prefiro outras coisas.']}
  },
  sentimentos:{
    open:{any:['Estou me sentindo {feeling} hoje.','Sinceramente, ando {feeling}.'],afeto:['Gosto muito da sua companhia, {other}.','Fico feliz quando a gente conversa.']},
    pos:{any:['Fico feliz em saber, {other}.','Obrigad{a} por compartilhar isso comigo.','Entendo. Estou aqui se precisar.']},
    neg:{any:['Ah... certo.','Hum, entendo.']}
  },
  discordancia:{
    open:{any:['Não concordo com você sobre {thing}.','Acho que você está enganad{ao} sobre {thing}.'],rispido:['Discordo totalmente sobre {thing}.']},
    pos:{any:['Tudo bem, cada um pensa de um jeito.','Entendo seu ponto, mesmo discordando.']},
    neg:{any:['Você sempre acha que tem razão!','Não vou mudar de ideia por sua causa.']}
  },
  curiosidade:{
    open:{any:['Onde você costuma ficar?','Você mora por aqui?','Já esteve em {district}?']},
    pos:{any:['Moro em {home}.','Fico mais por {home}. Apareça quando quiser.']},
    neg:{any:['Por aí... prefiro não dizer.','Em vários lugares.']}
  },
  romance:{
    open:{any:['{other}, tenho pensado muito em você. Gostaria de ficarmos juntos?','Gosto de você de um jeito especial, {other}. Quer tentar um relacionamento comigo?']},
    pos:{any:['Eu também sinto isso. Vamos tentar.','Sim. Eu gostaria muito.']},
    neg:{any:['Gosto de você, mas como amig{ao}.','Ainda não me sinto pront{a} para isso.']}
  },
  familia:{
    open:{any:['Você já pensou em formarmos uma família?','Tenho vontade de ter um filho com você, {other}. O que acha?']},
    pos:{any:['Sim, acho que estou pront{a} para isso.','Eu também quero. Vamos construir isso juntos.']},
    neg:{any:['Ainda não me sinto pront{a}.','Prefiro esperar mais um pouco.']}
  },
  cuidado:{
    open:{any:['Vem cá, {other}. Está tudo bem?','Vamos ficar juntinhos um pouco, {other}.']},
    pos:{any:['Tá bom!','Tô bem!']},
    neg:{any:['Não quero agora...']}
  },
  despedida:{
    open:{any:['Preciso ir agora. Até mais, {other}.','Foi bom conversar, {other}.','Vou seguir meu caminho. Até logo!'],rispido:['Bom, já chega por hoje.'],reservado:['Vou indo. Tchau.']}
  }
};

export const TOPIC_LABELS={apresentacao:'apresentação',ambiente:'ambiente',acontecimentos:'acontecimentos recentes',pergunta:'perguntas',preferencias:'preferências',sentimentos:'sentimentos',discordancia:'discordância',curiosidade:'onde moram',romance:'sentimentos românticos',familia:'formar família',cuidado:'cuidado',despedida:'despedida'};

export function generateLine(topic,intent,ctx){
  const group=(T[topic]||T.ambiente)[intent]||T.ambiente.open;
  const tone=toneOf(ctx.speaker.personality);
  const pool=(ctx.affection&&group.afeto)||group[tone]||group.any||Object.values(group)[0];
  const template=pool[Math.floor(ctx.rng.next()*pool.length)%pool.length];
  const time=timePhrase(ctx.hour??12);
  const fields={self:ctx.speaker.name,other:ctx.listener.name,a:end(ctx.speaker.sex),ao:end(ctx.listener.sex),place:ctx.place||'esta região',district:ctx.district||'outros bairros',
    timeNoun:time.noun,timeNounCap:cap(time.noun),timeAdv:time.adv,memory:ctx.memory||'nada de especial aconteceu.',activity:ctx.activity||'conversar',feeling:ctx.feeling||'bem',thing:ctx.thing||'isso',home:ctx.home||'uma casa aqui perto'};
  return template.replace(/\{(\w+)\}/g,(m,k)=>fields[k]??m);
}
