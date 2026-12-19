// Invoked by test_public_editions_browser.mjs with CF_RENDER_CARDS=1.
// Runs inside the isolated Pages test only. Snap the actual rest surfaces
// before the rig moves. No hands, no HUD and no dependence on the frame time.
export async function renderCard({id,skin}){
  const {makeFinish}=await import('./scripts/editions/atelier.js');
  const {proportions}=await import('./scripts/editions/engraving.js');
  const {vmScene,scene,renderer:r,THREE:T}=window.__tactical;
  let src;
  vmScene.traverseVisible(o=>{
    if(o.geometry?.attributes.atelierPos&&o.material.name===skin+'-atelier-'+id&&
      (!src||o.geometry.attributes.position.count>src.geometry.attributes.position.count))src=o;
  });
  if(!src)throw Error('Missing equipped finish '+id);
  const stage=new T.Scene();
  stage.environment=vmScene.environment||scene.environment;
  const [h,d]=proportions[id],g=src.geometry.clone(),{position,atelierPos:a}=g.attributes;
  const axe=id==='knife',pistol=id==='cfv_deagle';
  for(let i=0;i<a.count;i++)position.setXYZ(i,a.getX(i)-.5,(.5-a.getY(i))*h,-a.getZ(i)*d);
  g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.computeVertexNormals();
  g.computeBoundingSphere();
  const m=makeFinish(id,skin,src.material);
  const gun=new T.Mesh(g,m);
  gun.rotation.set(axe?.19:.17,axe?.34:.14,axe?-.86:pistol?-.095:-.047,'ZYX');
  gun.updateMatrixWorld();
  const ext=new T.Box3(),v=new T.Vector3();
  for(let i=0;i<a.count;i++)ext.expandByPoint(v.fromBufferAttribute(position,i).applyMatrix4(gun.matrixWorld));
  gun.position.sub(ext.getCenter(v));stage.add(gun);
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
    g.dispose();m.dispose();rt.dispose();
  }
}
