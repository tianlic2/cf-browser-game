const KEY='cf.mouseSensitivity';
export const MOUSE_SENSITIVITY_DEFAULTS=Object.freeze({normal:1,sniper:1});
export function createMouseSensitivity(storage) {
  const values={...MOUSE_SENSITIVITY_DEFAULTS};
  const valid=value=>typeof value==='number'&&Number.isFinite(value)&&value>=.1&&value<=3;
  try{const saved=JSON.parse(storage?.getItem(KEY)||'null');for(const key of ['normal','sniper'])if(valid(saved?.[key]))values[key]=saved[key];}catch{/* Keep defaults if storage is blocked/corrupt. */}
  function save(){try{storage?.setItem(KEY,JSON.stringify(values));}catch{}}
  return {
    get:()=>({...values}),
    set(key,value){const number=Number(value);if(!Object.hasOwn(values,key)||!valid(number))return false;values[key]=Math.round(number*100)/100;save();return true;},
    reset(){Object.assign(values,MOUSE_SENSITIVITY_DEFAULTS);save();},
    // A sniper has its own absolute multiplier; normal edits do not feed it.
    radiansPerPixel(sniperScoped,zoomScale=1){return .0022*values[sniperScoped?'sniper':'normal']*zoomScale;},
  };
}
export function bindMouseSensitivity(root,settings) {
  const normal=root.querySelector('#mouseSensitivityNormal'),sniper=root.querySelector('#mouseSensitivitySniper');
  if(!normal||!sniper)return;
  const controls={normal,sniper};
  const render=()=>{const values=settings.get();for(const key of Object.keys(controls)){
    controls[key].value=String(values[key]);
    controls[key].setAttribute('aria-valuetext',values[key].toFixed(2)+' 倍');
    root.querySelector('#'+controls[key].id+'Value').textContent=values[key].toFixed(2)+'×';
  }};
  for(const key of Object.keys(controls))controls[key].addEventListener('input',()=>{settings.set(key,controls[key].value);render();});
  root.querySelector('#mouseSensitivityReset')?.addEventListener('click',()=>{settings.reset();render();});
  render();
}
