/* V0.2.1: damage previews and visual-only combat sequencing. */
let previewSlot=null,previewRevision=0;
const SIMPLE_DAMAGE=new Set([0,1,2,4,6,9,12,16,17,18,19,20,22,23,35,42,44,46,48,85,91,93,97,106,111]);
function previewTarget(b){let e=alive(b).find(e=>e.slot===previewSlot)||alive(b)[0];if(e)previewSlot=e.slot;return e;}
function currentBattle(){return screen==='run'&&!run?.outcome?run?.room?.battle:null;}
function setPreviewTarget(el){let b=currentBattle();if(!b||locked||b.result||modal.open)return;let slot=Number(el.dataset.value);if(previewSlot===slot||!alive(b).some(e=>e.slot===slot))return;previewSlot=slot;refreshDamagePreviews();}
function describePreview(p){if(p.random){let range=p.min===p.max?String(p.min):`${p.min}–${p.max}`;return {headline:`${range} × ${p.count} aleatórios`,detail:`Neste alvo: ${p.perHit} por golpe`,title:'Os alvos são sorteados a cada golpe. A faixa mostra o dano possível antes da Barreira; o total por inimigo é incerto.'};}let expr=p.hits.length>1?(p.perHit!==null?`${p.perHit} × ${p.hits.length} = ${p.total}`:`${p.hits.join(' + ')} = ${p.total}`):String(p.total);return {headline:expr,detail:`Vida −${p.life}${p.blocked?` · Barreira −${p.blocked}`:''}`,title:'Dano calculado antes da Barreira; a perda de Vida é limitada pela Vida restante. Golpes interrompidos por derrota não entram no total.'};}
async function refreshDamagePreviews(){
 const revision=++previewRevision,b=currentBattle();if(!b||b.result||locked)return;
 const target=previewTarget(b);if(!target)return;
 const label=app.querySelector('.preview-target');if(label)label.textContent=`Prévia de dano em: ${target.name}${alive(b).filter(e=>e.name===target.name).length>1?` (${target.slot+1})`:''}. Passe o mouse ou toque em outro inimigo.`;
 app.querySelectorAll('.enemy').forEach(el=>el.classList.toggle('previewed',Number(el.dataset.value)===target.slot&&!el.classList.contains('dead')));
 const cards=[...app.querySelectorAll('.hand .card[data-action="play"]')];
 await Promise.all(cards.map(async el=>{let c=b.hand.find(x=>x.uid===Number(el.dataset.value)),out=el.querySelector('.damage-preview');if(!c||!out)return;try{
  const p=await previewDamage(run,b,c,target);if(!p||revision!==previewRevision||!el.isConnected||locked)return;
  const d=describePreview(p);out.innerHTML=`<span class="preview-head">${esc(p.all?'Dano neste alvo':'Dano')}: <b>${esc(d.headline)}</b></span><span class="preview-detail">${esc(d.detail)}</span>`;out.title=d.title;out.dataset.total=p.random?'random':String(p.total);out.dataset.target=String(target.slot);
  // Simple direct attacks replace their printed per-hit damage. Formula-based and AoE
  // descriptions retain their formula/base text, with the real calculated value above.
  let desc=el.querySelector('.carddesc'),text=cardText(c),m=SIMPLE_DAMAGE.has(c.i)&&p.perHit!==null?text.match(/\b(\d+) de dano\b/i):null;
  if(m){let i=m.index,base=Number(m[1]),n=p.perHit;desc.innerHTML=keywordHTML(text.slice(0,i))+`<span class="live-damage ${n>base?'buffed':n<base?'weakened':''}" title="Dano base: ${base}; calculado para o alvo atual">${n}</span>`+keywordHTML(text.slice(i+m[1].length));}else if(!desc.querySelector('.keyword[aria-describedby]'))desc.innerHTML=keywordHTML(text);
 }catch(err){if(revision===previewRevision&&el.isConnected){out.textContent='Prévia indisponível';console.error(err);}}}));
}
document.addEventListener('pointerover',e=>{let el=e.target.closest?.('.arena .enemy');if(el&&e.pointerType!=='touch')setPreviewTarget(el);});
document.addEventListener('pointerdown',e=>{let el=e.target.closest?.('.arena .enemy');if(el)setPreviewTarget(el);});
document.addEventListener('focusin',e=>{let el=e.target.closest?.('.arena .enemy');if(el)setPreviewTarget(el);});
function lockCombatUI(){previewRevision++;hideKeyword();app.querySelectorAll('.hand .card,.arena .enemy').forEach(el=>{el.setAttribute('aria-disabled','true');el.classList.remove('selected');});let end=app.querySelector('[data-action=end]');if(end)end.disabled=true;let msg=app.querySelector('.battle > .muted');if(msg)msg.textContent='Resolvendo ação...';let label=app.querySelector('.preview-target');if(label)label.textContent='Ação em andamento · aguarde a sequência de combate.';}
const reducedMotion=()=>profile.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause=ms=>reducedMotion()?Promise.resolve():new Promise(resolve=>setTimeout(resolve,ms));
function fxEntity(key){return key==='player'?app.querySelector('.arena .player'):app.querySelector(`.arena .enemy[data-value="${key}"]`);}
function fxState(snap){let entities=[['player',snap.p],...snap.enemies.map(e=>[String(e.slot),e])];return Object.fromEntries(entities.map(([key,e])=>[key,{hp:e.hp,barrier:e.barrier,strength:e.strength+e.permanentStrength,thorns:e.thorns+e.permanentThorns,flame:e.flame,vulnerable:e.vulnerable,weak:e.weak,inertia:e.inertia,...(key==='player'?{heat:snap.heat,echo:snap.echo,cap:snap.cap}:{})}]));}
function recordVisuals(b){let before=fxState(combatSnapshot(b)),events=[];const off=observeCombat(b,(event,state)=>{let snap=combatSnapshot(state),now=fxState(snap),gains=[];for(let [key,v] of Object.entries(now))for(let [k,n] of Object.entries(v))if(k!=='hp'&&n>(before[key]?.[k]||0))gains.push({key,k,delta:n-(before[key]?.[k]||0)});let heals=Object.keys(now).filter(k=>now[k].hp>before[k]?.hp).map(k=>({key:k,delta:now[k].hp-before[k].hp}));if(event.type!=='change'||gains.length||heals.length)events.push({...event,snap,gains,heals});before=now;});return {events,off};}
function patchCombat(snap){
 for(let [key,e] of [['player',snap.p],...snap.enemies.map(e=>[String(e.slot),e])]){let el=fxEntity(key);if(!el)continue;el.querySelector('.lifeBar div').style.width=`${100*e.hp/e.max}%`;el.querySelector('small').textContent=`${e.hp}/${e.max} Vida`;el.classList.toggle('dead',e.hp<=0);let status=el.querySelector('.statuses'),markup=statusHTML(e,snap);if(status.innerHTML!==markup)status.innerHTML=markup;let intent=el.querySelector('.intent');if(key!=='player')intent.innerHTML=intentHTML(snap,e);else intent.textContent=snap.powers.length?`${snap.powers.length} poderes ativos`:'Sua escola';}
 let life=topbar.querySelector('.life');if(life)life.innerHTML=ic('heart')+keywordHTML(`${snap.p.hp}/${snap.p.max} Vida`);
 let orb=app.querySelector('.energyOrb');if(orb)orb.innerHTML=ic('flask')+keywordSpan(`${snap.energy} / 3 Elixir`,'energy');let logEl=app.querySelector('.log');if(logEl){logEl.innerHTML=snap.log.map(x=>`<p>${keywordHTML(x)}</p>`).join('');logEl.scrollTop=logEl.scrollHeight;}
 let turn=app.querySelector('.battle .sectionhead .pill');if(turn)turn.textContent=`Turno ${snap.turn}`;
}
function restartFX(el,cls){if(!el||reducedMotion())return;if(['fx-hit','fx-lunge-left','fx-lunge-right','fx-cast'].includes(cls))el.classList.remove('fx-hit','fx-lunge-left','fx-lunge-right','fx-cast');else el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);}
function floatFX(el,text,color,offset=0){if(!el||reducedMotion())return;let p=document.createElement('span');p.className='combat-float';p.textContent=text;p.style.setProperty('--fx-color',color);p.style.setProperty('--fx-offset',offset+'px');p.setAttribute('aria-hidden','true');el.append(p);setTimeout(()=>p.remove(),660);}
function statusFX(g,i=0){let el=fxEntity(g.key),color=GLOSSARY[g.k]?.color||'#d8c68c';if(!el)return;let portrait=el.querySelector('.portrait');portrait.style.setProperty('--fx-color',color);restartFX(portrait,'fx-status');floatFX(el,`+${g.delta} ${GLOSSARY[g.k]?.name||g.k}`,color,i*14);}
async function turnBanner(text){let arena=app.querySelector('.arena');if(!arena||reducedMotion())return;let el=document.createElement('div');el.className='turn-banner';el.textContent=text;el.setAttribute('role','status');arena.append(el);await pause(480);el.remove();}
async function playVisuals(events){
 if(reducedMotion())return;
 const tempo=Math.min(1,14/Math.max(14,events.length));const paced=ms=>pause(Math.max(35,ms*tempo));
 for(let event of events){
  if(event.type==='enemyTurn'){await turnBanner('Turno dos inimigos');continue;}
  if(event.type==='enemyAction'){if(event.kind!=='attack'){let el=fxEntity(event.source);restartFX(el?.querySelector('.portrait'),'fx-cast');await paced(140);}patchCombat(event.snap);continue;}
  if(event.type==='turn'){patchCombat(event.snap);for(let [i,g] of event.gains.entries())statusFX(g,i);await turnBanner(`Seu turno · ${event.snap.turn}`);continue;}
  if(event.type==='damage'){
   let source=event.source&&fxEntity(event.source),target=fxEntity(event.target);
   if(event.attack&&source&&source!==target){restartFX(source.querySelector('.portrait'),event.source==='player'?'fx-lunge-right':'fx-lunge-left');await paced(115);}
   patchCombat(event.snap);
   if(event.loss>0){restartFX(target?.querySelector('.portrait'),'fx-hit');floatFX(target,`−${event.loss} Vida`,'#ff9b90');}
   if(event.blocked>0){restartFX(target?.querySelector('.portrait'),'fx-block');floatFX(target,`${event.blocked} bloqueado`,'#83caff',event.loss?18:0);}
   if(!event.loss&&!event.blocked&&event.damage===0)floatFX(target,'0 dano','#aeb8cb');
   if(target?.classList.contains('dead'))restartFX(target,'fx-defeat');
   for(let [i,g] of event.gains.entries())statusFX(g,i+1);await paced(310);continue;
  }
  patchCombat(event.snap);for(let [i,g] of event.gains.entries())statusFX(g,i);for(let h of event.heals)floatFX(fxEntity(h.key),`+${h.delta} Vida`,'#9ee6a5');if(event.gains.length||event.heals.length)await paced(340);
 }
 await pause(220);
}
function animateHandIn(oldUids){if(reducedMotion())return;let i=0;for(let el of app.querySelectorAll('.hand .card'))if(!oldUids.has(Number(el.dataset.value))){el.style.setProperty('--draw-delay',Math.min(i++,6)*35+'ms');el.classList.add('card-drawn');el.addEventListener('animationend',()=>el.classList.remove('card-drawn'),{once:true});}}
async function cardLaunch(uid){if(reducedMotion())return;let el=app.querySelector(`.hand .card[data-value="${uid}"]`);if(el){el.classList.add('card-playing');await pause(240);}}
async function discardHand(b){if(reducedMotion())return;let i=0;for(let el of app.querySelectorAll('.hand .card')){let c=b.hand.find(c=>c.uid===Number(el.dataset.value));if(c?.i===63)continue;el.style.setProperty('--draw-delay',Math.min(i++,6)*24+'ms');el.classList.add('card-discarding');}await pause(340);}
async function resolveEndTurn(b){if(locked||b.result)return;locked=true;selected=null;lockCombatUI();let oldUids=new Set(b.hand.filter(c=>c.i===63).map(c=>c.uid)),rec=null;try{await discardHand(b);rec=recordVisuals(b);endTurn(run,b);rec.off();run.hp=b.p.hp;save();await playVisuals(rec.events);}catch(err){console.error(err);notify('Erro ao resolver o turno.');}finally{rec?.off();locked=false;render();animateHandIn(oldUids);}if(b.result)completeBattle();}
