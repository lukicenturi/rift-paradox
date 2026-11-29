/**
 * The game: it owns all systems and runs the main loop.
 * Data flow: player actions -> WorldState (facts) -> CausalModel (derived) -> props, lights, Bella, audio, UI.
 */
import * as THREE from 'three';
import { Input } from './Input';
import { TimelineManager, WAVE_RANGE } from './TimelineManager';
import { WorldState, type FactKey, type Facts } from '../state/WorldState';
import { CausalModel, CAUSAL_LINKS, splitTime, type WorldContext, type CausalLink } from '../state/Causality';
import type { Timeline } from '../state/types';
import { PropSystem } from '../world/TimelineProps';
import { CollisionWorld } from '../world/Colliders';
import { buildStation, ANCHORS, type StationRefs } from '../world/Station';
import { AtmosphereSystem } from '../world/Atmosphere';
import { insideStation } from '../world/Layout';
import { ROOM_NAMES } from '../world/Signs';
import { Bella } from '../characters/Bella';
import { CrewMember, type Speaker } from '../characters/Character';
import { DOSH_STYLE, ROURKE_STYLE } from '../characters/BellaModel';
import { DOSH_CONVERSATIONS, ROURKE_CONVERSATIONS, pickFrom } from '../dialogue/crewLines';
import { HANGAR_ANCHORS } from '../world/Hangar';
import { Player, PLAYER_RADIUS } from '../player/Player';
import { InteractionSystem } from '../interaction/Interaction';
import { DialogueRunner, SPEAKER_NAME, type Step } from '../dialogue/Dialogue';
import { pickConversation, ARRIVAL_BARKS, ARRIVAL_BARKS_FIRST } from '../dialogue/bellaLines';
import type { Readable } from '../dialogue/readables';
import { currentObjective, currentAct, dayOf, ACT_TITLES } from '../mission/Mission';
import { registerInteractables } from '../mission/Interactables';
import { AudioSystem, type Surface } from '../audio/Audio';
import { UI, TIMELINE_COLOR } from '../ui/UI';
import { Particles } from '../fx/Particles';
import { PostFX } from '../fx/PostFX';
import { anchorOptions, chairOptions, endingLines, type EndingInput, type EndingKind } from '../mission/Ending';
import { clearSave, loadSave, writeSave, loadPhotos, writePhotos, type TalkEntry } from './Save';
import { LogCamera, LOG_SHOTS, LINK_SHOTS, type Shot } from '../mission/LogPhotos';
import type { LinkView, LogPage } from '../ui/UI';

const YEAR = { past: '2614', present: '2914', future: '3207' } as const;
import { PlayerBody } from '../player/PlayerBody';
import { alarmCycle } from '../state/AlarmClock';
import { mat } from '../world/Materials';
import { Mirror } from '../world/Mirror';
import { LANDER_ANCHORS } from '../world/Lander';
import { detectQuality, loadQuality, lowerQuality, playerChoseQuality, setQuality, type QualityLevel, type QualitySettings } from './Quality';
import { BASE_SENSITIVITY, loadSensitivity, saveSensitivity, loadVolumes, saveVolumes } from './Settings';
import { setScatterDensity } from '../world/Scatter';
import { TrackerView, type TrackerScreen } from '../fx/Tracker';
import { CHAIR, remainsOf } from '../world/Remains';
import { seamView } from '../state/SeamView';
import { anchorFx } from '../state/AnchorFx';
import { ANCHOR_POS } from '../world/Anchor';
import { SEAM_PIT_POS, seamLook } from '../world/SeamPit';
import { genProc, resetGenProc, BACKUP_SECONDS, RECHARGE_SECONDS } from '../state/GeneratorProcedure';
import { recyclerCall, resetRecyclerCall, CALL_READY, CALL_NOW, CALL_END } from '../state/RecyclerCall';

import { LOG_CARDS, LOG_LINKS, logView, visibleNow, cardIds, cardTitle } from '../mission/Knowledge';
/** The tracker locks on to the first signal this near the blocked entrance (m). */
const LOCK_RANGE = 3.8;

type Mode = 'start' | 'play' | 'dialogue' | 'reader' | 'journal' | 'pause' | 'decision' | 'keypad' | 'ending';

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 1200);
  readonly input: Input;
  readonly world = new WorldState();
  readonly causal = new CausalModel(this.world);
  readonly timeline = new TimelineManager();
  readonly props: PropSystem;
  readonly col = new CollisionWorld();
  readonly station: StationRefs;
  readonly atmos: AtmosphereSystem;
  readonly bella: Bella;
  readonly dosh: CrewMember;
  readonly rourke: CrewMember;
  readonly player: Player;
  readonly interaction = new InteractionSystem();
  readonly ui = new UI();
  readonly dialogue: DialogueRunner;
  readonly audio = new AudioSystem();
  readonly particles: Particles;
  readonly post: PostFX;

  private mode: Mode = 'start';
  private time = 0;
  private clock = new THREE.Clock();
  private waveOrigin = new THREE.Vector3();
  private wave: THREE.Mesh;
  private waveMat: THREE.ShaderMaterial;
  private seenLinks = new Set<string>();
  /** What people said: the recent conversations, newest first (the log's third page). */
  private talk: TalkEntry[] = [];
  private doneConversations = new Set<string>();
  /** The conversation that plays now. It counts as done only when it ends, not when it starts. */
  private talkId: string | null = null;
  private barkCooldown = 0;
  private arrivals = 0;
  private suppressPause = false;
  /** When the pause started (ms): the Esc that paused the game must not also resume it. */
  private pausedAt = 0;
  private relockShown = false;
  private saveWarned = false;
  private voiceT = 0;
  /** The frame rate check: frames and real time in play, to lower the graphics on a slow computer. */
  private perf = { frames: 0, since: 0, checks: 0 };
  /** The Restart button asks again before it deletes the progress. */
  private restartArmed = false;
  private restartTimer: ReturnType<typeof setTimeout> | undefined;
  private dialogueSpeakers: Partial<Record<string, Speaker>> = {};
  private shownAct = 1;
  private saveTimer = 0;
  private endingStarted = false;
  /** Which ending plays (for the music). */
  private endingKind: EndingKind | null = null;
  private lastCooling = 'idle';
  // The field log: every fact and question id the player learned, and the ids the player looked at.
  private known = new Set<string>();
  private seenLog = new Set<string>();
  /** The field log photos, by card id. */
  private photos: Record<string, string> = loadPhotos();
  private logCam!: LogCamera;
  private body!: PlayerBody;
  private mirror!: Mirror;
  private photoReadyAt = 0;
  private photoTimeline: string | null = null;
  private logSelected: string | null = null;
  private logPage: LogPage = 'knowledge';
  private logVersion = -1;
  private hintTimer = 0;
  // The prologue: the wake-up scene (-1 when it does not run) and the chronometer tuning.
  private introTime = -1;
  private introStep = 0;
  private damageTimer = 2;
  /** The first jump into the past is running: show the discovery when it ends. */
  private firstJump = false;
  /** No new big moment before this time (after finding the remains). */
  private quietUntil = 0;
  private signal2 = { reception: 0, distance: 0, active: false };
  /** No act title before this time (so that it does not cover the first-jump moment). */
  private actHoldUntil = 0;
  private quality: QualitySettings = loadQuality();
  // The tracker in the hand.
  private readonly tracker = new TrackerView();
  private trackerRaised = false;
  /** The station's signal (before the first jump): how well the tracker hears it, and how far it is. */
  private signal = { reception: 0, distance: 0 };

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.quality = detectQuality(this.renderer.getContext());

    this.input = new Input(this.renderer.domElement);
    this.props = new PropSystem(this.scene, this.causal);
    this.atmos = new AtmosphereSystem(this.scene, this.renderer);
    this.station = buildStation(this.scene, this.props, this.col);
    this.bella = new Bella(this.scene);
    this.col.add(this.bella.collider);
    // The crew, in the past only.
    const past = (c: WorldContext) => c.timeline === 'past';
    this.dosh = new CrewMember(this.scene, DOSH_STYLE, HANGAR_ANCHORS.dosh.x, HANGAR_ANCHORS.dosh.z, Math.PI / 2, 'work', past);
    this.rourke = new CrewMember(this.scene, ROURKE_STYLE, -0.2, -13.0, 0.5, 'arms', past);
    this.col.add(this.dosh.collider);
    this.col.add(this.rourke.collider);
    this.player = new Player(this.camera);
    this.particles = new Particles(this.scene);
    this.post = new PostFX(this.renderer, this.scene, this.camera);
    this.logCam = new LogCamera(this.renderer, this.scene);
    this.interaction.col = this.col;
    // Your own body, seen only as a reflection in the dark window of the lander (east wall).
    this.body = new PlayerBody(this.scene);
    this.mirror = new Mirror(this.scene, this.body, new THREE.Vector3(8.04, 1.5, 40.9), -Math.PI / 2, 0.55, 0.75, mat(0x3b5c7a, { metalness: 0.3, roughness: 0.6 }));
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.setupShadowCasters();
    this.post.addOverlay(this.tracker.scene, this.tracker.camera);
    this.player.onLand = (speed) => {
      if (speed < 2.5) return;
      const s = this.surfaceUnderfoot(false);
      this.audio.footstep(s, true);
      setTimeout(() => this.audio.footstep(s, true), 60);
    };
    this.player.onStep = (inWater) => this.audio.footstep(this.surfaceUnderfoot(inWater), Math.hypot(this.player.vel.x, this.player.vel.y) > 4.5);
    this.applyQuality();
    this.dialogue = new DialogueRunner(this.ui);

    // The time wave: a shell that grows out from the player.
    this.waveMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color() }, alpha: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0);
        vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 color; uniform float alpha; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0-abs(dot(vN,vV)), 3.0); gl_FragColor = vec4(color*(0.15+f*1.4), alpha*(0.2+f)); }`,
    });
    this.wave = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), this.waveMat);
    this.wave.visible = false;
    this.wave.renderOrder = 5;
    this.scene.add(this.wave);

    registerInteractables(this);
    this.wireEvents();
    this.resetWorld();
    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.audio.wake();
    });
    // The mouse wheel scrolls the open log or reader card (the mouse is locked, so the scrollbar cannot be dragged).
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.mode === 'journal' || this.mode === 'reader') this.ui.scrollActive(e.deltaY);
      },
      { passive: true },
    );
  }

  // ---------- Setup ----------

  /** Fullscreen: a button on the start screen and one in the pause menu. Hidden where the browser cannot do it. */
  private wireFullscreen(): void {
    const start = document.getElementById('btn-fullscreen')!;
    const pause = document.getElementById('btn-fs-pause')!;
    if (!document.fullscreenEnabled) {
      start.classList.add('hidden');
      pause.classList.add('hidden');
      return;
    }
    const label = () => {
      const on = !!document.fullscreenElement;
      start.textContent = on ? 'Leave fullscreen' : 'Play in fullscreen';
      pause.textContent = `Fullscreen: ${on ? 'On' : 'Off'}`;
    };
    const toggle = () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => {});
    };
    start.addEventListener('click', toggle);
    pause.addEventListener('click', toggle);
    document.addEventListener('fullscreenchange', label);
    label();
  }

  /** The Settings screen (from the start screen and the pause menu): mouse sensitivity, graphics, the keys. */
  private wireSettings(): void {
    const sens = document.getElementById('set-sens') as HTMLInputElement;
    const sensValue = document.getElementById('set-sens-v')!;
    const applySens = (v: number) => {
      this.player.sensitivity = BASE_SENSITIVITY * v;
      sensValue.textContent = `${v.toFixed(2)}x`;
    };
    sens.value = String(loadSensitivity());
    applySens(Number(sens.value));
    sens.addEventListener('input', () => {
      applySens(Number(sens.value));
      saveSensitivity(Number(sens.value));
    });
    // The two volumes: the music, and all other sounds. A short sound lets the player hear the new level.
    const vol = loadVolumes();
    this.audio.setVolumes(vol);
    for (const k of ['music', 'sounds'] as const) {
      const el = document.getElementById(`set-${k}`) as HTMLInputElement;
      const label = document.getElementById(`set-${k}-v`)!;
      el.value = String(vol[k]);
      label.textContent = `${Math.round(vol[k] * 100)}%`;
      el.addEventListener('input', () => {
        vol[k] = Number(el.value);
        label.textContent = `${Math.round(vol[k] * 100)}%`;
        this.audio.setVolumes(vol);
        saveVolumes(vol);
      });
      el.addEventListener('change', () => {
        if (k === 'sounds') this.audio.chime();
      });
    }
    document.querySelectorAll<HTMLElement>('#set-quality button').forEach((b) =>
      b.addEventListener('click', () => {
        this.quality = setQuality(b.dataset.q as QualityLevel);
        this.applyQuality();
      }),
    );
    const show = (on: boolean) => this.ui.show('#settings', on);
    document.querySelectorAll<HTMLElement>('.btn-settings').forEach((b) => b.addEventListener('click', () => show(true)));
    document.getElementById('btn-settings-back')!.addEventListener('click', () => show(false));
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !document.getElementById('settings')!.classList.contains('hidden')) {
        show(false);
        // This Esc only closes the Settings screen: it must not also leave the pause menu.
        this.pausedAt = performance.now();
      }
    });
  }

  private wireEvents(): void {
    this.input.onLockChange = (locked) => {
      if (!locked && !this.suppressPause && (this.mode === 'play' || this.mode === 'dialogue' || this.mode === 'reader' || this.mode === 'journal')) this.pause();
    };
    document.getElementById('btn-start')!.addEventListener('click', () => this.begin(false));
    document.getElementById('btn-continue')!.addEventListener('click', () => this.begin(true));
    document.getElementById('btn-continue')!.classList.toggle('hidden', !loadSave());
    document.getElementById('btn-resume')!.addEventListener('click', () => this.resume());
    document.getElementById('btn-restart')!.addEventListener('click', () => {
      if (this.restartArmed) this.restart();
      else this.armRestart(true);
    });
    this.wireSettings();
    document.getElementById('btn-again')!.addEventListener('click', () => this.restart());
    this.wireFullscreen();
    document.querySelectorAll<HTMLElement>('#keypad button').forEach((b) => b.addEventListener('click', () => this.keypadPress(b.dataset.k!)));
    this.renderer.domElement.addEventListener('click', () => {
      if ((this.mode === 'play' || this.mode === 'dialogue') && !this.input.locked) {
        // The first click only takes the mouse back. It does not also skip a line.
        this.input.lock();
        return;
      }
      if (this.mode === 'dialogue') this.dialogue.advance();
    });

    this.timeline.on((e, _from, to) => {
      if (e === 'start' || e === 'reverse') this.audio.timeShift(e);
      if (e === 'complete') {
        this.audio.timeShift('complete', to);
        this.wave.visible = false;
        if (to === 'past') this.onArrivePast();
        if (to === 'future') this.world.set('visitedFuture', true);
        this.saveTimer = 0.3;
      }
    });

    this.props.onSwap = (p, during) => {
      if (!during) return;
      const c = new THREE.Color(TIMELINE_COLOR[this.timeline.forward ? this.timeline.to : this.timeline.from]);
      this.particles.spawn('time', p.anchor, 10, c);
    };

    this.dialogue.state = () => ({ f: this.world.snapshot(), d: this.causal.get() });
    this.dialogue.onShown = (l) => {
      const entry = this.talk[0];
      if (entry && entry.lines.length < 80) entry.lines.push({ who: SPEAKER_NAME[l.who] || 'Note', text: l.text });
    };
    this.dialogue.onSet = (p) => {
      for (const [k, v] of Object.entries(p)) this.world.set(k as FactKey, v as Facts[FactKey], 'past');
    };
    this.dialogue.onLine = (l) => {
      if (l.cue) this.audio.cue(l.cue);
      const s = this.dialogueSpeakers[l.who];
      if (s) {
        s.anim.emotion = l.emo ?? 'neutral';
        if (l.pose) s.pose = l.pose;
      }
    };
    this.dialogue.onEnd = () => {
      for (const s of [this.bella, this.bella.holoSpeaker, this.dosh, this.rourke]) {
        s.anim.engaged = false;
        s.anim.talking = 0;
      }
      this.player.lookTarget = null;
      this.dialogueSpeakers = {};
      if (this.talkId) this.doneConversations.add(this.talkId);
      this.talkId = null;
      if (this.mode === 'dialogue') this.mode = 'play';
      this.save();
    };

    // Reactions to history changes.
    this.world.on((e) => {
      if (e.fact === 'generatorRepaired' && e.value === true && this.timeline.playerTimeline === 'past') {
        if (this.distToBella() > 8) this.bellaBark('Hello, person in the generator room! I see full power on my screen!', true);
      }
      if (e.fact === 'hasTorqueKey' && e.value) this.tracker.showItem('key');
      if (e.fact === 'hasRelayCore' && e.value) this.tracker.showItem('relay');
      if (e.fact === 'hasGovernor' && e.value) this.tracker.showItem('keeper');
      if (e.fact === 'hasWrench' && e.value) this.tracker.showItem('wrench');
      if (e.fact === 'carriedCell' && e.value !== 'none') this.tracker.showItem(e.value === 'lantern' ? 'lantern-core' : 'wren-cell');
      if (e.fact === 'hasTorqueKey' && e.value) this.toast(this.world.get('keptQuiet') ? 'Dosh gave you his spare torque key. It opens tight bolts.' : 'Bella gave you her torque key. It opens tight bolts.', 'Item');
      if (e.fact === 'hasRelayCore' && e.value) this.toast('Dosh gave you a new relay core for the comm array.', 'Item');
      if (e.fact === 'hasGovernor' && e.value) this.toast("Dosh gave you the Keeper. It is heavy.", 'Item');
      if (e.fact === 'carriedCell' && e.value !== 'none') this.toast(e.value === 'lantern' ? "You carry the Lantern's core. It is warm." : "You carry the Wren's power cell. It hums.", 'Item');
      if (e.fact === 'commsRepaired' && e.value && this.timeline.playerTimeline === 'past' && this.distToBella() > 8)
        setTimeout(() => this.bellaBark("The comm array works?! Stranger, come to the workshop. Please!", true), 3500);
      this.saveTimer = 0.5;
      // Bella notices the cooling status from the workshop.
      const status = this.causal.get().coolingStatus;
      if (status !== this.lastCooling && this.timeline.playerTimeline === 'past' && this.mode !== 'ending') {
        if (status === 'overheat')
          this.bellaBark("It is getting hot! Stranger, pipe A needs the radiator shutters open. They are outside. Sorry.", true);
        if (status === 'stable' && this.lastCooling !== 'idle')
          this.bellaBark('Full power, and all lights green? Come to the workshop, please!', true);
      }
      this.lastCooling = status;
    });
  }

  private resetWorld(): void {
    this.world.reset();
    this.shownAct = -1;
    this.timeline.jump('present');
    this.player.reset(ANCHORS.spawn.x, ANCHORS.spawn.z, 0);
    this.introTime = -1;
    this.coldT = -1;
    document.getElementById('coldopen')?.classList.add('hidden');
    this.quietUntil = 0;
    resetGenProc();
    this.renderer.domElement.style.filter = '';
    this.bella.reset(this.causal.context('past'));
    this.props.snapAll('present');
    this.particles.clear();
    this.seenLinks.clear();
    this.talk = [];
    this.doneConversations.clear();
    this.arrivals = 0;
    this.endingStarted = false;
    this.lastCooling = 'idle';
    this.ui.setJournal([]);
    this.known.clear();
    this.photos = {};
    this.seenLog.clear();
    this.logSelected = null;
    this.hintTimer = 0;
    this.goal = { text: '', time: 0, nudged: false, showAt: 0 };
    this.updateLog(true);
  }

  // ---------- Mode changes ----------

  private begin(fromSave = false): void {
    if (fromSave) this.loadGame();
    else clearSave();
    this.audio.init();
    this.ui.show('#start', false);
    this.ui.show('#hud', true);
    this.mode = 'play';
    this.input.lock();
    if (fromSave) this.toast('Welcome back to Halden.', 'Continue', 3);
    else this.startColdOpen();
  }

  // ---------- The prologue ----------

  /**
   * The cold open, before the wake-up: the lander's flight log types out over black.
   * The approach, the signal that grows too strong, the navigation lost, then the crash.
   */
  private coldT = -1;
  private coldBeep = 0;
  private static readonly COLD_LINES: { at: number; text: string; cls?: string }[] = [
    { at: 0.5, text: 'CONTINUITY OFFICE · ASSIGNMENT 7 · LAST LANDER', cls: 'head' },
    { at: 1.5, text: 'LANDER K-7 · FROM KESH TO OSTRA' },
    { at: 2.5, text: 'TARGET: HALDEN RELAY STATION' },
    { at: 3.6, text: 'THE SIGNAL: 7 SECONDS, AGAIN AND AGAIN' },
    { at: 4.6, text: '', cls: 'gap' },
    { at: 5.0, text: '21:09  SIGNAL STRENGTH 140%' },
    { at: 6.2, text: '21:10  SIGNAL STRENGTH 380%', cls: 'warn' },
    { at: 7.3, text: '21:10  NAVIGATION LOST', cls: 'bad' },
    { at: 8.3, text: '21:11  IMPACT ALARM', cls: 'bad blink' },
  ];
  private static readonly COLD_CRASH = 9.6;
  private static readonly COLD_END = 11;

  private startColdOpen(): void {
    this.coldT = 0;
    this.coldBeep = 6.2;
    this.renderer.domElement.style.filter = 'brightness(0)';
    const el = document.getElementById('coldopen')!;
    el.classList.remove('hidden', 'flash');
    el.querySelector('.log')!.innerHTML = '';
  }

  private updateColdOpen(dt: number): void {
    if (this.coldT < 0) return;
    const before = this.coldT;
    const t = (this.coldT += dt);
    const el = document.getElementById('coldopen')!;
    if (t < Game.COLD_CRASH) {
      // Type the lines: about 55 characters a second, with a soft key click while a line types.
      let typing = false;
      const html = Game.COLD_LINES.filter((l) => l.at <= t)
        .map((l) => {
          const n = Math.min(l.text.length, Math.floor((t - l.at) * 55));
          if (n < l.text.length) typing = true;
          return `<div class="${l.cls ?? ''}">${l.text.slice(0, n) || '&nbsp;'}</div>`;
        })
        .join('');
      const log = el.querySelector('.log')!;
      if (log.innerHTML !== html) log.innerHTML = html;
      if (typing && Math.floor(t * 30) !== Math.floor(before * 30)) this.audio.type();
      // The proximity alarm: beeps that come faster and faster.
      if (t >= this.coldBeep) {
        this.audio.countdownBeep(t > 7.3);
        this.coldBeep = t + Math.max(0.09, 0.5 - (t - 6.2) * 0.13);
      }
    }
    if (before < Game.COLD_CRASH && t >= Game.COLD_CRASH) {
      this.audio.crash();
      el.querySelector('.log')!.innerHTML = '';
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 90);
    }
    if (t >= Game.COLD_END) this.endColdOpen();
  }

  private endColdOpen(): void {
    this.coldT = -1;
    document.getElementById('coldopen')!.classList.add('hidden');
    this.startIntro();
  }

  /** The wake-up: black screen, heartbeat, a slow blurry eye opening, the alarm, a broken radio call. */
  private startIntro(): void {
    this.introTime = 0;
    this.introStep = 0;
    this.player.pitch = -0.35;
    this.player.yaw = 0.5;
    this.renderer.domElement.style.filter = 'brightness(0)';
  }

  private updateIntro(dt: number): void {
    if (this.introTime < 0) return;
    const t = (this.introTime += dt);
    // The eyes open: from black and blurred to clear, in three slow blinks.
    const open = THREE.MathUtils.smoothstep(t, 2.5, 11);
    const blink = t < 11 ? 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.3 - 2)) : 1;
    const bright = Math.min(1, open * blink + (t > 11 ? 1 : 0));
    const blur = (1 - open) * 9;
    this.renderer.domElement.style.filter = t > 12 ? '' : `brightness(${bright.toFixed(3)}) blur(${blur.toFixed(2)}px) saturate(${(0.3 + open * 0.7).toFixed(2)})`;
    this.player.canMove = t > 9;
    const steps: [number, () => void][] = [
      [0.3, () => this.audio.heartbeat(0.6)],
      [1.4, () => this.audio.heartbeat(0.55)],
      [2.5, () => this.audio.heartbeat(0.5)],
      [3.2, () => {
        this.audio.radioStatic(0.8);
        this.ui.bark('Radio', '...gent? Agent 7, do you hear me? Your lander is down.', 4);
      }],
      [3.6, () => this.audio.heartbeat(0.4)],
      [4.8, () => this.audio.heartbeat(0.35)],
      [7.6, () => {
        this.audio.radioStatic(0.6);
        this.ui.bark('Radio', 'The signal pulled you down, like the others. You are the last lander we have...', 4.5);
      }],
      [12.2, () => {
        this.audio.radioStatic(1.2);
        this.ui.bark('Radio', 'Keep your beacon on. We will come for you when it is over. Kesh needs y...', 5);
      }],
      [17.5, () => this.audio.radioStatic(1.6)],
      [21, () => {
        this.toast('Halden Station, planet Ostra. Year 2914. Tab: your log. H: a hint when you are stuck.', 'Awake', 7);
        this.introTime = -1;
        // The first goal, shown once by itself (the player does not know the H key yet), after this message.
        this.goal.showAt = this.time + 7.5;
      }],
    ];
    while (this.introStep < steps.length && t >= steps[this.introStep][0]) steps[this.introStep++][1]();
  }

  /**
   * Can the tracker reach this time now? The player does not know about time travel at the start,
   * so a locked time does nothing at all: no sound, no message.
   */
  private timelineLocked(t: Timeline): boolean {
    const f = this.world.snapshot();
    if (t === 'present') return false;
    // The tracker needs its cell to ride the signal.
    if (!f.chronoPowered) return true;
    if (t === 'past') return !f.pastUnlocked;
    return !f.futureUnlocked;
  }

  /**
   * How well the tracker hears a signal source, 0..1: like a radio, it is loud only when you aim at it
   * (a narrow cone around the view direction), and louder when you are closer.
   */
  private receptionOf(x: number, z: number, loudFrom = 0, fade = 70): number {
    const p = this.player.position;
    const bx = x - p.x;
    const bz = z - p.z;
    const d = Math.hypot(bx, bz);
    const yaw = this.player.yaw;
    const along = (-Math.sin(yaw) * bx - Math.cos(yaw) * bz) / Math.max(0.001, d);
    const aim = Math.pow(Math.max(0, along), 8); // About 25 degrees each side.
    // Full volume within `loudFrom` meters, then quieter over `fade` meters.
    const near = THREE.MathUtils.clamp(1 - Math.max(0, d - loudFrom) / fade, 0.25, 1);
    return d < 2.5 ? 1 : aim * near;
  }

  /** While the chronometer has power but no lock: the signal from the station gets stronger near the entrance. */
  private updateTuning(dt: number): void {
    const f = this.world.snapshot();
    const tuning = f.chronoPowered && !f.pastUnlocked && this.timeline.current === 'present' && this.mode === 'play';
    if (!tuning) return;
    // The source is the beacon in the control room. It is a very strong signal (it pulled a lander down),
    // so it is loud from far away. The closest the player can get in 2914 is the blocked entrance:
    // there it is as loud as it gets, and the tracker locks on. So the tracker aims at the entrance,
    // and its distance counts down to the lock point there (0 m when it locks), not to the beacon behind the rock.
    const e = ANCHORS.collapse;
    const atEntrance = Math.hypot(e.x - this.player.position.x, e.z - this.player.position.z);
    this.signal = { reception: this.receptionOf(e.x, e.z, 1, 80), distance: Math.max(0, atEntrance - LOCK_RANGE) };
    void dt;
    if (atEntrance < LOCK_RANGE && this.surgeT < 0) {
      // The first jump: the tracker locks on and throws the player into 2614. Nobody expected that.
      this.world.set('pastUnlocked', true, 'present');
      this.trackerRaised = true;
      this.audio.powerUp();
      this.toast('The signal is so loud it hurts. Then it holds, steady. The tracker gets hot in your hand. Very hot...', 'Tracker', 3.5);
      this.firstJump = true;
      this.startSurge();
    }
  }

  // ---------- The first jump: the build-up and the break ----------

  private surgeT = -1;
  /** Extra field of view during the build-up (the view stretches). */
  private surgeFovAdd = 0;
  private static readonly SURGE_DUR = 3.6;

  private startSurge(): void {
    this.surgeT = 0;
    this.audio.surge(Game.SURGE_DUR);
    const el = document.getElementById('surge')!;
    el.classList.remove('flash', 'fade');
    el.style.opacity = '0';
  }

  /** Runs after the player moved the camera: shake it, stretch the view, and grow the glow. */
  private updateSurge(dt: number): void {
    if (this.surgeT < 0) return;
    this.surgeT += dt;
    const k = Math.min(1, this.surgeT / Game.SURGE_DUR);
    const e = k * k;
    const el = document.getElementById('surge')!;
    el.style.opacity = (e * 0.95).toFixed(3);
    const shake = e * 0.07;
    this.camera.position.x += (Math.random() - 0.5) * shake;
    this.camera.position.y += (Math.random() - 0.5) * shake;
    this.camera.rotation.z += (Math.random() - 0.5) * shake * 0.8;
    this.surgeFovAdd = e * 22;
    if (k >= 1) {
      // The break: a white flash, a boom, and the jump. The flash fades out as 2614 appears.
      this.surgeT = -1;
      this.surgeFovAdd = 0;
      this.audio.surgeBoom();
      el.classList.add('flash');
      el.style.opacity = '1';
      this.requestTimeline('past');
      setTimeout(() => {
        el.classList.add('fade');
        el.style.opacity = '0';
      }, 250);
      setTimeout(() => el.classList.remove('flash', 'fade'), 2000);
    }
  }

  /** The red alarm in the lander, until the beacon goes dark. */
  /**
   * The lander in danger: a klaxon, sparks, metal groans and air leaks, until the beacon goes dark.
   * Loud in the cabin, quieter outside. During the wake-up the klaxon is muffled, then clears as the eyes open.
   */
  private alarmCycleNow = -1;
  private updateAlarm(dt: number): void {
    const f = this.world.snapshot();
    const p = this.player.position;
    const d = Math.hypot(p.x - LANDER_ANCHORS.wake.x, p.z - LANDER_ANCHORS.wake.z);
    if (this.timeline.current !== 'present' || f.chronoPowered || d > 22) return;
    if (this.introTime >= 0 && this.introTime < 1.2) return; // Black screen: only the heartbeat at first.
    const inCabin = !f.hatchOpen || d < 2.2;
    const vol = inCabin ? 1 : THREE.MathUtils.clamp(1 - (d - 2) / 20, 0.12, 0.75);
    const muffle = this.introTime >= 0 ? 1 - THREE.MathUtils.smoothstep(this.introTime, 2, 10) : 0;
    // A new siren at the start of each cycle of the shared alarm clock (the red lights use the same clock).
    const cycle = alarmCycle(this.time);
    if (cycle !== this.alarmCycleNow) {
      this.alarmCycleNow = cycle;
      this.audio.klaxon(vol, muffle);
    }
    // Damage sounds, at random, mostly in the cabin.
    this.damageTimer -= dt;
    if (this.damageTimer <= 0) {
      const r = Math.random();
      const dv = vol * (1 - muffle * 0.7);
      if (r < 0.45) this.audio.sparks(dv);
      else if (r < 0.75) this.audio.groan(dv);
      else this.audio.hiss(dv);
      this.damageTimer = 1.5 + Math.random() * 3.5;
    }
  }

  /**
   * The title screen: a slow, low orbit around the station at night. The camera looks up a little, so the
   * dome stands dark against the stars, the galaxy band and the ringed planet. One circle takes about 3 minutes.
   */
  private updateTitleCamera(): void {
    const a = this.time * 0.035 + 1.3; // The start angle puts the ringed planet on the open right side.
    const r = 30 + Math.sin(this.time * 0.05) * 4;
    const cx = 2;
    const cz = 3;
    this.camera.position.set(cx + Math.cos(a) * r, 5.5 + Math.sin(this.time * 0.07) * 1.2, cz + Math.sin(a) * r);
    this.camera.lookAt(cx, 9, cz);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
  }

  /** Write the progress to local storage. */
  save(): void {
    if (this.mode === 'start' || this.mode === 'ending' || this.world.get('ending') !== 'none') return;
    // Not in the middle of a conversation: a reload then plays the whole conversation again, from the start.
    if (this.dialogue.active) return;
    const ok = writeSave({
      facts: this.world.snapshot(),
      timeline: this.timeline.active ? this.timeline.from : this.timeline.current,
      x: this.player.position.x,
      z: this.player.position.z,
      yaw: this.player.yaw,
      done: [...this.doneConversations],
      links: [...this.seenLinks],
      known: [...this.known],
      seenLog: [...this.seenLog],
      talk: this.talk,
    });
    // Tell the player once: without a save, closing the page loses the progress.
    if (!ok && !this.saveWarned) {
      this.saveWarned = true;
      this.toast('Your progress cannot be saved: the browser storage is full or blocked. Keep this page open.', 'Save', 8);
    }
  }

  private loadGame(): void {
    const s = loadSave();
    if (!s) return;
    // Saves from before the prologue: the player already has a working chronometer.
    const old = !('pastUnlocked' in s.facts);
    this.world.load(old ? { ...s.facts, hatchOpen: true, hasChronometer: true, chronoPowered: true, pastUnlocked: true, futureUnlocked: true } : s.facts, true);
    this.timeline.jump(s.timeline);
    this.player.reset(s.x, s.z, s.yaw);
    for (const d of s.done) this.doneConversations.add(d);
    for (const l of s.links) this.seenLinks.add(l);
    for (const k of s.known ?? []) this.known.add(k);
    for (const k of s.seenLog ?? []) this.seenLog.add(k);
    this.talk = s.talk ?? [];
    this.bella.reset(this.causal.context('past'));
    this.props.snapAll(s.timeline);
    this.lastCooling = this.causal.get().coolingStatus;
    resetGenProc();
    this.shownAct = currentAct(this.world.snapshot(), this.causal.get());
    this.refreshJournal();
    this.logVersion = -1;
    this.updateLog(true);
  }

  private pause(): void {
    // Keep the conversation: if it ends here, its last steps (an item, a fact) never happen, and the story stops.
    if (this.dialogue.active) this.dialogue.suspend();
    this.ui.show('#reader', false);
    this.ui.show('#journal', false);
    this.mode = 'pause';
    this.ui.show('#pause', true);
    this.pausedAt = performance.now();
    this.armRestart(false);
    this.audio.setPaused(true);
  }

  private resume(): void {
    this.ui.show('#pause', false);
    this.mode = this.dialogue.active ? 'dialogue' : 'play';
    this.dialogue.redraw();
    this.audio.setPaused(false);
    this.input.lock();
  }

  /** The first click on Restart only asks; a second click within a few seconds restarts. */
  private armRestart(on: boolean): void {
    this.restartArmed = on;
    clearTimeout(this.restartTimer);
    const b = document.getElementById('btn-restart')!;
    b.textContent = on ? 'Click again: lose all progress' : 'Restart mission';
    b.classList.toggle('armed', on);
    if (on) this.restartTimer = setTimeout(() => this.armRestart(false), 4000);
  }

  restart(): void {
    this.armRestart(false);
    this.endingKind = null;
    this.ui.show('#pause', false);
    this.ui.show('#ending', false);
    this.ui.show('#decision', false);
    this.ui.fade(false);
    this.ui.show('#hud', true);
    this.talkId = null;
    if (this.dialogue.active) this.dialogue.end();
    clearSave();
    this.resetWorld();
    this.mode = 'play';
    this.suppressPause = false;
    this.audio.setPaused(false);
    this.input.lock();
    this.startIntro();
  }

  read(r: Readable): void {
    this.ui.openReader(r);
    this.mode = 'reader';
    this.audio.click();
  }

  toast(text: string, tag = '', seconds = 4.5): void {
    this.ui.toast(text, tag, seconds);
  }

  /** The player understands whose remains are in the chair. */
  recogniseSelf(): void {
    this.quietUntil = this.time + 10;
    this.audio.grief();
    setTimeout(() => this.ui.bark('You', '...That is my suit. That is my tracker.', 4.5), 1500);
    setTimeout(() => this.ui.bark('You', 'In this history, I never went home.', 4.5), 6500);
  }

  bellaBark(text: string, intercom = false): void {
    this.ui.bark(intercom ? 'Bella · intercom' : 'Bella', text);
    this.bella.talking = 0.8;
    setTimeout(() => {
      if (!this.bella.engaged) this.bella.talking = 0;
    }, 1600);
  }

  talkToBella(): void {
    this.talkTo('bella');
  }

  /** Start a conversation with a character. */
  /** A new conversation in the "What they said" log. The runner adds each line that the player sees. */
  private beginTalk(title: string): void {
    this.talk.unshift({ title, year: YEAR[this.timeline.current], lines: [] });
    if (this.talk.length > 40) this.talk.length = 40;
  }

  talkTo(who: 'bella' | 'dosh' | 'rourke'): void {
    const f = this.world.snapshot();
    const d = this.causal.get();
    const conv =
      who === 'bella'
        ? pickConversation(f, d, this.doneConversations)
        : pickFrom(who === 'dosh' ? DOSH_CONVERSATIONS : ROURKE_CONVERSATIONS, f, d, this.doneConversations);
    this.talkId = conv.repeat ? null : conv.id;
    const speaker: Speaker = who === 'bella' ? this.bella : who === 'dosh' ? this.dosh : this.rourke;
    speaker.anim.engaged = true;
    this.dialogueSpeakers = { [who]: speaker };
    this.player.lookTarget = speaker.headPosition(new THREE.Vector3()).setY(speaker.headPosition().y - 0.07);
    this.mode = 'dialogue';
    this.beginTalk(SPEAKER_NAME[who]);
    this.dialogue.start(conv.steps);
  }

  playRecording(steps: Step[]): void {
    this.bella.holoEngaged = true;
    this.talkId = null;
    this.dialogueSpeakers = { rec: this.bella.holoSpeaker };
    this.player.lookTarget = this.bella.holoPosition(new THREE.Vector3()).setY(1.9);
    this.mode = 'dialogue';
    this.beginTalk(SPEAKER_NAME.rec);
    this.dialogue.start(steps);
  }

  // ---------- A keypad: the player types a code ----------
  private keypad: { code: string; value: string; busy: boolean; onOpen: () => void } | null = null;

  /** Open a keypad. The player types the code with the number keys or the mouse. The right code calls `onOpen`. */
  openKeypad(code: string, onOpen: () => void): void {
    this.keypad = { code, value: '', busy: false, onOpen };
    this.ui.setKeypad('', 'typing');
    this.mode = 'keypad';
    this.suppressPause = true;
    this.input.unlock();
    this.ui.show('#keypad', true);
    this.audio.click();
  }

  private closeKeypad(): void {
    this.keypad = null;
    this.ui.show('#keypad', false);
    this.mode = 'play';
    this.input.lock();
    setTimeout(() => (this.suppressPause = false), 300);
  }

  /** One key: a digit, "back" or "close". The code is checked when the last digit is in. */
  keypadPress(k: string): void {
    const kp = this.keypad;
    if (!kp || kp.busy || this.mode !== 'keypad') return;
    if (k === 'close') return this.closeKeypad();
    if (k === 'back') {
      kp.value = kp.value.slice(0, -1);
      this.audio.click();
    } else if (/^\d$/.test(k) && kp.value.length < kp.code.length) {
      kp.value += k;
      this.audio.keyBeep(+k);
    }
    this.ui.setKeypad(kp.value, 'typing');
    if (kp.value.length < kp.code.length) return;
    kp.busy = true;
    if (kp.value === kp.code) {
      this.ui.setKeypad(kp.value, 'open');
      this.audio.keypadOpen();
      setTimeout(() => {
        this.closeKeypad();
        kp.onOpen();
      }, 750);
    } else {
      this.ui.setKeypad(kp.value, 'wrong');
      this.audio.timeShift('deny');
      setTimeout(() => {
        kp.value = '';
        kp.busy = false;
        if (this.keypad === kp) this.ui.setKeypad('', 'typing');
      }, 900);
    }
  }

  /** The choices on screen now (the Anchor, or the chair on the last night). Keys 1 to 3 pick them. */
  private decisionKeys: EndingKind[] = [];

  /**
   * The Anchor (2914): restore the first history, or lock the open sky.
   * The chair (2614, the last night): who holds the Keeper's lever while the station falls.
   */
  openDecision(where: 'anchor' | 'chair' = 'anchor'): void {
    const f = this.world.snapshot();
    const d = this.causal.get();
    const opts =
      where === 'chair'
        ? chairOptions(this.bellaOffersChair())
        : anchorOptions(d.lanternTuned && !d.lanternCoreRemoved && !d.governorActive);
    this.decisionKeys = opts.map((o) => o.key);
    document.querySelector('#decision .head')!.textContent =
      where === 'chair'
        ? 'The last night. Somebody must hold the lever while the station falls.'
        : d.governorActive
          ? 'The Anchor can lock one history forever. The Keeper is ready: the last night decides the rest.'
          : 'The Anchor can lock one history forever.';
    const box = document.querySelector('#decision .options')!;
    box.innerHTML = '';
    opts.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'opt';
      b.innerHTML = `<span class="k">${i + 1}</span><span class="t"></span><span class="d"></span>`;
      b.querySelector('.t')!.textContent = o.title;
      b.querySelector('.d')!.textContent = o.text;
      b.addEventListener('click', () => this.decide(o.key));
      box.appendChild(b);
    });
    void f;
    this.mode = 'decision';
    this.suppressPause = true;
    this.input.unlock();
    this.ui.show('#decision', true);
    this.audio.chime();
  }

  /** Bella offers the chair only if she still believes that she owes it: no letter, or no reply from Elias. */
  private bellaOffersChair(): boolean {
    const f = this.world.snapshot();
    // She always offers: out of debt, or (after the letter and Elias's reply) only if nobody else will.
    void f;
    return true;
  }

  private closeDecision(): void {
    this.ui.show('#decision', false);
    this.mode = 'play';
    this.input.lock();
    setTimeout(() => (this.suppressPause = false), 300);
  }

  private decide(kind: EndingKind): void {
    if (this.mode !== 'decision' || this.endingStarted) return;
    this.endingStarted = true;
    this.endingKind = kind;
    this.ui.show('#decision', false);
    this.mode = 'ending';
    this.input.lock();
    const W = this.world;
    const cell = W.get('governorCell');
    const input: EndingInput = {
      toldTruth: W.get('toldTruth'),
      letter: W.get('commsRepaired'),
      wrench: W.get('wrenchReturned'),
      garden: W.get('recyclerFixed'),
      cell,
      gaveSymbol: W.get('gaveSymbol') || this.causal.get().lanternTuned,
      replyHeard: W.get('replyHeard'),
      held: W.get('bellaHolds'),
    };
    clearSave();
    if (kind === 'restore') {
      // Undo the changes to the power in the history. Every timeline follows at once.
      this.world.set('generatorRepaired', false, 'past');
      this.world.set('valveReservoirOpen', true, 'past');
      this.world.set('valveRadiatorOpen', false, 'past');
      this.world.set('shutterOpen', false, 'past');
      this.world.set('governorCell', 'none', 'past');
      this.world.set('carriedCell', 'none', 'past');
    } else if (kind === 'seam') {
      // She sends it (if she waited, she sends it on day 8), and nobody holds the shield.
      this.world.set('bellaHolds', false, 'past');
      this.timeline.request('future');
      this.waveOrigin.copy(this.player.position);
    } else {
      this.world.set('chair', kind, 'past');
    }
    this.world.set('ending', kind === 'restore' ? 'restore' : 'preserve');
    this.audio.ending(kind);
    setTimeout(() => {
      this.ui.fade(true);
      setTimeout(async () => {
        this.suppressPause = true;
        this.input.unlock();
        this.ui.show('#hud', false);
        await this.ui.playEnding(endingLines(kind, input));
      }, 1400);
    }, kind === 'seam' ? 4200 : 2200);
  }

  private onArrivePast(): void {
    if (this.firstJump) {
      this.firstJump = false;
      this.actHoldUntil = this.time + 18;
      this.ui.actCard('300 years earlier', '2614');
      this.barkCooldown = 30;
      setTimeout(() => {
        this.ui.bark('You', '...The station has lights. There is music. Somebody is talking inside.', 5);
        this.audio.chime();
      }, 900);
      setTimeout(
        () =>
          this.toast(
            'Look at your tracker. It shows two years now: 2914 and 2614. It did not track the signal. It followed it, 300 years back. Press 2 to go back to your time. Press 1 to come here again.',
            'Tracker',
            12,
          ),
        5200,
      );
    }
    // After her remains in the chair: the first time back, she laughs somewhere in the station. She does not know.
    if (this.world.get('seenBellaRemains') && !this.world.get('heardLaugh') && this.bella.visibleLive) {
      this.world.set('heardLaugh', true, 'past');
      this.barkCooldown = 30;
      setTimeout(() => this.bellaBark('Ha! Dosh, that is the worst joke I ever heard. Tell it again.', this.distToBella() > 10), 1500);
      setTimeout(() => this.ui.bark('You', '(She laughs. She does not know about the chair.)', 5), 6000);
      return;
    }
    if (this.distToBella() < 10 && this.bella.visibleLive && this.barkCooldown <= 0 && !this.dialogue.active) {
      const pool = this.arrivals === 0 && !this.world.get('metBella') ? ARRIVAL_BARKS_FIRST : ARRIVAL_BARKS;
      this.bellaBark(pool[this.arrivals % pool.length]);
      this.arrivals++;
      this.barkCooldown = 25;
    }
  }

  private distToBella(): number {
    return Math.hypot(this.player.position.x - this.bella.position.x, this.player.position.z - this.bella.position.z);
  }

  // ---------- Time travel ----------

  private requestTimeline(t: Timeline): void {
    const tm = this.timeline;
    if (tm.active) {
      if (tm.request(t)) return;
      return;
    }
    if (t === tm.current) return;
    const f = this.world.snapshot();
    if (f.pastUnlocked && !f.chronoPowered) {
      this.audio.timeShift('deny');
      this.toast('The tracker is dark. Its cell is back in the beacon of your lander.', 'Time travel', 4);
      return;
    }
    if (this.timelineLocked(t)) return;
    // Safety: do not arrive inside solid matter.
    const dest = this.causal.context(t);
    if (this.col.overlaps(this.player.position.x, this.player.position.z, PLAYER_RADIUS, dest)) {
      this.audio.timeShift('deny');
      this.toast('Something solid is here in that time. Move a little, then try again.', 'Time travel', 3.5);
      return;
    }
    this.waveOrigin.copy(this.player.position);
    seamView.flare = 1; // The Seam flares when somebody rides a signal through it.
    tm.request(t);
    this.wave.visible = true;
    this.waveMat.uniforms.color.value.set(TIMELINE_COLOR[t]);
  }

  // ---------- Main loop ----------

  start(): void {
    this.renderer.setAnimationLoop(() => this.frame());
  }

  private frame(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.mode !== 'pause') this.time += dt;
    const tm = this.timeline;
    this.handleInput();
    // In the game, but the browser gave the mouse back (a refused lock, Esc in a keypad): ask for a click.
    const relock = (this.mode === 'play' || this.mode === 'dialogue') && !this.input.locked && this.coldT < 0;
    if (relock !== this.relockShown) {
      this.relockShown = relock;
      this.ui.show('#relock', relock);
    }

    if (this.mode === 'start') this.updateTitleCamera();
    if (this.mode !== 'pause' && this.mode !== 'start') {
      tm.update(dt);
      const ctx = this.causal.context(tm.playerTimeline);
      const inside = insideStation(this.player.position.x, this.player.position.z);
      const inWater = !!inside && ctx.timeline === 'present' && ctx.d.flooded;
      this.player.canMove = this.mode === 'play' && this.coldT < 0 && this.surgeT < 0 && (this.introTime < 0 || this.introTime > 9);
      this.player.update(dt, this.input, this.col, ctx, inWater);
      this.updateSurge(dt);
      this.body.update(dt, this.time, this.player, this.camera, this.tracker.raise);
      this.mirror.update(ctx.timeline !== 'past', this.player.position);
      this.checkDiscoveries(ctx, !!inside);
      if (this.mode === 'play') {
        this.interaction.update(this.camera, ctx);
        this.ui.setPrompt(this.interaction.target ? this.interaction.targetLabel : null);
      } else this.ui.setPrompt(null);
      if (this.barkCooldown > 0) this.barkCooldown -= dt;

      // Dialogue mouth movement.
      this.dialogue.update(dt);
      if (this.dialogue.active && this.dialogue.current) {
        const typing = !this.dialogue.lineDone ? 1 : 0;
        for (const [who, s] of Object.entries(this.dialogueSpeakers)) if (s) s.anim.talking = this.dialogue.current.who === who ? typing : 0;
        // A soft murmur in the speaker's voice while the line types (the player's own lines are silent).
        this.voiceT -= dt;
        const who = this.dialogue.current.who;
        if (typing && this.voiceT <= 0 && (who === 'bella' || who === 'dosh' || who === 'rourke' || who === 'rec')) {
          this.audio.voice(who);
          this.voiceT = 0.075 + Math.random() * 0.05;
        }
      }
    }
    this.ui.update(dt, this.dialogue.lineTime * DialogueRunner.CPS);

    // World presentation.
    const origin = tm.active ? this.waveOrigin : this.player.position;
    this.props.update(dt, this.time, tm, origin);
    const shownForBella = tm.timelineAt(Math.hypot(this.bella.position.x - origin.x, this.bella.position.z - origin.z));
    this.bella.update(dt, this.time, this.causal.context('past'), this.causal.context('future'), shownForBella, this.camera);
    for (const crew of [this.dosh, this.rourke]) crew.update(dt, this.time, this.causal.context(tm.timelineAt(Math.hypot(crew.x - origin.x, crew.z - origin.z))), this.camera);
    this.atmos.update(tm, this.causal, this.camera, this.time);
    this.particles.update(dt, this.station.emitters, (p) => this.causal.context(tm.timelineAt(p.distanceTo(origin))));

    // The time wave and the lens effect.
    const pulse = tm.active ? Math.sin(tm.progress * Math.PI) : 0;
    if (tm.active) {
      this.wave.position.copy(this.waveOrigin).setY(1.5);
      this.wave.scale.setScalar(Math.max(0.5, tm.progress * WAVE_RANGE));
      this.waveMat.uniforms.alpha.value = pulse * 0.8;
    }
    const sh = this.post.shift.uniforms;
    sh.strength.value += (pulse - sh.strength.value) * Math.min(1, dt * 10);
    sh.time.value = this.time;
    sh.tint.value.set(TIMELINE_COLOR[tm.active ? (tm.forward ? tm.to : tm.from) : tm.current]);
    this.camera.fov = 70 + pulse * 8 + this.surgeFovAdd;
    this.camera.updateProjectionMatrix();
    this.ui.setTimeline(tm.active ? tm.from : tm.current, tm.active ? tm.to : null, tm.active ? tm.progress : 0);
    const room = insideStation(this.player.position.x, this.player.position.z);
    const inLander = tm.current !== 'past' && Math.abs(this.player.position.x - 6) < 2.3 && Math.abs(this.player.position.z - 40.6) < 1.5;
    const yearTag = this.world.get('pastUnlocked')
      ? { past: `2614 · Day ${dayOf(this.world.snapshot(), this.causal.get())} of 9`, present: '2914 · Present', future: '3207 · Future' }[tm.current]
      : 'Location';
    this.ui.setLocation(room ? ROOM_NAMES[room] : inLander ? 'Your lander · crashed' : 'Outside · planet Ostra', yearTag);
    this.updateTracker(dt);
    if (this.mode === 'play' || this.mode === 'dialogue') {
      this.updateColdOpen(dt);
      this.updateIntro(dt);
      this.updateTuning(dt);
    }
    if (this.mode === 'play' || this.mode === 'dialogue' || this.mode === 'reader' || this.mode === 'journal') this.updateSecondSignal(dt);
    // The generator procedure (2614): the backup countdown keeps running while you read or look at the log.
    if (this.mode === 'play' || this.mode === 'dialogue' || this.mode === 'reader' || this.mode === 'journal') this.updateGenerator(dt);
    this.updateRecyclerCall(dt);
    // The lander alarm keeps going while you read or look at the log.
    if (this.mode === 'play' || this.mode === 'dialogue' || this.mode === 'reader' || this.mode === 'journal') this.updateAlarm(dt);
    const f0 = this.world.snapshot();
    this.ui.setLocks({ past: f0.pastUnlocked, future: f0.futureUnlocked, tracker: f0.hasChronometer });
    if (this.mode !== 'ending') {
      const obj = currentObjective(this.world.snapshot(), this.causal.get());
      if (this.hintTimer > 0) this.hintTimer -= dt;
      this.updateGoalHelp(obj.text, obj.act, dt);
      this.ui.setObjective(obj.text, this.hintTimer > 0 && (this.mode === 'play' || this.mode === 'journal'));
      if (this.mode !== 'start') this.updateLog(false);
      if (obj.act > this.shownAct && this.mode !== 'start' && (this.introTime < 0 || this.introTime > 14) && this.time >= this.actHoldUntil && !this.firstJump) {
        this.shownAct = obj.act;
        this.ui.actCard(ACT_TITLES[obj.act].sub, ACT_TITLES[obj.act].title);
        this.audio.chime();
      }
    }
    if (this.saveTimer > 0) {
      this.saveTimer -= dt;
      if (this.saveTimer <= 0) this.save();
    }

    // Audio.
    const k = tm.active ? tm.progress : 0;
    this.audio.update(dt, {
      ctxA: this.causal.context(tm.active ? tm.from : tm.current),
      ctxB: this.causal.context(tm.active ? tm.to : tm.current),
      k,
      inside: !!insideStation(this.player.position.x, this.player.position.z),
      beaconDist: this.player.position.distanceTo(ANCHORS.beacon) + (this.causal.get().controlDoorOpenPresent ? 0 : 10),
      generatorDist: this.player.position.distanceTo(ANCHORS.generator),
      time: this.time,
      quiet: this.time < this.quietUntil,
      act: this.world.snapshot().hatchOpen ? currentAct(this.world.snapshot(), this.causal.get()) : -1,
      ending: this.mode === 'ending',
      endingKind: this.endingKind,
      talking: this.dialogue.active,
    });

    this.takeLogPhoto();
    this.post.render(dt);
    this.checkFrameRate();
    this.input.endFrame();
  }

  private handleInput(): void {
    const i = this.input;
    if (i.wasPressed('KeyM')) this.audio.toggleMute();
    switch (this.mode) {
      case 'pause': {
        // Esc again: back to the game. Not while the Settings screen is open (Esc closes that first).
        const settingsOpen = !document.getElementById('settings')!.classList.contains('hidden');
        if (i.wasPressed('Escape') && !settingsOpen && performance.now() - this.pausedAt > 400) this.resume();
        break;
      }
      case 'play': {
        // The cold open: E, Space or Enter skips to the crash.
        if (this.coldT >= 0) {
          if ((i.wasPressed('KeyE') || i.wasPressed('Space') || i.wasPressed('Enter')) && this.coldT < Game.COLD_CRASH - 0.05) this.coldT = Game.COLD_CRASH - 0.05;
          break;
        }
        if (i.wasPressed('Digit1')) this.requestTimeline('past');
        if (i.wasPressed('Digit2')) this.requestTimeline('present');
        if (i.wasPressed('Digit3')) this.requestTimeline('future');
        if (i.wasPressed('KeyE') && !this.timeline.active) {
          if (this.interaction.use(this.causal.context(this.timeline.playerTimeline))) this.audio.click();
        }
        if (i.wasPressed('Tab')) this.openLog();
        if (i.wasPressed('KeyH')) this.showHint();
        if (i.wasPressed('KeyF') && this.world.get('hasChronometer')) {
          this.trackerRaised = !this.trackerRaised;
          this.audio.trackerMove(this.trackerRaised);
        }
        break;
      }
      case 'dialogue': {
        if (i.wasPressed('KeyQ') || i.wasPressed('ArrowLeft')) this.dialogue.back();
        if (i.wasPressed('KeyE') || i.wasPressed('Space') || i.wasPressed('Enter')) this.dialogue.advance();
        if (this.dialogue.choices) {
          if (i.wasPressed('Digit1')) this.dialogue.choose(0);
          if (i.wasPressed('Digit2')) this.dialogue.choose(1);
          if (i.wasPressed('Digit3')) this.dialogue.choose(2);
        }
        break;
      }
      case 'reader': {
        if (i.wasPressed('PageDown') || i.wasPressed('ArrowDown') || i.wasPressed('KeyS')) this.ui.scrollActive(160);
        if (i.wasPressed('PageUp') || i.wasPressed('ArrowUp') || i.wasPressed('KeyW')) this.ui.scrollActive(-160);
        if (i.wasPressed('KeyE') || i.wasPressed('Space') || i.wasPressed('Enter')) {
          this.ui.show('#reader', false);
          this.mode = 'play';
        }
        break;
      }
      case 'journal': {
        if (i.wasPressed('Tab') || i.wasPressed('KeyE')) {
          this.ui.show('#journal', false);
          this.mode = 'play';
          break;
        }
        if (i.wasPressed('KeyH')) this.showHint();
        if (i.wasPressed('PageDown')) this.ui.scrollActive(220);
        if (i.wasPressed('PageUp')) this.ui.scrollActive(-220);
        if (i.wasPressed('KeyQ')) {
          this.logPage = this.logPage === 'knowledge' ? 'changes' : this.logPage === 'changes' ? 'talk' : 'knowledge';
          this.ui.setLogPage(this.logPage);
        }
        const dir: [number, number] | null =
          i.wasPressed('ArrowLeft') || i.wasPressed('KeyA')
            ? [-1, 0]
            : i.wasPressed('ArrowRight') || i.wasPressed('KeyD')
              ? [1, 0]
              : i.wasPressed('ArrowUp') || i.wasPressed('KeyW')
                ? [0, -1]
                : i.wasPressed('ArrowDown') || i.wasPressed('KeyS')
                  ? [0, 1]
                  : null;
        if (dir && this.logPage === 'knowledge') this.moveLogSelection(dir);
        break;
      }
      case 'keypad': {
        for (let n = 0; n <= 9; n++) if (i.wasPressed(`Digit${n}`) || i.wasPressed(`Numpad${n}`)) this.keypadPress(String(n));
        if (i.wasPressed('Backspace')) this.keypadPress('back');
        if (i.wasPressed('Escape') || i.wasPressed('KeyE')) this.keypadPress('close');
        break;
      }
      case 'decision': {
        const pick = ['Digit1', 'Digit2', 'Digit3'].findIndex((k) => i.wasPressed(k));
        if (pick >= 0 && this.decisionKeys[pick]) this.decide(this.decisionKeys[pick]);
        else if (i.wasPressed('Escape')) this.closeDecision();
        break;
      }
    }
  }

  // ---------- Discoveries and the causal journal ----------

  private checkDiscoveries(ctx: WorldContext, inside: boolean): void {
    const p = this.player.position;
    const W = this.world;
    if (ctx.timeline === 'present' && Math.hypot(p.x, p.z - 27.5) < 4) W.set('seenCollapse', true);
    if (inside && insideStation(p.x, p.z) !== 'hangar') W.set('enteredStation', true);
    if (ctx.timeline === 'future' && ctx.d.governorActive) W.set('seenGovernorFuture', true);
    if (ctx.timeline === 'present' && p.distanceTo(ANCHORS.beacon) < 12) W.set('heardSignal', true);
    if (ctx.timeline === 'present' && inside && ctx.d.flooded) W.set('seenFlood', true);
    if (ctx.timeline === 'present' && inside && ctx.d.burned) W.set('seenFire', true);
    if (this.timeline.active) return;
    // The fallen dome on the north wall of the hall (present): first look, and the tree roots that hold it back.
    if (ctx.timeline === 'present' && insideStation(p.x, p.z) === 'hall' && p.z < 4 && Math.abs(p.x + 0.1) < 7.5) {
      if (!ctx.d.treeHoldsDome && !W.get('seenFallenDome')) {
        W.set('seenFallenDome', true, 'present');
        this.ui.bark('You', 'The control room door and the workshop door are blocked. A big piece of the dome fell on this wall. Dead roots from the tree still hold a few rocks back. (If these roots were alive and strong...)', 8);
      } else if (ctx.d.treeHoldsDome && !W.get('sawTreeHold')) {
        // The roots of the tree hold the rocks back. There is a gap at each door, but a low one.
        const changed = W.get('seenFallenDome');
        W.set('sawTreeHold', true, 'present');
        if (changed) this.audio.chime();
        this.ui.bark(
          'You',
          changed
            ? 'The tree grew... and its roots grew into the rocks. They hold the rocks back. There is a low gap at each door now. I can crouch through (C).'
            : 'A piece of the dome fell on this wall. The roots of the tree hold the rocks back. The gaps at the doors are low: I can crouch through (C).',
          6,
        );
      }
    }
    // The chair at the shield console: who is still in it, 300 years later.
    if (ctx.timeline === 'present' && insideStation(p.x, p.z) === 'control' && Math.hypot(p.x - CHAIR.x, p.z - CHAIR.z) < 5.5) {
      const who = remainsOf(ctx);
      if (who === 'bella' && !W.get('seenBellaRemains')) {
        W.set('seenBellaRemains', true, 'present');
        this.quietUntil = this.time + 7;
        this.audio.grief();
        setTimeout(() => this.ui.bark('You', '...Bella.', 4), 1200);
      } else if (who === 'dosh' && !W.get('seenDoshRemains')) {
        W.set('seenDoshRemains', true, 'present');
        this.quietUntil = this.time + 7;
        this.audio.grief();
        setTimeout(() => this.ui.bark('You', '...Dosh. He stayed.', 4), 1200);
      } else if (who === 'you' && !this.sawStranger) {
        // Not yet recognised: only somebody in the chair. The player knows who when they look closely.
        this.sawStranger = true;
        this.quietUntil = this.time + 5;
        setTimeout(() => this.ui.bark('You', '...Somebody is in the chair. Not Bella. Not Dosh.', 4.5), 1000);
      }
      if (who === 'none' && W.get('seenBellaRemains') && !W.get('sawEmptyChair')) {
        W.set('sawEmptyChair', true, 'present');
        this.audio.chime();
        setTimeout(() => this.ui.bark('You', 'The chair is empty. She is not here any more.', 4.5), 800);
      }
    }
    for (const link of CAUSAL_LINKS) {
      if (this.seenLinks.has(link.id)) continue;
      if (link.observeIn !== ctx.timeline || !link.holds(ctx)) continue;
      if (link.area) {
        if (Math.hypot(p.x - link.area.x, p.z - link.area.z) > link.area.r) continue;
      } else if (!inside) continue;
      // Only history the player changed counts (the memorial is the exception: it is a discovery).
      if (link.id !== 'memorial' && link.id !== 'ice' && !this.playerChangedHistory()) continue;
      this.seenLinks.add(link.id);
      // The "now" photo: we are in the effect's time, so take it at once.
      const shots = LINK_SHOTS[link.id];
      if (shots && shots.effect.time === ctx.timeline && !this.photos[`link:${link.id}:effect`]) {
        this.photos[`link:${link.id}:effect`] = this.logCam.take(shots.effect);
        writePhotos(this.photos);
      }
      this.ui.causeCard(this.linkView(link));
      // A cause and its effect, seen across time: the heart of the game. A bigger sound than a note in the log.
      this.audio.solved();
      this.refreshJournal();
    }
  }

  private playerChangedHistory(): boolean {
    return this.world.history.some((h) => h.timeline === 'past');
  }

  /** One cause and effect, ready to show: the texts, the years, and the two photos (if taken). */
  private linkView(l: CausalLink): LinkView {
    const c = splitTime(l.cause);
    const e = splitTime(l.effect);
    return {
      cause: c.text,
      effect: e.text,
      causeYear: YEAR[c.time],
      effectYear: YEAR[e.time],
      causeImg: this.photos[`link:${l.id}:cause`] ?? null,
      effectImg: this.photos[`link:${l.id}:effect`] ?? null,
      holds: l.holds(this.causal.context(l.observeIn)),
    };
  }

  private refreshJournal(): void {
    this.ui.setJournal(CAUSAL_LINKS.filter((l) => this.seenLinks.has(l.id)).map((l) => this.linkView(l)));
  }

  // ---------- The field log and the hint ----------

  /**
   * Help with the goal, without spoilers. In the prologue, a new goal shows by itself (the player learns the game).
   * Later, when one goal stays the same for 3 minutes of play, a short note says that H gives a hint.
   */
  private goal = { text: '', time: 0, nudged: false, showAt: 0 };
  private updateGoalHelp(text: string, act: number, dt: number): void {
    const g = this.goal;
    if (g.showAt > 0 && this.time >= g.showAt) {
      g.showAt = 0;
      if (act === 0) this.hintTimer = 9;
    }
    const ready = this.mode === 'play' && this.coldT < 0 && this.introTime < 0;
    if (text !== g.text) {
      g.text = text;
      g.time = 0;
      g.nudged = false;
      if (act === 0 && text && this.introTime < 0) this.hintTimer = 8;
      return;
    }
    if (!ready || !text) return;
    g.time += dt;
    if (!g.nudged && g.time > 180 && this.hintTimer <= 0 && !this.ui.toastBusy()) {
      g.nudged = true;
      this.toast('Stuck? Press H for a hint.', 'Hint', 5);
    }
  }

  private showHint(): void {
    this.goal.time = 0;
    this.hintTimer = 10;
    this.audio.click();
  }

  /** Add the facts and questions that became true. A new entry shows a short note (not on load or reset). */
  private updateLog(silent: boolean): void {
    const v = this.world.getVersion();
    if (v === this.logVersion) return;
    this.logVersion = v;
    const fresh: string[] = [];
    for (const id of visibleNow(this.world.snapshot(), this.causal.get())) {
      if (this.known.has(id)) continue;
      this.known.add(id);
      fresh.push(id);
    }
    if (!silent && fresh.length) {
      const titles = [...new Set(fresh.map(cardTitle))];
      this.ui.logNote(titles.join(' · '));
      this.audio.chime();
    }
    if (this.mode === 'journal') this.renderLog();
  }

  /** Take at most one missing card photo in this frame, when the player is in that card's time. */
  private takeLogPhoto(): void {
    const tm = this.timeline;
    if (tm.active || this.mode === 'start' || this.mode === 'ending') return;
    if (this.photoTimeline !== tm.current) {
      // Give the world a moment to settle into the new time.
      this.photoTimeline = tm.current;
      this.photoReadyAt = this.time + 0.6;
    }
    if (this.time < this.photoReadyAt) return;
    // Cause and effect: the "then" photo as soon as the cause is done (in the cause's time),
    // and a missing "now" photo of a link the player already saw.
    for (const link of CAUSAL_LINKS) {
      const shots = LINK_SHOTS[link.id];
      if (!shots) continue;
      const ck = `link:${link.id}:cause`;
      const ek = `link:${link.id}:effect`;
      let shot: Shot | null = null;
      let key = '';
      if (!this.photos[ck] && shots.cause.time === tm.current && link.holds(this.causal.context(link.observeIn))) [shot, key] = [shots.cause, ck];
      else if (!this.photos[ek] && this.seenLinks.has(link.id) && shots.effect.time === tm.current) [shot, key] = [shots.effect, ek];
      if (!shot) continue;
      this.photos[key] = this.logCam.take(shot);
      writePhotos(this.photos);
      if (this.mode === 'journal') this.refreshJournal();
      return;
    }
    for (const card of LOG_CARDS) {
      if (this.photos[card.id]) continue;
      const shot = LOG_SHOTS[card.id];
      if (!shot || shot.time !== tm.current) continue;
      if (!cardIds(card.id).some((id) => this.known.has(id))) continue;
      this.photos[card.id] = this.logCam.take(shot);
      writePhotos(this.photos);
      if (this.mode === 'journal') this.renderLog();
      return;
    }
  }

  private openLog(): void {
    this.refreshJournal();
    this.ui.setTalk(this.talk);
    const views = logView(this.known, this.seenLog, this.world.snapshot(), this.causal.get());
    // Start on a card with news, or on the last card the player looked at.
    const fresh = views.find((x) => x.fresh);
    if (fresh) this.logSelected = fresh.card.id;
    else if (!views.some((x) => x.card.id === this.logSelected)) this.logSelected = views[0]?.card.id ?? null;
    this.ui.setLogPage(this.logPage);
    this.ui.show('#journal', true);
    this.mode = 'journal';
    this.renderLog();
  }

  private renderLog(): void {
    const f = this.world.snapshot();
    const d = this.causal.get();
    // Draw first (so that the selected card still shows its news dot), then mark it as seen.
    this.ui.setLog(logView(this.known, this.seenLog, f, d), LOG_LINKS, this.logSelected, this.photos);
    if (this.logSelected) for (const id of cardIds(this.logSelected)) if (this.known.has(id)) this.seenLog.add(id);
  }

  /** Select the nearest visible card in a direction on the map. */
  private moveLogSelection([dx, dy]: [number, number]): void {
    const views = logView(this.known, this.seenLog, this.world.snapshot(), this.causal.get());
    const cur = LOG_CARDS.find((c) => c.id === this.logSelected);
    if (!cur) return;
    let best: string | null = null;
    let bestScore = Infinity;
    for (const v of views) {
      if (v.card.id === cur.id) continue;
      const ox = v.card.x - cur.x;
      const oy = v.card.y - cur.y;
      const along = ox * dx + oy * dy;
      if (along <= 0) continue;
      const side = Math.abs(ox * dy - oy * dx);
      const score = along + side * 2;
      if (score < bestScore) {
        bestScore = score;
        best = v.card.id;
      }
    }
    if (!best) return;
    this.logSelected = best;
    this.audio.click();
    this.renderLog();
  }

  // ---------- The second signal: the Anchor (3207) ----------

  /**
   * Once the control room of 2914 has power, the Anchor sends a faint signal. The tracker notices it, its needle
   * points to it, and when the player reaches the Anchor it wakes up: the tracker locks on to 3207.
   */
  private updateSecondSignal(dt: number): void {
    const W = this.world;
    const tm = this.timeline;
    const ctx = this.causal.context('present');
    const active = tm.current === 'present' && !tm.active && W.get('pastUnlocked') && !W.get('futureUnlocked') && ctx.d.controlDoorOpenPresent;
    this.signal2.active = active;
    if (!active) return;
    if (!W.get('heardSecondSignal') && this.mode === 'play' && !this.ui.toastBusy()) {
      W.set('heardSecondSignal', true, 'present');
      this.audio.trackerOn();
      this.toast('Your tracker beeps. A second signal. Faint, but steady. Somewhere in the station. Press F to look.', 'Tracker', 8);
    }
    const p = this.player.position;
    const d = Math.hypot(ANCHOR_POS.x - p.x, ANCHOR_POS.z - p.z);
    this.signal2.reception = this.receptionOf(ANCHOR_POS.x, ANCHOR_POS.z);
    this.signal2.distance = d;
    void dt;
    // The wake: close to the Anchor, and not on top of another big moment.
    if (d < 3.0 && this.mode === 'play' && this.time >= this.quietUntil) {
      W.set('futureUnlocked', true, 'present');
      this.signal2.active = false;
      this.trackerRaised = true;
      anchorFx.beam = 1;
      anchorFx.target.set(p.x, 1.3, p.z);
      this.audio.anchorWake();
      this.ui.actCard('New lock', '3207');
      setTimeout(
        () =>
          this.toast(
            "Agent 6's Anchor wakes. In 3207 it is still here. It sends a signal back through the Rift. Your tracker locks on. Press 3 for the future.",
            'Tracker',
            12,
          ),
        1800,
      );
      // The payoff of the standing rule on the assignment paper.
      setTimeout(() => this.ui.bark('You', '(Agent 6 left this for me. "If I fail, 7, it is yours.")', 6), 14500);
    }
  }

  // ---------- The generator procedure (2614) ----------

  /** Commander Rourke sees somebody at her shield console. */
  onBackupStarted(): void {
    const p = this.player.position;
    if (insideStation(p.x, p.z) === 'control') this.ui.bark('Rourke', 'Backup cells?! You have one minute. Then the shield drops, and I come for you myself.', 6);
  }

  private countdownTick = 0;

  /**
   * Bella at the air machine (2614): she works the rotor free, calls "NOW!", and holds it for a few seconds.
   * Only then does the breaker hold. She calls for Dosh until she meets the player.
   */
  private callMisses = 0;
  private sawStranger = false;
  private updateRecyclerCall(dt: number): void {
    const f = this.world.snapshot();
    const tm = this.timeline;
    if (tm.current !== 'past' || tm.active || f.recyclerFixed || !f.fanAsked || this.mode !== 'play') {
      // Talking, reading or away: no window. After a talk, the next call comes soon.
      recyclerCall.open = false;
      recyclerCall.t = Math.min(recyclerCall.t, CALL_READY - 2.5);
      return;
    }
    const p = this.player.position;
    const near = insideStation(p.x, p.z) === 'hall';
    const met = f.metBella;
    const before = recyclerCall.t;
    recyclerCall.t += dt;
    const t = recyclerCall.t;
    const crossed = (at: number) => before < at && t >= at;
    if (crossed(CALL_READY) && near) this.bellaBark(met ? 'Okay... I have the rotor... hold...' : 'Dosh? Dosh! I have the rotor... hold...');
    if (crossed(CALL_NOW)) {
      recyclerCall.open = true;
      if (near) {
        this.bellaBark(met ? 'NOW! Pull it!' : 'Dosh! Breaker! NOW!');
      }
    }
    if (t >= CALL_END) {
      recyclerCall.open = false;
      resetRecyclerCall();
      if (near) {
        const lines = met
          ? ['It slipped. Again.', 'Too slow. It is okay. Again.', 'My arms are not happy. Once more.']
          : ['It slipped. Of course. Where is Dosh?', 'Nobody. Fine. Again.'];
        this.bellaBark(lines[this.callMisses++ % lines.length]);
      }
    }
  }

  private updateGenerator(dt: number): void {
    const tm = this.timeline;
    // The procedure only exists in 2614. A time jump away ends it: the generator runs again the old way.
    if (tm.current !== 'past' && !tm.active && genProc.phase !== 'running') {
      resetGenProc();
    }
    if (genProc.phase === 'recharging') {
      genProc.rechargeLeft -= dt;
      if (genProc.rechargeLeft <= 0) genProc.phase = 'running';
    }
    const live = genProc.phase === 'backup' || genProc.phase === 'stopped';
    this.ui.setCountdown(live ? genProc.backupLeft : null, BACKUP_SECONDS, genProc.phase === 'stopped');
    if (!live) return;
    genProc.backupLeft -= dt;
    // A beep each second in the last 15 seconds.
    const whole = Math.ceil(genProc.backupLeft);
    if (whole !== this.countdownTick) {
      this.countdownTick = whole;
      if (whole <= 15 && whole > 0) this.audio.countdownBeep(whole <= 5);
    }
    if (genProc.backupLeft > 0) return;
    if (genProc.phase === 'backup') {
      // The cells ran out before the generator stopped: no harm, the shield goes back to main power.
      genProc.phase = 'recharging';
      genProc.rechargeLeft = RECHARGE_SECONDS;
      this.toast('The backup cells are empty. The shield is back on main power. The cells need a moment to charge.', 'Shield', 6);
      return;
    }
    // The cells ran out while the generator was stopped: the shield flickers, the emergency system restarts the generator.
    genProc.phase = 'recharging';
    genProc.rechargeLeft = RECHARGE_SECONDS;
    genProc.couplerFlipped = false;
    this.audio.klaxon(1, 0);
    setTimeout(() => this.audio.klaxon(1, 0), 1100);
    this.audio.powerUp();
    this.bellaBark('The shield just flickered! Who is in the generator room?! Do not touch anything!', true);
    this.toast('The backup cells are empty. The shield flickers. The emergency system restarts the generator the old way, and the coupler snaps back. Try again when the cells are charged.', 'Generator', 9);
  }

  // ---------- Footsteps ----------

  /** What the player walks on now: the floor inside, metal in the lander and hangar, the ground of this look outside. */
  private surfaceUnderfoot(inWater: boolean): Surface {
    if (inWater) return 'water';
    const p = this.player.position;
    const ctx = this.causal.context(this.timeline.playerTimeline);
    const notPast = ctx.timeline !== 'past';
    if (notPast && Math.abs(p.x - 6) < 2.3 && Math.abs(p.z - 40.6) < 1.5) return 'metal'; // In the lander.
    if (notPast && this.world.get('hatchOpen') && Math.abs(p.x - 6) < 0.9 && p.z > 37.4 && p.z < 39.3) return 'ramp';
    const room = insideStation(p.x, p.z);
    if (room === 'hangar' || room === 'gen') return 'metal';
    if (room === 'workshop') return 'wood';
    if (room) return 'tile';
    if (Math.hypot(p.x, p.z - 34) < 5.2 || Math.hypot(p.x + 9, p.z - 33) < 4.2) return 'metal'; // Landing pads.
    if (ctx.timeline === 'future') return ({ frozen: 'snow', ash: 'ash', seam: 'crystal', overgrown: 'grass' } as Record<string, Surface>)[ctx.d.futureLook] ?? 'dirt';
    if (ctx.timeline === 'present' && ctx.d.presentLook === 'burned') return 'ash';
    // Grass grows in patches: away from the path and the station walls.
    return Math.abs(p.x) > 2 && Math.sin(p.x * 0.7) * Math.cos(p.z * 0.6) > -0.2 ? 'grass' : 'dirt';
  }

  // ---------- The tracker in the hand ----------

  private updateTracker(dt: number): void {
    const f = this.world.snapshot();
    const tm = this.timeline;
    // Not tied to the wake-up intro: a fast player can pick up the tracker before the intro's last radio call.
    const visible = f.hasChronometer && (this.mode === 'play' || this.mode === 'journal');
    let screen: TrackerScreen;
    if (!f.chronoPowered) screen = { kind: 'dead' };
    else if (!f.pastUnlocked) screen = { kind: 'search', reception: this.signal.reception, distance: this.signal.distance };
    else if (this.signal2.active) screen = { kind: 'search', reception: this.signal2.reception, distance: this.signal2.distance, label: 'NEW SIGNAL' };
    else {
      const reach: { key: string; t: Timeline }[] = [
        { key: '1', t: 'past' },
        { key: '2', t: 'present' },
      ];
      if (f.futureUnlocked) reach.push({ key: '3', t: 'future' });
      screen = {
        kind: 'time',
        current: tm.active ? tm.from : tm.current,
        reach,
        shift: tm.active ? tm.progress : -1,
        target: tm.active ? tm.to : null,
      };
    }
    // Near the Rift (pit) the tracker only hears noise: the Rift carries signals, it does not send one.
    const pit = SEAM_PIT_POS;
    const pitD = Math.hypot(this.player.position.x - pit.x, this.player.position.z - pit.z);
    const riftShows = seamLook(this.causal.context(tm.current)).show;
    if (screen.kind === 'time' && !tm.active && riftShows && pitD < 7) screen = { kind: 'noise', level: THREE.MathUtils.clamp(1 - (pitD - 1.5) / 5.5, 0, 1) };
    this.audio.riftNoise(screen.kind === 'noise' && this.trackerRaised && this.mode === 'play' ? screen.level : 0);
    // The signal tone: only while the tracker is up and listening, loud when aimed at the source.
    const listening = screen.kind === 'search' && this.trackerRaised && this.mode === 'play' && this.surgeT < 0;
    this.audio.scope(listening && screen.kind === 'search' ? screen.reception : 0);
    this.tracker.update(dt, {
      visible,
      raised: this.trackerRaised,
      screen,
      speed: Math.hypot(this.player.vel.x, this.player.vel.y),
      bob: this.player.bob,
      mouseX: this.input.mouseDX,
      mouseY: this.input.mouseDY,
    });
    document.getElementById('hud')!.classList.toggle('tracker-up', visible && this.tracker.raise > 0.5);
  }

  // ---------- Graphics quality ----------

  /** Solid objects cast and receive sun shadows. Sky shaders, glass, glows and the terrain do not cast. */
  private setupShadowCasters(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const solid = mats.every((x) => (x as THREE.MeshStandardMaterial).isMeshStandardMaterial && !x.transparent);
      m.receiveShadow = solid && !o.userData.noReceive;
      m.castShadow = solid && !o.userData.noCast;
    });
  }

  /**
   * A slow computer: when the game runs under 35 frames a second for 6 seconds of play, use one level lower.
   * Only when the player did not choose a level, and at most two times.
   */
  private checkFrameRate(): void {
    const now = performance.now();
    const playing = this.mode === 'play' && !document.hidden && this.coldT < 0 && this.introTime < 0 && !this.timeline.active;
    if (!playing || this.perf.checks >= 2 || playerChoseQuality()) {
      this.perf.frames = 0;
      this.perf.since = now;
      return;
    }
    this.perf.frames++;
    const sec = (now - this.perf.since) / 1000;
    if (sec < 6) return;
    const fps = this.perf.frames / sec;
    this.perf.frames = 0;
    this.perf.since = now;
    if (fps >= 35) return;
    const lower = lowerQuality(this.quality);
    this.perf.checks++;
    if (!lower) return;
    this.quality = lower;
    this.applyQuality();
    this.toast(`The game runs slowly, so the graphics are now ${lower.label}. You can change this in Settings.`, 'Graphics', 6);
  }

  private applyQuality(): void {
    const q = this.quality;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    const had = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = q.shadows > 0;
    this.atmos.setShadows(q.shadows);
    if (had !== q.shadows > 0)
      this.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => (x.needsUpdate = true));
      });
    this.post.setAmbientOcclusion(q.ambientOcclusion);
    setScatterDensity(q.scatter);
    this.onResize();
    document.querySelectorAll<HTMLElement>('#set-quality button').forEach((b) => b.classList.toggle('on', b.dataset.q === q.level));
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.post.setSize(w, h);
    this.tracker.setAspect(w / h);
  }
}
