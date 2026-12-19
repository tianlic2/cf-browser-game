import {editionPacks} from './editions/catalog.js';

export const weapons={
  ak:{name:'AK-47',base:'classic',mags:[40,40,45,45,50,55,60],names:['原型','黑钢','赤焰','暗蚀'],paths:{eclipse:['永夜','深渊','永夜君主']}},
  cfv_m4a1:{name:'M4A1',base:'stock',mags:[30,30,35,35,40,45,50],names:['原型','钛金','寒锋','脉冲'],paths:{
    imperial:['帝冕','圣裁','神皇'],aurora:['极光','星河','创世'],thunder:['雷霆','天罚','宙斯']}},
  barrett:{name:'巴雷特',base:'stock',mags:[15,15,16,16,18,18,20],names:['原型','重装','荒原','熔核'],paths:{imperial:['帝冕','日蚀','太阳神']}},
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
  const tier=lv===7?3:lv>=5?2:lv>=3?1:0;
  return {mag:weapons[id].mags[lv-1],handling:[0,3,8,15][tier],movement:[0,0,5,10][tier]};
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

export function createProgress(storage){
  let data={version:1,xp:mapIds(()=>0),looks:{},fx:2},saved=true;
  try{const raw=storage.getItem(key);if(raw)data=validate(JSON.parse(raw))}catch{saved=false}
  let ranks,visits,earned,previous,settled,kills;
  const rank=id=>level(data.xp[id]);
  function save(){
    try{storage.setItem(key,JSON.stringify(data));saved=true}catch{saved=false}
  }
  function spawn(){ranks=mapIds(rank);kills=0}
  function begin(){
    spawn();visits=mapIds(()=>0);earned=mapIds(()=>0);previous=mapIds(rank);settled=false;
  }
  begin();
  const packOpen=i=>i>=0&&(i<3||!!editionPacks[i-3]&&rank(editionPacks[i-3].primary)>=5);
  const gift=skin=>editionPacks.some((b,i)=>b.skin===skin&&packOpen(i+3));
  function allowed(id,skin){
    if(id==='knife'||id==='cfv_deagle')return skin==='stock'||gift(skin);
    return weapons[id]?.base===skin||!!weapons[id]?.paths[skin]&&rank(id)>=5;
  }
  function look(id,skin,lv=rank(id)){
    if(!weapons[id])return 1;
    // A companion finish is awarded by its primary. Its stats still use pistol XP.
    const series=!!weapons[id].paths[skin];
    const cap=series?Math.max(5,lv):Math.min(4,lv);
    return Math.min(data.looks[id+'/'+skin]??cap,cap);
  }
  function add(id,xp){
    const before=rank(id),actual=Math.min(20000-data.xp[id],xp);
    data.xp[id]+=actual;earned[id]+=actual;
    return {id,before,after:rank(id),xp:actual};
  }
  function kill(id,head,wood,multi){
    if(settled||!ids.includes(id))return null;
    kills++;
    visits[id]+=20;
    const result=add(id,100+(head?50:0)+(wood?50:0)+({2:50,3:100,5:200}[multi]||0));
    save();
    return {...result,stage:stage(kills),changed:stage(kills)>stage(kills-1)};
  }
  function finish(win,fallback){
    if(settled)return [];
    settled=true;
    let total=ids.reduce((n,id)=>n+visits[id],0);
    if(!total){visits[ids.includes(fallback)?fallback:'ak']=1;total=1}
    const budget=win?500:200;
    let count=0;
    const rows=ids.filter(id=>visits[id]).map(id=>{
      const bonus=Math.round((count+visits[id])*budget/total)-Math.round(count*budget/total);
      count+=visits[id];add(id,bonus);
      return {id,before:previous[id],after:rank(id),earned:earned[id],xp:data.xp[id],bonus};
    });
    save();return rows;
  }
  return {rank,look,allowed,packOpen,gift,begin,spawn,kill,finish,
    xp:id=>data.xp[id],life:id=>ranks[id],stage:()=>stage(kills),death:()=>{kills=0},
    shot:id=>{if(!settled&&ids.includes(id))visits[id]++},
    get saved(){return saved},get fx(){return data.fx},
    setFX(value){if([0,1,2].includes(value)){data.fx=value;save()}},
    choose(id,skin,lv){
      const k=id+'/'+skin;
      if(!allowed(id,skin))return false;
      if(lv==null)delete data.looks[k];
      else if(Number.isInteger(lv)&&lv<=rank(id)&&(skin===weapons[id]?.base?lv>=1&&lv<=4:lv>=5))data.looks[k]=lv;
      else return false;
      save();return true;
    },
    auto:(id,skin)=>data.looks[id+'/'+skin]==null,
    exportSave:()=>JSON.stringify(data,null,2),
    importSave(text){const next=validate(JSON.parse(text));data=next;save();begin()},
  };
}
