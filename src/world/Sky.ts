/**
 * The sky: procedural stars, the galaxy band, nebula clouds, the sun, a banded gas giant with an
 * atmosphere and a shadowed ring, its moons, Ostra's own moon, and a comet.
 * Everything is shader work on a few large meshes, so it costs little.
 */
import * as THREE from 'three';

/** The direction to the sun (low in the west). The sun light uses the same direction. */
export const SUN_DIR = new THREE.Vector3(-0.92, 0.27, 0.28).normalize();
/** At night the main light is the glow of the gas giant, high in the north-east. */
export const NIGHT_DIR = new THREE.Vector3(0.38, 0.72, -0.58).normalize();

const NOISE = /* glsl */ `
  float hash3(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  vec3 hash33(vec3 p){
    p = vec3(dot(p, vec3(127.1,311.7,74.7)), dot(p, vec3(269.5,183.3,246.1)), dot(p, vec3(113.5,271.9,124.6)));
    return fract(sin(p)*43758.5453);
  }
  float noise3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash3(i), hash3(i+vec3(1,0,0)), f.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++){ s += a*noise3(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol;
  uniform float sunAmt; uniform float starAmt; uniform float time;
  varying vec3 vDir;
  ${NOISE}
  float starLayer(vec3 d, float scale, float prob, float size, out vec3 col){
    vec3 p = d*scale; vec3 c = floor(p); vec3 h = hash33(c);
    col = mix(vec3(0.65,0.78,1.0), vec3(1.0,0.82,0.6), h.y);
    if (h.x > prob) return 0.0;
    vec3 sp = c + 0.3 + 0.4*hash33(c + 7.1);
    float b = smoothstep(size, 0.0, length(p - sp));
    float tw = 0.7 + 0.3*sin(time*(1.5 + h.y*5.0) + h.z*40.0);
    return b*(0.35 + 0.65*h.z)*tw;
  }
  void main(){
    vec3 d = normalize(vDir);
    float h = clamp(d.y*1.6 + 0.08, 0.0, 1.0);
    vec3 c = mix(horizon, top, pow(h, 0.6));
    c += horizon*0.25*exp(-abs(d.y)*14.0);
    float above = smoothstep(-0.02, 0.12, d.y);

    // The galaxy band, with dark dust lanes and bright clumps.
    vec3 n = normalize(vec3(-0.35, 0.55, 0.75));
    float g = dot(d, n);
    float band = exp(-g*g/0.03);
    float clumps = fbm(d*7.0);
    float lanes = smoothstep(0.48, 0.68, fbm(d*4.5 + 11.0));
    vec3 gal = mix(vec3(0.32,0.42,0.85), vec3(1.0,0.78,0.58), band*band) * band * (0.2 + 0.9*clumps);
    gal *= 1.0 - 0.8*lanes*band;
    // Nebula clouds.
    float neb = smoothstep(0.5, 0.85, fbm(d*2.2 + vec3(5.0)));
    vec3 nebCol = mix(vec3(0.1,0.55,0.62), vec3(0.75,0.22,0.62), fbm(d*3.1 + 2.0));
    c += (gal*0.45 + nebCol*neb*0.18)*starAmt*above;

    // Stars: a dense dim layer (more of them in the galaxy band) and a sparse bright layer.
    vec3 sc1; vec3 sc2;
    float s1 = starLayer(d, 420.0, 0.10 + band*0.35, 0.42, sc1);
    float s2 = starLayer(d, 140.0, 0.05, 0.3, sc2);
    c += (sc1*s1*0.9 + sc2*s2*2.6)*starAmt*above;

    // The sun: a hot disc, a halo, and warm light along the horizon under it.
    float s = dot(d, sunDir);
    float disc = smoothstep(0.99955, 0.99978, s);
    float halo = pow(max(s, 0.0), 420.0)*1.6 + pow(max(s, 0.0), 28.0)*0.32 + pow(max(s, 0.0), 5.0)*0.1;
    float az = max(dot(normalize(d.xz + 1e-4), normalize(sunDir.xz)), 0.0);
    vec3 sun = sunCol*(disc*24.0 + halo) + sunCol*0.35*exp(-abs(d.y)*7.0)*pow(az, 3.0);
    c += sun*sunAmt*smoothstep(-0.04, 0.02, d.y + 0.03);
    gl_FragColor = vec4(c, 1.0);
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec3 vWN; varying vec3 vLP; varying vec3 vWP;
  void main(){
    vLP = position;
    vWN = normalize(mat3(modelMatrix)*normal);
    vec4 w = modelMatrix*vec4(position, 1.0);
    vWP = w.xyz;
    gl_Position = projectionMatrix*viewMatrix*w;
  }
`;

const GIANT_FRAG = /* glsl */ `
  uniform vec3 sunDir; uniform float time;
  varying vec3 vWN; varying vec3 vLP; varying vec3 vWP;
  ${NOISE}
  void main(){
    vec3 p = normalize(vLP);
    float lat = p.y;
    float lon = atan(p.z, p.x);
    float warp = fbm(p*3.0 + vec3(time*0.015, 0.0, 0.0))*0.25 + fbm(p*10.0 + time*0.02)*0.07;
    float y = lat + warp*0.35;
    float b1 = sin(y*22.0)*0.5 + 0.5;
    float b2 = sin(y*9.0 + 1.3)*0.5 + 0.5;
    float b3 = sin(y*51.0)*0.5 + 0.5;
    vec3 c = mix(vec3(0.78,0.47,0.28), vec3(0.93,0.79,0.58), b1);
    c = mix(c, vec3(0.52,0.62,0.68), smoothstep(0.65, 0.95, b2)*0.6);
    c = mix(c, vec3(0.99,0.93,0.82), b3*0.15);
    // A great storm.
    vec2 sp = vec2(lon - 0.8 - time*0.006, (lat + 0.3)*3.2);
    float sd = length(vec2(sp.x, sp.y*1.5));
    float storm = smoothstep(0.38, 0.02, sd);
    float swirl = sin(sd*38.0 - atan(sp.y, sp.x)*2.0 + time*0.4)*0.5 + 0.5;
    c = mix(c, mix(vec3(0.72,0.3,0.18), vec3(0.97,0.62,0.42), swirl), storm*0.85);
    c *= 0.72 + 0.28*smoothstep(1.0, 0.55, abs(lat));
    vec3 N = normalize(vWN);
    float l = dot(N, sunDir);
    float lit = smoothstep(-0.12, 0.55, l);
    vec3 V = normalize(cameraPosition - vWP);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = c*(0.02 + 0.62*lit) + vec3(0.55,0.78,1.0)*rim*0.22*smoothstep(-0.3, 0.3, l);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const HALO_FRAG = /* glsl */ `
  uniform vec3 sunDir; uniform vec3 color; uniform float edge;
  varying vec3 vWN; varying vec3 vLP; varying vec3 vWP;
  void main(){
    vec3 N = normalize(vWN);
    vec3 V = normalize(cameraPosition - vWP);
    float f = max(dot(N, V), 0.0);
    float glow = pow(smoothstep(0.0, edge, f), 1.6)*(1.0 - smoothstep(edge, edge + 0.3, f)*0.9);
    float lit = smoothstep(-0.35, 0.45, dot(N, sunDir));
    gl_FragColor = vec4(color*glow*lit*0.35, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform vec3 sunDir; uniform vec3 planetC; uniform float planetR; uniform float inner; uniform float outer;
  varying vec3 vWN; varying vec3 vLP; varying vec3 vWP;
  void main(){
    float r = length(vLP.xy);
    float t = (r - inner)/(outer - inner);
    float dens = 0.55 + 0.45*sin(t*61.0)*sin(t*23.0 + 1.0);
    dens *= smoothstep(0.0, 0.05, t)*smoothstep(1.0, 0.9, t);
    dens *= 1.0 - smoothstep(0.40, 0.42, t)*smoothstep(0.50, 0.48, t);
    float k = fract(sin(floor(t*150.0)*12.9898)*43758.5453);
    dens *= 0.65 + 0.35*k;
    vec3 col = mix(vec3(0.9,0.76,0.58), vec3(0.66,0.62,0.6), t);
    // The planet's shadow on the ring.
    vec3 oc = vWP - planetC;
    float b = dot(oc, sunDir);
    float cc = dot(oc, oc) - planetR*planetR;
    float shadow = (b*b - cc > 0.0 && b < 0.0) ? 0.08 : 1.0;
    float lit = 0.35 + 0.65*abs(dot(normalize(vWN), sunDir));
    gl_FragColor = vec4(col*lit*shadow*0.62, dens*0.85);
  }
`;

const MOON_FRAG = /* glsl */ `
  uniform vec3 sunDir; uniform vec3 base; uniform float seed;
  varying vec3 vWN; varying vec3 vLP; varying vec3 vWP;
  ${NOISE}
  void main(){
    vec3 p = normalize(vLP);
    float m = fbm(p*3.0 + seed);
    float craters = smoothstep(0.55, 0.75, fbm(p*7.0 + seed*2.0));
    vec3 c = base*(0.75 + 0.45*m) - craters*0.18;
    vec3 N = normalize(vWN);
    float lit = smoothstep(-0.05, 0.45, dot(N, sunDir));
    vec3 V = normalize(cameraPosition - vWP);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    gl_FragColor = vec4(c*(0.02 + 0.7*lit) + rim*0.06*lit, 1.0);
  }
`;

const COMET_FRAG = /* glsl */ `
  uniform float amt;
  varying vec2 vUv;
  void main(){
    float along = vUv.x;
    float across = abs(vUv.y - 0.5)*2.0;
    float w = mix(0.08, 1.0, along);
    float a = (1.0 - smoothstep(w*0.4, w, across))*pow(1.0 - along, 1.6);
    vec3 col = mix(vec3(0.85,0.95,1.0), vec3(0.45,0.7,1.0), along);
    gl_FragColor = vec4(col*a*amt*1.6, 1.0);
  }
`;

function planetMaterial(frag: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: PLANET_VERT, fragmentShader: frag, fog: false, ...extra });
}

export interface SkyParams {
  top: THREE.Color;
  horizon: THREE.Color;
  sunColor: THREE.Color;
  sunAmount: number;
  starAmount: number;
}

export class SkySystem {
  private readonly dome: THREE.Mesh;
  private readonly domeMat: THREE.ShaderMaterial;
  private readonly planet = new THREE.Group();
  private readonly ringMat: THREE.ShaderMaterial;
  private readonly giantMat: THREE.ShaderMaterial;
  private readonly moons: { mesh: THREE.Mesh; radius: number; speed: number; tilt: number; phase: number }[] = [];
  private readonly ostraMoon: THREE.Mesh;
  private readonly comet: THREE.Mesh;
  private readonly cometMat: THREE.ShaderMaterial;
  private readonly sunUniform = { value: SUN_DIR.clone() };
  private readonly tmp = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    // The sky dome.
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        horizon: { value: new THREE.Color() },
        sunDir: this.sunUniform,
        sunCol: { value: new THREE.Color() },
        sunAmt: { value: 0 },
        starAmt: { value: 1 },
        time: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
      fragmentShader: SKY_FRAG,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), this.domeMat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    // The gas giant, its atmosphere and its ring.
    const R = 70;
    this.giantMat = planetMaterial(GIANT_FRAG, { sunDir: this.sunUniform, time: { value: 0 } });
    this.planet.add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), this.giantMat));
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.1, 48, 32),
      planetMaterial(
        HALO_FRAG,
        { sunDir: this.sunUniform, color: { value: new THREE.Color(0.55, 0.75, 1.0) }, edge: { value: 0.42 } },
        { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false },
      ),
    );
    this.planet.add(halo);
    const inner = 95;
    const outer = 155;
    this.ringMat = planetMaterial(
      RING_FRAG,
      { sunDir: this.sunUniform, planetC: { value: new THREE.Vector3() }, planetR: { value: R }, inner: { value: inner }, outer: { value: outer } },
      { transparent: true, side: THREE.DoubleSide, depthWrite: false },
    );
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 160, 1), this.ringMat);
    ring.rotation.x = Math.PI / 2.3;
    this.planet.add(ring);
    // Two moons of the giant.
    for (const [i, def] of [
      { r: 8, radius: 190, speed: 0.012, tilt: 0.2, base: [0.78, 0.8, 0.84] },
      { r: 5.5, radius: 250, speed: 0.008, tilt: -0.15, base: [0.86, 0.66, 0.5] },
    ].entries()) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(def.r, 32, 20),
        planetMaterial(MOON_FRAG, { sunDir: this.sunUniform, base: { value: new THREE.Color(...def.base) }, seed: { value: i * 3.7 + 1 } }),
      );
      this.planet.add(mesh);
      this.moons.push({ mesh, radius: def.radius, speed: def.speed, tilt: def.tilt, phase: i * 2.4 });
    }
    this.planet.position.set(165, 175, -390);
    this.planet.scale.setScalar(0.74);
    this.planet.rotation.z = 0.35;
    scene.add(this.planet);

    // Ostra's own moon: it crosses the sky slowly.
    this.ostraMoon = new THREE.Mesh(
      new THREE.SphereGeometry(14, 40, 24),
      planetMaterial(MOON_FRAG, { sunDir: this.sunUniform, base: { value: new THREE.Color(0.72, 0.76, 0.8) }, seed: { value: 9.1 } }),
    );
    this.ostraMoon.frustumCulled = false;
    scene.add(this.ostraMoon);

    // A comet: a quad from the head along the tail. The tail points away from the sun.
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    cg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    cg.setIndex([0, 1, 2, 0, 2, 3]);
    this.cometMat = new THREE.ShaderMaterial({
      uniforms: { amt: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }`,
      fragmentShader: COMET_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.comet = new THREE.Mesh(cg, this.cometMat);
    this.comet.frustumCulled = false;
    this.comet.renderOrder = -9;
    scene.add(this.comet);
  }

  update(p: SkyParams, camera: THREE.Camera, time: number): void {
    const u = this.domeMat.uniforms;
    u.top.value.copy(p.top);
    u.horizon.value.copy(p.horizon);
    u.sunCol.value.copy(p.sunColor);
    u.sunAmt.value = p.sunAmount;
    u.starAmt.value = p.starAmount;
    u.time.value = time;
    this.giantMat.uniforms.time.value = time;
    this.dome.position.copy(camera.position);

    // The giant turns. Its moons orbit it.
    this.planet.rotation.y = time * 0.004;
    for (const m of this.moons) {
      const a = m.phase + time * m.speed;
      m.mesh.position.set(Math.cos(a) * m.radius, Math.sin(a) * m.radius * m.tilt, Math.sin(a) * m.radius);
    }
    this.planet.updateMatrixWorld();
    this.planet.getWorldPosition(this.ringMat.uniforms.planetC.value);
    this.ringMat.uniforms.planetR.value = 70 * this.planet.scale.x;

    // Ostra's moon: a slow, tilted path across the sky (one pass in about 12 minutes).
    const a = time * 0.0087 + 2.2;
    const dir = this.tmp.set(Math.cos(a), 0.35 + Math.sin(a) * 0.45, Math.sin(a) * 0.6 - 0.5).normalize();
    this.ostraMoon.position.copy(camera.position).addScaledVector(dir, 420);

    // The comet drifts slowly across the south-east sky.
    const ca = time * 0.002 + 0.6;
    const head = new THREE.Vector3(Math.cos(ca) * 0.8 + 0.3, 0.42 + Math.sin(ca * 0.7) * 0.06, 0.6).normalize();
    const away = head.clone().sub(SUN_DIR).projectOnPlane(head).normalize();
    const side = new THREE.Vector3().crossVectors(head, away).normalize();
    const D = 440;
    const L = 70;
    const W = 7;
    const h0 = head.clone().multiplyScalar(D);
    const pos = this.comet.geometry.attributes.position as THREE.BufferAttribute;
    const put = (i: number, v: THREE.Vector3) => pos.setXYZ(i, v.x, v.y, v.z);
    put(0, h0.clone().addScaledVector(side, -W * 0.15));
    put(1, h0.clone().addScaledVector(away, L).addScaledVector(side, -W));
    put(2, h0.clone().addScaledVector(away, L).addScaledVector(side, W));
    put(3, h0.clone().addScaledVector(side, W * 0.15));
    // The uv layout: x along the tail, y across. Vertex 0 and 3 are the head.
    pos.needsUpdate = true;
    this.comet.position.copy(camera.position);
    this.cometMat.uniforms.amt.value = p.starAmount;
  }
}
