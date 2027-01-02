import { voiceDefaults } from '../lib/customization';
import { Group, PerspectiveCamera, Raycaster, Scene, Vector2, WebGLRenderer, type Object3D } from 'three';
import { interruptedAudio, openVoiceConversation } from '../lib/voicePlayback';
import {
  GREETING_CLIP, INTRO_AURA_URL, LOCAL_INTRO_URL,
  INTERACTIVE_TARGETS,
  validateVoiceClip,
  type MouthCue,
  type VoiceClip,
} from './greetingClip';
import { createAssetRegistry, type SceneAssetRegistry } from './materials';
import { buildWahidRig, type WahidRig } from './models';
import { renderSize } from './renderSize';
import { SoftwareRasterizer } from './softwareRasterizer';

const PI = Math.PI;
const { abs, cos, max, min, sin } = Math;
const clamp = (n: number, a: number, b: number) => min(b, max(a, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const envelope = (u: number, a = 0.21, b = 0.24) => smooth(u / a) * smooth((1 - u) / b);

const PROP_DURATIONS = [0, 1.63, 1.94, 2.54, 2.15] as const;

type PoseTuple = readonly [x: number, y: number, z: number, scale: number, ry: number, rx: number];

const CHAPTER_POSES: readonly (readonly PoseTuple[])[] = [
  // 01 Hero Orbit
  [
    [0, 0, 0, 1, -0.25, 0.06],
    [-1.53, 0.83, -0.32, 0.88, 0.49, 0.23],
    [1.879, 1.274, -0.35, 0.875, -0.48, 0.4],
    [1.48, -0.788, 0.38, 1.08, -0.33, 0.28],
    [-1.465, -0.86, 0.35, 0.868, 0.41, 0.35],
  ],
  // 02 Selected Work
  [
    [0.938, 0.862, -1.15, 0.648, -0.47, 0.082],
    [-1.47, 1.18, -0.6, 0.785, 0.44, 0.23],
    [1.695, -0.793, -0.58, 0.61, -0.38, 0.39],
    [1.466, -0.23, 0.046, 0.724, -0.4, 0.28],
    [-0.25, -0.981, 0.83, 1.985, -0.31, 0.258],
  ],
  // 03 Systems
  [
    [0.992, -0.543, -0.788, 0.64, -0.41, 0.122],
    [-0.711, 0.788, 0.166, 1.616, 0.53, 0.19],
    [-0.768, -0.687, 0.55, 2.43, 0.14, 0.32],
    [1.381, 1.097, -1, 0.85, -0.23, 0.37],
    [0.21, 1.02, -1.476, 0.61, -0.43, 0.28],
  ],
  // 04 Contact
  [
    [0, 0.023, 0, 1, -0.11, 0.084],
    [-1.407, -0.673, -0.71, 0.88, 0.3, 0.114],
    [1.548, -0.859, -1, 0.9, 0.44, 0.175],
    [1.79, 1.09, 0.12, 1.01, -0.34, 0.37],
    [-1.483, 0.318, -0.6, 0.81, 0.33, 0.326],
  ],
];

const STAGED_VOICE_POSES: readonly (readonly [number, number, number, number])[] = [
  [0, -0.064, 0, 1.117],
  [-1.635, 0.936, -0.401, 0.762],
  [1.827, 1.097, -0.158, 0.72],
  [1.682, -0.711, 0.12, 0.955],
  [-1.582, -0.762, 0.35, 0.716],
];

function sampleMouth(mouth: readonly MouthCue[], t: number): readonly [number, number, number] {
  let i = 1;
  while (i < mouth.length - 1 && mouth[i][0] < t) i++;
  const a = mouth[i - 1];
  const b = mouth[i];
  const k = smooth((t - a[0]) / max(0.001, b[0] - a[0]));
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
}

export interface StageUiSnapshot {
  talking: boolean;
  failed: boolean;
  caption: string;
  progressPercent: number;
  hasPlayedIntro: boolean;
  rendererMode: 'webgl2' | 'software' | 'fallback';
  activeToast: string | null;
}

export interface WahidSceneOptions {
  canvas: HTMLCanvasElement;
  audio: HTMLAudioElement;
  initialMotion: boolean;
  onStateChange: (snapshot: StageUiSnapshot) => void;
}

interface DragState {
  startX: number;
  startY: number;
  baseTarget: number;
  baseTilt: number;
  hitIndex: number;
  pointerId: number;
  moved: boolean;
}

export class WahidSceneController {
  private readonly canvas: HTMLCanvasElement;
  private readonly audio: HTMLAudioElement;
  private readonly onStateChange: (snapshot: StageUiSnapshot) => void;
  private readonly world: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly root: Group;
  private readonly raycaster = new Raycaster();
  private readonly narrowQuery = window.matchMedia('(max-width:1023px),(max-aspect-ratio:5/6)');
  private readonly camZ = 10;

  private renderer: WebGLRenderer | null = null;
  private software: SoftwareRasterizer | null = null;
  private assets: SceneAssetRegistry | null = null;
  private rig: WahidRig | null = null;
  private rendererMode: 'webgl2' | 'software' | 'fallback' = 'fallback';

  private width = 0;
  private height = 0;
  private origin = 0;
  private scale = 1;
  private rafId: number | null = null;
  private disposed = false;

  private clock = 0;
  private lastTime = -100;
  private phase = 0;
  private motionEnabled: boolean;
  private paused = false;
  private dirty = true;

  private angle = 0;
  private pitch = 0;
  private targetAngle = 0;
  private targetPitch = 0;
  private zoom = 1;
  private mouseX = 0;
  private mouseY = 0;
  private px = 0;
  private py = 0;
  private hovering = -1;
  private hoverScale = [0, 0, 0, 0, 0];
  private drag: DragState | null = null;

  private waveTime = -15;
  private startAt = [-10, -10, -10, -10, -10];
  private intro = GREETING_CLIP;
  private introEnabled = true;
  private voiceClip: VoiceClip = GREETING_CLIP;
  private talking = false;
  private failed = false;
  private caption = '';
  private progressPercent = 0;
  private hasPlayedIntro = false;
  private playhead = -1;
  private faceWeight = 0;
  private fadeAt = -10;
  private fadeFrom = 0;
  private voiceSession = 0;
  private failedTimer: number | null = null;
  private toastTimer: number | null = null;
  private activeToast: string | null = null;

  private lastEmittedKey = '';
  private inView = true;
  private readonly visibilityObserver: IntersectionObserver | null;
  private readonly resizeObserver: ResizeObserver | null;

  constructor(options: WahidSceneOptions) {
    this.canvas = options.canvas;
    this.audio = options.audio;
    this.onStateChange = options.onStateChange;
    this.motionEnabled = options.initialMotion;

    this.world = new Scene();
    this.camera = new PerspectiveCamera(38, 1, 0.1, 50);
    this.camera.position.z = this.camZ;
    this.root = new Group();
    this.root.name = 'Kinetic';
    this.world.add(this.root);

    this.initRenderer(true);
    this.resize();
    this.bindEvents();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas);
    } else {
      this.resizeObserver = null;
    }

    this.visibilityObserver = typeof IntersectionObserver === 'undefined' ? null :
      new IntersectionObserver(([entry]) => {
        this.inView = entry.isIntersecting;
        if (this.inView) this.invalidate();
      });
    this.visibilityObserver?.observe(this.canvas);

    // Integration hook preserved from Wahid-Interactive-Source README for future .NET voice replies.
    window.kineticVoice = Object.freeze({
      intro: (onFinished?: (played: boolean) => void) => {
        if (this.introEnabled) this.say(this.intro, onFinished);
        else onFinished?.(false);
      },
      stop: () => this.stopVoice(),
      play: (clip: VoiceClip) => {
        validateVoiceClip(clip);
        this.say(clip);
      },
    });

    this.emitState(true);
  }

  private initRenderer(allowWebGL: boolean): void {
    this.teardownRig();

    if (allowWebGL) {
      try {
        const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true });
        if (gl) {
          this.renderer = new WebGLRenderer({
            canvas: this.canvas,
            context: gl,
            alpha: true,
            antialias: true,
            powerPreference: 'default',
          });
          this.rendererMode = 'webgl2';
        }
      } catch {
        this.renderer = null;
      }
    }

    if (!this.renderer) {
      const ctx2d = this.canvas.getContext('2d');
      if (ctx2d) {
        this.software = new SoftwareRasterizer(ctx2d);
        this.rendererMode = 'software';
      } else {
        this.rendererMode = 'fallback';
        this.emitState(true);
        return;
      }
    }

    this.assets = createAssetRegistry(this.renderer !== null);
    this.rig = buildWahidRig(this.assets);
    this.root.add(...this.rig.models);
    this.invalidate();
  }

  private teardownRig(): void {
    if (this.rig) {
      this.root.remove(...this.rig.models);
      this.rig = null;
    }
    this.assets?.dispose();
    this.assets = null;
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.software = null;
  }

  public setMotionEnabled(enabled: boolean): void {
    this.motionEnabled = enabled;
    this.invalidate();
  }

  public setPhase(phase: number): void {
    const next = clamp(phase, 0, 3);
    if (this.phase === next) return;
    this.phase = next;
    this.invalidate();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.stopVoice();
    else this.invalidate();
  }

  public zoomIn(): void {
    this.zoom = min(1.47, this.zoom + 0.116);
    this.invalidate();
  }

  public zoomOut(): void {
    this.zoom = max(0.61, this.zoom - 0.116);
    this.invalidate();
  }

  public resetView(): void {
    this.zoom = 1;
    this.targetAngle = 0;
    this.targetPitch = 0;
    this.angle -= 2 * PI * Math.round(this.angle / (2 * PI));
    if (!this.motionEnabled) {
      this.angle = 0;
      this.pitch = 0;
    }
    this.invalidate();
  }

  public trigger(index: number): void {
    if (this.disposed || index < 0 || index > 4) return;
    if (index === 0) {
      openVoiceConversation(true);
      return;
    }
    const now = performance.now() / 1000;
    if (now - this.startAt[index] < PROP_DURATIONS[index]) return;
    this.startAt[index] = now;
    this.invalidate();
    this.showToast(INTERACTIVE_TARGETS[index].toast);
  }

  public configureIntro(greeting: string, enabled: boolean): void {
    this.introEnabled = enabled;
    if (!enabled) this.stopVoice();
    this.intro = greeting === voiceDefaults.greeting ? GREETING_CLIP : {
      ...GREETING_CLIP,
      duration: Math.max(2, greeting.length / 13),
      captions: [[0, greeting]],
    };
  }

  public stopVoice(): void {
    if (!this.talking) return;
    this.voiceSession++;
    this.talking = false;
    this.audio.pause();
    this.fadeFrom = this.faceWeight;
    this.fadeAt = performance.now() / 1000;
    this.playhead = -1;
    this.caption = '';
    this.progressPercent = 0;
    this.invalidate();
    this.emitState(true);
  }

  private showToast(message: string): void {
    this.activeToast = message;
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.activeToast = null;
      this.toastTimer = null;
      this.emitState(true);
    }, 2800);
    this.emitState(true);
  }

  private say(clip: VoiceClip, onFinished?: (played: boolean) => void): void {
    if (this.talking) this.stopVoice();
    this.resetView();
    const session = ++this.voiceSession;
    this.voiceClip = clip;
    this.talking = true;
    this.hasPlayedIntro = true;
    this.failed = false;
    this.playhead = 0;
    this.waveTime = performance.now() / 1000;
    this.caption = clip.captions[0]?.[1] ?? '';
    this.progressPercent = 0;

    if (this.failedTimer !== null) {
      window.clearTimeout(this.failedTimer);
      this.failedTimer = null;
    }

    this.audio.onended = () => {
      if (session !== this.voiceSession) return;
      this.stopVoice();
      onFinished?.(true);
    };

    const handleError = () => {
      if (session !== this.voiceSession) return;
      if (clip === this.intro && interruptedAudio(this.audio)) {
        this.say({ ...clip, src: INTRO_AURA_URL }, onFinished);
        return;
      }
      if ((clip === this.intro || clip.src === INTRO_AURA_URL) && this.intro === GREETING_CLIP) {
        this.say({ ...clip, src: LOCAL_INTRO_URL }, onFinished);
        return;
      }
      this.stopVoice();
      const failedSession = this.voiceSession;
      this.failed = true;
      this.caption = clip.captions.map((c) => c[1]).join(' ');
      this.emitState(true);
      this.failedTimer = window.setTimeout(() => {
        if (failedSession !== this.voiceSession) return;
        this.failed = false;
        this.caption = '';
        this.emitState(true);
      }, 6500);
      onFinished?.(false);
    };

    this.audio.onerror = handleError;
    if (this.audio.getAttribute('src') !== clip.src) {
      this.audio.src = clip.src;
    }
    this.audio.currentTime = 0;
    this.emitState(true);
    void this.audio.play().catch(handleError);
    this.invalidate();
  }

  private emitState(force = false): void {
    const key = `${this.talking}|${this.failed}|${this.caption}|${Math.round(this.progressPercent)}|${this.hasPlayedIntro}|${this.rendererMode}|${this.activeToast ?? ''}`;
    if (!force && key === this.lastEmittedKey) return;
    this.lastEmittedKey = key;
    this.onStateChange({
      talking: this.talking,
      failed: this.failed,
      caption: this.caption,
      progressPercent: this.progressPercent,
      hasPlayedIntro: this.hasPlayedIntro,
      rendererMode: this.rendererMode,
      activeToast: this.activeToast,
    });
  }

  private resize = (): void => {
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    if (!cw || !ch) return;

    const { width: nextW, height: nextH } = renderSize(
      cw, ch, window.devicePixelRatio, this.narrowQuery.matches, this.software !== null,
    );
    if (nextW === this.width && nextH === this.height && !this.dirty) return;

    this.width = nextW;
    this.height = nextH;
    if (this.renderer) {
      this.renderer.setSize(nextW, nextH, false);
    } else if (this.software) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
      this.software.resize(nextW, nextH);
    }
    this.camera.aspect = nextW / nextH;
    this.origin = nextH * 0.5;
    this.invalidate();
  };

  private pick(clientX: number, clientY: number): number {
    if (!this.rig) return -1;
    const rect = this.canvas.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom ||
      rect.width === 0 ||
      rect.height === 0
    ) {
      return -1;
    }

    this.camera.updateMatrixWorld();
    this.root.updateMatrixWorld(true);
    this.raycaster.setFromCamera(
      new Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        1 - (2 * (clientY - rect.top)) / rect.height,
      ),
      this.camera,
    );

    const hits = this.raycaster.intersectObjects(this.rig.models, true);
    for (const hit of hits) {
      let obj: Object3D | null = hit.object;
      while (obj && obj.visible && obj.parent !== this.root) obj = obj.parent;
      if (obj && obj.visible && obj.parent === this.root) {
        return this.rig.models.indexOf(obj as Group);
      }
    }
    return -1;
  }

  private updateVoice(now: number): void {
    if (this.talking) {
      this.playhead = this.audio.currentTime;
      this.faceWeight = smooth((now - this.waveTime) / 0.33);
      const cue =
        this.voiceClip.captions.filter((c) => c[0] <= this.playhead).at(-1) ??
        this.voiceClip.captions[0];
      const nextCaption = cue?.[1] ?? '';
      const nextPercent = clamp((this.playhead / this.voiceClip.duration) * 100, 0, 100);
      if (nextCaption !== this.caption || Math.abs(nextPercent - this.progressPercent) >= 1) {
        this.caption = nextCaption;
        this.progressPercent = nextPercent;
        this.emitState();
      }
    } else {
      this.faceWeight = this.fadeFrom * (1 - smooth((now - this.fadeAt) / 0.43));
      this.playhead = -1;
    }
  }

  private animatePose(seconds: number): void {
    const rig = this.rig;
    if (!rig) return;

    const effectivePhase = this.narrowQuery.matches ? 0 : this.phase;
    const j = min(2, Math.floor(effectivePhase));
    const rawMix = effectivePhase - j;
    const mix = rawMix * rawMix * (3 - 2 * rawMix);

    for (let i = 0; i < 5; i++) {
      const a = CHAPTER_POSES[j][i];
      const b = CHAPTER_POSES[j + 1][i];
      const m = rig.models[i];
      const at = (k: number) => a[k] + (b[k] - a[k]) * mix;
      const p = this.clock * 0.63 + i * 1.64;

      let x = at(0);
      let y = at(1);
      let z = at(2);
      const s = at(3);

      if (i > 0) {
        const amp = mix * (1 - mix) * 4;
        x += 0.115 * sin(p) + 0.17 * sin(i * 2.2) * amp;
        y += 0.124 * cos(p * 0.84) + 0.123 * cos(i) * amp;
        z += 0.32 * sin(p) + 0.45 * amp;
        m.rotation.set(
          at(5) + 0.1 * sin(p),
          at(4) + 0.184 * cos(p) + amp * 0.3,
          0.126 * sin(p * 0.84),
        );
      } else {
        y += 0.062 * sin(this.clock * 1.64);
        m.rotation.set(at(5), at(4) + 0.077 * sin(this.clock * 0.85), -0.034);
      }
      m.position.set(x, y, z);
      m.scale.setScalar(s);
    }

    const sinceWave = seconds - this.waveTime;
    const wave =
      sinceWave >= 0 && sinceWave < 1.7
        ? sin((PI * sinceWave) / 1.7) * sin(sinceWave * 13) * 0.385
        : 0;

    rig.head.rotation.set(
      0.014 + this.py * 0.137 + 0.033 * cos(this.clock * 1.46),
      this.px * 0.26 + 0.094 * sin(this.clock * 0.89),
      0.074 + 0.036 * cos(this.clock),
    );
    rig.elbow.rotation.z = 0.04 * sin(this.clock * 2);
    rig.glove.rotation.z = -0.346 + 0.087 * sin(this.clock * 2.3) + wave;
    rig.eyes.forEach((eye, i) => {
      eye.scale.y =
        sinceWave >= 0 && sinceWave < 0.385 && i === 0
          ? 0.085
          : 1 - 0.941 * Math.pow(max(0, cos(this.clock * 1.76 - 3.1)), 86);
    });

    if (this.faceWeight > 0) {
      const f = this.faceWeight;
      rig.models.forEach((m, i) => {
        const [sx, sy, sz, size] = STAGED_VOICE_POSES[i];
        const bob = i === 0 && this.motionEnabled ? 1 : 0;
        m.position.x = lerp(m.position.x, sx, f);
        m.position.y = lerp(m.position.y, sy + bob * 0.027 * sin(seconds * 4), f);
        m.position.z = lerp(m.position.z, sz, f);
        m.scale.setScalar(lerp(m.scale.x, size, f));
      });
    }

    // Face & lip-sync
    const a = this.faceWeight;
    const t = this.playhead;
    const [open, wide, round] = t >= 0 ? sampleMouth(this.voiceClip.mouth, t) : [0, 1, 0];
    const joy =
      a *
      max(
        envelope((t + 0.05) / 1.01),
        envelope((t - this.voiceClip.duration + 0.95) / 1.09),
      );
    for (const arch of rig.smiling) arch.visible = joy > 0.4;
    for (const cheek of rig.blush) {
      cheek.visible = a > 0.05;
      cheek.scale.x = 0.112 * a;
    }
    for (const eye of rig.eyes) {
      eye.visible = joy <= 0.4;
      eye.scale.y *= 1 - 0.19 * a;
      eye.position.y = 0.035 + 0.085 * a;
    }
    rig.mouthPose(a, open, wide, round);

    if (a > 0) {
      const f = this.motionEnabled ? a : a * 0.34;
      const body = rig.models[0];
      body.rotation.y = lerp(body.rotation.y, 0, a);
      body.rotation.x = lerp(body.rotation.x, 0.007, a);
      body.rotation.z *= 1 - a;
      rig.head.rotation.y = lerp(rig.head.rotation.y, 0.056 * sin(seconds * 2), a);
      rig.head.rotation.z = lerp(rig.head.rotation.z, 0.054 * sin(seconds * 2.9), a);
      rig.head.rotation.x = lerp(
        rig.head.rotation.x,
        -0.053 + 0.044 * open + 0.036 * sin(seconds * 5),
        f,
      );
      rig.glove.rotation.z -= 0.077 * f;
    }

    // Props
    const v = this.motionEnabled ? 1 : 0.25;
    for (let i = 1; i < 5; i++) {
      const u = clamp((seconds - this.startAt[i]) / PROP_DURATIONS[i], 0, 1);
      const h = envelope(u);
      const m = rig.models[i];
      const offset = m.position.x > 0 ? -1 : 1;
      m.position.x += offset * h * 0.21 * v;
      m.position.z += h * 0.32 * v;
      m.scale.multiplyScalar(1 + (0.17 * h * v + 0.052 * this.hoverScale[i]));

      if (i === 1) {
        m.rotation.y += this.motionEnabled ? PI * 2 * smooth(u / 0.52) : 0;
        m.rotation.z += 0.21 * sin(u * PI * 2) * h * v;
        const done = envelope((u - 0.35) / 0.65, 0.28, 0.26);
        for (const br of rig.brackets) {
          br.position.x = br.userData.x + Math.sign(br.userData.x) * done * 0.101;
          br.scale.setScalar(1 - 0.985 * done);
        }
        rig.slash.scale.setScalar(1 - 0.985 * done);
        rig.checkmark.visible = done > 0.01;
        rig.checkmark.scale.setScalar(max(0.01, done));
      } else if (i === 2) {
        for (let l = 0; l < 3; l++) {
          const level = rig.layers[l];
          const beat = envelope((u - 0.09 * l) / 0.8, 0.22, 0.31);
          level.position.y = (l - 1) * 0.178 * h * v;
          level.rotation.y = (l === 1 ? -1 : 1) * beat * 0.94 * v;
          level.scale.setScalar(1 + beat * 0.12 * v);
          level.children.slice(-2).forEach((dot) => dot.scale.setScalar(0.016 + 0.023 * beat));
        }
        rig.core.scale.y = 0.461 + 0.27 * h * v;
      } else if (i === 3) {
        m.rotation.z += h * v * (-0.235 + 0.11 * sin(PI * 4 * u));
        m.rotation.x += 0.27 * h * v;
        m.position.y += 0.172 * h * v;
        rig.steam.forEach((puff, sIdx) => {
          const f = (u - sIdx * 0.103) / 0.766;
          const k = envelope(f, 0.23, 0.43);
          puff.visible = k > 0.01;
          if (puff.visible) {
            puff.position.set(
              0.057 * (sIdx - 1) + 0.054 * sin(8 * f + sIdx),
              0.205 + 0.486 * f,
              0.025 * sIdx,
            );
            puff.scale.setScalar(k * (sIdx === 1 ? 1 : 0.67));
            puff.rotation.y = 0.39 * sin(f * 6 + sIdx);
          }
        });
      } else {
        rig.lid.rotation.x =
          -0.216 +
          1.362 * v * envelope(u / 0.42, 0.54, 0.46) -
          0.11 * v * envelope((u - 0.33) / 0.21);
        for (const [lIdx, line] of rig.segments.entries()) {
          const k = 1 - smooth(u / 0.13) + smooth((u - 0.325 - lIdx * 0.081) / 0.119);
          line.scale.x = max(0.0001, k * line.userData.w);
          line.position.x = line.userData.x + ((k - 1) * line.userData.w) / 2;
        }
      }
    }

    this.root.rotation.set(this.pitch, this.angle, 0, 'XYZ');
  }

  private invalidate(): void {
    this.dirty = true;
    this.scheduleFrame();
  }

  private scheduleFrame(): void {
    if (this.rafId === null && !this.disposed && !this.paused && this.rendererMode !== 'fallback'
      && !document.hidden && (this.inView || this.talking)) {
      this.rafId = window.requestAnimationFrame(this.paint);
    }
  }

  private paint = (time: number): void => {
    this.rafId = null;
    if (this.disposed || this.paused || document.hidden || !this.rig || !this.width || !this.height
      || this.rendererMode === 'fallback' || (!this.inView && !this.talking)) return;

    const dt = min(0.065, max(0, (time - this.lastTime) / 1000));
    const now = time / 1000;
    if (!this.dirty && dt < (this.renderer ? 0.014 : 0.031)) {
      this.scheduleFrame();
      return;
    }

    if (
      !this.motionEnabled &&
      !this.dirty &&
      !this.talking &&
      now - this.fadeAt > 0.54 &&
      this.startAt.every((t, i) => now - t > PROP_DURATIONS[i] + 0.15) &&
      now - this.waveTime > 1.85 &&
      abs(this.angle - this.targetAngle) + abs(this.pitch - this.targetPitch) < 0.001
    ) {
      return;
    }

    this.scheduleFrame();
    this.dirty = false;
    this.lastTime = time;
    if (this.motionEnabled) this.clock += dt;

    const f = min(1, dt * 13);
    this.angle += (this.targetAngle - this.angle) * f;
    this.pitch += (this.targetPitch - this.pitch) * f;
    this.px += ((this.motionEnabled ? this.mouseX : 0) - this.px) * f;
    this.py += ((this.motionEnabled ? this.mouseY : 0) - this.py) * f;

    this.updateVoice(now);
    for (let i = 0; i < 5; i++) {
      this.hoverScale[i] = lerp(
        this.hoverScale[i],
        this.hovering === i && this.motionEnabled ? 1 : 0,
        this.motionEnabled ? f : 1,
      );
    }

    this.animatePose(now);
    this.scale = min(this.width * 0.21, this.height * 0.216) * this.zoom;
    this.camera.fov = (2 * Math.atan(this.height / (2 * this.scale * this.camZ)) * 180) / PI;
    this.camera.updateProjectionMatrix();

    if (this.renderer) {
      this.renderer.render(this.world, this.camera);
    } else if (this.software) {
      this.software.render(this.root, this.camZ, this.scale, this.origin);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.drag || e.button !== 0) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = {
      startX: e.clientX,
      startY: e.clientY,
      baseTarget: this.targetAngle,
      baseTilt: this.targetPitch,
      hitIndex: this.pick(e.clientX, e.clientY),
      pointerId: e.pointerId,
      moved: false,
    };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.mouseX = (e.clientX / max(1, window.innerWidth)) * 2 - 1;
    this.mouseY = (e.clientY / max(1, window.innerHeight)) * 2 - 1;

    if (!this.drag) {
      if (e.target !== this.canvas || e.pointerType === 'touch') return;
      const i = this.pick(e.clientX, e.clientY);
      if (i !== this.hovering) {
        this.hovering = i;
        this.invalidate();
        this.canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
        this.canvas.title = i >= 0 ? INTERACTIVE_TARGETS[i].label : 'Drag to rotate';
      }
      return;
    }

    if (this.drag.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) >= 6) {
      this.drag.moved = true;
    }
    if (!this.drag.moved) return;

    this.hovering = -1;
    if (this.talking) this.stopVoice();
    this.targetAngle = this.drag.baseTarget + (e.clientX - this.drag.startX) * 0.011;
    this.targetPitch = clamp(this.drag.baseTilt + (e.clientY - this.drag.startY) * 0.009, -1.32, 1.32);
    this.invalidate();
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.drag || this.drag.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY);
    if (!this.drag.moved && dist < 6) {
      this.trigger(this.drag.hitIndex);
    }
    this.drag = null;
  };

  private handlePointerCancel = (): void => {
    this.drag = null;
  };

  private handlePointerLeave = (): void => {
    this.hovering = -1;
    this.invalidate();
  };

  private handleCanvasKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (e.key === 'ArrowLeft') this.targetAngle -= 0.321;
    if (e.key === 'ArrowRight') this.targetAngle += 0.321;
    if (e.key === 'ArrowDown') this.targetPitch = min(1.3, this.targetPitch + 0.22);
    if (e.key === 'ArrowUp') this.targetPitch = max(-1.3, this.targetPitch - 0.22);
    if (e.key === 'Enter' || e.key === ' ') this.trigger(0);
    if (e.key === 'Escape') this.resetView();
    this.invalidate();
  };

  private handleWindowKeyDown = (e: KeyboardEvent): void => {
    if (this.paused || this.rendererMode === 'fallback' || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.matches('input, textarea, select') || target.isContentEditable)) return;
    if (e.key === 'Escape') this.stopVoice();
    if (/^[1-5]$/.test(e.key)) this.trigger(Number(e.key) - 1);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.stopVoice();
    else this.invalidate();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.stopVoice();
    this.rendererMode = 'fallback';
    this.emitState(true);
  };

  private handleContextRestored = (): void => {
    this.initRenderer(true);
    this.resize();
    this.emitState(true);
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('lostpointercapture', this.handlePointerCancel);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('keydown', this.handleCanvasKeyDown);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('keydown', this.handleWindowKeyDown);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    if (this.failedTimer !== null) window.clearTimeout(this.failedTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);

    this.audio.pause();
    this.audio.onended = null;
    this.audio.onerror = null;

    this.resizeObserver?.disconnect();
    this.visibilityObserver?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('lostpointercapture', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('keydown', this.handleCanvasKeyDown);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('keydown', this.handleWindowKeyDown);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    this.teardownRig();
    if (window.kineticVoice) delete window.kineticVoice;
  }
}
