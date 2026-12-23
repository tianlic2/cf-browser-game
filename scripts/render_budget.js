// Resolution is a visual budget only: CSS/HUD, FOV, input, simulation and rays
// never use it. Start at native where possible, then reduce sustained GPU load.
export class RenderBudget {
  constructor({maxPixels=3000000,maxDpr=1.75}={}) {
    this.maxPixels=maxPixels;this.maxDpr=maxDpr;this.scale=1;this.base=1;
    this.ratio=1;this.samples=[];this.activeSince=null;this.lastChange=0;this.fastSince=null;
  }
  setViewport(width,height,dpr=1) {
    this.base=Math.min(Math.max(.5,dpr||1),this.maxDpr,Math.sqrt(this.maxPixels/Math.max(1,width*height)));
    this.ratio=this.target();this.samples.length=0;return this.ratio;
  }
  target(){return this.base*this.scale;}
  sample(ms,now,active,exterior=false,viewport=exterior) {
    if(this.exterior!==exterior){
      this.samples.length=0;this.fastSince=null;this.exterior=exterior;
    }
    if(!active){this.samples.length=0;this.activeSince=null;this.fastSince=null;return null;}
    if(this.activeSince===null)this.activeSince=now;
    // Hidden tabs, debugger stalls and one-off loading/GC pauses are not a GPU
    // quality signal. Require a sustained window and a long resize cooldown.
    if(ms>=250){this.samples.length=0;this.activeSince=now;this.fastSince=null;return null;}
    // Outdoor turns regularly span both a dense canopy and an open wall.
    // React to repeated missed refreshes within the first sweep. Unlike a
    // resize, these steps change only a viewport in a preallocated canvas.
    const windowSize=exterior?48:90;
    if(now-this.activeSince<(exterior?950:3000)||ms<=0)return null;
    this.samples.push(ms);if(this.samples.length>windowSize)this.samples.shift();
    if(this.samples.length<windowSize||now-this.lastChange<(exterior?1700:4000))return null;
    let over22=0,under18=0,missed=0,slow=0;
    for(const interval of this.samples){
      if(interval>22)over22++;
      if(interval<17.8)under18++;
      if(interval>24)missed++;
      if(interval>18.5)slow++;
    }
    let next=this.scale;
    if(over22>=windowSize/2){
      next=Math.max(.64,this.scale-(exterior ? .16 : .08));
      this.fastSince=null;
    }else if(exterior&&(missed>=6||slow>=16)){
      // Protect fine edges for occasional judder. More sustained pressure
      // (e.g. 40-45 fps) can go one step further before reducing effects.
      const floor=missed>=16||slow>=32 ? .72 : .8;
      if(this.scale>floor)next=Math.max(floor,this.scale-.08);
      this.fastSince=null;
    }else if(exterior?under18>=45&&missed<=1:under18>=46){
      this.fastSince??=now;
      if(now-this.fastSince>8000)next=Math.min(1,this.scale+.04);
    }else this.fastSince=null;
    if(next===this.scale)return null;
    const previous=this.scale;this.scale=next;const ratio=this.target();
    // On high-DPI displays even a small device-ratio change can cover a
    // large number of pixels. Only suppress it on the canvas resize path.
    if(!viewport&&Math.abs(ratio-this.ratio)<.035){this.scale=previous;return null;}
    this.ratio=ratio;this.lastChange=now;this.samples.length=0;this.fastSince=null;return ratio;
  }
  stats(){return {pixelRatio:+this.ratio.toFixed(3),nativeBudget:+this.base.toFixed(3),scale:+this.scale.toFixed(2),maxPixels:this.maxPixels};}
}

// Keep the allocated, capped drawing buffer during combat. On some WebGL
// drivers changing canvas.width/height synchronously stalls for several
// frames. Draw into a smaller bottom-left viewport and let the existing
// overflow-hidden container present that rectangle at the original size.
export function setRenderArea(renderer,width,height,scale){
  const canvas=renderer.domElement,style=canvas.style;
  if(scale>=1||!canvas.width||!canvas.height){
    renderer.setViewport(0,0,width,height);
    style.transform=style.transformOrigin='';
    return;
  }
  const w=Math.max(1,Math.floor(canvas.width*scale));
  const h=Math.max(1,Math.floor(canvas.height*scale));
  const ratio=renderer.getPixelRatio();
  // Three floors each dimension after multiplying by the device ratio.
  renderer.setViewport(0,0,(w+.001)/ratio,(h+.001)/ratio);
  style.transformOrigin='0 100%';
  style.transform='scale('+canvas.width/w+','+canvas.height/h+')';
}
