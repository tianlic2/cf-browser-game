import {editionPacks,editionSkins} from './editions/catalog.js';

export const weapons={
  ak:{name:'AK-47',base:'classic',mags:[40,40,45,45,50,55,60],names:['原型','黑钢','赤焰','暗蚀'],paths:{eclipse:['永夜','深渊','霜牙','烛龙']}},
  cfv_m4a1:{name:'M4A1',base:'stock',mags:[30,30,35,35,40,45,50],names:['原型','钛金','寒锋','脉冲'],paths:{
    imperial:['帝冕','圣裁','烬麟'],aurora:['极光','星河','创世'],thunder:['雷霆','天罚','宙斯']}},
  barrett:{name:'巴雷特',base:'stock',mags:[15,15,16,16,18,18,20],names:['原型','重装','荒原','熔核'],paths:{imperial:['帝冕','日蚀','星穹']}},
  cfv_deagle:{name:'沙漠之鹰',base:'stock',mags:[7,7,9,9,12,15,18],names:['原型','铬钢','赤铜','星火'],paths:{
    imperial:['帝冕','圣裁','神皇'],eclipse:['永夜','深渊','永夜君主'],aurora:['极光','星河','创世'],thunder:['雷霆','天罚','宙斯']}}
};
export const thresholds=[0,500,1500,3500,7000,12000,20000];
export const grades=['普通','精良','稀有','史诗','传说','神话','终极'];
export const colors=['#d2dce5','#67e4ae','#71baff','#b994ff','#ff9958','#ff637b','#ffcf69'];
export const stages=['常态','蓄能','觉醒','超载','巅峰'];
export const ids=Object.keys(weapons);
export const key='undertow.weapon-progress.v1';
export const level=xp=>thresholds.filter(t=>xp>=t).length;
export const stage=n=>[3,5,8,10].filter(t=>n>=t).length;
export function stats(id,lv){
  const tier=lv>=7?3:lv>=5?2:lv>=3?1:0;
  return {mag:weapons[id].mags[Math.min(lv,7)-1],handling:[0,3,8,15][tier],movement:[0,0,5,10][tier]};
}
export function title(id,lv,path){
  const w=weapons[id];
  return lv<5?w.names[lv-1]:w.paths[path][lv-5];
}
export function packFor(id,skin){
  if(skin===weapons[id].base)return ids.indexOf(id);
  return 3+editionPacks.findIndex(b=>b.primary===id&&b.skin===skin);
}
const mapIds=fn=>Object.fromEntries(ids.map(id=>[id,fn(id)]));
function validate(data){
  if(data?.version!==1||!ids.every(id=>Number.isSafeInteger(data.xp?.[id])&&data.xp[id]>=0&&data.xp[id]<=20000))
    throw Error('存档版本或武器经验无效');
  const looks={};
  for(const id of ids){
    const w=weapons[id];
    for(const skin of [w.base,...Object.keys(w.paths)]){
      const k=id+'/'+skin,v=data.looks?.[k];
      if(v==null)continue;
      if(!Number.isInteger(v)||v>level(data.xp[id])||v<(skin===w.base?1:5)||v>(skin===w.base?4:7))
        throw Error('存档中的武器外观无效');
      looks[k]=v;
    }
  }
  return {version:1,xp:mapIds(id=>data.xp[id]),looks,fx:[0,1,2].includes(data.fx)?data.fx:2};
}

// Levels are renderer variants only. Ownership, cores and combat progress
// belong to an individual card, including each of the themed M4s.
export const cards=ids.flatMap(id=>{
  const w=weapons[id];
  function item(skin,tier){
    return {id,skin,tier,key:[id,skin,tier].join('.'),name:title(id,tier,skin)};
  }
  return [1,2,3,4].map(n=>item(w.base,n)).concat(Object.keys(w.paths).flatMap(s=>[item(s,5),item(s,6)]));
});
// Cosmetic axes participate in legendary draws, never in firearm XP,
// supply drops, magazine upgrades or the firearm collection rewards.
export const axeCards=editionSkins('knife').map(({id:skin,name})=>({
  id:'knife',skin,name,tier:5,key:'knife.'+skin+'.5'
}));
export const collection=[...cards,...axeCards];
const branches=new Map();
for(const c of cards){
  const k=c.id+'/'+c.skin;
  if(!branches.has(k))branches.set(k,[]);
  branches.get(k).unshift(c);
}
export const catalog=Object.fromEntries(collection.map(c=>[c.key,c]));
const myths=cards.filter(c=>c.tier===6);
export const cardFor=(id,skin,lv)=>catalog[[id,skin,Math.min(lv,6)].join('.')];
export const form=(c,star)=>c.tier===6&&star===5?7:c.tier;
export const maxLook=(c,star)=>c.key==='ak.eclipse.6'&&star===5?8:form(c,star);
export const combat=(c,star)=>{
  const a=stats(c.id,c.tier);
  return {mag:a.mag+5*(Number(star>=1)+Number(star>=3)),handling:a.handling+(star>=2?10:0),
    recoil:a.handling+(star>=4?15:0),movement:a.movement};
};
export const welcomeDraws=300;
export const goal=star=>[1000,1500,2000,2500,3000,0][star];
const token=()=>({star:0,cores:0,combat:0});
const has=(o,k)=>Object.hasOwn(o,k);
function migrate(old){
  const d={...old,version:2,coins:0,free:welcomeDraws,tickets:0,total:0,universal:0,owned:{},
    pity:[0,0,0],wish:null,owed:false,repeat:false,perks:true,collections:[],history:[]};
  for(const c of cards){
    const lvl=level(d.xp[c.id]);
    const gift=c.id==='cfv_deagle'&&c.tier>=5&&editionPacks.some(b=>b.skin===c.skin&&level(d.xp[b.primary])>=5);
    if(c.tier<=4?c.tier<=lvl:c.id==='cfv_deagle'?gift&&c.tier<=Math.max(5,lvl):lvl>=c.tier){
      const entry=d.owned[c.key]=token();
      // A former maximum-rank collection keeps its final form. Earlier
      // ranks still have a last star to earn through the new system.
      let xp=Math.floor(d.xp[c.id]*.5);
      while(entry.star<5&&xp>=goal(entry.star)){xp-=goal(entry.star);entry.star++}
      if(entry.star<5)entry.combat=xp;
    }
  }
  for(const id of ids){
    if(cards.filter(c=>c.id===id).every(c=>d.owned[c.key])){
      d.collections.push(id);d.tickets++;
    }
  }
  return d;
}
function read(raw){
  const d=JSON.parse(raw);
  if(d.version===1)return migrate(validate(d));
  const num=(x,n=1e10)=>Number.isSafeInteger(x)&&x>=0&&x<=n;
  const check=ok=>{if(!ok)throw Error('无效的军械库存档')};
  check(d.version===2&&ids.every(id=>num(d.xp[id]))&&num(d.fx,2)&&num(d.free,welcomeDraws));
  check(['coins','total','tickets','universal'].every(k=>num(d[k])));
  check(['perks','repeat','owed'].every(k=>typeof d[k]==='boolean'));
  check(Array.isArray(d.pity)&&d.pity.length===3&&d.pity.every((x,i)=>num(x,[9,29,79][i])));
  check(Array.isArray(d.collections)&&d.collections.every(id=>ids.includes(id)));
  check(ids.every(id=>d.collections.includes(id)===cards.filter(c=>c.id===id).every(c=>d.owned[c.key])));
  check(Array.isArray(d.history)&&d.history.length<=50&&d.history.every(k=>has(catalog,k)));
  for(const [k,e] of Object.entries(d.owned))check(has(catalog,k)&&num(e.star,5)&&num(e.cores)&&num(e.combat,goal(e.star)));
  check(cards.every(c=>c.tier!==1||d.owned[c.key]));
  check(d.wish===null||catalog[d.wish]?.tier===6&&!d.owned[d.wish]);
  for(const [k,v] of Object.entries(d.looks)){
    const [id,skin]=k.split('/'),c=cardFor(id,skin,v);
    check(k===id+'/'+skin&&num(v,8)&&c&&d.owned[c.key]&&v<=maxLook(c,d.owned[c.key].star));
  }
  return d;
}
export function createProgress(storage,random=Math.random){
  let data=migrate({xp:mapIds(()=>0),looks:{},fx:2}),saved=true;
  try{const raw=storage.getItem(key);if(raw)data=read(raw)}catch{saved=false}
  function save(){
    try{storage.setItem(key,JSON.stringify(data));saved=true}catch{saved=false}
  }
  const entry=c=>c&&data.owned[c.key];
  const owned=c=>!!entry(c);
  const bestCard=(id,skin)=>branches.get(id+'/'+skin)?.find(owned);
  const packOpen=i=>i>=0&&i<3||!!editionPacks[i-3]&&!!bestCard(editionPacks[i-3].primary,editionPacks[i-3].skin);
  const allowed=(id,skin)=>id==='knife'?skin==='stock'||owned(cardFor(id,skin,5)):!!bestCard(id,skin);
  const rank=id=>Math.max(1,...cards.filter(c=>c.id===id&&owned(c)).map(c=>form(c,entry(c).star)));
  function look(id,skin){
    if(!weapons[id])return 1;
    const lv=data.looks[id+'/'+skin];
    if(lv)return lv;
    const best=bestCard(id,skin);
    return best?form(best,entry(best).star):weapons[id].paths[skin]?5:1;
  }
  function ownsForm(id,skin,lv){
    const c=cardFor(id,skin,lv);
    return Number.isInteger(lv)&&owned(c)&&lv<=maxLook(c,entry(c).star);
  }
  // The same series can have several cards. A five-star mythic also keeps
  // its initial form, sharing stars and combat progress with its final form.
  function inventory(){
    const items=[];
    for(const c of cards){
      const e=entry(c);
      if(!e)continue;
      for(let lv=c.tier;lv<=maxLook(c,e.star);lv++)
        items.push({id:c.id,skin:c.skin,lv,star:e.star});
    }
    return items;
  }
  function choose(id,skin,lv){
    const k=id+'/'+skin;
    if(!allowed(id,skin))return false;
    if(lv==null)delete data.looks[k];
    else{
      if(!ownsForm(id,skin,lv))return false;
      data.looks[k]=lv;
    }
    save();return true;
  }
  function awaken(c){
    const e=entry(c);
    if(c?.id==='knife'||!e||e.star>=5||!(e.cores||data.universal))return false;
    if(e.cores)e.cores--;else data.universal--;
    if(++e.star===5){
      data.universal+=e.cores;e.cores=0;e.combat=0;
      const k=c.id+'/'+c.skin;
      if(c.tier===6&&data.looks[k]===6)data.looks[k]=7;
    }
    save();return true;
  }
  function price(pool,n){
    const tickets=pool==='myth'?n:0,free=tickets?0:Math.min(n,data.free);
    const coins=tickets?0:(n-free)*(n===10?90:100);
    return {tickets,free,coins,ok:coins<=data.coins&&tickets<=data.tickets};
  }
  const pick=list=>list[Math.floor(random()*list.length)];
  function roll(pool,target){
    const special=pool==='myth',p=data.pity,x=random()*100;
    let tier=special?(x<10?6:x<40?5:4):x<1?6:x<5?5:x<14?4:x<32?3:x<60?2:1;
    if(!special){
      tier=Math.max(tier,p[2]===79?6:p[1]===29?5:p[0]===9?4:1);
      data.pity=p.map((v,i)=>tier>=i+4?0:v+1);
      if(++data.total%50===0)data.tickets++;
    }
    let list=collection.filter(c=>c.tier===tier);
    if(tier===6){
      const fresh=myths.filter(c=>!owned(c)),wish=catalog[data.wish];
      if(data.repeat&&fresh.length)list=fresh;
      if(wish){
        if(data.owed||random()<.5)list=[wish];
        else list=list.filter(c=>c!==wish);
        if(!list.length)list=[wish];
      }
    }
    const focus=list.filter(c=>c.id===target),others=list.filter(c=>c.id!==target);
    if(pool==='focus'&&focus.length&&others.length)list=random()<.7?focus:others;
    const c=pick(list),isNew=!owned(c);
    if(tier===6){
      data.repeat=!data.repeat;
      if(data.wish===c.key){data.wish=null;data.owed=false}
      else if(data.wish)data.owed=true;
    }
    const universal=!isNew&&(c.id==='knife'||entry(c).star===5);
    if(isNew){
      // Unlocking a new finish must not replace the one already equipped.
      const k=c.id+'/'+c.skin;
      if(bestCard(c.id,c.skin)&&data.looks[k]==null)data.looks[k]=look(c.id,c.skin);
      data.owned[c.key]=token();
    }
    else if(universal)data.universal++;
    else entry(c).cores++;
    data.history.unshift(c.key);data.history.length=Math.min(50,data.history.length);
    let complete=false;
    if(isNew&&c.id!=='knife'&&!data.collections.includes(c.id)&&cards.filter(a=>a.id===c.id).every(owned)){
      data.collections.push(c.id);data.tickets++;complete=true;
    }
    return {c,isNew,universal,complete};
  }
  function draw(pool,n,target){
    if(!['standard','focus','myth'].includes(pool)||![1,10].includes(n)||pool==='focus'&&!ids.includes(target))return null;
    const cost=price(pool,n);if(!cost.ok)return null;
    data.coins-=cost.coins;data.free-=cost.free;data.tickets-=cost.tickets;
    const results=Array.from({length:n},()=>roll(pool,target));
    save();return results;
  }
  let ranks,kills,settled,earned,coins,visits;
  function spawn(){ranks=mapIds(rank);kills=0}
  function begin(){spawn();settled=false;earned=mapIds(()=>0);coins=0;visits=mapIds(()=>0)}
  begin();
  function kill(id,head,wood,multi,skin,trial=false,lv){
    if(settled)return null;
    const cash=15+(head?10:0)+({3:50,5:100,10:300}[multi]||0);
    data.coins+=cash;coins+=cash;
    if(!ids.includes(id)||trial){save();return null}
    kills++;visits[id]+=20;
    const xp=100+(head?50:0)+(wood?50:0)+({2:50,3:100,5:200}[multi]||0);
    earned[id]+=xp;data.xp[id]+=xp;
    skin??=weapons[id].base;
    const c=cardFor(id,skin,lv??look(id,skin)),e=entry(c);
    let core=false;
    if(e&&e.star<5){
      e.combat+=xp;
      if(e.combat>=goal(e.star)){e.combat-=goal(e.star);e.cores++;core=true}
    }
    save();return {id,xp,core,c,stage:stage(kills),changed:stage(kills)>stage(kills-1)};
  }
  function finish(win,fallback,mvp=win){
    if(settled)return [];
    settled=true;
    // Solo TDM has one player on blue. In demolition the scoreboard picks the winner.
    const reward=300+(win?200:0)+(win&&mvp?200:0);data.coins+=reward;
    let total=ids.reduce((n,id)=>n+visits[id],0);
    if(!total){visits[ids.includes(fallback)?fallback:'ak']=1;total=1}
    const budget=win?500:200;
    let count=0;
    const rows=ids.filter(id=>visits[id]).map(id=>{
      const bonus=Math.round((count+visits[id])*budget/total)-Math.round(count*budget/total);
      count+=visits[id];data.xp[id]+=bonus;
      return {id,earned:earned[id]+bonus,bonus,xp:data.xp[id]};
    });
    rows.cash=coins+reward;rows.win=win;rows.mvp=win&&mvp;rows.combat=coins;
    save();return rows;
  }
  return {rank,look,choose,ownsForm,inventory,allowed,packOpen,begin,spawn,kill,finish,entry,owned,price,draw,awaken,
    get vault(){return data},get saved(){return saved},get fx(){return data.fx},
    wish(k){if(k!==null&&(catalog[k]?.tier!==6||data.owned[k]))return false;
      data.wish=k;save();return true},
    toggle(){data.perks=!data.perks;save()},
    xp:id=>data.xp[id],life:id=>ranks[id],stage:()=>stage(kills),death:()=>{kills=0},
    shot:id=>{if(!settled&&ids.includes(id))visits[id]++},
    setFX(value){if([0,1,2].includes(value)){data.fx=value;save()}},
    exportSave:()=>JSON.stringify(data,null,2),
    importSave(text){data=read(text);save();begin()},
  };
}
