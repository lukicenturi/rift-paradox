// Look at what the model's animation does: how far the hips move, and how the arms rest.
import { NodeIO } from '@gltf-transform/core';
const doc = await new NodeIO().read(process.argv[2]);
const anim = doc.getRoot().listAnimations()[0];
for (const ch of anim.listChannels()) {
  const n = ch.getTargetNode().getName();
  if (!/Hip_02|L_Upperarm|Head_038/.test(n) || !['translation','rotation'].includes(ch.getTargetPath())) continue;
  const out = ch.getSampler().getOutput().getArray();
  const size = ch.getTargetPath() === 'rotation' ? 4 : 3;
  const mins = Array(size).fill(1e9), maxs = Array(size).fill(-1e9);
  for (let i = 0; i < out.length; i += size) for (let k = 0; k < size; k++) { mins[k] = Math.min(mins[k], out[i+k]); maxs[k] = Math.max(maxs[k], out[i+k]); }
  console.log(n, ch.getTargetPath(), mins.map(v=>v.toFixed(2)).join(','), '..', maxs.map(v=>v.toFixed(2)).join(','));
}
