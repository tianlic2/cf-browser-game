import {m4Forms} from './editions/m4_ultimate.js';
import * as T from 'three';
import {createOriginalView} from './original_armory.js';
import {makeFinish} from './editions/atelier.js';
import {publicEditions} from './editions/public.js?v=atelier-1';
import {evolutionRig,theme,hue,evolutionMotion} from './evolution.js';
import {cue} from './evolution_effects.js';
import {weapons,ids,thresholds,grades,colors,title,stats,packFor,stages} from './progression.js';

const el=id=>document.getElementById(id);
const models=new Map();
export function displayModel(id,skin,lv){
  const key=[id,skin,lv].join('-');
  if(!models.has(key)){
    const v=createOriginalView(id);
    if(lv>=5)for(const m of v.parts)m.material=makeFinish(id,skin,m.material,null,lv);
    evolutionRig(v)(skin,lv,1.4,0,1);
    v.body.rotation.set(0,0,0);v.body.position.set(0,0,0);
    const centered=new T.Group();centered.add(v.body);
    v.body.position.sub(new T.Box3().setFromObject(centered).getCenter(new T.Vector3()));
    centered.userData.evolution=key;models.set(key,centered);
  }
  return models.get(key);
}
let timer;
export function notifyProgress(event,progress,stage,sfx){
  const {id,before,after}=event;
  const upgrade=before<after,wake=stage&&event.changed;
  if(!upgrade&&!wake&&progress.saved)return;
  const node=el('forgeToast');
  node.style.setProperty('--tier',colors[after-1]);
  const change=stats(id,after).mag-stats(id,before).mag;
  const name=weapons[id].name;
  const prize=after===5&&id!=='cfv_deagle'?Object.values(weapons[id].paths).map(p=>p[0]).join(' · '):grades[after-1];
  node.innerHTML=upgrade?'<small>武器升级　/　'+name+'</small><b>LV.'+before+'　→　LV.'+after+'</b><span>'+prize+(change?'　弹匣 +'+change:'')+'　复活后生效</span>':
    wake?'<small>'+name+'　/　连杀阶段 0'+stage+'</small><b>'+stages[stage]+'</b>':'';
  if(!progress.saved)node.innerHTML+='<span>未能写入本机，请在工坊导出存档</span>';
  node.hidden=false;node.getAnimations().forEach(a=>{a.cancel();a.play()});
  clearTimeout(timer);timer=setTimeout(()=>node.hidden=true,2550);
  cue(sfx,'imperial',upgrade?'upgrade':'wake');
}

const track=(lv,xp)=>lv===7?100:100*(xp-thresholds[lv-1])/(thresholds[lv]-thresholds[lv-1]);
const textXP=(lv,xp)=>lv===7?'已满级':xp.toLocaleString()+' / '+thresholds[lv].toLocaleString()+' XP';
export function showRewards(rows,sfx,image){
  const box=el('forgeRewards');
  box.hidden=!rows.length;
  const wins=rows.filter(r=>r.after>r.before);
  box.innerHTML='<header>武器经验 <small>含完赛与胜利奖励</small></header>'+rows.map(({id,before,after,xp,earned})=>
    '<div style="--tier:'+colors[after-1]+'"><b>'+weapons[id].name+'　'+(before<after?'Lv.'+before+' → ':'')+'Lv.'+after+'</b><strong>+'+earned+' XP</strong><i style="--fill:'+track(after,xp)+'%"></i></div>').join('');
  if(wins.length)cue(sfx,'imperial','upgrade');
  for(const {id,before,after} of wins){
    const w=weapons[id],names=[];
    for(let lv=before+1;lv<=after;lv++){
      if(lv<5)names.push(w.names[lv-1]);
      else if(id!=='cfv_deagle')names.push(...Object.values(w.paths).map(p=>p[lv-5]));
      else names.push(grades[lv-1]+'属性');
    }
    const prize=names.join(' · ');
    const line=document.createElement('p');
    line.textContent=w.name+'　解锁 '+prize;box.append(line);
    if(after>=5&&id!=='cfv_deagle'){
      const hero=document.createElement('img');
      const skin=Object.keys(w.paths)[0];
      try{hero.src=image(id,skin,after)}catch{hero.src='./assets/edition-cards/'+id+'-'+skin+'.webp'}
      hero.alt=w.name+' · '+prize;box.append(hero);
    }
  }
}

const descriptions={
  eclipse:['暗紫能量沿枪身流动','黑曜装甲与悬浮晶片','暗影翼展开，核心聚变'],
  imperial:['金属浮雕与皇家纹章','绯红珐琅与金色层甲','象牙白金翼与裁决光束'],
  solar:['黄金雕纹与日轮','黑金镜筒与赤铜装甲','日冕镜环与金色散热翼'],
  aurora:['晶体折射与流动极光','紫色星云与旋转核心','碧色星海与悬浮晶翼'],
  thunder:['动态电弧与雷击','琥珀装甲与电磁线圈','白银装甲与闪电双叉']
};
const early={
  ak:['原木枪托与钢制机匣','蓝黑钢与拉丝护木','赤焰流纹与金色镶边','紫色光路与装甲护套'],
  cfv_m4a1:['导轨护木、提把与垂直前握把','钛金机匣与黑色散热槽','雪峰分色与冰蓝镶边','青色脉冲与分段护轨'],
  barrett:['镂空枪托、长枪管与双脚架','军绿机匣与加固镜箍','荒漠迷彩与黄铜护套','熔岩光路与散热装甲'],
  cfv_deagle:['拉丝不锈钢套筒与防滑握把','冷铬抛光与短护板','赤铜鳞纹与铜色底座','星火光路与加长护板']
};
const sizes={ak:.9,cfv_m4a1:.835,barrett:1.39,cfv_deagle:.267};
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
function studio(canvas,sfx){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0,0);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
  const fxScene=new T.Scene(),fxCamera=new T.PerspectiveCamera(32,1,.01,40);
  const effects=publicEditions(fxScene,sfx),pivot=new T.Group(),views=new Map();
  const tent=studioReflection();
  scene.add(pivot,new T.HemisphereLight(0xf3f8ff,0xb5a794,1.92));
  for(const [x,y,z,power,color] of [[4,3,-2,3.2,0xfff6de],[-3,1,3,4.8,0x89cfff],[1,-2,2,1.2,0xacc6ff]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  camera.position.set(4,.25,0);camera.lookAt(0,0,0);fxCamera.position.z=4;
  const flash=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffda92}));
  let v,id,skin,lv,intensity,angle=.17,tilt=.08,zoom=1,drag,raf=0,action='',start=0,wake=false;
  const now=()=>performance.now()/1000;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,angle,tilt]};
  canvas.onpointermove=e=>{if(drag){angle=drag[2]+(e.clientX-drag[0])*.008;tilt=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])*.008,-1.38,1.38)}};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0012),.63,2.6)};
  function frame(){
    const t=now(),age=t-start,rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,1.6);
    const w=Math.max(2,Math.round(rect.width*ratio)),h=Math.max(2,Math.round(rect.height*ratio));
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const aspect=w/h,len=sizes[id],scale=len*Math.max(.62,(id==='cfv_deagle'?.478:.245)*aspect)/zoom;
    camera.left=-scale;camera.right=scale;camera.top=scale/aspect;camera.bottom=-camera.top;camera.updateProjectionMatrix();
    const speed=action==='reload'?1+stats(id,lv).handling/100:1;
    const clip=action&&age*speed<v.duration(action)?action:'idle_0';
    v.sample(clip,clip==='idle_0'?0:age*speed,{span:v.duration(clip)/speed});
    v.body.position.set(0,0,0);v.body.rotation.set(0,0,0);
    evolutionMotion(v,skin,lv);
    const progress=age*speed/v.duration(clip);
    const reload=clip==='reload'?Math.sin(Math.PI*progress):0;
    const draw=clip==='select'?Math.pow(1-progress,2):0;
    const shot=clip==='fire'?Math.exp(-age*18):0;
    pivot.rotation.set(0,angle+draw*1.15,tilt+.21*reload+.045*shot+.026*Math.sin(t*1.3),'ZYX');
    v.root.position.set(0,-len*.042+len*.08*reload,v.anchors.muzzle.position.z*-1-len*.5+shot*len*.032);
    flash.visible=shot>.32;flash.scale.set(.02*len,.03*len,.09*len).multiplyScalar(shot);
    effects.pose(id,skin,t,camera,0,lv,wake?4:0,intensity);
    renderer.autoClear=true;renderer.render(scene,camera);
    fxCamera.aspect=aspect;fxCamera.updateProjectionMatrix();
    effects.update(t,fxCamera);
    renderer.clearDepth();renderer.autoClear=false;renderer.render(fxScene,fxCamera);
    raf=requestAnimationFrame(frame);
  }
  return {
    show(next,path,rank,amount){
      if(id!==next){angle=.17;tilt=.08;zoom=1}
      id=next;skin=path;lv=rank;intensity=amount;
      scene.environment=id!=='ak'&&lv<5?tent:null;
      action='';wake=false;effects.clear();pivot.clear();
      if(!views.has(id)){
        const item=createOriginalView(id);effects.bind(id,item);views.set(id,item);
      }
      v=views.get(id);pivot.add(v.root);v.anchors.muzzle.add(flash);
      flash.material.color.setHex(hue(id,skin,lv)||0xffbb66);
      if(!raf)frame();
    },
    play(index){
      sfx.ensure();start=now();action=['fire','reload','select'][index]||'';
      if(index===0){sfx.shoot(id==='barrett'?'sniper':id==='cfv_deagle'?'pistol':'rifle',id,skin);if(lv>=5)cue(sfx,theme(id,skin),'shot')}
      if(index===1)sfx.reload({id,dur:v.duration('reload')/(1+stats(id,lv).handling/100)});
      if(index===3)effects.award(id,skin,new T.Vector3(0,-1.6,0),start,true,lv,wake?4:0,intensity);
      if(index===4){wake=!wake;cue(sfx,theme(id,skin),'wake')}
      return wake;
    },
    stop(){cancelAnimationFrame(raf);raf=0;effects.clear();drag=null},
    reset(){angle=.17;tilt=.08;zoom=1}
  };
}

export function installWorkshop({progress,sfx,refresh,equip}){
  const dialog=el('forge');
  dialog.innerHTML=`<header class="fw-top"><h2 id="forgeTitle">武器工坊</h2><span>ARMORY　/　01</span>
    <label>特效 <select id="fwFX"><option value="2">完整</option><option value="1">精简</option><option value="0">关闭</option></select></label>
    <button id="fwSave">导出存档</button><button id="fwRead">导入存档</button><input hidden type="file" id="fwFile" accept=".json">
    <button id="fwClose" aria-label="返回大厅">×</button></header>
    <div class="fw-layout"><aside id="fwList"></aside><section class="fw-stage">
      <div id="fwSeries"></div><canvas id="fwCanvas" aria-label="拖动旋转枪械，滚轮缩放"></canvas>
      <button id="fwReset">重置视角</button>
      <footer><small>拖动旋转　滚轮缩放</small><div id="fwActions"></div></footer></section>
      <section id="fwInfo"></section>
      <nav id="fwPath" aria-label="进化等级"></nav>
    </div><footer class="fw-foot"><span id="fwStatus" role="status"></span><button id="fwRules">经验与觉醒规则　?</button></footer>
    <section id="fwGuide" hidden><button id="fwBack">关闭</button><h2>实战成长</h2>
    <p>击杀 +100　爆头 +50　穿透击杀 +50</p><p>6 秒内衔接击杀，第 2 / 3 / 5 杀分别额外获得 50 / 100 / 200 XP。</p>
    <p>完成比赛 +200，获胜再加 300。按贡献分配，每次击杀权重 20，每发子弹权重 1。未开枪时归入当前主武器。中途退出保留击杀经验。</p>
    <p>升级后，下一次复活或新对局生效。用旧外观也能享受当前等级的属性。M4A1 三个系列共享等级。</p>
    <p>主武器达到 Lv.5 后解锁同系列沙鹰和战斧。沙鹰独立升级，战斧不消耗经验。</p>
    <p>终极形态在一条命内击杀 3 / 5 / 8 / 10 人依次进入蓄能、觉醒、超载和巅峰，阵亡后重置。</p>
    <p>进度保存在当前浏览器，请定期导出备份。</p></section>`;
  let id='ak',lv=1,branch='eclipse',viewer;
  const setStatus=msg=>el('fwStatus').textContent=progress.saved?msg:'本机存储不可用，请导出存档备份';
  const button=(label,key,on,attr)=>'<button '+attr+'="'+key+'" aria-pressed="'+on+'">'+label+'</button>';
  function render(){
    const w=weapons[id],rank=progress.rank(id),xp=progress.xp(id),skin=lv>4?branch:w.base;
    const allowed=progress.allowed(id,skin),idx=packFor(id,skin),gift=id==='cfv_deagle'&&lv===5&&allowed;
    const ok=allowed&&(rank>=lv||gift),next=Math.min(7,lv+1);
    const a=stats(id,lv),b=stats(id,next),stat=(label,value,future,suffix='')=>
      '<div class="fw-stat"><small>'+label+'</small><b>'+value+suffix+'</b><span>'+(next===lv?'满级':value===future?'—':'→ '+future+suffix)+'</span></div>';
    dialog.style.setProperty('--accent',colors[lv-1]);
    el('fwList').innerHTML='<small>武器熟练度</small>'+ids.map((k,i)=>{
      const n=progress.rank(k);
      return button('<small>0'+(i+1)+'　/　LV.'+n+'</small><b>'+weapons[k].name+'</b><i style="--fill:'+track(n,progress.xp(k))+'%"></i>',k,k===id,'data-gun');
    }).join('');
    el('fwSeries').innerHTML=Object.keys(w.paths).map(p=>button(w.paths[p][0],p,p===branch&&lv>=5,'data-path')).join('');
    el('fwActions').innerHTML=labels.map((label,i)=>'<button data-action="'+i+'" '+((i===4&&lv<7)||(i===3&&lv<5)||(!progress.fx&&i>=3)?'disabled':'')+'>'+label+'</button>').join('');
    const description=id==='cfv_m4a1'&&lv===7?m4Forms[skin]:
      lv<5?early[id][lv-1]:descriptions[theme(id,skin)][lv-5];
    el('fwInfo').innerHTML=`<small>${grades[lv-1]}　/　LV.0${lv}</small>
      <h1>${title(id,lv,skin)}</h1><p>${description}</p>
      <div class="fw-split"><b>LV.${rank}</b><span>${textXP(rank,xp)}</span></div>
      <i style="--fill:${track(rank,xp)}%"></i>
      <div class="fw-split"><small>属性预览</small><small>Lv.${lv} ${lv===7?'满级':'→ '+next}</small></div>
      ${stat('弹匣容量',a.mag,b.mag)}${stat('换弹速度','+'+a.handling,'+'+b.handling,'%')}${stat('后坐力','−'+a.handling,'−'+b.handling,'%')}${stat('移动散布','−'+a.movement,'−'+b.movement,'%')}
      <button id="fwEquip" ${ok?'':'disabled'}>${ok?(id==='cfv_deagle'?'装备到当前背包':'装备到背包 '+(idx+1)):!allowed&&id==='cfv_deagle'?'需主武器解锁该系列':'还需 '+Math.max(0,thresholds[lv-1]-xp).toLocaleString()+' XP'}</button>
      <label><input id="fwAuto" type="checkbox" ${progress.auto(id,skin)&&lv===progress.look(id,skin)?'checked':''} ${ok&&lv<=rank?'':'disabled'}> 随等级自动进化</label>`;
    el('fwPath').innerHTML=grades.map((g,i)=>{
      const k=i+1,s=k>=5?branch:w.base,open=progress.allowed(id,s)&&(rank>=k||k===5&&id==='cfv_deagle');
      return button('<small>LV.0'+k+'　'+g+'</small><b>'+title(id,k,s)+'</b><span>'+(open?'已解锁':thresholds[i].toLocaleString()+' XP')+'</span>',k,k===lv,'data-level').replace('<button ','<button style="--tier:'+colors[i]+'" ');
    }).join('');
    el('fwFX').value=progress.fx;
    setStatus(gift&&rank<5?'已获赠外观　·　沙鹰属性按独立等级计算，当前弹匣 '+stats(id,rank).mag+' 发':ok?'当前进度已保存在本机　·　外观可自由切换':'预览中　·　达到对应等级后即可装备');
    viewer.show(id,skin,lv,progress.fx);
  }
  function selectGun(k){
    id=k;lv=progress.rank(id);
    const paths=Object.keys(weapons[id].paths);
    branch=paths.find(p=>progress.allowed(id,p))||paths[0];
    if(id==='cfv_deagle'&&lv>=5&&!progress.allowed(id,branch))lv=4;
    render();
  }
  el('openForge').onclick=()=>{
    dialog.showModal();
    viewer??=studio(el('fwCanvas'),sfx);selectGun(id);
  };
  el('fwClose').onclick=()=>dialog.close();
  dialog.onclose=()=>{viewer?.stop();el('fwGuide').hidden=true};
  dialog.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'&&!el('fwGuide').hidden){e.preventDefault();el('fwGuide').hidden=true}};
  dialog.onclick=e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const d=b.dataset;
    if(d.gun)selectGun(d.gun);
    else if(d.path){branch=d.path;lv=Math.max(lv,5);render()}
    else if(d.level){lv=Number(d.level);render()}
    else if(d.action!=null){
      const wake=viewer.play(Number(d.action));
      if(d.action==='4')b.textContent=wake?'收起':'觉醒';
    }else if(b.id==='fwEquip'){
      const skin=lv>=5?branch:weapons[id].base;
      const auto=el('fwAuto').checked;
      if(!progress.choose(id,skin,auto||lv>progress.rank(id)?null:lv)||!equip(id,skin))return;
      sfx.ui('switch');render();setStatus('已装备　'+weapons[id].name+' · '+title(id,lv,skin)+'　/　'+(progress.auto(id,skin)?'自动进化':'固定外观'));
    }
  };
  dialog.onchange=e=>{
    if(e.target.id==='fwAuto'){
      const skin=lv>=5?branch:weapons[id].base;
      progress.choose(id,skin,e.target.checked?null:lv);
      if(e.target.checked)lv=progress.look(id,skin);
      refresh();render();
    }
  };
  el('fwReset').onclick=()=>viewer.reset();
  el('fwFX').onchange=e=>{progress.setFX(+e.target.value);render()};
  el('fwRules').onclick=()=>el('fwGuide').hidden=false;
  el('fwBack').onclick=()=>el('fwGuide').hidden=true;
  el('fwSave').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([progress.exportSave()],{type:'application/json'}));a.download='暗潮行动-武器进度.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  el('fwRead').onclick=()=>el('fwFile').click();
  el('fwFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(file.size>16384)throw Error();
      const data=await file.text();
      if(!confirm('用导入的武器等级和外观设置替换当前进度？'))return;
      progress.importSave(data);refresh();selectGun(id);setStatus('已导入武器进度');
    }catch{setStatus('存档格式或等级异常，原进度已保留')}
  };
}
