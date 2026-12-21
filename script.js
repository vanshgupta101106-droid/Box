'use strict';
const $=id=>document.getElementById(id);
const paths={
  folder:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8H3Z',
  pencil:'M4 16 16 4Q18 2 20 4T20 8L8 20L3 21Z M14 6L18 10',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  cube:'M12 2 21 7V17L12 22 3 17V7Z M3 7 12 12 21 7M12 12V22',
  down:'M6 9l6 6 6-6', plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M6 6l12 12M18 6 6 18',
  expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  collapse:'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  fit:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M12 9a3 3 0 1 0 .01 0',
  spin:'M9 7C5 8 2 9 2 12S6 17 12 17 22 15 22 12Q22 9 17 8M6 4l4 3-3 4M16 14l-4 3 4 3',
  ruler:'M2 16 16 2 22 8 8 22Z M6 12l3 3M10 8l2 2M14 4l3 3',
  drag:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0Z M12 6v4',
  size:'M4 10h14v11H4Z M4 6V3m0 1.5h14M18 3v3M21 10v11M2 10h4M2 21h4',
  palette:'M12 2a10 10 0 1 0 0 20q3 0 2-3t3-4q5 0 5-4 0-8-10-9 M7 9h.6M11 6.5h.6M16 8h.6M6.5 14h.6',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z M3 17l6-6 5 5 3-3 4 4M15 8a1.4 1.4 0 1 0 .1 0',
  undo:'M3 5V11h6 M3 11a9 9 0 1 1 2 7',
  phone:'M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5Q5 2 8 2M11 18h2',
  android:'M3 15a9 9 0 0 1 18 0ZM7 8 4 4M17 8l3-4M8 11h.6M15.5 11h.6M5 19h14',
  share:'M12 15V2M7 7l5-5 5 5M7 10H4v11h16V10h-3'
};
function icon(key) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
for(const node of document.querySelectorAll('[data-icon]')){
  node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon));
  if(node.ariaLabel) node.title=node.ariaLabel;
}
if(matchMedia('(pointer:coarse)').matches)$('zoomHint').innerHTML=icon('expand')+'Pinch to zoom';

const units={mm:1,cm:10,in:25.4};
const inputs=['length','width','height'].map($);
const colors={Kraft:'#cb9968',White:'#ffffff',Charcoal:'#303136',Sage:'#93ac95',Blue:'#819aba',Blush:'#eab6b4',Sand:'#e9d6b9'};
const names={front:'Front',back:'Back',left:'Left',right:'Right',top:'Top',bottom:'Bottom',topFront:'Top front',topBack:'Top back'};
const state={unit:'mm',mm:[300,200,150],color:colors.Kraft,sample:true,tape:true,model:BOX.models.full,images:{}};
const surfaces={};
const format=mm=>String(Number((mm/units[state.unit]).toPrecision(6)));
let revision=0, timer, pending=0, operation=0;
const cached={};
const viewer=createViewer(state,surfaces,format);
function rebuild(keys=state.model.keys){
  if(timer){clearTimeout(timer);timer=0;keys=state.model.keys;}
  for(const key of Object.keys(surfaces)){
    if(!state.model.keys.includes(key)||keys.includes(key)){
      surfaces[key].width=0;delete surfaces[key];
    }
  }
  for(const key of state.model.keys)if(!surfaces[key])surfaces[key]=Surfaces.render(key,state);
  viewer.request();
  invalidate();
}
function choose(id,index){
  Array.from($(id).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
}
function validate(){
  let valid=true;
  inputs.forEach((input,i)=>{
    const v=input.valueAsNumber*units[state.unit];
    const ok=Number.isFinite(v)&&v>0&&v<=1000000;
    input.setAttribute('aria-invalid',!ok);
    if(!ok)valid=false;
  });
  $('validation').textContent=valid?'':'Enter three positive dimensions up to 1,000 m.';
  $('export').disabled=!valid||pending>0;
  return valid;
}
inputs.forEach((input,i)=>{
  input.oninput=()=>{
    if(!validate())return;
    // Preserve exact dimensions of fields that were only reformatted on unit change.
    inputs.forEach((field,j)=>{
      if(j===i||field.value!==format(state.mm[j]))state.mm[j]=field.valueAsNumber*units[state.unit];
    });
    clearTimeout(timer);timer=setTimeout(()=>rebuild(),110);
  };
  input.onfocus=()=>input.select();
});
Array.from($('units').children).forEach((button,i)=>button.onclick=()=>{
  if(!validate()){inputs.find(f=>f.getAttribute('aria-invalid')==='true').focus();return;}
  state.unit=button.textContent;choose('units',i);
  inputs.forEach((field,j)=>field.value=format(state.mm[j]));
  viewer.request();
});
function setColor(name,value){
  state.color=value;$('colorName').textContent=name;
  for(const btn of $('palette').querySelectorAll('button'))btn.setAttribute('aria-pressed',btn.title===name);
  $('custom').parentNode.classList.toggle('chosen',name.startsWith('#'));
  rebuild();
}
for(const [name,color] of Object.entries(colors)){
  const btn=document.createElement('button');
  btn.title=name;btn.setAttribute('aria-label',name);btn.style.background=color;
  btn.setAttribute('aria-pressed',color===state.color);
  if(['Sand','White','Blush'].includes(name))btn.style.setProperty('--tick','#333');
  btn.onclick=()=>setColor(name,color);
  $('palette').insertBefore(btn,$('custom').parentNode);
}
$('custom').onchange=e=>setColor(e.target.value.toUpperCase(),e.target.value);
$('tape').onchange=e=>{state.tape=e.target.checked;rebuild();};
Array.from($('lid').children).forEach((btn,i)=>btn.onclick=()=>{
  state.model=i?BOX.models.split:BOX.models.full;
  choose('lid',i);renderFaces();rebuild([]);
});

function diagram(key) {
  const left='M3 7L12 12V22L3 17Z',right='M12 12L21 7V17L12 22Z',top='M3 7L12 2L21 7L12 12Z';
  const active={front:left,back:right,right,left,top,bottom:top,topFront:'M3 7L7.5 4.5L16.5 9.5L12 12Z',topBack:'M7.5 4.5L12 2L21 7L16.5 9.5Z'};
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><g '+(key==='bottom'?'transform="translate(0,24) scale(1,-1)"':'')+'><path fill="#f4f5f6" d="'+left+right+top+'"/><path fill="#ffab81" stroke="#f2682c" d="'+active[key]+'"/></g></svg>';
}
function renderFaces(){
  $('faces').replaceChildren();
  const keys=state.model===BOX.models.full?['front','back','left','right','top','bottom']:['front','back','left','right','topFront','topBack','bottom'];
  for(const key of keys){
    const face=document.createElement('div'), label=names[key];
    face.className='face';
    const image=state.images[key];
    face.innerHTML=diagram(key)+'<span>'+label+'</span><input class="file" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload '+label+'">';
    const input=face.querySelector('input');
    input.onchange=()=>loadImage(key,input.files[0]);
    face.ondragover=e=>{e.preventDefault();face.classList.add('over');};
    face.ondragleave=()=>face.classList.remove('over');
    face.ondrop=e=>{e.preventDefault();face.classList.remove('over');loadImage(key,e.dataTransfer.files[0]);};
    if(image){
      face.classList.add('loaded');
      const thumb=document.createElement('img');thumb.alt='';thumb.src=image.thumb;
      face.firstChild.replaceWith(thumb);
      const remove=document.createElement('button');
      remove.className='remove';remove.setAttribute('aria-label','Remove '+label);
      remove.innerHTML=icon('close');
      remove.onclick=()=>{image.width=0;delete state.images[key];renderFaces();rebuild([key]);};
      face.append(remove);
    } else face.insertAdjacentHTML('beforeend',icon('plus'));
    $('faces').append(face);
  }
  $('clear').hidden=!state.sample&&!Object.keys(state.images).length;
  $('clear').textContent=state.sample?'Clear sample':'Clear all';
}
const loading={};
async function loadImage(key,file){
  if(!file)return;
  const token=++operation;loading[key]=token;
  pending++;validate();
  $('artStatus').textContent='';
  const url=URL.createObjectURL(file);
  try{
    if(!/^image\/(png|jpeg|webp)$/i.test(file.type))throw Error('Choose a PNG, JPG or WebP image.');
    const img=new Image();img.src=url;await img.decode();
    if(loading[key]!==token)return;
    const k=Math.min(1,1536/Math.max(img.naturalWidth,img.naturalHeight));
    const image=Surfaces.canvas(Math.max(1,Math.round(img.naturalWidth*k)),Math.max(1,Math.round(img.naturalHeight*k)));
    image.getContext('2d').drawImage(img,0,0,image.width,image.height);
    const thumb=Surfaces.canvas(80,80);thumb.getContext('2d').drawImage(image,0,0,80,80);
    image.thumb=thumb.toDataURL();
    if(state.images[key])state.images[key].width=0;
    state.images[key]=image;
    const sample=state.sample;state.sample=false;
    renderFaces();rebuild(sample?state.model.keys:[key]);
  }catch(e){
    if(loading[key]===token)$('artStatus').textContent='Could not read '+names[key]+'. Try a smaller PNG, JPG or WebP.';
  }finally{URL.revokeObjectURL(url);pending--;validate();}
}
$('clear').onclick=()=>{
  for(const key in loading)delete loading[key];
  for(const image of Object.values(state.images))image.width=0;
  state.images={};state.sample=false;$('artStatus').textContent='';
  renderFaces();rebuild();
};
$('help').onclick=()=>$('guide').showModal();
$('openModel').onclick=()=>$('attachment').click();
$('attachment').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  e.target.value='';
  $('openModel').disabled=true;
  try{
    const model=await readBoxAttachment(file);
    if(!document.querySelector('dialog[open]')&&!document.body.classList.contains('expanded'))
      viewer.inspect(model,file.name);
  }catch{
    alert('Select a complete GLB or USDZ exported by Box Studio. Keep the USDZ in one piece, even if it appears as ZIP.');
  }finally{$('openModel').disabled=false;}
};
$('toPreview').onclick=()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
$('reset').onclick=()=>{ $('confirm').returnValue='';$('confirm').showModal(); };
$('confirm').onclose=()=>{if($('confirm').returnValue==='reset')location.reload();};
$('rename').onclick=()=>{$('name').focus();$('name').select();};
function resizeName(){
  const ctx=Surfaces.canvas(1,1).getContext('2d');
  const style=getComputedStyle($('name'));
  ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  $('name').style.width=Math.max(40,Math.ceil(ctx.measureText($('name').value).width)+13)+'px';
}
const project=document.querySelector('.project');
function positionName(){
  const sibling=matchMedia('(max-width:540px)').matches?document.querySelector('aside'):$('openModel');
  if(project.nextElementSibling!==sibling)sibling.before(project);
  resizeName();
}
document.fonts.ready.then(resizeName);
window.addEventListener('resize',positionName);
$('name').oninput=resizeName;
$('name').onblur=()=>{$('name').value=$('name').value.trim()||'Untitled box';resizeName();};
$('name').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
positionName();
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('.close')?.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
}

const types={usdz:'model/vnd.usdz+zip',glb:'model/gltf-binary'};
const quick=$('quick').querySelector('a');
const statusFor=key=>$(key).querySelector('[role=status]');
if(/Android/i.test(navigator.userAgent))$('formats').prepend($('glb'));
let snapshotURL,proofNumber=0;
$('output').addEventListener('close',()=>{
  proofNumber++;
  if(snapshotURL)URL.revokeObjectURL(snapshotURL);
  $('proof').removeAttribute('href');$('proof').setAttribute('aria-disabled',true);
});
function invalidate(){
  revision++;
  for(const key in cached){
    URL.revokeObjectURL(cached[key].url);
    if(cached[key].preview)URL.revokeObjectURL(cached[key].preview);
    $(key).querySelector('.filename').textContent='';
    delete cached[key];
  }
  $('quick').hidden=true;quick.removeAttribute('href');
  for(const a of document.querySelectorAll('.save')){
    a.removeAttribute('href');a.setAttribute('aria-disabled','true');
    a.nextElementSibling.hidden=true;a.nextElementSibling.onclick=null;
  }
}
async function encode(key){
  // Surfaces already include the background beneath transparent artwork.
  const blob=await new Promise(resolve=>surfaces[key].toBlob(resolve,'image/jpeg',.93));
  if(blob?.type!=='image/jpeg')throw Error('JPEG encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}
function enable(key,bytes,stem){
  const section=$(key), a=section.querySelector('.save'), btn=section.querySelector('button');
  const file=new File([bytes],stem+'.'+key,{type:types[key]});
  // Keep the +zip MIME suffix out of the download path. Quick Look and
  // the OS share sheet still receive the original typed, named File.
  const download=key==='usdz'?file.slice(0,file.size,'application/octet-stream'):file;
  const url=URL.createObjectURL(download);
  cached[key]={url,file};
  a.href=url;a.download=file.name;a.removeAttribute('aria-disabled');
  section.querySelector('.filename').textContent=file.name+' · '+(file.size/1000000).toFixed(2)+' MB';
  const note=statusFor(key);note.textContent='';
  // Optional platform integrations must never block the standard file link.
  try{
    if(key==='usdz'&&quick.relList.supports?.('ar')){
      cached[key].preview=URL.createObjectURL(file);
      quick.href=cached[key].preview;$('quick').hidden=false;
    }
    const data={files:[file]};
    if(navigator.share&&navigator.canShare?.(data)){
      btn.hidden=false;
      btn.onclick=async()=>{
        try{await navigator.share(data);}
        catch(err){if(err.name!=='AbortError')note.textContent='Please use Download and attach the file manually.';}
      };
    }
  }catch(error){console.warn('Native preview or sharing unavailable',error);}
}
$('export').onclick=async()=>{
  if(!validate()||pending)return;
  if(timer){clearTimeout(timer);rebuild();timer=0;}
  const stem=$('name').value.trim().replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'-')
    .replace(/[. ]+$/g,'').replace(/(\.(usdz|glb|zip|png))+$/i,'').replace(/^[. ]+|[. ]+$/g,'')||'Box';
  $('summary').textContent=stem+'  ·  '+state.mm.map(format).join(' × ')+' '+state.unit;
  if(!cached.usdz||!cached.glb||cached.glb.file.name!==stem+'.glb')invalidate();
  const id=revision;
  $('output').showModal();
  $('proof').hidden=false;
  const number=++proofNumber;
  viewer.snapshot().then(blob=>{
    if(!$('output').open||number!==proofNumber||id!==revision)return;
    if(!blob){$('proof').hidden=true;return;}
    snapshotURL=URL.createObjectURL(blob);
    $('proof').href=snapshotURL;$('proof').download=stem+'.png';
    $('proof').removeAttribute('aria-disabled');
  }).catch(()=>{$('proof').hidden=true;});
  if(cached.usdz&&cached.glb)return;
  const [l,d,h]=state.mm;
  const meters=[l/1000,h/1000,d/1000], model=state.model;
  for(const key in types)statusFor(key).textContent='Preparing file…';
  let images;
  try{
    images={};
    for(const key of model.keys){
      images[key]=await encode(key);
      if(id!==revision)return;
    }
  }catch(err){
    if(id===revision)for(const key in types)statusFor(key).textContent='Unable to encode artwork. Try a smaller image.';
    return;
  }
  if(id!==revision)return;
  for(const key in types){
    try{enable(key,ExportBox[key](model,meters,images),stem);}
    catch(err){
      console.error(err);statusFor(key).textContent='Could not prepare '+key.toUpperCase()+'. Close and retry.';
    }
  }
};
renderFaces();
rebuild();
