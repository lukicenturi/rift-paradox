import * as THREE from 'three';

/** Live state for the Anchor's wake-up beam: its strength (fades out) and where it points (the player's tracker). */
export const anchorFx = {
  beam: 0,
  target: new THREE.Vector3(),
};
