import {quarterTactics} from './quarter_tactics.js';
import * as T from 'three';
import {updateAwareness} from './npc_tactics.js';

export const rules=Object.freeze({round:105,fuse:40,plant:3.2,defuse:5,win:4,swap:3});
const pi=Math.PI;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const at=a=>a.group?.position||a.pos;
const alive=a=>a.group?!a.dead:a.hp>0;
const id=s=>document.getElementById(s);

function chargeModel(){
  const root=new T.Group();
  function block(x,y,z,w,h,d,color){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.55,metalness:.32}));
    m.position.set(x,y,z);root.add(m);return m;
  }
  block(0,.088,0,.59,.176,.4,0x303635);
  for(const k of [-1,1]){
    block(k*.217,.107,0,.056,.209,.42,0xc89242);
    block(k*.093,.203,.025,.162,.065,.293,0x111c1b);
  }
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)block(.045+i*.045,.242,-.045+j*.048,.032,.019,.032,0xddd2b6);
  const light=block(-.096,.245,0,.123,.024,.085,0xff3712);
  light.material.emissive.setHex(0xff2605);
  const ring=new T.Mesh(new T.RingGeometry(.43,.466,48),new T.MeshBasicMaterial({color:0xff9738,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.025;root.add(ring);
  root.visible=false;
  return {root,light,ring};
}
function cue(sfx,freq,dur=.11,pos){
  const ctx=sfx.ctx;if(!ctx||sfx.muted||!sfx.enabled)return;
  const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;
  o.frequency.value=freq;g.gain.setValueAtTime(.001,t);
  g.gain.linearRampToValueAtTime(.095,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);sfx.out3d(g,pos?.x,pos?.y,pos?.z,.09);o.start();o.stop(t+dur);
}

export function demolition({scene,player,red,blue,sfx,clear,smoke,fire,blast,notify}){
  const device=chargeModel();scene.add(device.root);
  const hud=id('bombHud'),tip=id('bombAction'),markers=id('bombMarkers');
  const reserves=['隼','青禾','海风','零七'].map(name=>({name,kills:0,deaths:0}));
  const allies=reserves.slice();
  function setAllies(n){
    if(!Number.isInteger(n)||n<0||n>reserves.length)return;
    allies.splice(0,allies.length,...reserves.slice(0,n));
  }
  const fallen=new Set();
  const radar={round:0,friends:[],fallen:[],objective:null};
  function snapshot(){
    radar.round=round;
    radar.friends.length=0;
    for(const a of blue.enemies){
      if(a.dead)continue;
      const p=at(a);radar.friends.push({x:p.x,z:p.z,name:a.name});
    }
    const p=planted||loose||(attacking&&carrier&&alive(carrier)?at(carrier):null);
    radar.objective=phase==='end'||!p?null:{x:p.x,z:p.z,kind:planted?'planted':loose?'dropped':'carried',
      owner:planted||loose?null:carrier===player?'你':carrier.name,site:site?.id};
    return radar;
  }
  function rememberDeaths(){
    for(const a of blue.enemies)if(a.dead&&!fallen.has(a)){
      const {x,z}=at(a);fallen.add(a);radar.fallen.push({x,z,name:a.name});
    }
  }
  const pin=Array.from({length:7},()=>markers.appendChild(document.createElement('span')));
  let defense,paths,mid,tactics;
  let map,score=[0,0],round,attacking,phase,clock,elapsed,planted,carrier,loose,site,task,work,operator,
      route,reason,beep,watch,clockStep,all,team,attack,defend,blueLive,redLive;
  const eye=new T.Vector3(),aim=new T.Vector3(),proj=new T.Vector3();
  const result=()=>({score:[...score],round,attacking,phase,clock,elapsed,site:site?.id,reason,
    planted:planted?.toArray(),loose:loose?.toArray(),carrier:carrier===player?'player':carrier?.name,work,task,
    allies:allies.map(({name,kills,deaths})=>({name,kills,deaths})),blueLive,redLive});
  function clearSquads(){
    fallen.clear();radar.fallen.length=0;radar.friends.length=0;radar.objective=null;
    for(const manager of [red,blue]){
      for(const e of [...manager.enemies,...manager.corpses]){
        e.roster=null;e.objective=null;manager.release(e);
      }
      manager.enemies=[];manager.corpses=[];manager.resetNamePool();
    }
    device.root.visible=false;markers.hidden=true;hud.hidden=true;tip.hidden=true;
  }
  function begin(level){
    map=level;score=[0,0];round=0;elapsed=0;
    const nav=map.navigation;
    nav.update(map.sites[0]);
    // Project patrol anchors onto the connected walking layer, not roofs.
    const anchor=(x,z,y=0)=>{
      let nearest=Infinity,result;
      for(let i=0;i<nav.points.length;i++)if(nav.distance[i]>=0){
        const p=nav.points[i],d=(p.x-x)**2+(p.z-z)**2+2*(p.y-y)**2;
        if(d<nearest){nearest=d;result=p}
      }
      return result;
    };
    defense=map.sites.map(s=>[[-5,3],[6,-4],[1,6],[-6,-2],[6,4]].map(([dx,dz])=>anchor(s.x+dx,s.z+dz,s.y)));
    tactics=quarterTactics(map,defense,anchor,clear);
    paths=map.sites.map(s=>[anchor(s.x*.7,22,5),anchor(s.x,3,4),anchor(s.x,-22,s.y)]);
    mid=[anchor(0,15,3),anchor(0,4),anchor(5,-13),anchor(6,-25)];
    for(const a of allies){a.kills=0;a.deaths=0}
  }
  function deploy(roster){
    clearSquads();round++;attacking=round<=rules.swap;phase='live';clock=rules.round;
    clockStep=0;watch=0;task='';reason='';work=0;beep=0;
    operator=loose=planted=site=null;
    const ours=attacking?map.south:map.north,theirs=attacking?map.north:map.south;
    const yaw=map.headings?.[attacking?0:1][0]??(attacking?0:Math.PI);
    map.spawns={player:[ours[0]],enemy:theirs};map.spawnYaws={player:[yaw]};
    player.pos.fromArray(ours[0]);player.groundY=player.pos.y;player.yaw=yaw;
    for(const manager of [blue,red]){
      const friendly=manager===blue,slots=friendly?allies:roster;
      manager.loadoutPicker=red.loadoutPicker;manager.onFootstep=red.onFootstep;
      manager.onReloadContact=red.onReloadContact;
      manager.navigation=map.navigation;manager._colliders=map.colliders;manager._bounds=map.bounds;
      for(let i=0;i<slots.length;i++){
        const [x,y,z]=friendly?ours[i+1]:theirs[i],a=manager.acquire(x,z);
        a.group.position.y=y;a.eyeline.y=y+1.68;
        a.rig.setFriendly(friendly);
        a.name=slots[i].name;a.roster=slots[i];slots[i].enemy=a;
        a.group.rotation.y=map.headings?map.headings[friendly===attacking?0:1][friendly?i+1:i]+pi:
          friendly===attacking?Math.PI:0;
        a.objective={friendly,slot:friendly?i+1:i,target:null,way:0,seen:0};
        tactics.assign(a,round);
        manager.enemies.push(a);
      }
    }
    team=[player,...blue.enemies];all=[...red.enemies,...blue.enemies];
    attack=attacking?team:[...red.enemies];defend=attacking?[...red.enemies]:team;
    carrier=attack[0];route=Math.random()<.5?0:1;
    blueLive=team.length;redLive=red.enemies.length;
    markers.hidden=hud.hidden=false;
    if(round===4)notify('攻守互换',attacking?'进攻方':'防守方',1250);
    draw();
  }
  function finish(wonByAttack,why){
    if(phase==='end')return;
    const win=attacking===wonByAttack;
    score[win?0:1]++;phase='end';reason=why;clock=3.4;
    operator=null;work=0;task='';tip.hidden=true;device.root.visible=false;
    notify(win?'回合胜利':'回合落败',why+'　·　'+score.join(' : '),2950);
    cue(sfx,win?740:196,.65);
  }
  function reachable(a,p,r){
    const q=at(a);
    if(distance(q,p)>r||Math.abs(q.y-p.y)>.58)return false;
    return clear(eye.set(q.x,q.y+1.08,q.z),aim.set(p.x,p.y+.16,p.z));
  }
  function ground(p){
    const nav=map.navigation;
    // A dropped objective must be reachable even after a rooftop death.
    const i=nav.nearest(p.x,p.z,p.y),v=nav.point(i)||p;
    // Crates and isolated parapets must not strand the objective.
    nav.update(map.sites[0]);
    if(i<0||nav.distance[i]<0){
      let best=Infinity,groundPoint=null;
      for(let j=0;j<nav.points.length;j++)if(nav.distance[j]>=0){
        const q=nav.point(j),d=distance(p,q);
        if(d<best){best=d;groundPoint=q}
      }
      if(groundPoint)return new T.Vector3(groundPoint.x,groundPoint.y+.012,groundPoint.z);
    }
    return new T.Vector3(v.x,v.y+.012,v.z);
  }
  function objective(dt,use){
    if(carrier&&!alive(carrier)){
      loose=ground(at(carrier));carrier=null;
      if(attacking)notify('装置掉落','靠近装置自动拾取',1250);
    }
    if(loose){
      const pickup=attack.find(a=>alive(a)&&reachable(a,loose,1.25));
      if(pickup){carrier=pickup;loose=null;cue(sfx,570)}
    }
    const inside=carrier&&!carrier.airborne&&map.sites.find(s=>map.inside(at(carrier),s));
    let actor=null;
    if(planted){
      const canDisarm=a=>alive(a)&&(a!==player||use)&&reachable(a,planted,1.68)&&
        (a===player||!a.objective.target||clock<8);
      actor=operator&&canDisarm(operator)?operator:defend.find(canDisarm);
    }else if(inside&&(carrier===player?use:!carrier.objective.target||clock<7))actor=carrier;
    if(actor!==operator){operator=actor;work=0;clockStep=0}
    task=actor?(planted?'拆除':'安装'):'';
    if(actor){
      work+=dt;
      if(work>=clockStep){
        const p=at(actor);
        // Keep the fuse's distinct warning and cadence. A key or the latch
        // now comes from the hands at the device, with the local room return.
        sfx.propContact(planted?'ui_switch':'ui_click',p.x,p.y+.34,p.z,.72);
        cue(sfx,planted?500:790,.07,p);
        clockStep+=.54;
      }
      if(work>=(planted?rules.defuse:rules.plant)){
        if(planted){finish(false,'装置已拆除');return}
        planted=at(actor).clone();site=inside;carrier=operator=null;task='';work=0;
        phase='armed';clock=rules.fuse;beep=0;
        // The score strip and radar both show the installed device.
      }
    }
    const pos=planted||loose;device.root.visible=!!pos;
    if(pos){
      device.root.position.copy(pos);
      device.ring.material.color.set(planted?0xff381d:0xffbb3b);
    }
    if(planted){
      beep-=dt;
      if(beep<=0){cue(sfx,clock<8?1510:1130,.11,planted);beep=Math.max(.16,clock/36)}
      device.light.material.emissiveIntensity=beep<.1?6:.4;
    }
    const prompt=alive(player)&&(carrier===player&&inside?'安装':!attacking&&planted&&reachable(player,planted,1.68)?'拆除':'');
    tip.hidden=!prompt;
    if(prompt){
      id('bombPrompt').textContent=operator&&operator!==player?'队友正在拆除':(document.documentElement.classList.contains('is-touch')?'长按手形键　':'长按 E　')+prompt+'装置';
      id('bombProgress').style.width=(operator?Math.min(100,work/(planted?rules.defuse:rules.plant)*100):0)+'%';
    }
  }
  function targetFor(a,foes){
    const p=at(a);let best=Infinity,choice=null;
    for(const b of foes){
      if(!alive(b))continue;
      const q=at(b),d=distance(p,q);
      if(d>best||d>a.fireRange||d>5&&(Math.sin(a.group.rotation.y)*(q.x-p.x)+Math.cos(a.group.rotation.y)*(q.z-p.z))/d<-.24)continue;
      const h=p.y+(a.crouching?1.1:1.52),k=q.y+(b.crouching?1.1:1.49);
      if(!clear(eye.set(p.x,h,p.z),aim.set(q.x,k,q.z))||smoke(p.x,h,p.z,q.x,k,q.z))continue;
      best=d;choice=b;
    }
    return choice;
  }
  // Compare walking distances on stacked floors. The nearest visible icon
  // can be on the other side of a wall, or directly above a tunnel.
  let runner=null;
  function assignRunner(){
    const goal=planted||loose;
    runner=null;
    if(!goal)return;
    const nav=map.navigation;
    nav.update(goal);
    let best=Infinity;
    for(const b of planted?defend:attack){
      if(b===player||!alive(b))continue;
      const p=at(b),steps=nav.distance[nav.nearest(p.x,p.z,p.y)];
      const cost=(steps>=0?steps*nav.step:200)+distance(p,goal)*.15;
      if(cost<best){runner=b;best=cost}
    }
  }
  function goalFor(a){
    const meta=a.objective,i=meta.slot,p=at(a),side=meta.friendly===attacking;
    if(operator===a)return p;
    const active=site?map.sites.indexOf(site):route;
    if(planted){
      if(!side&&a===runner)return planted;
      return defense[active][i];
    }
    if(!side)return defense[i%2][i];
    if(loose&&a===runner)return loose;
    if(carrier===player&&player.pos.z<14&&Math.abs(player.pos.x)>10)route=distance(player.pos,map.sites[0])<distance(player.pos,map.sites[1])?0:1;
    if(a===carrier)return map.sites[route];
    if(i===2&&meta.way<mid.length){
      if(distance(p,mid[meta.way])<1.8)meta.way++;
      if(meta.way<mid.length)return mid[meta.way];
    }
    const lane=i===4?1-route:route;
    const waypoints=paths[lane];
    if(meta.way<waypoints.length&&distance(p,waypoints[meta.way])<2)meta.way++;
    return waypoints[meta.way]||defense[lane][i];
  }
  function simulate(dt){
    assignRunner();
    // Process each loss once, before the corpse is released back to the pool.
    if(!planted && clock>10){
      for(const b of all)if(b.dead&&!b.objective.reported){
        b.objective.reported=true;
        tactics.casualty(at(b),b.objective.friendly,all,carrier,runner,operator);
      }
      if(!alive(player)&&!fallen.has(player)){
        fallen.add(player);
        tactics.casualty(at(player),true,all,carrier,runner,operator);
      }
    }
    const actors=all.filter(alive);
    if(alive(player))actors.push(player);
    const peers=actors.filter(a=>a!==player);
    for(const a of all){
      if(a.dead)continue;
      const meta=a.objective;
      const foes=meta.friendly?red.enemies:team;
      if(a.blindT>0){meta.target=null;meta.seen=0}
      else if(meta.seen<=0||meta.target&&!alive(meta.target)){
        meta.target=targetFor(a,foes);meta.seen=.12+meta.slot*.016;
      }
      meta.seen-=dt;
      const foe=meta.target;
      const goal=goalFor(a);
      a.actorBodies=actors;a.colliders=map.colliders;a.bounds=map.bounds;a.navigation=map.navigation;
      a.coverT=Math.max(0,a.coverT-dt);
      updateAwareness(a.awareness,dt,foe?at(foe):null,null);
      const inCombat=foe&&operator!==a;
      const urgent=clock<8&&(a===carrier||!!planted&&goal===planted);
      const priority=operator===a||a===runner||a===carrier||clock<9;
      const plan=tactics.decide(a,dt,goal,foe?at(foe):null,all,meta.friendly===attacking,priority,!!planted);
      const crossing=meta.crossing;
      const move=!crossing&&inCombat&&!urgent&&(priority||planted)?null:plan;
      if(!crossing&&move!==at(a))map.navigation.update(move||at(foe));
      a.update(dt,{pos:foe?at(foe):move||goal,eyeH:foe?.crouching?1.1:1.54},peers,true,!!inCombat,move);
      if(!a.airborne&&!crossing)at(a).y=map.navigation.heightAt(at(a).x,at(a).z,at(a).y);
      if(operator===a||crossing&&crossing.stage!=='watch')a.wantShoot=false;
      if(!foe&&!a.airborne&&move&&distance(at(a),move)<1&&operator!==a&&
          (!crossing||crossing.stage==='watch')){
        const point=meta.help?.incident||meta.search;
        const angle=point?Math.atan2(point.x-at(a).x,point.z-at(a).z):
          (meta.friendly===attacking?pi:0)+Math.sin(elapsed*.66+meta.slot)*1.18;
        a.group.rotation.y+=Math.atan2(Math.sin(angle-a.group.rotation.y),Math.cos(angle-a.group.rotation.y))*Math.min(1,dt*3);
      }
      if(foe&&a.wantShoot&&alive(foe))fire(a,foe,actors);
    }
    rememberDeaths();
    for(const manager of [red,blue]){
      for(const a of manager.enemies)if(a.dead)manager.corpses.push(a);
      manager.enemies=manager.enemies.filter(alive);
      manager.corpses=manager.corpses.filter(a=>{
        a.updateCorpse(dt,manager.corpses.length);if(!a.corpseDone)return true;
        manager.release(a);return false;
      });
    }
  }
  function tick(dt,use,frozen){
    elapsed+=dt;rememberDeaths();
    if(phase==='end'){
      clock-=dt;
      if(clock<=0)return score[0]===rules.win?'win':score[1]===rules.win?'lose':'next';
      return 'wait';
    }
    clock-=dt;
    blueLive=team.filter(alive).length;redLive=all.filter(a=>alive(a)&&!a.objective.friendly).length;
    const attackingAlive=attacking?blueLive:redLive,defendingAlive=attacking?redLive:blueLive;
    if(planted&&clock<=0){blast(planted);finish(true,'装置引爆')}
    else if(!defendingAlive)finish(true,'防守方全灭');
    else if(!planted&&!attackingAlive)finish(false,'进攻方全灭');
    else if(!planted&&clock<=0)finish(false,'守住两处目标');
    else objective(dt,use);
    if(phase!=='end'&&!frozen)simulate(dt);
    draw();
    return phase==='end'?'wait':'play';
  }
  function draw(){
    const summary=phase==='end'?reason:site?site.id+' 区已安装':carrier===player?'携带装置':
      attacking?(loose?'取回装置':'掩护持包队友'):'守卫目标区';
    const label='第 '+round+' 回合　'+(attacking?'进攻':'防守')+'　 ·　 '+blueLive+'  对  '+redLive+'　 /　 '+summary;
    if(hud.textContent!==label)hud.textContent=label;
    hud.classList.toggle('armed',!!planted);
  }
  function project(camera){
    const observer=alive(player)?player.pos:camera.position;
    let n=0;
    function mark(p,text,friendly=false){
      proj.set(p.x,p.y+(friendly?2.16:1.23),p.z).project(camera);
      if(proj.z>1||proj.z<0||Math.abs(proj.x)>.98||Math.abs(proj.y)>.93)return;
      if(friendly){
        if(distance(observer,p)>40)return;
        for(let i=0;i<n;i++)if(Math.abs(pin[i].px-proj.x)<.10&&Math.abs(pin[i].py-proj.y)<.065)return;
      }
      const node=pin[n++];node.hidden=false;node.px=proj.x;node.py=proj.y;
      node.style.left=(50+50*proj.x)+'%';node.style.top=(50-50*proj.y)+'%';
      node.className=friendly?'partner':'';node.textContent=text;
    }
    if(phase!=='end'){
      if(loose&&attacking)mark(loose,'◆  装置');
      for(const a of blue.enemies)if(!a.dead&&distance(observer,at(a))>.45)mark(at(a),a===carrier?'◆ '+a.name:'▾ '+a.name,true);
    }
    while(n<pin.length)pin[n++].hidden=true;
  }
  function observedActor(){
    const list=blue.enemies.filter(alive);
    return list.length?list[watch%list.length]:null;
  }
  function spectate(camera){
    const a=observedActor();
    if(!a){
      id('spectator').textContent=phase==='end'?reason:planted?'装置已启动　·　等待拆除或引爆':'等待回合结束';
      return;
    }
    const p=at(a),dir=a.group.rotation.y;
    camera.position.set(p.x,p.y+1.96,p.z);
    camera.rotation.set(-.12,dir+pi,0,'YXZ');
    id('spectator').textContent='正在观战　'+a.name+(blueLive>1?'　·　空格切换':'');
    return a.group;
  }
  return {begin,deploy,tick,project,spectate,snapshot,setAllies,clear:clearSquads,result,allies,observer:()=>observedActor()?.group,cycle(){watch++},
    get using(){return operator===player},get ended(){return phase==='end'},
    get time(){return clock},get attacking(){return attacking},get score(){return score}};
}
