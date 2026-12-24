import {signature,awardSignature,clearSignatures} from './ultimate.js';
import {isZeus,isForged} from './editions/catalog.js';
import {hangar} from './vault_stage.js';
import {score,settle} from './vault_audio.js';
import * as T from 'three';
import {createOriginalView} from './original_armory.js';
import {makeFinish} from './editions/atelier.js';
import {publicEditions} from './editions/public.js?v=atelier-1';
import {evolutionRig,theme,hue,evolutionMotion} from './evolution.js';
import {cue,bursts} from './evolution_effects.js';
import {weapons,ids,grades,colors,title,stats,packFor,stages,collection as cards,catalog,form,maxLook,combat,goal,welcomeDraws} from './progression.js';

const el=id=>document.getElementById(id);
// Browser preferences, independent of weapon progression and save imports.
export function createKillFeedback(storage,onDisable){
  const key='undertow.kill-feedback.v1';
  const settings={visuals:true,audio:true};
  try{
    const saved=JSON.parse(storage?.getItem(key)??'null');
    for(const name of Object.keys(settings))if(typeof saved?.[name]==='boolean')settings[name]=saved[name];
  }catch{}
  function sync(){
    for(const button of document.querySelectorAll('[data-kill-feedback]')){
      const enabled=settings[button.dataset.killFeedback];
      button.setAttribute('aria-pressed',String(enabled));
      button.querySelector('strong').textContent=enabled?'开启':'关闭';
    }
  }
  return {
    get visuals(){return settings.visuals},
    get audio(){return settings.audio},
    mount(container){
      container.innerHTML=`<div class="kill-options" role="group" aria-label="击杀反馈">
        <button type="button" data-kill-feedback="visuals" aria-label="击杀特效"><span>击杀特效</span><strong></strong></button>
        <button type="button" data-kill-feedback="audio" aria-label="击杀音效"><span>击杀音效</span><strong></strong></button>
      </div><p class="kill-hint">特效包括武器演出和勋章，音效包括确认音和连杀提示音。关闭后仍显示击杀记录。</p>`;
      sync();
      container.onclick=e=>{
        const button=e.target.closest('[data-kill-feedback]');
        if(!button)return;
        const name=button.dataset.killFeedback;
        settings[name]=!settings[name];
        sync();
        if(!settings[name])onDisable(name);
        try{storage?.setItem(key,JSON.stringify(settings))}catch{}
      };
    }
  };
}


const models=new Map();
export function displayModel(id,skin,lv){
  const key=[id,skin,lv].join('-');
  if(!models.has(key)){
    const v=createOriginalView(id);
    if(lv>=5&&lv!==8)for(const m of v.parts)m.material=makeFinish(id,skin,m.material,null,lv);
    evolutionRig(v)?.(skin,lv,1.4,0,1);
    v.body.rotation.set(0,0,0);v.body.position.set(0,0,0);
    const centered=new T.Group();centered.add(v.body);
    v.body.position.sub(new T.Box3().setFromObject(centered).getCenter(new T.Vector3()));
    centered.userData.evolution=key;models.set(key,centered);
  }
  return models.get(key);
}
let timer;
export function notifyProgress(event,progress,stage,sfx){
  const {id,core,c}=event,wake=stage&&event.changed;
  if(!core&&!wake&&progress.saved)return;
  const node=el('forgeToast');
  node.style.setProperty('--tier',colors[c?.tier-1]||colors[0]);
  node.innerHTML=core?'<small>'+weapons[id].name+' · '+c.name+'</small><b>觉醒核心 +1</b>':
    wake?'<small>连杀阶段 0'+stage+'</small><b>'+stages[stage]+'</b>':'';
  if(!progress.saved)node.innerHTML+='<span>未能写入本机，请在军械库导出存档</span>';
  node.hidden=false;node.getAnimations().forEach(a=>{a.cancel();a.play()});
  clearTimeout(timer);timer=setTimeout(()=>node.hidden=true,2550);
  if(sfx)cue(sfx,'imperial',core?'upgrade':'wake');
}

export function showRewards(rows,sfx){
  const box=el('forgeRewards');
  box.hidden=!rows.length;
  if(!rows.length)return;
  box.innerHTML='<header>本局军械币 <strong>＋'+rows.cash+'</strong></header>'+
    '<p>完赛 +300　击杀与连杀 +'+rows.combat+(rows.win?'　胜利 +200':'')+(rows.mvp?'　MVP +200':'')+'</p>'+
    rows.map(r=>'<div><b>'+weapons[r.id].name+'</b><strong>熟练度 +'+r.earned+'</strong></div>').join('');
  cue(sfx,'imperial','upgrade');
}

const sizes={ak:.9,cfv_m4a1:.835,barrett:1.39,cfv_deagle:.267,knife:.53};
const labels=['开火','换弹','出枪','击杀','觉醒'];
// A small HDR light tent for the rotating model only. Three filters the
// reflection once, so the view does not need a per-frame environment pass.
function studioReflection(){
  const w=256,h=128,data=new Uint16Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h;
    const softbox=(a,b,c,d)=>Math.exp(-(((u-a)/c)**8+((v-b)/d)**8));
    const rim=softbox(.27,.64,.045,.29)*3.6+softbox(.73,.66,.044,.29)*3.4;
    const top=softbox(.5,.78,.49,.064)*2.9;
    const bounce=softbox(.5,.39,.44,.061)*.81;
    const sky=.054+.16*v;
    const i=4*(y*w+x);
    data[i]=T.DataUtils.toHalfFloat(sky+rim*.89+top+bounce);
    data[i+1]=T.DataUtils.toHalfFloat(sky+rim*.96+top+bounce*.94);
    data[i+2]=T.DataUtils.toHalfFloat(sky+rim+top*.96+bounce*.85);
    data[i+3]=T.DataUtils.toHalfFloat(1);
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.EquirectangularReflectionMapping;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}
function studio(canvas,sfx,tent,feedback){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
  const fxScene=new T.Scene(),fxCamera=new T.PerspectiveCamera(32,1,.01,40);
  const sparks=bursts(fxScene),effects=publicEditions(fxScene,sfx,null,feedback),pivot=new T.Group(),views=new Map();

  scene.add(pivot,new T.HemisphereLight(0xf3f8ff,0xb5a794,1.92));
  for(const [x,y,z,power,color] of [[4,3,-2,3.2,0xfff6de],[-3,1,3,4.8,0x89cfff],[1,-2,2,1.2,0xacc6ff]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  const sweep=new T.PointLight(0xffffff,0,3),edge=new T.DirectionalLight(0xffffff,0);
  edge.position.set(-2,1,-2);scene.add(sweep,edge);
  camera.position.set(4,.25,0);camera.lookAt(0,0,0);fxCamera.position.z=4;
  const flash=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffda92}));
  let v,id,skin,lv,intensity,angle=.17,tilt=.08,zoom=1,drag,raf=0,action='',start=0,wake=false;
  let lift=0,speedBonus=0;
  // Separate the two fans of feathers and show the face of the eagle.
  // Preserve an intentional user orbit when comparing finishes.
  let orbited=false;
  const eagle=(gun,finish,rank)=>gun==='cfv_m4a1'&&isZeus(gun,finish,rank);
  function home(){
    const crown=eagle(id,skin,lv);
    angle=crown?.52:lv===8?.285:.17;tilt=crown?.218:lv===8?.19:.08;zoom=isForged(id,skin,lv)?1.17:1;orbited=false;
  }
  let previewing=false;
  function endPreview(){
    if(!previewing)return;
    previewing=false;
    for(const lane of ['reload','bolt','deploy','brass','inspection'])sfx.cancelScheduled(lane);
    clearSignatures(sfx);
  }
  const now=()=>performance.now()/1000;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,angle,tilt]};
  canvas.onpointermove=e=>{if(drag){orbited=true;angle=drag[2]+(e.clientX-drag[0])*.008;tilt=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.008,-1.38,1.38)}};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onwheel=e=>{e.preventDefault();orbited=true;zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0012),.63,2.6)};
  function frame(){
    const t=now(),age=t-start,ratio=Math.min(devicePixelRatio,1.6);
    const w=Math.max(2,Math.round(canvas.clientWidth*ratio)),h=Math.max(2,Math.round(canvas.clientHeight*ratio));
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const aspect=w/h,len=sizes[id],scale=len*Math.max(.62,(id==='cfv_deagle'?.478:id==='knife'?.54:.245)*aspect)/zoom;
    camera.left=-scale;camera.right=scale;camera.top=scale/aspect;camera.bottom=-camera.top;camera.updateProjectionMatrix();
    const speed=action==='reload'?1+speedBonus/100:1;
    const clip=action&&action!=='inspect'&&age*speed<v.duration(action)?action:'idle_0';
    v.sample(clip,clip==='idle_0'?0:age*speed,{span:v.duration(clip)/speed});
    v.body.position.set(0,0,0);v.body.rotation.set(0,0,0);
    evolutionMotion(v,skin,lv);
    const progress=age*speed/v.duration(clip);
    const reload=clip==='reload'?Math.sin(Math.PI*progress):0;
    const draw=clip==='select'?Math.pow(1-progress,2):0;
    const shot=clip==='fire'?Math.exp(-age*18):0;
    pivot.rotation.set(0,angle+draw*1.15,tilt+.21*reload+.045*shot+.026*Math.sin(t*1.3),'ZYX');
    if(lift){
      const dt=t-lift,turn=1-T.MathUtils.smoothstep(dt,0,1.15);
      pivot.rotation.y+=1.25*turn+.115*Math.sin(dt*1.8);
      pivot.rotation.x=.52*turn-.135;
      pivot.position.y=len*.012*Math.sin(dt*2);
      sweep.position.set(len*.27,len*.25,len*(1.16*T.MathUtils.smoothstep(dt,.32,1.84)-.58));
      sweep.intensity=len*len*(.16+1.15*Math.sin(Math.PI*T.MathUtils.smoothstep(dt,.27,1.92)));
    }
    v.root.position.set(0,-len*.042+len*.08*reload,v.anchors.muzzle.position.z*-1-len*.5+shot*len*.032);
    if(id==='knife')v.root.position.set(0,-.136,0);
    flash.visible=shot>.32;flash.scale.set(.02*len,.03*len,.09*len).multiplyScalar(shot);
    if(id==='cfv_m4a1'||lv===8){
      const inspect=action==='inspect'?Math.min(1,age/1.68):0;
      const smooth=T.MathUtils.smoothstep;
      v.zeusDisplay=smooth(inspect,.09,.34)*(1-smooth(inspect,.64,.90));
      v.zeusShade=wake?1:0;
      if(inspect){
        pivot.rotation.y+=.78*v.zeusDisplay;
        pivot.rotation.z-=.18*v.zeusDisplay;
      }
    }
    effects.pose(id,skin,t,camera,0,lv,wake?4:0,intensity);
    renderer.autoClear=true;renderer.render(scene,camera);
    // Keep the entire spread in frame, including the tips on a narrow canvas.
    const formId=signature(id,skin,lv)?.id;
    const wide=formId===1||formId===2||formId===3||formId===7||formId===8;
    fxCamera.position.z=wide?Math.max(8.1,12.1/aspect):lv===8?8.25:4;
    fxCamera.aspect=aspect;fxCamera.updateProjectionMatrix();
    effects.update(t,fxCamera);sparks.update(t);
    renderer.clearDepth();renderer.autoClear=false;renderer.render(fxScene,fxCamera);
    raf=requestAnimationFrame(frame);
  }
  return {
    show(next,path,rank,amount,lightColor=null,bonus=next==='knife'?0:stats(next,rank).handling){
      endPreview();
      lift=lightColor?now():0;speedBonus=bonus;
      edge.intensity=lightColor?2.8:0;edge.color.set(lightColor||0xffffff);
      sweep.intensity=0;pivot.position.y=0;
      const reframe=id!==next||(!orbited&&isForged(id,skin,lv)!==isForged(next,path,rank));
      id=next;skin=path;lv=rank;intensity=amount;
      if(reframe)home();
      const showing=canvas.closest('[data-page="reveal"]');
      scene.environment=lv>=2||showing||id!=='ak'?tent:null;
      renderer.toneMapping=lv>=2?T.ACESFilmicToneMapping:T.NoToneMapping;
      renderer.toneMappingExposure=showing?.91:1.08;
      action='';wake=false;effects.clear();pivot.clear();
      if(!views.has(id)){
        const item=createOriginalView(id);effects.bind(id,item);views.set(id,item);
      }
      v=views.get(id);pivot.add(v.root);v.anchors.muzzle.add(flash);
      flash.material.color.setHex(hue(id,skin,lv)||0xffbb66);
      if(!raf)frame();
    },
    play(index){
      endPreview();previewing=true;
      sfx.ensure();start=now();action=['fire','reload','select'][index]||'';
      const type=id==='barrett'?'sniper':id==='cfv_deagle'?'pistol':id==='knife'?'melee':'rifle';
      if(index===0){
        sfx.shoot(type,id,skin,lv);
        if(id==='barrett')sfx.bolt(id);
        if(lv>=5&&lv!==8&&intensity&&!isZeus(id,skin,lv))cue(sfx,theme(id,skin),'shot');
      }
      if(index===1)sfx.reload({id,forged:isForged(id,skin,lv),dur:v.duration('reload')/(1+speedBonus/100)});
      if(index===2)sfx.deploy(type,{
        weaponId:id,forged:isForged(id,skin,lv),selectDur:v.duration('select'),drawTheme:lv>=5&&intensity?theme(id,skin):undefined
      });
      if(index===3){
        if(feedback.audio){
          sfx.kill(true);
          awardSignature(sfx,signature(id,skin,lv),true,false);
        }
        const at=new T.Vector3(0,-1.6,0);
        if(lv<5){if(feedback.visuals)sparks.play(id,skin,at,start,6,0,intensity,true);}
        else effects.award(id,skin,at,start,true,lv,wake?4:0,intensity);
      }
      if(index===4){
        wake=!wake;
        if(isForged(id,skin,lv))el('vaHangar').dataset.eclipse=String(wake);
        if(lv===8)sfx.dragonClasp('inspection',0,.83,.62);else cue(sfx,theme(id,skin),'wake');
      }
      if(index===5&&isForged(id,skin,lv)){
        action='inspect';
        if(intensity)lv===8?sfx.dragonInspection():sfx.eagleInspection();
      }
      return wake;
    },
    clearAwards(){effects.clearVisuals();sparks.clear()},
    stop(){endPreview();cancelAnimationFrame(raf);raf=0;effects.clear();sparks.clear();drag=null},
    reset:home
  };
}

const pools={standard:['标准军械','全系列随机掉落','#ffb350'],focus:['定向军械','指定枪系概率 70%','#6fe7ec'],myth:['神话军械','史诗起步 · 神话 10%','#ff526c']};
const glyphs={
  standard:'M3 8L16 2L29 8L16 14Z M3 8V23L16 30L29 23V8 M16 14V30 M10 5L23 11V17',
  focus:'M2 16H10M22 16H30M16 2V10M16 22V30 M16 5A11 11 0 1 0 16.01 5 M16 14V18',
  myth:'M2 7L10 13L16 3L22 13L30 7L25 22L16 29L7 22Z M7 22L16 17L25 22 M16 17V29',
  coin:'M16 2L28 9V23L16 30L4 23V9Z M11 11V19L16 22L21 19V11',
  ticket:'M3 6H29V12Q22 16 29 20V26H3V20Q10 16 3 12Z M19 9V14 M19 18V23',
  core:'M16 2L28 15L16 30L4 15Z M4 15H28 M12 15L16 2L20 15L16 30Z'
};
const icon=k=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+glyphs[k]+'"/></svg>';
const weaponName=id=>id==='knife'?'巡卫战斧':weapons[id].name;
const label=c=>weaponName(c.id)+' · '+c.name;
const pad=n=>String(n).padStart(2,'0');
const scenes={
  solar:['sun','#ffb54f'],imperial:['sun','#ff9458'],eclipse:['sun','#c38aff'],
  thunder:['storm','#70d9ff'],aurora:['ice','#78ffe6']
};
function backdrop(c){
  const style=theme(c.id,c.skin),[plate,light]=scenes[style]||[];
  return {style,plate,light:light||colors[c.tier-1]};
}
const perks={ak:'狂暴　每三连杀触发 5 秒无限弹药',barrett:'天罚　第一处命中引发近距离冲击波',
  cfv_deagle:'审判　爆头击杀补满弹匣，强化下一发',
  imperial:'裁决　爆头击杀回复 8 发弹药',aurora:'冰魄　命中减速，击杀绽放冰晶',thunder:'雷霆　连续命中同一敌人两次触发电弧'};
const bonus=['弹匣 +5','换弹速度 +10% · 专属动作','弹匣再 +5 · 击杀特效','后坐力 −15%','巅峰觉醒 · F 键检视'];
export function installWorkshop({progress,sfx,feedback,refresh,equip,photo,packs,onAwaken}){
  const dialog=el('forge');
  dialog.innerHTML=`
    <header class="va-head"><h2 id="forgeTitle"><em></em>军械库</h2>
      <nav><button data-tab-v="home">军械补给</button><button data-tab-v="book">收藏与觉醒</button><button data-tab-v="history">抽取记录</button></nav>
      <div id="vaBank"></div><button id="vaSettings" aria-label="设置与存档">设置</button>
      <button id="fwClose" aria-label="返回大厅">×</button></header>
    <main id="vaMain"></main>
    <div id="vaScenery" aria-hidden="true"></div>
    <canvas id="vaHangar" aria-hidden="true"></canvas>
    <canvas id="fwCanvas" hidden aria-label="拖动旋转，滚轮缩放"></canvas>
    <div id="vaGlow"></div><div id="fwStatus" role="status"></div>
    <aside id="vaPanel" hidden></aside><input hidden type="file" id="fwFile" accept=".json">`;
  const main=el('vaMain'),panel=el('vaPanel'),canvas=el('fwCanvas'),tent=studioReflection();
  let tab='home',pool='standard',target='cfv_m4a1',group='ak',batch=[],index=0,count=1,previous='book';
  let viewer,stage,voice,selected,timer,final=false,highlights=[],replay=false;
  const state=()=>progress.vault;
  const owned=progress.owned,entry=progress.entry;
  const remaining=()=>80-state().pity[2];
  function status(s){
    clearTimeout(timer);const node=el('fwStatus');node.textContent=progress.saved?s:'本机存储不可用，请在设置中导出备份';
    node.hidden=false;timer=setTimeout(()=>node.hidden=true,2600);
  }
  function bank(){
    const d=state();
    el('vaBank').innerHTML=[['coin',d.coins,'军械币'],['ticket',d.tickets,'神话凭证'],['core',d.universal,'通用核心']].map(([k,n,name])=>
      '<span title="'+name+'">'+icon(k)+n.toLocaleString()+'<small>'+name+'</small></span>').join('');
  }
  function reset(page,tint='#ffbb64'){
    tab=page;dialog.dataset.page=page;delete dialog.dataset.forged;delete dialog.dataset.dragon;dialog.style.setProperty('--accent',tint);
    dialog.classList.remove('legend','rising','featured','encore');
    el('vaScenery').className='';dialog.dataset.fx=progress.fx;
    panel.hidden=true;canvas.hidden=true;
    viewer?.stop();stage?.stop();voice?.();
    el('fwStatus').hidden=true;bank();
    dialog.querySelectorAll('[data-tab-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tabV===page));
  }
  function cost(n){
    const p=progress.price(pool,n);
    return (p.free?'赠送 × '+p.free:'')+(p.coins?(p.free?' + ':'')+icon('coin')+p.coins:'')+(p.tickets?icon('ticket')+p.tickets:'');
  }
  function purchase(n,again=false){
    return '<button class="va-buy '+(n===10||again?'va-gold':'')+'" data-count="'+n+'" '+(progress.price(pool,n).ok?'':'disabled')+'><b>'+(again?'再抽':'抽取')+(n===10?'十次':'一次')+'</b><span>'+cost(n)+'</span></button>';
  }
  function home(){
    const [name,,tint]=pools[pool],d=state(),wish=catalog[d.wish];
    reset('home',tint);
    main.innerHTML=`<section class="va-hero"><small>UNDERTOW　 /　 SUPPLY 　${pad(Object.keys(pools).indexOf(pool)+1)}</small><h1>${name}<i></i></h1>
      <nav>${Object.entries(pools).map(([k,[n,h]])=>`<button data-pool="${k}" aria-pressed="${pool===k}">${icon(k)}<span>${n}<small>${h}</small></span></button>`).join('')}</nav>
      <button data-panel="rules" class="va-text">概率与规则　↗</button></section>
      ${pool==='focus'?'<div class="va-choose">'+ids.map(id=>'<button data-target="'+id+'" aria-pressed="'+(id===target)+'">'+weapons[id].name+'</button>').join('')+'</div>':''}
      <aside class="va-wish"><small>心愿武器　/　${d.owed?'下次神话必得':'神话定向'}</small>
        <button data-panel="wish">${icon('myth')}<b>${wish?label(wish):'选择神话心愿'}</b>　›</button>
        <p>${d.repeat?'下次神话优先未收藏武器':'每两次神话优先获得新武器'}</p></aside>
      <footer class="va-dock"><div class="va-pity">${pool==='myth'?`<small>神话凭证　/　${d.total%50} 份进度</small><h3>再抽 <b>${50-d.total%50}</b> 次常规池获 1 张凭证</h3>`:
      `<small>共享保底　/　史诗 ${10-d.pity[0]}　传说 ${30-d.pity[1]}</small><h3>至多 <b>${remaining()}</b> 次必得神话</h3>`}
      <i style="--fill:${pool==='myth'?2*(d.total%50):d.pity[2]*1.25}%"></i></div>
      <div class="va-pay"><small>${pool==='myth'?'仅消耗神话凭证 · 不影响常规保底':d.free?'首批补给　剩余 '+d.free+' 次免费抽取':'每 50 抽赠 1 张神话凭证　·　进度 '+d.total%50+' / 50'}</small>
        <div>${purchase(1)}${purchase(10)}</div></div></footer>`;
    stage??=hangar(el('vaHangar'),tent);stage.show({color:tint,pool,fx:progress.fx});
    if(!progress.saved)status('');
  }
  function pic(c,lv=c.tier){
    return '<img alt="" src="'+photo(c.id,c.skin,lv)+'">';
  }
  function card(c,i,result){
    const e=entry(c),stamp=result?result.isNew?'NEW':result.universal?'通用核心 +1':'核心 +1':e?(c.id==='knife'?'已获得':'★ '+e.star):'未收录';
    const lv=e?maxLook(c,e.star):c.tier;
    const forged=isForged(c.id,c.skin,lv);
    const {style,plate}=backdrop(c);
    return `<button data-style="${style}" data-grade="${c.tier}" class="va-card ${e?'':'va-locked'}" data-card="${c.key}" style="--t:${colors[c.tier-1]};--i:${Math.min(i,10)}">
      ${plate?'<i class="va-scene '+plate+' '+style+'"></i>':''}
      <div><small>${forged?'神铸':grades[c.tier-1]}</small><strong>${stamp}</strong></div>${pic(c,lv)}
      <em aria-hidden="true">${'<i></i>'.repeat(c.tier)}</em>
      <span>${weaponName(c.id)}</span><b>${c.id==='knife'?c.name:title(c.id,lv,c.skin)}</b></button>`;
  }
  function book(history=false){
    reset(history?'history':'book');
    const list=history?state().history.map(k=>catalog[k]):cards.filter(c=>c.id===group);
    const n=cards.filter(owned).length;
    main.innerHTML=`<div class="va-book"><header><h1>${history?'抽取记录':'收藏与觉醒'}</h1><span>${history?'最近 50 抽 · 最新在前':'已收录 '+n+' / '+cards.length+'　·　集齐枪系赠凭证、称号、徽记与手套'}</span></header>
      ${history?'':'<nav>'+[...ids,'knife'].map(id=>{
        const all=cards.filter(c=>c.id===id);
        return '<button data-gun="'+id+'" aria-pressed="'+(group===id)+'">'+weaponName(id)+'　'+all.filter(owned).length+' / '+all.length+'</button>';
      }).join('')+'</nav>'}
      ${!history&&state().collections.includes(group)?'<p class="va-title">已获收藏奖励　·　'+weapons[group].name+' 典藏大师　 /　专属手套与击杀徽记已启用</p>':''}<div class="va-grid">${list.map((c,i)=>card(c,i)).join('')||'<p>暂无抽取记录</p>'}</div></div>`;
  }
  function equipControls(c,ok,locked,destination){
    if(!ok)return '<button id="fwEquip" disabled>'+locked+'</button>';
    const {current,open}=packs();
    const suggested=destination??(c.id==='knife'||c.id==='cfv_deagle'?current:packFor(c.id,c.skin));
    const options=open.map((available,i)=>available?
      '<option value="'+i+'" '+(suggested===i?'selected':'')+'>背包 '+(i+1)+(current===i?' · 当前':'')+'</option>':'').join('');
    return '<div class="va-equip"><select id="fwPack" aria-label="装备到背包">'+options+'</select><button id="fwEquip">装备</button></div>';
  }
  function syncKillPreview(){
    const button=main.querySelector('#fwActions [data-action="3"]');
    if(!button||tab!=='inspect')return;
    const unlocked=previewLevel(selected)>=4||entry(selected)?.star>=3;
    button.disabled=!unlocked||(!feedback.audio&&(!feedback.visuals||!progress.fx));
  }
  // One card, three preview states. Only the selected look is equipped.
  const previewLevel=c=>final&&c.tier===6?(final===8?8:7):c.tier;
  function inspect(c,back){
    const destination=tab==='inspect'&&selected===c&&el('fwPack')?Number(el('fwPack').value):null;
    previous=back;selected=c;group=c.id;
    reset('inspect',colors[c.tier-1]);
    const e=entry(c);
    if(c.id==='knife'){
      main.innerHTML=`<section class="va-inspect"><button id="vaBack">‹　返回</button>
        <small>传说　 /　巡卫战斧</small><h1>${c.name}</h1><p>${e?'已收录':'未收录　/　外观预览'}</p>
        <small>拖动旋转　·　滚轮缩放</small></section>
        <section id="fwInfo"><small>近身武器</small><h2>战斧涂装</h2>
        <p>在军械补给中抽取。重复获得时转为 1 枚通用核心。</p>
        ${equipControls(c,e,'尚未获得')}</section><div id="fwActions"><button id="fwReset">重置视角</button></div>`;
      canvas.hidden=false;viewer??=studio(canvas,sfx,tent,feedback);viewer.reset();viewer.show(c.id,c.skin,5,progress.fx);
      return;
    }
    const lv=previewLevel(c),star=e?.star||0,a=combat(c,star),full=star===5;
    const forged=isForged(c.id,c.skin,lv),dragonCard=c.key==='ak.eclipse.6',canForge=dragonCard||isForged(c.id,c.skin,7)&&c.tier===6;
    if(forged){
      dialog.dataset.forged='true';
      const backdrop=el('vaHangar');
      backdrop.dataset.eclipse='false';
      stage??=hangar(backdrop,tent);stage.throne(progress.fx,lv===8);
      if(lv===8)dialog.dataset.dragon='true';
      dialog.style.setProperty('--accent','#ffe1a3');
    }
    const ok=e&&lv<=maxLook(c,star),max=c.tier===6,info=perks[c.id]||perks[c.skin];
    main.innerHTML=`<section class="va-inspect"><button id="vaBack">‹　返回</button><small>${forged?'神铸':grades[c.tier-1]}　 /　${weapons[c.id].name}</small>
      <h1>${title(c.id,lv,c.skin)}</h1><p>${e?'★'.repeat(star)+'☆'.repeat(5-star):'未收录　/　外观预览'}</p>
      ${max?`${dragonCard?'<button id="vaDragon">'+(lv===8?'查看霜牙':'神铸 · 烛龙')+'</button> ':''}<button id="vaForm">${final?'查看初始形态':dragonCard?'预览霜牙':canForge?'预览神铸形态':'预览终极形态'}　↻</button><h4>${lv===8?'狂暴　三连杀触发无限弹药':info}${lv===8?'<br>龙瞳　右键举镜<br>赤玉 / 熔金　随光影切换<br>连杀醒鳞　3 · 5 · 8 · 10':forged?'<br>雷眼　右键举镜<br>日冕 / 夜幕　随光影切换<br>连杀展翼　3 · 5 · 8 · 10':''}</h4>`:''}
      <small>拖动旋转　·　滚轮缩放</small></section>
      <section id="fwInfo"><small>AWAKENING　 /　${pad(star)}</small><h2>武器觉醒</h2>
      <div class="va-stats"><span>弹匣　<b>${a.mag}</b></span><span>换弹　<b>+${a.handling}%</b></span><span>后坐力　<b>−${a.recoil}%</b></span></div>
      ${bonus.map((s,i)=>'<div class="va-level '+(star>i?'done':'')+'">'+(star>i?'★':'☆')+'　'+s+'</div>').join('')}
      <p>${full?'已满星　重复获得转为通用核心':'实战核心进度　'+(e?.combat||0)+' / '+goal(star)}</p>
      <i style="--fill:${full?100:100*(e?.combat||0)/goal(star)}%"></i>
      <button id="vaAwake" ${!e||full||!(e.cores||state().universal)?'disabled':''}>${full?'觉醒完成':e?.cores?'觉醒　·　专属核心 × '+e.cores:'觉醒　·　通用核心 × '+state().universal}</button>
      ${equipControls(c,ok,e?(canForge?'五星解锁神铸形态':'五星解锁终极形态'):'尚未获得',destination)}
      </section><div id="fwActions">${(forged?[...labels,'检视']:labels).map((l,i)=>'<button data-action="'+i+'" '+(i===4&&(lv<7||!progress.fx)?'disabled':'')+'>'+l+'</button>').join('')}<button id="fwReset">重置视角</button></div>`;
    syncKillPreview();
    canvas.hidden=false;viewer??=studio(canvas,sfx,tent,feedback);viewer.reset();viewer.show(c.id,c.skin,lv,progress.fx,false,a.handling);
  }
  function report(arrival=false){
    reset('results',colors[Math.max(...batch.map(r=>r.c.tier))-1]);

    const fresh=batch.filter(r=>r.isNew).length,complete=batch.filter(r=>r.complete).length;
    main.innerHTML=`<section class="va-results"><header><h1>军械入库</h1><span>新增 ${pad(fresh)}　 /　 核心 ${pad(batch.length-fresh)}${complete?'　·　集齐枪系，凭证 +'+complete:''}</span></header>
      <div class="va-grid ${batch.length===1?'solo':''}">${batch.map((r,i)=>card(r.c,i,r)).join('')}</div>
      <footer><div><button data-tab-v="home">返回补给</button>
        ${motion()?'<button id="vaReplay">↻　回看亮点</button>':''}</div><span>常规池距神话保底　<b>${remaining()}</b> 次</span>${purchase(count,true)}</footer></section>`;
    if(arrival&&motion())voice=settle(sfx,batch);
    main.querySelector('footer [data-tab-v]').focus({preventScroll:true});
    if(!progress.saved)status('');
  }
  const motion=()=>progress.fx&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Highlight each distinct legendary/mythic drop once. Never reorder the
  // actual batch, and always show at least the best weapon from a ten-pull.
  function showBatch(again=false){
    index=0;replay=again;
    if(!motion()){report();return}
    const seen=new Set();
    const ranked=[...batch].sort((a,b)=>b.c.tier-a.c.tier||Number(b.isNew)-Number(a.isNew));
    highlights=ranked.filter((r,i)=>{
      if((i&&r.c.tier<5)||seen.has(r.c.key))return false;
      seen.add(r.c.key);return true;
    });
    reveal();
  }
  function reveal(){
    const r=highlights[index],c=r.c,{style,plate,light}=backdrop(c),tier=c.tier,top=tier===6,tint=colors[tier-1];
    const follow=index>0,impact=follow?0:top?2.33:tier===5?1.68:1.24;
    reset('reveal',tint);
    dialog.classList.toggle('legend',top&&!follow);
    dialog.classList.toggle('encore',follow);
    dialog.classList.toggle('featured',!!plate);
    dialog.style.setProperty('--light',light);
    if(plate)el('vaScenery').className='va-scene '+plate+' '+style;
    const last=index+1===highlights.length;
    main.innerHTML=`<div class="va-seq">${replay?'精彩回放':batch.length>1?'十连补给':'单次补给'}　 /　 ${pad(index+1)} <span>／ ${pad(highlights.length)}</span></div>
      <div class="va-caption"><small>${tier>=5?icon('myth'):icon('core')}${grades[tier-1]}　 /　 ${r.isNew?'首次收录':r.universal?'通用核心 +1':'觉醒核心 +1'}</small>
      <h1>${label(c)}</h1>${top?'<p>'+ (perks[c.id]||perks[c.skin])+'</p>':''}</div>
      <button id="vaSkip">跳过动画　≫</button><button id="vaNext" hidden>${last?'查看结果':'下一件'}　›</button>`;
    el('vaSkip').focus({preventScroll:true});
    viewer??=studio(canvas,sfx,tent,feedback);viewer.reset();
    // Warm the actual model in a correctly sized canvas before starting
    // the clock. The reveal's three-dimensional sweep replaces the kill FX.
    canvas.hidden=false;viewer.show(c.id,c.skin,c.tier,progress.fx);viewer.stop();canvas.hidden=true;
    const lift=()=>{
      dialog.classList.add('rising');canvas.hidden=false;
      viewer.show(c.id,c.skin,c.tier,progress.fx,light);
      el('vaNext').hidden=false;
    };
    voice=score(sfx,tier,style,impact);
    stage.show({color:light,pool,tier,impact,style,follow,fx:progress.fx,onLift:lift,
      duration:top?3.85:tier===5?2.7:2.05,onEnd:next});
  }
  function next(){if(++index===highlights.length)report(true);else reveal()}
  function start(n){
    const list=progress.draw(pool,n,target);if(!list)return;
    count=n;batch=list;refresh();showBatch();
  }
  function overlay(name){
    const d=state();
    const body=name==='rules'?`<h2>补给规则</h2>
      <p>标准与定向基础概率　普通 40% · 精良 28% · 稀有 18% · 史诗 9% · 传说 4% · 神话 1%。定向池先抽品质，再按 70% 选择枪系，心愿与防重优先。</p>
      <p>常规两池共享 10 / 30 / 80 抽保底，分别保证史诗 / 传说 / 神话或以上。高品质同时重置低档计数。每 50 抽赠 1 张凭证。神话池独立，史诗 60%、传说 30%、神话 10%。</p>
      <p>每第二次神话优先未收录。心愿首次 50%，落空后下次必得，所有池共享。已拥有的武器转为专属核心，满星转通用核心。每次觉醒消耗 1 枚，专属优先。持枪击杀也能积累核心。</p>
      <p>帝冕、永夜、极光、雷霆战斧在三种补给的传说池中独立抽取，重复获得转为 1 枚通用核心。原厂战斧始终可用。</p>
      <p>首次赠送 ${welcomeDraws} 抽。单抽 100 军械币，十连 900，先用免费次数，十连不足的部分每次 90。完赛 +300，胜利及 MVP 各 +200，击杀 +15，爆头另 +10，三 / 五 / 十连杀另 +50 / 100 / 300。</p>
      <p>每局会投放临时军械，靠近自动领取。集齐任一枪系可获凭证、专属称号、击杀徽记和手套配色。本机保存，可在设置中导出备份。</p>`:
      name==='wish'?`<h2>选择心愿武器</h2><p>${d.owed?'已触发心愿保底。下一把神话必得心愿武器。':'抽到神话时有 50% 概率命中心愿。若未命中，下次神话必得。'}</p>
      <div class="va-options">${cards.filter(c=>c.tier===6).map(c=>'<button data-wish="'+c.key+'" aria-pressed="'+(d.wish===c.key)+'" '+(owned(c)?'disabled':'')+'>'+label(c)+(owned(c)?'　✓':'')+'</button>').join('')}</div><button data-wish="">取消心愿</button>`:
      `<h2>军械设置</h2><p>关闭神话能力后，保留枪械外观与觉醒属性。</p>
      <button id="vaPerks">神话能力　${d.perks?'开启':'关闭'}</button>
      <label>　武器特效　<select id="fwFX"><option value="2">完整</option><option value="1">精简</option><option value="0">关闭</option></select></label>
      <div id="vaKillSettings" class="kill-preferences"></div>
      <p>军械库、心愿和保底进度保存在当前浏览器。支持导入旧版工坊存档。</p>
      <button id="fwSave">导出存档</button> <button id="fwRead">导入存档</button>`;
    panel.innerHTML='<section><button id="vaDismiss" aria-label="关闭面板">×</button>'+body+'</section>';
    panel.hidden=false;
    if(el('fwFX')){
      el('fwFX').value=progress.fx;
      feedback.mount(el('vaKillSettings'));
    }
    el('vaDismiss').focus();
  }
  el('openForge').onclick=()=>{dialog.showModal();home()};
  dialog.onclose=()=>{reset('closed');refresh()};
  // A page transition can remove the focused button. Native Escape then
  // reaches the dialog via cancel rather than through a child keydown.
  dialog.oncancel=e=>{e.preventDefault();escapePage()};
  function escapePage(){
    if(!panel.hidden)panel.hidden=true;
    else if(tab==='reveal')report();
    else if(tab==='inspect')back();
    else if(tab!=='home')home();else dialog.close();
  }
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){
      e.preventDefault();
      if(!e.repeat)escapePage();
    }
  };
  function back(){if(previous==='results')report();else book(previous==='history')}
  dialog.onclick=e=>{
    if(e.target===panel){panel.hidden=true;return}
    const b=e.target.closest('button');if(!b||b.disabled||!panel.hidden&&!panel.contains(b))return;
    const d=b.dataset,k=b.id;
    if(tab==='reveal'){
      if(k==='vaSkip')report(true);
      else if(k==='vaNext')next();
      return}
    sfx.ui('click');
    if(d.killFeedback){
      if(!feedback.visuals)viewer?.clearAwards();
      syncKillPreview();
    }else if(k==='fwClose')dialog.close();
    else if(k==='vaDismiss')panel.hidden=true;
    else if(k==='vaSettings')overlay('settings');
    else if(k==='vaPerks'){progress.toggle();overlay('settings')}
    else if(d.panel)overlay(d.panel);
    else if(d.wish!==undefined){progress.wish(d.wish||null);home()}
    else if(d.tabV){if(d.tabV==='home')home();else book(d.tabV==='history')}
    else if(d.pool){pool=d.pool;home()}
    else if(d.target){target=d.target;home()}
    else if(k==='vaReplay')showBatch(true);
    else if(d.count)start(+d.count);
    else if(d.gun){group=d.gun;book()}
    else if(d.card){const c=catalog[d.card];final=entry(c)?.star===5&&(c.key==='ak.eclipse.6'?8:true);inspect(c,tab)}
    else if(k==='vaBack')back();
    else if(k==='vaDragon'&&selected.key==='ak.eclipse.6'){final=final===8?true:8;inspect(selected,previous)}
    else if(k==='vaForm'){final=!final;inspect(selected,previous)}
    else if(k==='vaAwake'&&progress.awaken(selected)){
      onAwaken(selected);final=entry(selected).star===5&&(selected.key==='ak.eclipse.6'?8:true);inspect(selected,previous);
      voice=score(sfx,selected.tier,theme(selected.id,selected.skin));viewer.play(final&&selected.tier===6?4:2);
      status('觉醒成功　★ '+entry(selected).star);refresh();
    }else if(k==='fwEquip'){
      const c=selected,lv=previewLevel(c);
      const index=Number(el('fwPack').value);
      if(equip(index,c.id,c.skin,lv)){
        sfx.ui('switch');status('背包 '+(index+1)+' 已装备　'+(c.id==='knife'?label(c):weaponName(c.id)+' · '+title(c.id,lv,c.skin)));
      }else status('当前无法修改配装，请返回大厅后再试')
    }else if(k==='fwReset')viewer.reset();
    else if(d.action!==undefined)viewer.play(+d.action);
    else if(k==='fwSave'){
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([progress.exportSave()],{type:'application/json'}));
      a.download='暗潮行动-军械库.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    }else if(k==='fwRead')el('fwFile').click();
  };
  dialog.onchange=e=>{if(e.target.id==='fwFX'){progress.setFX(+e.target.value);home()}};
  el('fwFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>32768)throw Error();
      const data=await file.text();
      if(!confirm('用存档替换军械、觉醒、货币和保底进度？'))return;
      progress.importSave(data);refresh();home();status('已导入军械库存档');
    }catch{panel.hidden=true;status('存档格式异常，原进度已保留')}
  };
}
