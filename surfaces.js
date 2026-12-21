// Generate one reusable opaque print per face, shared by the viewer and both exports.
const Surfaces = (() => {
  function canvas(w,h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // Deterministic fiber texture keeps the paper stable while the camera moves.
  const paper = canvas(128,128);
  const ctx = paper.getContext('2d');
  let seed = 777;
  function rand() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  const pixels = ctx.createImageData(128,128);
  for(let i=0;i<pixels.data.length;i+=4) {
    const v = rand();
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v>.5?255:0;
    pixels.data[i+3]=Math.floor(Math.pow(Math.abs(v-.5)*2,3)*6)*4;
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<390;i++) {
    ctx.fillStyle=rand()>.55?'#5227002b':'#fffad52b';
    ctx.fillRect(rand()*128,rand()*128,rand()*3,rand()*1.3);
  }
  function stamp(c, face, w, h, ink) {
    c.save();
    c.fillStyle=c.strokeStyle=ink;
    if(face==='front'||face==='back') {
      const size=Math.min(w/1000,h/435);
      c.translate(w/2,h/2);
      c.scale(size,size);
      c.font='bold 154px Arial, sans-serif';
      c.textBaseline='middle';
      if ('letterSpacing' in c) c.letterSpacing='-9px';
      const textWidth=c.measureText('Forma').width;
      c.translate(-(textWidth+162)/2,0);
      // Three staggered folds form the sample print mark.
      for(let i=0;i<3;i++){
        const y=i*44, length=135-i*27;
        c.beginPath(); c.moveTo(0,y-32); c.lineTo(31,y-68);
        c.lineTo(length,y-68); c.lineTo(length-31,y-32); c.fill();
      }
      c.fillText('Forma',155,9);
    } else if(face==='right'||face==='left') {
      const size=Math.min(w/730,h/500);
      c.translate(w*.1,h*.89);
      c.scale(size,size);
      c.lineWidth=4.5;
      c.lineCap='round'; c.lineJoin='round';
      // Handling symbols and a decorative barcode.
      const path=d=>c.stroke(new Path2D(d));
      path('M2 -8H54 M15 -16V-56 M6 -45L15 -56L24 -45 M40 -16V-56 M31 -45L40 -56L49 -45');
      c.translate(72,0);
      path('M9 -54H46V-42Q46 -24 27 -24Q9 -24 9 -42Z M27 -24V-8 M14 -8H40 M23 -54L29 -43L23 -40L30 -32');
      c.translate(70,0);
      c.fill(new Path2D('M0 -32Q5 -55 28 -55Q51 -55 56 -32Q47 -37 38 -32Q28 -37 18 -32Q9 -37 0 -32'));
      path('M28 -56V-59M28 -35V-13Q28 -2 18 -9');
      c.translate(-142,0);
      const start=w*.8/size-146;
      for(let x=0,i=1;x<146;i++) {
        const bw=[2,4,1,2,5,3,2,1,2,4,2][i%11];
        c.fillRect(start+x,-66,bw,58); x+=bw+1+(i%3);
      }
    }
    c.restore();
  }

  function render(key,state) {
    const [l,d,h]=state.mm;
    const side=key==='left'||key==='right', top=key.startsWith('top');
    const a=side?d:l, b=top?(key==='top'?d:d/2):key==='bottom'?d:h;
    const image=state.images[key];
    const limit=image?Math.min(1536,Math.max(768,image.width,image.height)):state.sample&&!top&&key!=='bottom'?1080:640;
    const w=Math.max(2, Math.round(limit*Math.min(1,a/b)));
    const height=Math.max(2, Math.round(limit*Math.min(1,b/a)));
    const surface=canvas(w,height);
    const c=surface.getContext('2d',{alpha:false});
    c.fillStyle=state.color;
    c.fillRect(0,0,w,height);
    c.globalAlpha=state.color==='#cb9968'?1:.46;
    c.fillStyle=c.createPattern(paper,'repeat');
    c.fillRect(0,0,w,height);
    c.globalAlpha=1;
    const [r,g,blue]=state.color.slice(1).match(/../g).map(v=>parseInt(v,16));
    if(state.sample) stamp(c,key,w,height,r*.3+g*.6+blue*.1>118?'#28221d':'#faf6ee');
    if(image){
      c.imageSmoothingQuality='high';
      c.drawImage(image,0,0,w,height);
    }
    if(state.tape&&(top||key==='bottom'||side)) {
      c.save();
      if(side) {c.translate(w,0); c.rotate(Math.PI/2);}
      const length=side?height:w, cross=side?w:height;
      const split=top&&key!=='top';
      const half=cross*(split?.23:.115), mid=split?0:cross/2;
      const strip=(x,len)=>{
        const grad=c.createLinearGradient(0,mid-half,0,mid+half);
        grad.addColorStop(0,'#fff6d14a'); grad.addColorStop(.07,'#fff6d128');
        grad.addColorStop(.48,'#fff8d833'); grad.addColorStop(.51,'#e6ce9f47');
        grad.addColorStop(.94,'#fff6da35'); grad.addColorStop(1,'#fff3c460');
        c.fillStyle=grad; c.fillRect(x,mid-half,len,half*2);
        c.strokeStyle='#5d370f30'; c.lineWidth=1.5; c.strokeRect(x,mid-half,len,half*2);
        if(!side){
          c.fillStyle='#4626158c'; c.fillRect(x,mid-1.5,len,3);
          c.fillStyle='#ffffff55'; c.fillRect(x,mid+1.5,len,1.5);
        }
      };
      if(side){strip(0,length*.22);strip(length*.78,length*.22);}
      else strip(0,length);
      c.restore();
    }
    c.strokeStyle='#55321133';c.lineWidth=3;c.strokeRect(0,0,w,height);
    c.strokeStyle='#ffffff48';c.lineWidth=2;c.strokeRect(2,2,w-4,height-4);
    return surface;
  }
  return {canvas,render};
})();
