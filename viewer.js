// Orthographic projection. Planar faces map exactly by an affine transform,
// so this renderer also works on devices without hardware WebGL.
function createViewer(editor, prints, format) {
  let attachment=null;
  const canvas = document.querySelector('#preview'), stage=canvas.parentNode;
  const el=id=>document.getElementById(id);
  const home=[.61,.38], pi=Math.PI;
  const angles=[home,[0,0],[pi/2,0],[pi,0],[-pi/2,0],[0,pi/2],[0,-pi/2]];
  let [yaw,pitch]=home, zoom=1, target=1, spin=false, dims=true;
  let panX=0, panY=0, frame=0, last=0;
  const pointers=new Map();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));

  function draw(output=canvas){
    const state=attachment||editor, surfaces=attachment?.surfaces||prints;
    const proof=output!==canvas;
    const ctx=output.getContext('2d');
    const w=proof?960:canvas.clientWidth, h=proof?760:canvas.clientHeight;
    if (!w||!h) return;
    const density=proof?2:Math.min(window.devicePixelRatio||1, 2.5, Math.sqrt(7000000/(w*h)));
    if(output.width!==Math.round(w*density)||output.height!==Math.round(h*density)){
      output.width=Math.round(w*density);output.height=Math.round(h*density);
    }
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,w,h);
    if(proof){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);}
    const compact=w<550||h<530;
    const [l,d,t]=state.mm;
    const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
    const bw=l*Math.abs(cy)+d*Math.abs(sy);
    const bh=(l*Math.abs(sy)+d*Math.abs(cy))*Math.abs(sp)+t*cp;
    const diagonal=Math.hypot(l,d);
    const fixed=el('view').selectedIndex!==0;
    const fitWidth=fixed?bw:diagonal;
    const fitHeight=fixed?bh:Math.max(bh,diagonal*Math.sin(home[1])+t*Math.cos(home[1]));
    const scale=proof?Math.min(w*.79/bw,h*.76/bh):zoom*Math.min(w*(compact?.73:.68)/fitWidth,
      Math.max(95,h-(compact?125:200))*.78/fitHeight);
    const cx=w/2+(proof?0:panX*w), center=h/2-(proof?0:compact?6:26)+(proof?0:panY*h);
    function project([x,y,z]){
      const X=x*l,Z=z*d,Y=(y-.5)*t;
      return [cx+scale*(X*cy-Z*sy),center+scale*((X*sy+Z*cy)*sp-Y*cp)];
    }
    function path(points){
      ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p)); ctx.closePath();
    }
    // Contact shadow follows the projected footprint, disappearing underneath.
    if(pitch>=0){
      const bottom=BOX.faces.bottom.map(project);
      const blur=clamp(bw*scale*.052,7,46);
      ctx.save();
      for(const [radius,alpha] of [[blur,.22],[blur*.29,.14]]){
        ctx.shadowBlur=radius*density;ctx.shadowColor='rgba(32,23,14,'+alpha+')';
        ctx.shadowOffsetY=radius*density*.36;
        ctx.fillStyle='#493526';path(bottom);ctx.fill();
      }
      ctx.restore();
    }
    const visible={front:cy*cp,back:-cy*cp,left:-sy*cp,right:sy*cp,bottom:-sp,top:sp};
    const light={front:0.01,back:.055,left:.18,right:.21,bottom:.24,top:-.16};
    for(const key of state.model.keys){
      const face=key.startsWith('top')?'top':key;
      if(visible[face]<.00001) continue;
      const surface=surfaces[key];
      const pts=BOX.faces[key].map(project);
      const [bl,,tr,tl]=pts, a=surface.width, b=surface.height;
      ctx.save();
      ctx.transform((tr[0]-tl[0])/a,(tr[1]-tl[1])/a,(bl[0]-tl[0])/b,(bl[1]-tl[1])/b,...tl);
      ctx.drawImage(surface,0,0);
      const shade=light[face]*(1-.67*Math.pow(visible[face],8));
      const gradient=ctx.createLinearGradient(0,0,a,b);
      const rgb=shade<0?'255,249,239':'30,23,15';
      gradient.addColorStop(0,'rgba('+rgb+','+Math.max(0,Math.abs(shade)-.035)+')');
      gradient.addColorStop(1,'rgba('+rgb+','+(Math.abs(shade)+.048)+')');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,a,b);
      ctx.restore();
      path(pts);ctx.lineWidth=.85;ctx.strokeStyle='rgba(64,42,23,.28)';ctx.stroke();
    }

    if(!dims||(!proof&&(zoom>1.08||pointers.size||spin)))return;
    function guide(start,end,value){
      const a=project(start), b=project(end);
      const x=b[0]-a[0], y=b[1]-a[1], len=Math.hypot(x,y);
      if(len<8)return;
      let angle=Math.atan2(y,x);
      if(angle>pi/2)angle-=pi;
      if(angle< -pi/2)angle+=pi;
      let nx=-Math.sin(angle),ny=Math.cos(angle);
      const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
      if(nx*(mx-cx)+ny*(my-center)<0){nx*=-1;ny*=-1;}
      const offset=compact?15:27;
      const label=attachment?Number(value.toPrecision(6))+' mm':format(value)+' '+state.unit;
      ctx.save();
      ctx.font='550 '+(compact?11:13)+'px Inter, sans-serif';
      const width=ctx.measureText(label).width+12;
      if(len<width+10){ctx.restore();return;}
      ctx.translate(mx+nx*offset,my+ny*offset);ctx.rotate(angle);
      ctx.lineWidth=1;ctx.strokeStyle='#9399a3';ctx.beginPath();
      for(const sign of [-1,1]){
        const edge=sign*len/2;
        ctx.moveTo(sign*width/2,0);ctx.lineTo(edge,0);
        ctx.moveTo(edge,-4);ctx.lineTo(edge,4);
      }
      ctx.stroke(); ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#525964';
      ctx.fillText(label,0,1);ctx.restore();
    }
    const sx=sy>=0?.5:-.5, sz=cy>=0?.5:-.5, base=sp>=0?0:1;
    guide([-sx,base,sz],[sx,base,sz],l);
    guide([sx,base,sz],[sx,base,-sz],d);
    guide([-sx,0,sz],[-sx,1,sz],t);
  }
  function animate(now){
    frame=0;
    const delta=clamp(now-last,1,45); last=now;
    if(spin)yaw=wrap(yaw+delta*.00042);
    zoom+= (target-zoom)*(reduce.matches?1:1-Math.exp(-delta/78));
    if(Math.abs(zoom-target)<.001)zoom=target;
    if(zoom<=1)panX=panY=0;
    el('zoom').textContent=Math.round(zoom*100)+'%';
    draw();
    if(spin||zoom!==target) request();
  }
  function request(){if(!frame)frame=requestAnimationFrame(animate);}
  function setZoom(value){
    target=clamp(value,.45,4);
    el('minus').disabled=target<=.45;el('plus').disabled=target>=4;
    request();
  }
  function rotate(dx,dy){
    yaw=wrap(yaw-dx*.009); pitch=clamp(pitch+dy*.008,-pi/2,pi/2);
    el('view').selectedIndex=0;request();
  }
  function auto(on){
    spin=on;el('spin').setAttribute('aria-pressed',on);
    if(on) el('view').selectedIndex=0;
    request();
  }
  function preset(i=0){
    auto(false);el('view').selectedIndex=i;
    [yaw,pitch]=angles[i];panX=panY=0;setZoom(1);
  }
  function expand(){
    const active=document.body.classList.toggle('expanded');
    const btn=el('expand');
    const closing=!active&&attachment;
    if(closing){
      attachment=null;
      el('previewName').textContent='Live preview';
      preset();
    }
    btn.title=attachment?'Close model':active?'Exit expanded view':'Expand preview';
    btn.setAttribute('aria-label',btn.title);
    btn.innerHTML=icon(attachment?'close':active?'collapse':'expand');
    for(const node of document.querySelectorAll('header,aside,.project'))node.inert=active;
    (closing?el('openModel'):btn).focus({preventScroll:true});request();
  }
  function inspect(model,name){
    attachment=model;
    el('previewName').textContent=name;
    preset();
    expand();
  }
  el('expand').onclick=expand;
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.classList.contains('expanded'))expand();
  });
  el('view').onchange=e=>preset(e.target.selectedIndex);
  el('home').onclick=()=>preset();
  el('zoom').onclick=()=>setZoom(1);
  el('plus').onclick=()=>setZoom(target*1.2);
  el('minus').onclick=()=>setZoom(target/1.2);
  el('spin').onclick=()=>auto(!spin);
  el('measure').onclick=e=>{dims=!dims;e.currentTarget.setAttribute('aria-pressed',dims);request();};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?300:1);
    setZoom(target*Math.exp(-clamp(pixels*(e.ctrlKey?.009:.0015),-.32,.32)));
  },{passive:false});
  canvas.onkeydown=e=>{
    const actions={'+':'plus','=':'plus','-':'minus','0':'home'};
    const moves={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,10],ArrowDown:[0,-10]};
    if(actions[e.key])el(actions[e.key]).click();
    else if(moves[e.key]){auto(false);rotate(...moves[e.key]);}
    else return;
    e.preventDefault();
  };
  function distance(){
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);auto(false);
  };
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY;
    const prev=pointers.size===2?distance():0;
    pointers.set(e.pointerId,e);
    if(prev)setZoom(target*distance()/prev);
    if(prev||e.shiftKey){
      const factor=prev?.5:1;
      const bound=Math.max(0,(target-1)*.37);
      panX=clamp(panX+factor*dx/canvas.clientWidth,-bound,bound);
      panY=clamp(panY+factor*dy/canvas.clientHeight,-bound,bound);
      request();
    } else rotate(dx,dy);
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    pointers.delete(e.pointerId);request();
  };
  canvas.ondblclick=()=>preset();
  new ResizeObserver(request).observe(stage);
  document.fonts.ready.then(request);
  function snapshot(){
    auto(false);
    const out=document.createElement('canvas');
    draw(out);
    return new Promise(resolve=>out.toBlob(blob=>{out.width=0;resolve(blob);},'image/png'));
  }
  return {request,preset,snapshot,inspect};
}
