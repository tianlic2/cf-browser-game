export function hasDirectRainPath(brushes, ear, drop) {
  const dx=drop.x-ear.x, dy=drop.y-ear.y, dz=drop.z-ear.z;
  const xMin=Math.min(ear.x,drop.x), xMax=Math.max(ear.x,drop.x);
  const yMin=Math.min(ear.y,drop.y), yMax=Math.max(ear.y,drop.y);
  const zMin=Math.min(ear.z,drop.z), zMax=Math.max(ear.z,drop.z);
  const margin=.018/Math.max(.05,Math.hypot(dx,dy,dz));
  for(const brush of brushes){
    if(brush.h<yMin || brush.y0>yMax || brush.x+brush.hx<xMin || brush.x-brush.hx>xMax ||
      brush.z+brush.hz<zMin || brush.z-brush.hz>zMax)continue;
    let enter=margin, exit=1-margin;
    for(const [nx,ny,nz,plane] of brush.planes){
      const room=plane-nx*ear.x-ny*ear.y-nz*ear.z;
      const rate=nx*dx+ny*dy+nz*dz;
      if(Math.abs(rate)<1e-8){
        if(room<0){exit=-1;break;}
      }else if(rate>0)exit=Math.min(exit,room/rate);
      else enter=Math.max(enter,room/rate);
      if(exit<enter)break;
    }
    if(exit>=enter)return false;
  }
  return true;
}
