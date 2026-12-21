// Both writers take opaque JPEGs and [length, height, width] in meters.
// The scene origin is at the center of the bottom face in both viewers.
const ExportBox = (() => {
  const encoder = new TextEncoder();
  function usdz(model, meters, images) {
    // Copy the immutable OpenUSD crate. Only its double3 scale varies.
    const layer = Uint8Array.from(atob(model.crate), c => c.charCodeAt(0));
    const view = new DataView(layer.buffer);
    meters.forEach((value, i) => view.setFloat64(model.offset + 8 * i, value, true));

    const archive = {};
    let offset = 0;
    function store(name, bytes) {
      // USDZ requires uncompressed entries and each payload on a 64-byte boundary.
      const start = offset + 30 + encoder.encode(name).length + 4;
      const padding = (64 - start % 64) % 64;
      archive[name] = [bytes, {level: 0, extra: {0x1986: new Uint8Array(padding)}}];
      offset = start + padding + bytes.length;
    }
    store('Box.usdc', layer);
    for (const face of model.keys) store(face + '.jpg', images[face]);
    return fflate.zipSync(archive, {level: 0});
  }

  // Clamp the edges of non-power-of-two textures on mobile GPUs.
  function glb(model, meters, images) {
    const doc = {
      asset: {version:'2.0', generator:'Box Studio'}, scene:0,
      scenes:[{nodes:[0]}], nodes:[{name:'Box',children:[]}],
      samplers:[{magFilter:9729,minFilter:9729,wrapS:33071,wrapT:33071}],
      meshes:[], materials:[], textures:[], images:[], buffers:[],
      bufferViews:[], accessors:[]
    };
    const parts = [];
    let size = 0;
    function append(array, target) {
      const byteLength = array.byteLength;
      const id = doc.bufferViews.push({buffer:0,byteOffset:size,byteLength,target}) - 1;
      const pad = (4 - byteLength % 4) % 4;
      parts.push(new Uint8Array(array.buffer, array.byteOffset, byteLength), new Uint8Array(pad));
      size += byteLength + pad;
      return id;
    }
    function floats(rows, range = false) {
      const type = 'VEC' + rows[0].length;
      const bufferView = append(new Float32Array(rows.flat()), 34962);
      const acc = {bufferView, componentType:5126, count:rows.length, type};
      if (range) {
        acc.min = rows[0].map((_, i) => Math.min(...rows.map(row => row[i])));
        acc.max = rows[0].map((_, i) => Math.max(...rows.map(row => row[i])));
      }
      return doc.accessors.push(acc) - 1;
    }
    const indices = doc.accessors.push({bufferView:append(new Uint16Array([0,1,2,0,2,3]),34963),
      componentType:5123, count:6, type:'SCALAR'}) - 1;
    const uv = floats([[0,1],[1,1],[1,0],[0,0]]);
    const normals = {front:[0,0,1],back:[0,0,-1],left:[-1,0,0],right:[1,0,0],bottom:[0,-1,0]};
    model.keys.forEach((name,i) => {
      // Bake the physical size into vertices so readers need no parent scale.
      const positions = BOX.faces[name].map(p => p.map((v,j) => Math.fround(v * meters[j])));
      const attributes = {
        POSITION:floats(positions,true),
        NORMAL:floats(Array(4).fill(normals[name] || [0,1,0])),
        TEXCOORD_0:uv
      };
      doc.nodes[0].children.push(doc.nodes.push({name,mesh:i}) - 1);
      doc.meshes.push({name, primitives:[{attributes,indices,material:i}]});
      doc.images.push({name,bufferView:append(images[name]),mimeType:'image/jpeg'});
      doc.textures.push({source:i,sampler:0});
      doc.materials.push({name,pbrMetallicRoughness:{
        baseColorTexture:{index:i},metallicFactor:0,roughnessFactor:0.83
      }});
    });
    doc.buffers.push({byteLength:size});
    const json = encoder.encode(JSON.stringify(doc));
    const jsonSize = Math.ceil(json.length/4)*4;
    const out = new Uint8Array(28 + jsonSize + size);
    const header = new DataView(out.buffer);
    [0x46546c67,2,out.length,jsonSize,0x4e4f534a].forEach((n,i) => header.setUint32(i*4,n,true));
    out.fill(32,20,20+jsonSize);
    out.set(json,20);
    header.setUint32(20+jsonSize,size,true);
    header.setUint32(24+jsonSize,0x004e4942,true);
    let position = 28+jsonSize;
    for (const part of parts) { out.set(part,position); position += part.length; }
    return out;
  }
  return {usdz,glb};
})();
