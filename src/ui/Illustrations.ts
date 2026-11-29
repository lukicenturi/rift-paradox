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

/**
 * The child's drawing in the agent's lander: wax crayon on paper. A table with plates for a family, one empty
 * chair pulled out, a window with the line of light in the sky of Kesh, and the words "I SAVED YOUR SEAT".
 * Nobody in it has a face that says who they are, so the agent can be anybody.
 */
export function childDrawing(): HTMLCanvasElement {
  const hit = cache.get('drawing');
  if (hit) return hit;
  const W = 560;
  const H = 420;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // Paper, a little creased.
  g.fillStyle = '#f4efe2';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(120,100,70,0.12)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W * 0.5, 0);
  g.lineTo(W * 0.52, H);
  g.stroke();
  // A wobbly crayon line: a few passes with small random offsets.
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  const crayon = (color: string, width: number, pts: [number, number][], close = false) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x + rnd() * 2, y + rnd() * 2) : g.moveTo(x + rnd() * 2, y + rnd() * 2)));
      if (close) g.closePath();
      g.stroke();
    }
  };
  const fill = (color: string, pts: [number, number][]) => {
    g.fillStyle = color;
    g.globalAlpha = 0.55;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  };
  // The window, with the night sky of Kesh and the line of light in it.
  fill('#2c3a78', [[340, 40], [520, 40], [520, 150], [340, 150]]);
  crayon('#1d2450', 4, [[340, 40], [520, 40], [520, 150], [340, 150]], true);
  crayon('#1d2450', 3, [[430, 40], [430, 150]]);
  crayon('#c9b6ff', 5, [[360, 120], [395, 95], [440, 80], [500, 58]]);
  for (const [x, y] of [[360, 60], [470, 120], [500, 100], [380, 140]]) crayon('#ffe680', 3, [[x - 4, y], [x + 4, y]]);
  // The table, with plates.
  fill('#b5713a', [[60, 250], [330, 250], [330, 270], [60, 270]]);
  crayon('#7a4520', 5, [[60, 250], [330, 250], [330, 270], [60, 270]], true);
  crayon('#7a4520', 5, [[80, 270], [80, 360]]);
  crayon('#7a4520', 5, [[310, 270], [310, 360]]);
  for (const x of [105, 175, 245, 300]) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(x, 246, 22, 7, 0, 0, Math.PI * 2);
    g.fill();
    crayon('#8aa0b8', 2, [[x - 22, 246], [x + 22, 246]]);
  }
  // Two people at the table (the child and a grown-up): round heads, smiles, stick arms.
  const person = (x: number, h: number, color: string) => {
    fill(color, [[x - 18, 250], [x + 18, 250], [x + 14, 250 - h], [x - 14, 250 - h]]);
    g.strokeStyle = '#5a3a28';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, 250 - h - 18, 17, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(x, 250 - h - 16, 8, 0.2, Math.PI - 0.2);
    g.stroke();
    crayon('#5a3a28', 3, [[x - 18, 250 - h * 0.6], [x - 34, 250 - h * 0.3]]);
    crayon('#5a3a28', 3, [[x + 18, 250 - h * 0.6], [x + 34, 250 - h * 0.3]]);
  };
  person(110, 70, '#e86a5a');
  person(185, 45, '#58b06a');
  // The empty chair, pulled out a little, with a big heart over it.
  crayon('#3a6fd0', 6, [[262, 300], [262, 180], [300, 180], [300, 300]]);
  crayon('#3a6fd0', 6, [[262, 300], [330, 300]]);
  crayon('#3a6fd0', 6, [[330, 300], [330, 360]]);
  crayon('#e0405a', 4, [[281, 160], [266, 140], [270, 125], [281, 132], [292, 125], [296, 140]], true);
  // The words, in big uneven crayon letters.
  g.fillStyle = '#d0403a';
  g.font = 'bold 30px "Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif';
  g.save();
  g.translate(40, 395);
  g.rotate(-0.03);
  g.fillText('I SAVED YOUR SEAT.', 0, 0);
  g.restore();
  g.fillStyle = '#3a6fd0';
  g.font = 'bold 22px "Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif';
  g.fillText("DON'T BE LATE!", 360, 220);
  cache.set('drawing', c);
  return c;
}
