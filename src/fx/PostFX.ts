/** Post-processing: soft bloom and a time-shift pass (lens warp, color fringe, vignette, grain). */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

/**
 * Colour grading after tone mapping: a soft S-curve, cool shadows and warm highlights,
 * a little more saturation. It gives the painted, warm look.
 */
const GradeShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.1);
      c = mix(c, c*c*(3.0 - 2.0*c), 0.25*smoothstep(0.3, 0.7, l));
      c += mix(vec3(-0.004, 0.006, 0.02), vec3(0.025, 0.008, -0.02), smoothstep(0.1, 0.8, l));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const TimeShiftShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    strength: { value: 0 },
    time: { value: 0 },
    tint: { value: new THREE.Color(1, 0.85, 0.6) },
    vignette: { value: 0.35 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float strength; uniform float time; uniform vec3 tint; uniform float vignette;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r = length(c);
      float wave = sin(r*28.0 - time*14.0)*0.006*strength;
      vec2 uv = vUv + c*(strength*0.06*r) + normalize(c+1e-5)*wave;
      float ca = 0.006*strength*r*2.0;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c*ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c*ca).b;
      col = mix(col, col*tint*1.25 + tint*0.08, strength*0.45);
      float v = smoothstep(0.85, 0.25, r*(1.0 + vignette*0.6));
      col *= mix(1.0, v, vignette + strength*0.3);
      col += (hash(vUv*vec2(1920.0,1080.0)+time) - 0.5)*0.025;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostFX {
  readonly composer: EffectComposer;
  readonly shift: ShaderPass;
  readonly bloom: UnrealBloomPass;
  readonly ao: GTAOPass;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    // Ambient occlusion: soft contact shadows in corners and under objects.
    this.ao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
    this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1.2, samples: 12 });
    this.ao.updatePdMaterial({ radius: 6, rings: 2, samples: 8 });
    this.ao.blendIntensity = 0.85;
    this.composer.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    this.shift = new ShaderPass(TimeShiftShader);
    this.composer.addPass(this.shift);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(new ShaderPass(GradeShader));
  }

  /** Draw another scene over the main scene (after the ambient occlusion): the tracker in the hand. */
  addOverlay(scene: THREE.Scene, camera: THREE.Camera): void {
    const pass = new RenderPass(scene, camera);
    pass.clear = false;
    pass.clearDepth = true;
    this.composer.insertPass(pass, 2);
  }

  setAmbientOcclusion(on: boolean): void {
    this.ao.enabled = on;
  }

  setSize(w: number, h: number): void {
    this.composer.setSize(w, h);
  }

  render(dt: number): void {
    this.composer.render(dt);
  }
}
