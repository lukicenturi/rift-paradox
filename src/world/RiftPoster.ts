/**
 * A safety poster about the Rift, on the east wall of the control room.
 * 2614: new and bright. 2914: yellowed, stained, one corner torn. 3207: gone (the room is a ruin).
 */
import * as THREE from 'three';
import type { BuildContext } from './Layout';

export const RIFT_POSTER_POS = new THREE.Vector3(10.74, 1.75, -17.5);
const W = 1.1;
const H = 1.5;

function draw(aged: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 660;
  c.height = 900;
  const g = c.getContext('2d')!;
  // The paper.
  g.fillStyle = aged ? '#d9c79c' : '#f2ead6';
  g.fillRect(0, 0, c.width, c.height);
  // The header band.
  g.fillStyle = aged ? '#3a3a48' : '#1d2640';
  g.fillRect(0, 0, c.width, 150);
  g.fillStyle = aged ? '#b89a52' : '#e3c565';
  g.font = '700 64px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.fillText('RIFT-7', c.width / 2, 78);
  g.font = '600 30px "Chakra Petch", sans-serif';
  g.fillText('KNOW THE RIFT', c.width / 2, 124);
  // The picture: the tear in the rock, and the three rings of the shield around it.
  const px = c.width / 2;
  const py = 300;
  g.fillStyle = aged ? '#2a2630' : '#1b1722';
  g.fillRect(60, 175, c.width - 120, 250);
  g.strokeStyle = aged ? '#6a7a78' : '#7fe0d0';
  g.lineWidth = 5;
  for (const [ry, dy] of [
    [26, -70],
    [30, 0],
    [26, 70],
  ])
    {
      g.beginPath();
      g.ellipse(px, py + dy, 90, ry, 0, 0, Math.PI * 2);
      g.stroke();
    }
  g.strokeStyle = aged ? '#a080d0' : '#c8a8ff';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(px + 6, 190);
  for (const [x, y] of [
    [-10, 240],
    [12, 290],
    [-14, 340],
    [8, 380],
    [-4, 412],
  ])
    g.lineTo(px + x, y);
  g.stroke();
  // Labels with lines.
  g.font = '700 24px "Chakra Petch", sans-serif';
  g.fillStyle = aged ? '#e8dcc0' : '#ffffff';
  g.textAlign = 'left';
  g.fillText('THE RIFT', 410, 215);
  g.fillText('THE SHIELD', 410, 400);
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(405, 208);
  g.lineTo(px + 14, 240);
  g.moveTo(405, 392);
  g.lineTo(px + 85, py + 75);
  g.stroke();
  // The four rules.
  const rules: [string, string, string][] = [
    ['1', 'A TEAR IN SPACE', 'Signals go in here and come out far away. Some come out in another time.'],
    ['2', 'ENERGY MAKES IT GROW', 'No big transmitters here. No power spikes.'],
    ['3', 'IF IT OPENS, IT DOES NOT STOP', 'It will grow until it reaches other worlds.'],
    ['4', 'THE SHIELD NEEDS A PERSON', 'The Rift surges at random. Somebody must push back, every time, all night.'],
  ];
  let y = 480;
  for (const [n, head, text] of rules) {
    g.fillStyle = aged ? '#8a3a2a' : '#c0392b';
    g.beginPath();
    g.arc(80, y + 6, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '700 26px "Chakra Petch", sans-serif';
    g.textAlign = 'center';
    g.fillText(n, 80, y + 15);
    g.textAlign = 'left';
    g.fillStyle = aged ? '#3a2e22' : '#1d2640';
    g.font = '700 27px "Chakra Petch", sans-serif';
    g.fillText(head, 118, y + 8);
    g.font = '400 22px "Barlow", sans-serif';
    g.fillStyle = aged ? '#4a3e30' : '#3a3a48';
    // Wrap the text in two lines at most.
    const words = text.split(' ');
    let line = '';
    let ly = y + 40;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > c.width - 150) {
        g.fillText(line, 118, ly);
        line = w;
        ly += 26;
      } else line = t;
    }
    g.fillText(line, 118, ly);
    y += 96;
  }
  // The footer.
  g.fillStyle = aged ? '#6a5a44' : '#5a5a68';
  g.font = '600 20px "Chakra Petch", sans-serif';
  g.textAlign = 'center';
  g.fillText('HALDEN RELAY STATION · SAFETY · READ IT. THEN READ IT AGAIN.', c.width / 2, c.height - 28);
  if (aged) {
    // 300 years: brown stains, dust, and a torn corner.
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(110, 80, 40, ${0.05 + Math.random() * 0.12})`;
      g.beginPath();
      g.arc(Math.random() * c.width, Math.random() * c.height, 10 + Math.random() * 60, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(c.width, c.height);
    g.lineTo(c.width - 120, c.height);
    g.lineTo(c.width - 70, c.height - 60);
    g.lineTo(c.width, c.height - 140);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildRiftPoster(bc: BuildContext): void {
  const fresh = new THREE.MeshStandardMaterial({ map: draw(false), roughness: 0.85, transparent: true });
  const aged = new THREE.MeshStandardMaterial({ map: draw(true), roughness: 0.95, transparent: true });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(W, H), fresh);
  poster.position.copy(RIFT_POSTER_POS);
  poster.rotation.y = -Math.PI / 2; // On the east wall, facing into the room.
  bc.scene.add(poster);
  bc.props.animators.push((_dt, _time, ctxOf, t) => {
    const c = ctxOf(t);
    poster.visible = c.timeline !== 'future';
    poster.material = c.timeline === 'past' ? fresh : aged;
  });
}
