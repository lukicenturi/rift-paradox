/**
 * The Anchor: a machine of the Continuity Office (3207), next to the shield console in the control room.
 * It is not from 2614: it stands there in 2914 and 3207 only. It sends a signal from 3207 (the tracker's
 * second lock), it keeps the record that compares the histories, and it can lock one history forever.
 *   dormant: dark, a slow faint pulse (it is the "second signal" before the tracker locks on);
 *   awake:   a white light in its slit and a floating ring that turns.
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';
import type { WorldContext } from '../state/Causality';
import { mat, glow } from './Materials';
import { rbox, mesh, group, labelPlane } from './Geo';
import { anchorFx } from '../state/AnchorFx';

export const ANCHOR_POS = new THREE.Vector3(0.9, 0, -14.8);
/** The point the player looks at to use it. */
export const ANCHOR_USE = ANCHOR_POS.clone().setY(1.3);

/** The Anchor is in the present, and in the future where the control room still stands. */
export function anchorVisible(c: WorldContext): boolean {
  if (c.timeline === 'past') return false;
  if (c.timeline === 'future') return c.d.seamOpen;
  return true;
}

export function buildAnchor(bc: BuildContext): void {
  const g = group(bc.scene, ANCHOR_POS.x, 0, ANCHOR_POS.z);
  g.rotation.y = 0.5; // Turned a little toward the door.
  // A clean white-grey column: very different from the worn station around it.
  const ceramic = mat(0xb9bdc6, { roughness: 0.35, metalness: 0.2 });
  const dark = mat(0x1e2230, { roughness: 0.4, metalness: 0.5 });
  mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 24), dark, 0, 0.06, 0, g);
  mesh(rbox(0.5, 2.1, 0.42, 0.16), ceramic, 0, 1.15, 0, g);
  mesh(rbox(0.56, 0.1, 0.48, 0.04), dark, 0, 2.24, 0, g);
  // The light slit down its front.
  const slitOff = mat(0x2a2d3a);
  const slitOn = glow(0xd8ccff, 1.3);
  const slit = mesh(new THREE.BoxGeometry(0.07, 1.6, 0.02), slitOff, 0, 1.15, 0.215, g);
  // The floating ring at the top.
  const ringOn = glow(0xc8b8ff, 1.6);
  const ringOff = mat(0x3a3d4a, { metalness: 0.6, roughness: 0.3 });
  const ring = mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 48), ringOff, 0, 2.55, 0, g);
  ring.rotation.x = Math.PI / 2;
  const core = mesh(new THREE.OctahedronGeometry(0.1, 0), slitOff, 0, 2.55, 0, g);
  // The plate.
  const plate = labelPlane(['CONTINUITY OFFICE', 'ANCHOR · 2914', 'BROUGHT BY ASSIGNMENT 6'], 0.46, 0.26, { bg: '#e9ecf2', color: '#2a2f45', font: 34 });
  plate.position.set(0, 0.5, 0.22);
  g.add(plate);
  bc.col.circle(ANCHOR_POS.x, ANCHOR_POS.z, 0.6, anchorVisible);

  // A soft light, and the beam that connects it to the tracker when it wakes.
  const light = new THREE.PointLight(0xd8ccff, 0, 7, 1.6);
  light.position.set(ANCHOR_POS.x, 3.2, ANCHOR_POS.z + 0.9);
  bc.scene.add(light);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xe8e0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1, 8, 1, true), beamMat);
  beam.frustumCulled = false;
  bc.scene.add(beam);
  const from = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  let wake = 0;
  bc.props.animators.push((dt, time, ctxOf, t) => {
    const c = ctxOf(t);
    const show = anchorVisible(c);
    g.visible = show;
    anchorFx.beam = Math.max(0, anchorFx.beam - dt * 0.45);
    if (!show) {
      light.intensity = 0;
      beam.visible = false;
      return;
    }
    const awake = c.timeline === 'future' || c.facts.futureUnlocked;
    const powered = c.timeline === 'future' || c.d.controlDoorOpenPresent;
    wake += ((awake ? 1 : 0) - wake) * Math.min(1, dt * 1.5);
    // Dormant but powered: a slow faint pulse. That is the second signal.
    const pulse = powered && !awake ? 0.5 + 0.5 * Math.sin(time * 2.2) : 0;
    slit.material = wake > 0.5 || pulse > 0.7 ? slitOn : slitOff;
    ring.material = wake > 0.5 ? ringOn : ringOff;
    core.material = wake > 0.5 ? ringOn : slitOff;
    ring.rotation.z = time * (0.3 + wake * 1.2);
    ring.position.y = 2.55 + Math.sin(time * 1.4) * 0.04 * wake;
    core.rotation.y = time * 1.5;
    light.intensity = wake * 1.6 + pulse * 0.6 + anchorFx.beam * 8;
    // The beam: from the ring to the player's tracker.
    beam.visible = anchorFx.beam > 0.01;
    if (beam.visible) {
      from.set(ANCHOR_POS.x, 2.55, ANCHOR_POS.z);
      const dir = anchorFx.target.clone().sub(from);
      const len = dir.length();
      beam.scale.set(1 + anchorFx.beam, len, 1 + anchorFx.beam);
      beam.position.copy(from).addScaledVector(dir, 0.5);
      beam.quaternion.setFromUnitVectors(up, dir.normalize());
      beamMat.opacity = Math.min(1, anchorFx.beam * 1.3) * (0.75 + 0.25 * Math.sin(time * 40));
    }
  });
}
