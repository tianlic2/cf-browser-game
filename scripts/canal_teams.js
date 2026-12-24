import {Vector3} from 'three';
import {updateAwareness} from './npc_tactics.js';

const at=a=>a.group?.position||a.pos;
const key='undertow.canal.allies';
const names=['流萤','石青','夜航','白鹭','听澜','惊蛰','折柳'];
const markers=()=>document.getElementById('bombMarkers');
export function canalTeams({red,blue,player,clear,smoke,fire}){
  const allies=[],eye=new Vector3(),aim=new Vector3(),proj=new Vector3();
  let map,pins=[],serial=0,reverse=false;
  function setCount(n){
    if(!Number.isInteger(n))n=7;
    allies.length=0;
    for(const name of names.slice(0,Math.max(0,Math.min(7,n))))allies.push({name,kills:0,deaths:0,enemy:null});
  }
  try{setCount(Number(localStorage.getItem(key)??7))}catch{setCount(7)}
  function change(delta){
    setCount(allies.length+delta);
    try{localStorage.setItem(key,String(allies.length))}catch{}
  }
  function close(){
    for(const a of [...blue.enemies,...blue.corpses]){
      a.objective=null;a.roster=null;blue.release(a);
    }
    for(const a of [...red.enemies,...red.corpses])a.objective=null;
    blue.enemies=[];blue.corpses=[];
    for(const p of pins)p.remove();
    pins=[];markers().hidden=true;map=null;
  }
  function begin(level){
    close();map=level;serial=0;setCount(allies.length);
    blue.resetNamePool();
    Object.assign(blue,{spawnPoints:map.spawns.player,navigation:map.navigation,
      loadoutPicker:red.loadoutPicker,onFootstep:red.onFootstep,onReloadContact:red.onReloadContact});
    markers().hidden=false;
    pins=allies.map(()=>{
      const el=markers().appendChild(document.createElement('span'));
      el.className='partner';el.hidden=true;return el;
    });
  }
  function assign(a,slot,friendly=false){
    const s=friendly?1:-1;
    const lane=[0,-21,21,0,21,-21,0,0][(slot+a.roster.deaths)%8];
    const side=Math.sign(lane)||((serial++)%2?1:-1);
    const path=[[-33,side*8],[-14,lane],[0,lane],[14,lane],[32,side*8],[36,-side*7],[14,0]];
    a.objective={friendly,slot,seen:0,target:null,way:0,
      path:path.map(([x,z])=>new Vector3(x*s,(!x&&!z)?1.8:0,z))};
    a.group.rotation.y=s*Math.PI/2;a.rig.setFriendly(friendly);
  }
  function refill(){
    if(!map)return;
    const available=allies.filter(e=>!e.enemy);
    const before=blue.enemies.length;
    if(!available.length)return;
    blue.spawnGroup(available.length,map.bounds,player,map.colliders);
    for(const [i,a] of blue.enemies.slice(before).entries()){
      const entry=available[i];entry.enemy=a;a.roster=entry;a.name=entry.name;
      assign(a,allies.indexOf(entry),true);
    }
  }
  function choose(a,foes){
    const p=at(a);
    let best=a.fireRange,target=null;
    for(const b of foes){
      if(b.dead)continue;
      const q=at(b),dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
      if(d>best||d>5&&Math.sin(a.group.rotation.y)*dx+Math.cos(a.group.rotation.y)*dz<-.24*d)continue;
      const h=p.y+1.52,k=q.y+(b.crouching?1.1:1.49);
      if(!clear(eye.set(p.x,h,p.z),aim.set(q.x,k,q.z))||smoke(p.x,h,p.z,q.x,k,q.z))continue;
      best=d;target=b;
    }
    return target;
  }
  function tick(dt,dead){
    if(!red.frozen){
      const team=blue.enemies.filter(a=>!a.dead);
      const peers=[...team,...red.enemies.filter(a=>!a.dead)];
      if(!dead)team.push(player);
      const actors=dead?peers:[...peers,player];
      const nav=map.navigation;
      // Alternate teams so the first shot is not always evaluated on one side.
      reverse=!reverse;if(reverse)peers.reverse();
      for(const a of peers){
        if(a.dead)continue;
        const m=a.objective,p=at(a);
        m.seen-=dt;
        if(m.seen<=0||m.target?.dead||m.target===player&&dead){
          m.target=choose(a,m.friendly?red.enemies:team);m.seen=.135+.012*m.slot;
        }
        let goal=m.path[m.way];
        if(Math.hypot(goal.x-p.x,goal.z-p.z)<1.65){
          if(++m.way===m.path.length)m.way=4;
          goal=m.path[m.way];
        }
        const foe=m.target,q=foe?at(foe):goal;
        a.actorBodies=actors;a.colliders=map.colliders;a.bounds=map.bounds;a.navigation=nav;
        a.coverT=Math.max(0,a.coverT-dt);
        updateAwareness(a.awareness,dt,foe?q:null,null);
        nav.update(q);
        a.update(dt,{pos:q,eyeH:foe?.crouching?1.1:1.54},peers,true,!!foe,foe?null:goal);
        if(!a.airborne)p.y=nav.heightAt(p.x,p.z,p.y);
        // Player damage is handled by the normal trajectory and skill checks.
        if(foe!==player){
          if(foe&&a.wantShoot&&!foe.dead&&a.blindT<=0)fire(a,foe,actors);
          a.wantShoot=false;
        }
      }
    }
    for(const manager of [red,blue]){
      for(const a of manager.enemies)if(a.dead)manager.corpses.push(a);
      manager.enemies=manager.enemies.filter(a=>!a.dead);
      manager.corpses=manager.corpses.filter(a=>{
        a.updateCorpse(dt,manager.corpses.length);if(!a.corpseDone)return true;
        a.objective=null;a.roster=null;manager.release(a);return false;
      });
    }
  }
  function project(camera){
    let n=0;
    for(const a of blue.enemies){
      const p=at(a);
      if(a.dead||p.distanceToSquared(camera.position)>1600)continue;
      proj.copy(p);proj.y+=2.1;proj.project(camera);
      if(proj.z>1||proj.z<0||Math.abs(proj.x)>.98||Math.abs(proj.y)>.93)continue;
      const pin=pins[n++];pin.hidden=false;
      pin.style.left=(50+50*proj.x)+'%';pin.style.top=(50-50*proj.y)+'%';
      pin.textContent='▾ '+a.name;
    }
    while(n<pins.length)pins[n++].hidden=true;
  }
  const radar={friends:[],fallen:[]};
  function snapshot(){
    radar.friends.length=radar.fallen.length=0;
    for(const a of blue.enemies)if(!a.dead)radar.friends.push(at(a));
    for(const a of blue.corpses)radar.fallen.push(at(a));
    return radar;
  }
  return {allies,change,begin,assign,refill,tick,project,snapshot,close};
}
