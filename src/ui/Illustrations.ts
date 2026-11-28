/**
 * Pictures that the game draws in code (no image files): the photo in Bella's locker.
 * The same canvas is used in the reader card and on the photo inside the 3D locker.
 */

const cache = new Map<string, HTMLCanvasElement>();

/**
 * An old instant photo: Bella (about 10, a black dress, pigtails), little Elias on their father's shoulders,
 * and their father in his survey jacket, on a hill on Tessaly. A handwritten caption on the border.
 */
export function familyPhoto(): HTMLCanvasElement {
  const hit = cache.get('family');
  if (hit) return hit;
  const W = 520;
  const H = 600;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  // The white border of the instant photo, a little yellow with age.
  g.fillStyle = '#efe6d2';
  g.fillRect(0, 0, W, H);
  const px = 24;
  const py = 24;
  const pw = W - 48;
  const ph = 450;
  g.save();
  g.beginPath();
  g.rect(px, py, pw, ph);
  g.clip();
  g.translate(px, py);

  // Sky and a big pale moon over Tessaly.
  const sky = g.createLinearGradient(0, 0, 0, ph);
  sky.addColorStop(0, '#7fb8c4');
  sky.addColorStop(0.6, '#d9d6b4');
  sky.addColorStop(1, '#e9c98e');
  g.fillStyle = sky;
  g.fillRect(0, 0, pw, ph);
  g.fillStyle = 'rgba(255, 250, 235, 0.7)';
  circle(g, 370, 80, 46);
  g.fillStyle = 'rgba(200, 210, 210, 0.35)';
  circle(g, 355, 70, 12);
  circle(g, 385, 98, 8);

  // Far hills and the colony dome.
  g.fillStyle = '#9bb39a';
  hill(g, 0, 300, pw, 230, 60);
  g.fillStyle = '#c9d4cf';
  g.beginPath();
  g.ellipse(95, 236, 52, 40, 0, Math.PI, 0);
  g.fill();
  g.strokeStyle = 'rgba(90, 110, 110, 0.5)';
  g.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.ellipse(95, 236, Math.abs(i) * 12 + 4, 40, 0, Math.PI, 0);
    g.stroke();
  }
  g.fillStyle = '#7f9e86';
  g.fillRect(40, 232, 110, 6);
  // The near hill, with grass.
  g.fillStyle = '#7da162';
  hill(g, 0, 330, pw, 300, 40);
  g.strokeStyle = '#5f8a4c';
  g.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const x = (i * 53) % pw;
    const y = 345 + ((i * 37) % 100);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3, y - 10);
    g.stroke();
  }

  // Dad: tall, a navy survey jacket with an orange badge.
  const skin = '#d9a77f';
  const dadX = 280;
  g.fillStyle = '#3a3f4c';
  g.fillRect(dadX - 22, 330, 18, 95);
  g.fillRect(dadX + 4, 330, 18, 95);
  g.fillStyle = '#2c3a5a';
  roundRect(g, dadX - 36, 205, 72, 135, 18);
  g.fillStyle = '#e0a54a';
  g.fillRect(dadX + 8, 228, 18, 13);
  g.fillStyle = '#2c3a5a';
  roundRect(g, dadX + 30, 212, 18, 92, 9); // Right arm, down.
  g.fillStyle = skin;
  circle(g, dadX + 39, 308, 9);
  circle(g, dadX, 182, 26);
  g.fillStyle = '#4a3326';
  g.beginPath();
  g.arc(dadX, 176, 27, Math.PI * 1.05, Math.PI * 1.95);
  g.fill();
  face(g, dadX, 186, 1.1);
  // His left arm reaches down to Bella's hand.
  g.fillStyle = '#2c3a5a';
  g.save();
  g.translate(dadX - 34, 215);
  g.rotate(0.55);
  roundRect(g, -9, 0, 18, 85, 9);
  g.restore();

  // Elias on his shoulders: small, a teal shirt, arms up, laughing.
  const eX = dadX;
  g.fillStyle = '#3a6a6a';
  g.fillRect(eX - 30, 162, 14, 30); // Legs over the shoulders.
  g.fillRect(eX + 16, 162, 14, 30);
  g.fillStyle = '#5fa8a0';
  roundRect(g, eX - 20, 112, 40, 50, 12);
  for (const s of [-1, 1]) {
    g.save();
    g.translate(eX + s * 18, 120);
    g.rotate(s * -2.5);
    roundRect(g, -6, 0, 12, 40, 6);
    g.restore();
    g.fillStyle = skin;
    circle(g, eX + s * 40, 84, 7);
    g.fillStyle = '#5fa8a0';
  }
  g.fillStyle = skin;
  circle(g, eX, 92, 20);
  g.fillStyle = '#6b4a2e';
  g.beginPath();
  g.arc(eX, 86, 21, Math.PI * 1.05, Math.PI * 1.95);
  g.fill();
  face(g, eX, 95, 0.85, true);

  // Bella: about ten, a black dress, black hair in twin pigtails, holding Dad's hand. She does not smile for the camera.
  const mX = 172;
  g.fillStyle = '#2c3a5a';
  g.fillRect(mX - 15, 355, 12, 70);
  g.fillRect(mX + 3, 355, 12, 70);
  g.fillStyle = '#1e1e24';
  roundRect(g, mX - 26, 280, 52, 85, 14);
  g.fillStyle = '#1e1e24';
  g.save();
  g.translate(mX + 22, 290);
  g.rotate(-1.05);
  roundRect(g, -7, 0, 14, 52, 7); // Her arm, up to Dad's hand.
  g.restore();
  g.fillStyle = skin;
  circle(g, mX + 66, 266, 8);
  circle(g, mX, 258, 21);
  // Her twin pigtails, high on the head, with red ties.
  g.fillStyle = '#121014';
  for (const s of [-1, 1]) {
    g.save();
    g.translate(mX + s * 24, 246);
    g.rotate(s * 0.35);
    g.beginPath();
    g.ellipse(s * 6, 22, 8, 26, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = skin;
  circle(g, mX, 258, 21);
  g.fillStyle = '#121014';
  g.beginPath();
  g.arc(mX, 252, 22, Math.PI * 1.0, Math.PI * 2.0);
  g.fill();
  g.fillStyle = '#d0402c';
  for (const s of [-1, 1]) circle(g, mX + s * 20, 240, 4);
  face(g, mX, 261, 0.9, false, true);

  // Age: a warm tint, faded edges, a few scratches and a light leak.
  g.fillStyle = 'rgba(200, 140, 60, 0.16)';
  g.fillRect(0, 0, pw, ph);
  const vig = g.createRadialGradient(pw / 2, ph / 2, ph * 0.3, pw / 2, ph / 2, ph * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(60,35,15,0.45)');
  g.fillStyle = vig;
  g.fillRect(0, 0, pw, ph);
  const leak = g.createLinearGradient(pw, 0, pw - 120, 120);
  leak.addColorStop(0, 'rgba(255,170,90,0.45)');
  leak.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = leak;
  g.fillRect(0, 0, pw, ph);
  g.strokeStyle = 'rgba(255,255,240,0.35)';
  g.lineWidth = 1;
  for (const [x1, y1, x2, y2] of [
    [40, 60, 120, 210],
    [330, 300, 400, 330],
    [200, 20, 215, 120],
  ]) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo((x1 + x2) / 2 + 10, (y1 + y2) / 2, x2, y2);
    g.stroke();
  }
  g.restore();

  // The handwritten caption on the border.
  g.fillStyle = '#3b3a6a';
  g.font = 'italic 500 30px "Barlow", sans-serif';
  g.textAlign = 'center';
  g.save();
  g.translate(W / 2, 530);
  g.rotate(-0.025);
  g.fillText('M · E · Dad.  Tessaly, 2601', 0, 0);
  g.restore();
  // A crease across a corner.
  g.strokeStyle = 'rgba(120, 100, 70, 0.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W - 90, 0);
  g.lineTo(W, 80);
  g.stroke();

  cache.set('family', c);
  return c;
}

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function hill(g: CanvasRenderingContext2D, x0: number, y: number, w: number, top: number, bump: number): void {
  g.beginPath();
  g.moveTo(x0, 600);
  g.lineTo(x0, y);
  g.bezierCurveTo(x0 + w * 0.3, top - bump, x0 + w * 0.7, top + bump, x0 + w, y - 20);
  g.lineTo(x0 + w, 600);
  g.closePath();
  g.fill();
}

/** Simple face: eyes, and a smile (or a straight mouth for a serious child). */
function face(g: CanvasRenderingContext2D, x: number, y: number, s: number, laugh = false, serious = false): void {
  g.fillStyle = '#2a1e18';
  circle(g, x - 7 * s, y - 2 * s, 2.4 * s);
  circle(g, x + 7 * s, y - 2 * s, 2.4 * s);
  g.strokeStyle = '#6a3a2a';
  g.lineWidth = 2 * s;
  g.beginPath();
  if (serious) {
    g.moveTo(x - 5 * s, y + 8 * s);
    g.lineTo(x + 5 * s, y + 7 * s);
  } else g.arc(x, y + 4 * s, (laugh ? 7 : 6) * s, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  if (laugh) {
    g.fillStyle = '#6a3a2a';
    g.beginPath();
    g.arc(x, y + 6 * s, 4 * s, 0, Math.PI);
    g.fill();
  }
}
