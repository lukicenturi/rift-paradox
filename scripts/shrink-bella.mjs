/**
 * Shrink the Bella model (a Character Creator export) for the web.
 *   node scripts/shrink-bella.mjs <in.glb> public/models/bella.glb
 * It removes the face shapes (morph targets) and the small overlay parts, reduces the triangles,
 * resizes the textures to 512 px WebP, simplifies the animation, and compresses the result (meshopt).
 * It also restyles her: a plain black dress (no lace pattern with holes) and black hair.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, resample, textureCompress, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [input, output] = process.argv.slice(2);
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();

// 1. No face shapes: drop every morph target and the animation channels that drive them.
for (const mesh of root.listMeshes()) {
  mesh.setWeights([]);
  for (const prim of mesh.listPrimitives()) for (const t of prim.listTargets()) prim.removeTarget(t);
}
for (const anim of root.listAnimations())
  for (const ch of anim.listChannels()) {
    const path = ch.getTargetPath();
    // Keep rotations (and the hips' position); scale keys are constant, other positions are fixed bone lengths.
    const keepTranslation = path === 'translation' && /Hip_02/.test(ch.getTargetNode()?.getName() ?? '');
    if (path === 'weights' || path === 'scale' || (path === 'translation' && !keepTranslation)) ch.dispose();
  }

// 2. No small overlay parts (seen only in close-ups): tear lines, eye shadows, cornea shine.
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? '';
    if (/Tearline|Eye_Occlusion|Cornea/.test(name)) prim.dispose();
  }

// Her look: the dress is one plain black fabric (the lace texture had a pattern of small holes),
// and her hair is black (glTF multiplies the light brown hair texture by this near-black).
for (const m of root.listMaterials()) {
  const name = m.getName();
  if (/FABRIC/i.test(name)) {
    m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
    m.setBaseColorFactor([0.022, 0.022, 0.026, 1]).setRoughnessFactor(0.85).setMetallicFactor(0);
  }
  if (/Hair|Scalp/i.test(name)) m.setBaseColorFactor([0.11, 0.1, 0.115, 1]).setRoughnessFactor(0.55);
}

// 3. Unused vertex data: tangents (three.js does normal maps without them) and extra UV sets.
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives())
    for (const sem of ['TANGENT', 'TEXCOORD_1', 'TEXCOORD_2', 'COLOR_0']) prim.setAttribute(sem, null);
for (const t of root.listTextures()) void t;
for (const m of root.listMaterials())
  for (const info of [m.getBaseColorTextureInfo(), m.getNormalTextureInfo(), m.getOcclusionTextureInfo(), m.getMetallicRoughnessTextureInfo()]) info?.setTexCoord(0);

await doc.transform(
  prune(),
  dedup(),
  weld(),
  // 4. Fewer triangles. The dress has the most; hair cards keep their borders.
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.2, error: 0.01, lockBorder: true }),
  resample(),
  // 5. Textures: at most 512 px, WebP.
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
  prune(),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true);
await io.write(output, doc);

let tris = 0;
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices();
    tris += (idx ? idx.getCount() : prim.getAttribute('POSITION').getCount()) / 3;
  }
console.log('triangles', Math.round(tris), 'textures', root.listTextures().length);
