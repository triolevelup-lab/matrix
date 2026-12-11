// npc_ui.js · MATRIX 0.3.0-modular · schema 3
// Painel POPULAÇÃO: velocidade da simulação, contadores, lista de indivíduos, painel individual de
// depuração (personalidade, necessidades, emoções, memórias, relações, última decisão e seus fatores),
// histórico de acontecimentos e reinício seguro da população. Tudo lido dos dados reais dos NPCs.
import{TRAITS,TRAIT_LABELS,SEX_LABELS}from'./npc_person.js';
import{NEEDS,ACTIONS}from'./npc_brain.js';
import{REL_LABELS,relationshipLabel}from'./npc_social.js';
import{pregnancyProgress}from'./npc_reproduction.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bar=(label,value,cls='')=>'<div class="nbar'+(cls?' '+cls:'')+'"><span>'+esc(label)+'</span><i><b style="width:'+Math.round(Math.max(0,Math.min(1,value))*100)+'%"></b></i><em>'+(value*100).toFixed(0)+'</em></div>';
const EMOTION_LABELS={contente:'Contente',tranquilo:'Tranquilo',animado:'Animado',cansado:'Cansado',solitario:'Solitário',tenso:'Tenso',entediado:'Entediado',triste:'Triste'};
const REL_SHOW=['familiarity','trust','friendship','affection','romance','respect','rivalry','resentment'];

export class PopulationUI{
  constructor({population,time,controls,interior,renderer,npcRender,toast}){
    this.pop=population;this.time=time;this.controls=controls;this.interior=interior;this.renderer=renderer;this.npcRender=npcRender;this.toast=toast||(()=>{});
    this.el=id=>document.getElementById(id);
    this.selected=null;this.showAll=false;this.lastRender=0;this.resetArmed=-Infinity;
    this._bind();this.render(true);
  }
  _bind(){
    document.querySelectorAll('[data-sim-speed]').forEach(b=>b.addEventListener('click',()=>{const m=Number(b.dataset.simSpeed);if(this.time.setMultiplier(m)){this._speedButtons();this.toast(m===0?'Simulação pausada':'Tempo da simulação: '+m+'×');}}));
    this._speedButtons();
    this.el('pop-list').addEventListener('click',e=>{const row=e.target.closest('[data-npc]');if(row){this.selected=row.dataset.npc;this.render(true);}});
    this.el('pop-detail').addEventListener('click',e=>{
      const t=e.target.closest('[data-act]');if(!t)return;
      if(t.dataset.act==='back'){this.selected=null;this.render(true);}
      if(t.dataset.act==='observe')this.observe(this.pop.get(this.selected));
      if(t.dataset.act==='goto'){const id=t.dataset.id;if(this.pop.get(id)){this.selected=id;this.render(true);}}
    });
    this.el('pop-history-toggle').addEventListener('click',()=>{const h=this.el('pop-history');h.hidden=!h.hidden;this.render(true);});
    this.el('pop-history-mode').addEventListener('click',()=>{this.showAll=!this.showAll;this.el('pop-history-mode').textContent=this.showAll?'SÓ MARCOS':'TUDO';this.render(true);});
    this.el('pop-reset').addEventListener('click',()=>{
      const now=performance.now(),btn=this.el('pop-reset');
      if(now-this.resetArmed<5000){this.resetArmed=-Infinity;btn.textContent='REINICIAR POPULAÇÃO';btn.classList.remove('armed');this.pop.resetPopulation();this.selected=null;this.toast('População reiniciada: Adão e Eva recriados. A cidade não foi alterada.',3200);this.render(true);return;}
      this.resetArmed=now;btn.textContent='CONFIRMAR? (toque de novo)';btn.classList.add('armed');setTimeout(()=>{if(performance.now()-this.resetArmed>=4900){btn.textContent='REINICIAR POPULAÇÃO';btn.classList.remove('armed');}},5000);
    });
  }
  _speedButtons(){document.querySelectorAll('[data-sim-speed]').forEach(b=>b.classList.toggle('active',Number(b.dataset.simSpeed)===this.time.multiplier));}
  // Leva a câmera observadora para perto do indivíduo (ação do usuário; a câmera continua livre).
  observe(p){
    if(!p)return;const l=p.location.carriedBy?this.pop.get(p.location.carriedBy)?.location||p.location:p.location;
    if(l.mode==='inside'){
      const plan=this.renderer.interior&&this.renderer.interior.plan;
      if(plan&&plan.buildingId===l.buildingId){if(plan.floor!==l.floor)this.interior.setFloor(l.floor);this.toast(p.name+' está neste edifício, andar '+(l.floor+1)+'.');return;}
      if(this.interior.active)this.interior.exit();
      const b=this.pop.world.registry.get(l.buildingId);this.interior.goTo(b);
      this.toast(p.name+' está dentro de '+l.buildingId+' (andar '+(l.floor+1)+'). Pressione F ou ENTRAR'+(l.floor?' e suba até o andar '+(l.floor+1):'')+'.',4200);return;
    }
    if(this.interior.active)this.interior.exit();
    const pos=this.npcRender?this.npcRender.positionOf(p):{x:l.x,z:l.z},back=7.5,h=p.heading||0;
    const cx=pos.x-Math.sin(h)*back,cz=pos.z-Math.cos(h)*back,cy=4.2,dx=pos.x-cx,dz=pos.z-cz;
    this.controls.setPose({x:cx,y:cy,z:cz,yaw:Math.atan2(-dx,-dz),pitch:-Math.atan2(cy-1.3,Math.hypot(dx,dz))});
    this.toast('Observando '+p.name+' · a câmera continua livre');
  }
  update(now){if(now-this.lastRender<500)return;this.lastRender=now;this.render(false);}
  render(force){
    const panel=this.el('population-panel');if(!force&&panel.classList.contains('collapsed'))return;
    const pop=this.pop,c=pop.counts();
    this.el('pop-date').textContent=pop.calendar.format(pop.now)+(this.time.paused?' · PAUSADO':'');
    this.el('pop-stats').innerHTML=[['NPCs',c.total],['Masculino',c.male],['Feminino',c.female],['Crianças',c.children],['Adolescentes',c.adolescents],['Adultos',c.adults],['Gestantes',c.pregnant],['Relacionamentos',c.relationships],['Amizades',c.friendships],['Nascimentos',c.births]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
    const st=pop.storageStatus||{},store=pop.storage;
    this.el('pop-storage').textContent=!store?'Persistência desativada':!store.persistent?'Armazenamento indisponível: dados só nesta sessão':st.status==='erro'?'Falha ao salvar: '+(st.error||''):st.status==='corrompido'?'Save anterior corrompido (cópia de segurança guardada); população recriada':st.status==='incompativel'?'Save de versão mais nova ignorado':'Salvo automaticamente neste navegador';
    const detail=this.el('pop-detail'),list=this.el('pop-list');
    if(this.selected&&pop.get(this.selected)){list.hidden=true;detail.hidden=false;detail.innerHTML=this.detailHTML(pop.get(this.selected));}
    else{this.selected=null;detail.hidden=true;list.hidden=false;list.innerHTML=pop.list().map(p=>this.rowHTML(p)).join('');}
    const hist=this.el('pop-history');
    if(!hist.hidden){const items=(this.showAll?pop.history:pop.chronicle).slice(-80).reverse();hist.querySelector('.items').innerHTML=items.length?items.map(e=>'<li><time>'+esc(pop.calendar.formatDate(e.at))+' '+esc(e.date.slice(-5))+'</time> '+esc(e.text)+'</li>').join(''):'<li>Nenhum acontecimento ainda.</li>';}
  }
  rowHTML(p){
    const pop=this.pop,age=pop.ageOf(p),phase=pop.phaseOf(p);
    return'<button class="npc-row" data-npc="'+esc(p.id)+'"><b class="'+(p.sex==='F'?'f':'m')+'">'+esc(p.name)+'</b> <span>'+ageText(age)+' · '+esc(phase.label)+(p.pregnancy?' · gestante':'')+'</span><small>'+esc(p.location.districtId||'—')+' · '+esc(pop.describeLocation(p))+'</small><small>'+esc(EMOTION_LABELS[p.emotion.label]||p.emotion.label)+' · '+esc(p.intent||'decidindo…')+'</small></button>';
  }
  detailHTML(p){
    const pop=this.pop,now=pop.now,age=pop.ageOf(p),phase=pop.phaseOf(p),name=id=>{const o=pop.get(id);return o?'<a data-act="goto" data-id="'+esc(id)+'">'+esc(o.name)+'</a>':'—';};
    const d=p.brain.lastDecision,inv=p.brain.lastInvitation,sec=(t,body)=>'<details open><summary>'+t+'</summary>'+body+'</details>';
    let h='<div class="npc-head"><button data-act="back">← LISTA</button><button data-act="observe">OBSERVAR</button></div>';
    h+='<h3 class="'+(p.sex==='F'?'f':'m')+'">'+esc(p.name)+' <small>'+esc(p.id)+'</small></h3>';
    h+='<dl class="kv"><dt>Sexo</dt><dd>'+SEX_LABELS[p.sex]+'</dd><dt>Idade</dt><dd>'+ageText(age)+' · '+esc(phase.label)+'</dd><dt>Nascimento</dt><dd>'+(p.birthMinute<0?'antes do início da simulação (fundador)':esc(pop.calendar.format(p.birthMinute)))+'</dd><dt>Geração</dt><dd>'+p.generation+'</dd>'
      +'<dt>Pais</dt><dd>'+(p.parents.mother||p.parents.father?name(p.parents.mother)+' e '+name(p.parents.father):'fundador(a)')+'</dd><dt>Filhos</dt><dd>'+(p.children.length?p.children.map(name).join(', '):'—')+'</dd>'
      +'<dt>Aparência</dt><dd>'+(p.genome.heightPotential*100).toFixed(0)+' cm (potencial) · olhos '+esc(p.appearance.eyeColor)+' · cabelo '+esc(p.appearance.hairColor)+' '+esc(p.appearance.hairStyle)+'</dd>'
      +'<dt>Genética</dt><dd>olhos ['+p.genome.eyes.join(', ')+'] · cabelo ['+p.genome.hair.join(', ')+']</dd>'
      +'<dt>Casa</dt><dd>'+esc(p.home?p.home.buildingId:'—')+'</dd><dt>Local</dt><dd>'+esc(pop.describeLocation(p))+'</dd>'
      +'<dt>Emoção</dt><dd>'+esc(EMOTION_LABELS[p.emotion.label]||p.emotion.label)+' · humor '+p.emotion.valence.toFixed(2)+' · estresse '+p.emotion.stress.toFixed(2)+'</dd>'
      +'<dt>Ação</dt><dd>'+esc(p.action?p.action.label+' ('+p.action.phase+')':'—')+'</dd><dt>Objetivo</dt><dd>'+esc(p.goal||'—')+'</dd>'
      +(p.pregnancy?'<dt>Gestação</dt><dd>'+(pregnancyProgress(p,now)*100).toFixed(0)+'% · previsão '+esc(pop.calendar.format(p.pregnancy.dueAt))+' · pai '+name(p.pregnancy.fatherId)+'</dd>':'')
      +(p.namedBy?'<dt>Nome</dt><dd>escolhido pelos pais (estilo '+esc(p.namedBy.style)+', proposto por '+name(p.namedBy.proposer)+')</dd>':'')+'</dl>';
    h+=sec('Última decisão',d?'<p><b>'+esc(d.label)+'</b> · utilidade '+d.score+(d.interrupted?' · interrompeu '+esc(ACTIONS[d.interrupted]?.label||d.interrupted):'')+'<br><small>'+esc(d.reason)+' · '+d.candidates+' possibilidades avaliadas · '+esc(pop.calendar.format(d.at))+'</small></p><ul class="factors">'+d.factors.map(f=>'<li class="'+(f.value>=0?'pos':'neg')+'">'+esc(f.name)+' <b>'+(f.value>=0?'+':'')+f.value.toFixed(3)+'</b></li>').join('')+'</ul><small>Alternativas: '+d.alternatives.map(a=>esc(a.label)+' ('+a.score+')').join(' · ')+'</small>':'<p>Nenhuma decisão ainda.</p>');
    if(inv)h+=sec('Último convite recebido','<p>'+name(inv.from)+' · '+(inv.accept?'aceitou':'recusou')+' (pontuação '+inv.score.toFixed(2)+')</p><ul class="factors">'+inv.factors.map(f=>'<li class="'+(f.value>=0?'pos':'neg')+'">'+esc(f.name)+' <b>'+(f.value>=0?'+':'')+f.value.toFixed(3)+'</b></li>').join('')+'</ul>');
    h+=sec('Necessidades',NEEDS.filter(n=>!n.childOnly||age<12).map(n=>bar(n.label,p.needs[n.id],p.needs[n.id]<.25?'low':'')).join(''));
    h+=sec('Personalidade',TRAITS.map(t=>bar(TRAIT_LABELS[t],p.personality[t])).join(''));
    const rels=Object.values(p.relationships).filter(r=>pop.get(r.id));
    h+=sec('Relacionamentos ('+rels.length+')',rels.length?rels.map(r=>'<div class="rel"><b>'+name(r.id)+'</b> · '+esc(relationshipLabel(r))+' · '+r.interactions+' interações'+(r.knowsName?'':' · nome desconhecido')+REL_SHOW.map(k=>bar(REL_LABELS[k],r[k],k==='rivalry'||k==='resentment'?'neg':'')).join('')+'</div>').join(''):'<p>Ainda não conhece ninguém.</p>');
    h+=sec('Memórias importantes',p.memory.important(10,now).map(m=>'<p class="mem'+(m.valence<0?' neg':'')+'"><time>'+esc(pop.calendar.formatDate(m.at))+'</time> '+esc(m.text)+(m.source==='ouvido'?' <small>(ouvido)</small>':'')+'</p>').join('')||'<p>—</p>');
    const bias=Object.entries(p.learning.bias).filter(([k])=>!k.includes(':')).sort((a,b)=>b[1]-a[1]);
    h+=sec('Aprendizado',bias.length?bias.map(([k,v])=>'<span class="chip '+(v>=0?'pos':'neg')+'">'+esc(ACTIONS[k]?.label||k)+' '+(v>=0?'+':'')+v.toFixed(2)+'</span>').join(' ')+'<br><small>Atividade preferida: '+esc(ACTIONS[pop.favoriteActivity(p)]?.label||pop.favoriteActivity(p))+'</small>':'<p>Sem experiências registradas.</p>');
    h+=sec('Histórico pessoal',p.life.slice(-12).reverse().map(e=>'<p><time>'+esc(pop.calendar.formatDate(e.at))+'</time> '+esc(e.text)+'</p>').join('')||'<p>—</p>');
    return h;
  }
}
function ageText(age){if(age<1){const m=Math.floor(age*12);return m+(m===1?' mês':' meses');}const y=Math.floor(age);return y+(y===1?' ano':' anos');}
