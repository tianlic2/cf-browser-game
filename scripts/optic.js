// Etched graduation in milliradians, derived from the camera's vertical
// projection once per power. No second camera, scene readback or RAF.
export function engraveScope(scope, low, high, base) {
  const focal = fov => 500 / Math.tan(fov * Math.PI / 360);
  const plates = [low,high].map((fov,index)=>{
    const step = index ? 5 : 20;
    const f = focal(fov);
    const project = mil => +(f*Math.tan(.001*mil)).toFixed(2);
    let ticks='',posts='',dots='',labels='';
    const mark=(x,y,w,h)=>'M'+x+' '+y+'h'+w+'v'+h+'h'+(-w)+'Z';
    for(const side of [-1,1]){
      // A floating central point with an uncluttered gap.
      ticks+='M'+side*7+' 0H'+side*261+'M0 '+side*7+'V'+side*261;
      for(let n=1;n<=6;n++){
        const x=side*project(n*step);
        ticks+='M'+x+' -9v18';
        if(side>0||n<=3)ticks+='M-9 '+x+'h18';
        if(n%2===0 && n<6)labels+='<text x="'+x+'" y="30">'+(n*step)+'</text>';
        for(let i=1;i<(index?5:4);i++){
          if(!index && i!==2 || n===1 && i<2)continue;
          const j=side*project((n-1+i/(index?5:4))*step);
          const a=index?3.2:4.4;
          ticks+='M'+j+' '+(-a)+'v'+a*2;
          if(side>0)ticks+='M-'+a+' '+j+'h'+a*2;
        }
        if(index&&n>1&&n<6){
          for(let i=1;i<=n;i++)dots+=mark(side*project(i*step)-1.5,Math.round(Math.tan(n*.001*step)*f)-1.5,3,3);
        }
      }
      posts+='M'+(side*251)+' 0l'+(side*25)+' -3H'+side*455+'v6H'+side*276+'Z';
    }
    const power=(f/focal(base)).toFixed(1);
    return '<g class="sc-power-'+(index+1)+'"><path d="'+ticks+'" fill="none" stroke-width="1.3"/>'+
      '<path d="'+dots+'"/><g><path d="'+posts+'"/><path transform="rotate(90)" d="'+posts+'"/></g>'+
      '<g class="sc-figures">'+labels+'</g><text class="sc-power" x="0" y="315">'+power+'×</text></g>';
  });
  scope.querySelector('.sc-scale').innerHTML=plates.join('');
}
