// Render-authored deckhead bounds. Vertical clearance and swept head contacts
// use the same fixtures without adding nav or ballistic obstacles.
function outsideSquared(x,z,c) {
  const dx=Math.max(0,Math.abs(x-c.x)-c.hx),dz=Math.max(0,Math.abs(z-c.z)-c.hz);
  return dx*dx+dz*dz;
}
function overlaps(x,z,radius,c) {
  return radius>0 ? outsideSquared(x,z,c)<radius*radius-1e-10 :
    Math.abs(x-c.x)<c.hx-1e-10 && Math.abs(z-c.z)<c.hz-1e-10;
}
function crossesRectangle(x0,z0,x1,z1,left,right,front,back) {
  let lo=0,hi=1;
  for(const [p,d,min,max] of [[x0,x1-x0,left,right],[z0,z1-z0,front,back]]) {
    if(Math.abs(d)<1e-10){if(p<min||p>max)return false;}
    else{const a=(min-p)/d,b=(max-p)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return false;}
  }
  return true;
}
function sweptDiskHits(x0,z0,x1,z1,r,c) {
  const left=c.x-c.hx,right=c.x+c.hx,front=c.z-c.hz,back=c.z+c.hz;
  if(crossesRectangle(x0,z0,x1,z1,left,right,front-r,back+r)||
    crossesRectangle(x0,z0,x1,z1,left-r,right+r,front,back))return true;
  const dx=x1-x0,dz=z1-z0,length=dx*dx+dz*dz;
  for(const x of [left,right])for(const z of [front,back]){
    const t=length?Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/length)):0;
    if((x0+t*dx-x)**2+(z0+t*dz-z)**2<r*r-1e-10)return true;
  }
  return false;
}
export function createOverheadQueries(bounds) {
  function ceilingSurfaceAt(x,z,fromHead,toHead,radius=0) {
    let nearest=Infinity;
    for(const c of bounds)if(outsideSquared(x,z,c)<=radius*radius+1e-10 &&
      c.bottom>=fromHead-.001 && c.bottom<=toHead+.001)nearest=Math.min(nearest,c.bottom);
    return nearest;
  }
  function hasVerticalClearance(x,z,feet,height,radius=0) {
    for(const c of bounds)if(c.top>feet+.001 && c.bottom<feet+height-.001 &&
      overlaps(x,z,radius,c))return false;
    return true;
  }
  function canMoveSegment(x0,z0,x1,z1,feet,step,height,radius=0) {
    for(const c of bounds){
      if(c.top<=feet+step+.001 || c.bottom>=feet+height-.001)continue;
      const before=outsideSquared(x0,z0,c),after=outsideSquared(x1,z1,c);
      if(overlaps(x0,z0,radius,c)){if(after+1e-10>=before)continue;return false;}
      if(sweptDiskHits(x0,z0,x1,z1,radius,c))return false;
    }
    return true;
  }
  return {ceilingSurfaceAt,hasVerticalClearance,canMoveSegment};
}
