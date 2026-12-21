// Read only the two layouts produced by Box Studio. Files stay on the device.
// Use the header because messaging apps can replace the name or MIME type.
async function readBoxAttachment(file){
  if(file.size>64*1024*1024)throw Error('Model too large');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const data=new DataView(bytes.buffer), decoder=new TextDecoder();
  const u32=offset=>data.getUint32(offset,true);
  function check(ok){if(!ok)throw Error('Unsupported box model');}
  function part(offset,size){
    check(Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(size)&&size>0&&offset+size<=bytes.length);
    return bytes.subarray(offset,offset+size);
  }
  let model,meters;
  const images=new Map();
  if(u32(0)===0x46546c67){
    check(u32(4)===2&&u32(8)===bytes.length&&u32(16)===0x4e4f534a&&u32(12)<65536);
    const doc=JSON.parse(decoder.decode(part(20,u32(12))));
    const bin=28+u32(12);
    check(doc.asset.generator==='Box Studio'&&u32(bin-4)===0x004e4942&&bin+u32(bin-8)===bytes.length);
    model=doc.images.length===7?BOX.models.split:BOX.models.full;
    check(doc.images.length===model.keys.length);
    // Earlier exports used a scale on the parent instead of scaled vertices.
    const position=doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    meters=doc.nodes[0].scale||[2*position.max[0],position.max[1],2*position.max[2]];
    for(const image of doc.images){
      const view=doc.bufferViews[image.bufferView];
      check(view.buffer===0&&view.byteOffset>=0);
      images.set(image.name,part(bin+view.byteOffset,view.byteLength));
    }
  }else{
    // USDZ entries are stored verbatim. Never decompress arbitrary ZIP files.
    let cursor=0;
    function entry(){
      check(u32(cursor)===0x04034b50&&data.getUint16(cursor+8,true)===0);
      const length=u32(cursor+18),nameSize=data.getUint16(cursor+26,true);
      const name=decoder.decode(part(cursor+30,nameSize));
      const start=cursor+30+nameSize+data.getUint16(cursor+28,true);
      check(start%64===0&&length===u32(cursor+22));
      cursor=start+length;
      return [name,part(start,length)];
    }
    const [name,layer]=entry();
    check(name==='Box.usdc'&&decoder.decode(layer.subarray(0,8))==='PXR-USDC');
    model=Object.values(BOX.models).find(m=>atob(m.crate).length===layer.length);
    check(model);
    const crate=new DataView(layer.buffer,layer.byteOffset,layer.length);
    meters=[0,8,16].map(i=>crate.getFloat64(model.offset+i,true));
    for(const key of model.keys){
      const [path,texture]=entry();
      check(path===key+'.jpg'||path===key+'.png');
      images.set(key,texture);
    }
    check(u32(cursor)===0x02014b50);
  }
  check(meters.length===3&&meters.every(v=>Number.isFinite(v)&&v>0&&v<=1000));
  const [l,h,d]=meters;
  const surfaces={};
  for(const key of model.keys){
    const texture=images.get(key);
    const jpeg=texture[0]===255&&texture[1]===216;
    check(jpeg||(texture[0]===137&&texture[1]===80));
    const image=new Image();
    const url=URL.createObjectURL(new Blob([texture],{type:jpeg?'image/jpeg':'image/png'}));
    try{
      image.src=url;
      await image.decode();
      check(image.naturalWidth<=1536&&image.naturalHeight<=1536);
      surfaces[key]=image;
    }finally{URL.revokeObjectURL(url);}
  }
  return {model,mm:[l*1000,d*1000,h*1000],surfaces};
}
