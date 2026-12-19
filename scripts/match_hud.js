// Saltline's compass uses four CSS pixels per degree. Extra ticks at both
// ends let the player cross north without a gap or an animated rewind.
const tape=document.getElementById('headingTape');
const readout=document.getElementById('headingValue');
const directions=['N','NE','E','SE','S','SW','W','NW'];
for(let angle=-90;angle<=450;angle+=5){
  const bearing=(angle+360)%360;
  const tick=document.createElement('i');
  tick.style.left=angle*4+'px';
  tick.className=bearing%45===0?'mj':bearing%15===0?'md':'mn';
  tape.append(tick);
  if(bearing%15)continue;
  const label=document.createElement('b');
  label.style.left=tick.style.left;
  label.className=bearing%90===0?'card':bearing%45===0?'ic':'num';
  label.textContent=directions[bearing/45] ?? String(bearing).padStart(3,'0');
  tape.append(label);
}
let lastStep=-1;
export function updateHeading(yaw){
  const bearing=(((-yaw*180/Math.PI)%360)+360)%360;
  const step=Math.round(bearing*8);
  if(step===lastStep)return;
  lastStep=step;
  tape.style.transform='translateX('+(-step/2)+'px)';
  readout.textContent=String(Math.round(bearing)%360).padStart(3,'0');
}

const pips = document.getElementById('magPips');
const panel = document.getElementById('ammoPanel');
const cue = document.getElementById('magCue');
const mode = document.getElementById('weaponMode');

export function updateReloadMeter(fraction) {
  cue.style.setProperty('--reload', Math.min(1, Math.max(0, fraction)));
}

export function updateMagazine(rounds, capacity, def, reloading, reserve) {
  const melee = def.type === 'melee', grenade = def.type === 'grenade';
  panel.dataset.kind = def.type;
  mode.textContent = melee ? '近战' : grenade ? '投掷' : def.fullAuto ? '全自动' : '单发';
  const total = melee ? 0 : Math.min(40, Math.max(1, capacity));
  const filled = melee ? 0 : Math.ceil(total * Math.min(1, rounds / capacity));
  if (pips.childElementCount !== total)
    pips.replaceChildren(...Array.from({length: total}, () => document.createElement('i')));
  for (let i = 0; i < total; i++) pips.children[i].classList.toggle('off', i >= filled);

  const low = !melee && !grenade && rounds <= Math.ceil(capacity * .27);
  panel.classList.toggle('low', low);
  const loading = !melee && !grenade && !!reloading;
  if (loading && !panel.classList.contains('loading')) updateReloadMeter(0);
  panel.classList.toggle('loading', loading);
  cue.classList.toggle('urgent', rounds === 0 && !loading);
  cue.textContent = loading ? '换弹中' : rounds === 0 ? (grenade ? '已用尽' : reserve === 0 ? '弹药耗尽' : '空仓') : low ? '弹量不足' : '';
}

const health = document.getElementById('vitals');
const meter = document.getElementById('hpFill');
export function updateVitals(hp, max) {
  const fraction = Math.max(0, Math.min(1, hp / max));
  health.classList.toggle('on', fraction < 1);
  health.classList.toggle('crit', fraction <= .3);
  health.style.setProperty('--life', fraction);
  meter.setAttribute('aria-valuemax', max);
  meter.setAttribute('aria-valuenow', Math.round(hp));
}
let noticeTimer;
export function matchNotice(title,detail,duration=1100){
  const el=document.getElementById('matchNotice');
  el.firstElementChild.textContent=title;
  el.lastElementChild.textContent=detail;
  el.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{el.hidden=true;},duration);
}
