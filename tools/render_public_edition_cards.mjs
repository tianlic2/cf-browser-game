// Render the complete new assembly in grip space. The receiver, moving
// bolt and detachable magazine retain all bevels, colours and UV attributes.
export async function renderCard({id,skin}){
  const {makeFinish}=await import('./scripts/editions/atelier.js');
  const {createOriginalView}=await import('./scripts/original_armory.js');
  const {vmScene,scene,renderer:r,THREE:T}=window.__tactical;
  const view=createOriginalView(id);
  const stage=new T.Scene();
  stage.environment=(await import('./tools/field_studio.js')).studioLight();
  const axe=id==='knife',pistol=id==='cfv_deagle',gun=view.body;
  if(!view.parts.length) throw Error('No parts in '+id);
  for(const part of view.parts){
    if(!part.geometry.attributes.atelierPos)throw Error('Missing finish coordinates: '+part.name);
    part.material=makeFinish(id,skin,part.material);
  }
  stage.add(gun);gun.position.set(0,0,0);
  gun.rotation.set(axe?.26:.22,Math.PI*.5-(pistol?.19:.14),axe?.83:pistol?-.095:-.047,'ZXY');
  gun.updateMatrixWorld(true);
  const ext=new T.Box3().setFromObject(gun,true), v=new T.Vector3();
  gun.position.sub(ext.getCenter(v));
  stage.add(new T.HemisphereLight(0xe9f4ff,0x7f705e,1.25));
  function lamp(x,y,z,color,intensity){
    const l=new T.DirectionalLight(color,intensity);
    l.position.set(x,y,z);stage.add(l);
  }
  lamp(-.35,1,.85,0xffeed7,2.1);
  lamp(.65,.48,-.81,0xcaedff,3.4);
  lamp(.26,-.33,.45,0xfff1ed,.9);
  const size=ext.getSize(v),width=axe?782:pistol?900:1320;
  const height=Math.ceil(width*size.y/size.x);
  const half=size.x*.523,tall=half*height/width;
  const camera=new T.OrthographicCamera(-half,half,tall,-tall,.1,8);
  camera.position.z=3;
  const rt=new T.WebGLRenderTarget(width,height,{samples:4});
  rt.texture.colorSpace=T.SRGBColorSpace;
  const prev=r.getRenderTarget(),clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear;
  try{
    r.setRenderTarget(rt);r.setClearColor(0,0);r.autoClear=true;r.render(stage,camera);
    const pixels=new Uint8Array(width*height*4);
    r.readRenderTargetPixels(rt,0,0,width,height,pixels);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),output=ctx.createImageData(width,height);
    for(let y=0;y<height;y++)output.data.set(pixels.subarray((height-y-1)*width*4,(height-y)*width*4),y*width*4);
    ctx.putImageData(output,0,0);
    return canvas.toDataURL('image/webp',.96).split(',')[1];
  }finally{
    r.setRenderTarget(prev);r.setClearColor(clear,alpha);r.autoClear=auto;
    for(const part of view.parts)part.material.dispose();rt.dispose();
  }
}


