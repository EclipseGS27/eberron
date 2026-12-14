import { Signatures } from './signatures';
// Transient visual effects driven by sim events, plus projectile rendering.
import { Color3, Color4, Mesh, MeshBuilder, ParticleSystem, StandardMaterial, Vector3, type Scene, type Texture } from '@babylonjs/core';
import { dotTexture } from './battlefield';
import type { GameEvent, MatchState } from '../../sim/types';
import type { EntityView } from './entities';
import { toWorld } from './world';

interface Fx {
  mesh: Mesh;
  t: number;
  dur: number;
  update: (k: number, fx: Fx) => void;
}

const PROJECTILE_COLORS: Record<string, string> = {
  arcbolt: '#53d8ff',
  dart: '#e8d8a0',
  spirit: '#9cf08c',
  lightning: '#c6e4ff',
  note: '#ffd86b',
  tower: '#ffb15a',
  nexus: '#ff7b4a',
  bolt: '#ffffff',
};

const IMPACT_COLORS: Record<string, string> = {
  siege_shell: '#ff8a3a',
  griffon_dive: '#f0d090',
  cleave: '#ffffff',
  roar: '#ffcf6b',
  overclock: '#ff6a3a',
  tower_splash: '#ffb15a',
  nexus_splash: '#ff7b4a',
  worm: '#c99a5a',
  stomp: '#d8b48a',
  ballad: '#9cf08c',
  refrain_echo: '#ffd86b',
};

interface BurstLook {
  c1: Color4;
  c2: Color4;
  dead: Color4;
  size: [number, number];
  life: [number, number];
  power: [number, number];
  up: [number, number];
  gravity: number;
  box: number;
  additive: boolean;
}

const BURST: Record<'spark' | 'dust' | 'arcane' | 'heal' | 'blood', BurstLook> = {
  spark: { c1: new Color4(1, 0.85, 0.45, 1), c2: new Color4(1, 0.6, 0.2, 1), dead: new Color4(1, 0.3, 0, 0), size: [0.1, 0.22], life: [0.15, 0.35], power: [3, 6], up: [0.6, 2.2], gravity: -14, box: 0.15, additive: true },
  blood: { c1: new Color4(0.75, 0.12, 0.08, 1), c2: new Color4(0.5, 0.06, 0.04, 1), dead: new Color4(0.3, 0.02, 0.02, 0), size: [0.12, 0.26], life: [0.2, 0.4], power: [2, 4], up: [0.4, 1.6], gravity: -12, box: 0.15, additive: false },
  arcane: { c1: new Color4(0.55, 0.9, 1, 1), c2: new Color4(0.7, 0.55, 1, 1), dead: new Color4(0.4, 0.3, 1, 0), size: [0.15, 0.35], life: [0.3, 0.6], power: [1.2, 3], up: [0.8, 2.4], gravity: -1, box: 0.3, additive: true },
  heal: { c1: new Color4(0.6, 1, 0.6, 1), c2: new Color4(0.9, 1, 0.6, 1), dead: new Color4(0.3, 1, 0.3, 0), size: [0.15, 0.3], life: [0.5, 0.9], power: [0.5, 1.2], up: [1.5, 3], gravity: 0.5, box: 0.4, additive: true },
  dust: { c1: new Color4(0.62, 0.56, 0.47, 0.7), c2: new Color4(0.45, 0.41, 0.36, 0.55), dead: new Color4(0.4, 0.37, 0.33, 0), size: [0.5, 1.3], life: [0.5, 1.1], power: [1, 2.6], up: [0.2, 1.2], gravity: -0.6, box: 0.5, additive: false },
};

export class FxView {
  private fx: Fx[] = [];
  private projectiles = new Map<number, Mesh>();
  private materials = new Map<string, StandardMaterial>();
  private projBase = new Map<string, Mesh>();

  /** Round-robin pool of one-shot particle emitters for hit sparks, death dust and spawn glints. */
  private bursts: ParticleSystem[] = [];
  private burstIdx = 0;
  private dot: Texture;
  private signatures: Signatures;

  constructor(private scene: Scene, private entities: EntityView) {
    this.signatures = new Signatures(scene, (m, duration, update) => this.add(m, duration, update));
    this.dot = dotTexture(scene);
    for (let i = 0; i < 14; i++) {
      const ps = new ParticleSystem(`burst${i}`, 60, scene);
      ps.particleTexture = this.dot;
      ps.emitter = new Vector3(0, -50, 0);
      ps.emitRate = 0;
      ps.manualEmitCount = 0;
      ps.isLocal = false;
      ps.start();
      this.bursts.push(ps);
    }
  }

  /** One burst of n particles at a world point. */
  private burst(x: number, y: number, z: number, n: number, kind: 'spark' | 'dust' | 'arcane' | 'heal' | 'blood'): void {
    const ps = this.bursts[this.burstIdx++ % this.bursts.length];
    (ps.emitter as Vector3).set(x, y, z);
    const look = BURST[kind];
    ps.color1 = look.c1;
    ps.color2 = look.c2;
    ps.colorDead = look.dead;
    ps.minSize = look.size[0];
    ps.maxSize = look.size[1];
    ps.minLifeTime = look.life[0];
    ps.maxLifeTime = look.life[1];
    ps.minEmitPower = look.power[0];
    ps.maxEmitPower = look.power[1];
    ps.direction1.set(-1, look.up[0], -1);
    ps.direction2.set(1, look.up[1], 1);
    ps.gravity.set(0, look.gravity, 0);
    ps.minEmitBox.set(-look.box, 0, -look.box);
    ps.maxEmitBox.set(look.box, look.box * 0.6, look.box);
    ps.blendMode = look.additive ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD;
    ps.manualEmitCount = n;
  }

  private mat(color: string, alpha = 1): StandardMaterial {
    const key = color + alpha;
    let m = this.materials.get(key);
    if (!m) {
      m = new StandardMaterial('fx' + key, this.scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.emissiveColor = Color3.FromHexString(color);
      m.disableLighting = true;
      m.alpha = alpha;
      m.backFaceCulling = false;
      this.materials.set(key, m);
    }
    return m;
  }

  /** Per-instance material so alpha can fade independently. */
  private fadeMat(color: string, alpha: number): StandardMaterial {
    const m = this.mat(color, alpha).clone('fxc');
    return m;
  }

  private add(mesh: Mesh, dur: number, update: Fx['update']): void {
    mesh.isPickable = false;
    this.fx.push({ mesh, t: 0, dur, update });
  }

  private ring(x: number, z: number, radius: number, color: string, dur: number, grow = true, alpha = 0.7): void {
    const m = MeshBuilder.CreateTorus('fxr', { diameter: 2, thickness: 0.08, tessellation: 40 }, this.scene);
    m.position.set(x, 0.12, z);
    const mat = this.fadeMat(color, alpha);
    m.material = mat;
    this.add(m, dur, (k) => {
      const r = grow ? radius * (0.3 + 0.7 * k) : radius;
      m.scaling.set(r, 1, r);
      mat.alpha = alpha * (1 - k);
    });
  }

  private disc(x: number, z: number, radius: number, color: string, dur: number, alpha: number, fill: boolean): void {
    const m = MeshBuilder.CreateDisc('fxd', { radius: 1, tessellation: 40 }, this.scene);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, 0.1, z);
    const mat = this.fadeMat(color, alpha);
    m.material = mat;
    this.add(m, dur, (k) => {
      const r = fill ? radius * k : radius;
      m.scaling.set(r, r, 1);
      mat.alpha = fill ? alpha : alpha * (1 - k);
    });
  }

  /** A rising, fading column of light: keystones and fallen structures. */
  private pillar(x: number, z: number, radius: number, height: number, color: string, dur: number, alpha = 0.6): void {
    const m = MeshBuilder.CreateCylinder('fxp', { diameterTop: radius * 1.4, diameterBottom: radius * 2, height: 1, tessellation: 24, cap: Mesh.NO_CAP }, this.scene);
    m.position.set(x, 0, z);
    const mat = this.fadeMat(color, alpha);
    mat.backFaceCulling = false;
    m.material = mat;
    this.add(m, dur, (k) => {
      const h = height * Math.min(1, k * 4);
      m.scaling.set(1 + k * 0.4, Math.max(0.01, h), 1 + k * 0.4);
      m.position.y = h / 2;
      mat.alpha = alpha * (k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75);
    });
  }

  handle(ev: GameEvent, state: MatchState): void {
    this.signatures.handle(ev);
    switch (ev.t) {
      case 'telegraph': {
        const p = toWorld(ev.x, ev.y);
        const dur = ev.ticks / 20;
        const color = ev.kind === 'siege' ? '#ff6a3a' : '#f0d090';
        // Outline plus filling disc: readable warning before impact.
        const outline = MeshBuilder.CreateTorus('tel', { diameter: ev.radius * 2, thickness: 0.1, tessellation: 40 }, this.scene);
        outline.position.set(p.x, 0.11, p.z);
        outline.material = this.mat(color, 0.9);
        this.add(outline, dur, () => {});
        this.disc(p.x, p.z, ev.radius, color, dur, 0.35, true);
        break;
      }
      case 'impact': {
        const p = toWorld(ev.x, ev.y);
        const color = IMPACT_COLORS[ev.kind] ?? '#ffffff';
        this.ring(p.x, p.z, Math.max(0.6, ev.radius), color, 0.45);
        if (ev.kind === 'siege_shell' || ev.kind === 'griffon_dive' || ev.kind === 'overclock' || ev.kind === 'stomp' || ev.kind === 'refrain_echo') this.disc(p.x, p.z, ev.radius, color, 0.35, 0.5, false);
        break;
      }
      case 'cone': {
        const p = toWorld(ev.x, ev.y);
        const arc = (ev.halfAngle * 2) / (Math.PI * 2);
        const m = MeshBuilder.CreateDisc('cone', { radius: ev.range, tessellation: 32, arc }, this.scene);
        m.rotation.x = Math.PI / 2;
        // The arc spans world angles [−r, 2·half − r]; sim heading θ maps to world angle −θ.
        m.rotation.y = ev.dir + ev.halfAngle;
        m.bakeCurrentTransformIntoVertices();
        m.position.set(p.x, 0.13, p.z);
        const mat = this.fadeMat(ev.kind === 'spear_sweep' ? '#ffffff' : '#ffd86b', 0.5);
        m.material = mat;
        this.add(m, 0.4, (k) => (mat.alpha = 0.5 * (1 - k)));
        break;
      }
      case 'line': {
        const a = toWorld(ev.x1, ev.y1);
        const b = toWorld(ev.x2, ev.y2);
        const len = Vector3.Distance(a, b);
        const warn = ev.kind === 'worm_warning';
        const m = MeshBuilder.CreateBox('line', { width: len, height: warn ? 0.05 : 1.4, depth: ev.width }, this.scene);
        m.position = a.add(b).scale(0.5);
        m.position.y = warn ? 0.1 : 0.4;
        m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        const mat = this.fadeMat(warn ? '#ffcf6b' : '#a07040', warn ? 0.4 : 0.9);
        m.material = mat;
        this.add(m, warn ? 1.0 : 0.9, (k) => {
          if (!warn) {
            m.scaling.y = Math.sin(k * Math.PI) * 1.5 + 0.01;
            m.position.y = 0.4 * m.scaling.y;
          }
          mat.alpha = (warn ? 0.4 : 0.9) * (warn ? 1 : 1 - k * 0.7);
        });
        break;
      }
      case 'chain':
      case 'griffon_strike': {
        const fromId = ev.t === 'chain' ? ev.from : ev.champ;
        const toId = ev.t === 'chain' ? ev.to : ev.target;
        let a = this.entities.positionOf(fromId);
        if (ev.t === 'griffon_strike') {
          const c = state.entityById.get(ev.champ);
          if (c?.champ) {
            const g = toWorld(c.champ.griffon.x, c.champ.griffon.y);
            a = { x: g.x, z: g.z, h: 1.6 };
          }
        }
        const b = this.entities.positionOf(toId);
        if (!a || !b) break;
        const healer = ev.t === 'chain' && state.entityById.get(fromId)?.role === 'support';
        const color = ev.t === 'griffon_strike' ? '#f0d090' : healer ? '#9cf08c' : '#c6e4ff';
        const pts = [new Vector3(a.x, a.h * 0.7, a.z)];
        for (let i = 1; i < 4; i++) {
          const k = i / 4;
          pts.push(new Vector3(a.x + (b.x - a.x) * k + (Math.random() - 0.5) * 0.5, a.h * 0.7 + (b.h * 0.5 - a.h * 0.7) * k + Math.random() * 0.3, a.z + (b.z - a.z) * k + (Math.random() - 0.5) * 0.5));
        }
        pts.push(new Vector3(b.x, b.h * 0.5, b.z));
        const m = MeshBuilder.CreateTube('arc', { path: pts, radius: 0.06, tessellation: 4 }, this.scene);
        const mat = this.fadeMat(color, 0.95);
        m.material = mat;
        this.add(m, 0.25, (k) => (mat.alpha = 0.95 * (1 - k)));
        break;
      }
      case 'heal': {
        const p = this.entities.positionOf(ev.id);
        if (!p || ev.amount < 5) break;
        const m = MeshBuilder.CreateSphere('heal', { diameter: 0.35, segments: 4 }, this.scene);
        m.position.set(p.x, p.h * 0.6, p.z);
        const mat = this.fadeMat('#7dff8a', 0.9);
        m.material = mat;
        this.add(m, 0.7, (k) => {
          m.position.y = p.h * 0.6 + k * 1.4;
          mat.alpha = 0.9 * (1 - k);
        });
        break;
      }
      case 'shield': {
        const p = this.entities.positionOf(ev.id);
        if (!p) break;
        const m = MeshBuilder.CreateSphere('sh', { diameter: 1, segments: 8 }, this.scene);
        m.position.set(p.x, p.h * 0.5, p.z);
        const mat = this.fadeMat('#9fe1ff', 0.35);
        m.material = mat;
        const size = Math.max(1.4, p.h * 1.1);
        this.add(m, 0.5, (k) => {
          m.scaling.setAll(size * (0.8 + 0.2 * k));
          mat.alpha = 0.35 * (1 - k);
        });
        break;
      }
      case 'hit': {
        const t = state.entityById.get(ev.id);
        const p = this.entities.positionOf(ev.id);
        if (!t || !p || ev.amount <= 0) break;
        const big = ev.amount >= 60;
        if (t.kind === 'structure') this.burst(p.x, Math.min(3, p.h * 0.4), p.z, big ? 10 : 5, 'dust');
        else this.burst(p.x, p.h * 0.55, p.z, big ? 9 : 4, ev.ability ? 'arcane' : t.construct ? 'spark' : 'blood');
        break;
      }
      case 'spawn': {
        const e = state.entityById.get(ev.id);
        if (!e) break;
        const p = toWorld(e.x, e.y);
        this.burst(p.x, 0.2, p.z, 8, 'arcane');
        break;
      }
      case 'death': {
        const p = toWorld(ev.x, ev.y);
        this.burst(p.x, 0.3, p.z, ev.kind === 'structure' ? 50 : 16, 'dust');
        this.ring(p.x, p.z, ev.kind === 'structure' ? 6 : 1.2, ev.kind === 'structure' ? '#ffb15a' : '#c8c0b0', ev.kind === 'structure' ? 1.2 : 0.5);
        break;
      }
      case 'structure_down': {
        const p = toWorld(ev.x, ev.y);
        this.pillar(p.x, p.z, ev.kind === 'gate' ? 1.3 : 0.9, 9, '#ffb15a', 1.4, 0.32);
        this.ring(p.x, p.z, 6, '#ffd27a', 1.2);
        this.disc(p.x, p.z, 3, '#ff7b4a', 0.8, 0.3, false);
        break;
      }
      case 'keystone': {
        const p = toWorld(ev.x, ev.y);
        const c = ev.faction === 'karrnath' ? '#ff5a3a' : '#e8c070';
        this.pillar(p.x, p.z, 1.8, 14, c, 2.0, 0.3);
        this.pillar(p.x, p.z, 0.7, 20, '#fff2c8', 1.4, 0.45);
        this.ring(p.x, p.z, 8, c, 1.2);
        this.ring(p.x, p.z, 12, c, 2.0);
        break;
      }
      case 'risen': {
        const p = this.entities.positionOf(ev.id);
        if (p) {
          this.ring(p.x, p.z, 1.4, '#7dffb0', 0.7);
          this.pillar(p.x, p.z, 0.4, 3, '#7dffb0', 0.8, 0.4);
        }
        break;
      }
      case 'level_up': {
        const p = this.entities.positionOf(ev.id);
        if (p) this.ring(p.x, p.z, 1.6, '#ffe36b', 0.8);
        break;
      }
      case 'attack': {
        const src = state.entityById.get(ev.from);
        if (src?.defId === 'obsidian_artillery') this.shell(ev.from, ev.to);
        break;
      }
      default:
        break;
    }
  }

  private shell(fromId: number, toId: number): void {
    const a = this.entities.positionOf(fromId);
    const b = this.entities.positionOf(toId);
    if (!a || !b) return;
    const m = MeshBuilder.CreateSphere('shell', { diameter: 0.4, segments: 6 }, this.scene);
    m.material = this.mat('#ff8a3a');
    this.add(m, 0.8, (k) => {
      m.position.set(a.x + (b.x - a.x) * k, 1 + Math.sin(k * Math.PI) * 5, a.z + (b.z - a.z) * k);
    });
  }

  update(state: MatchState, alpha: number, dt: number): void {
    this.fx = this.fx.filter((f) => {
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      f.update(k, f);
      if (k >= 1) {
        const m = f.mesh.material;
        f.mesh.dispose();
        if (m && m.name === 'fxc') m.dispose();
        return false;
      }
      return true;
    });
    // Projectiles
    const live = new Set<number>();
    for (const p of state.projectiles) {
      live.add(p.id);
      let m = this.projectiles.get(p.id);
      if (!m) {
        let base = this.projBase.get(p.visual);
        if (!base) {
          base = MeshBuilder.CreateSphere('pb' + p.visual, { diameter: p.visual === 'tower' || p.visual === 'nexus' ? 0.5 : 0.32, segments: 6 }, this.scene);
          base.material = this.mat(PROJECTILE_COLORS[p.visual] ?? '#ffffff');
          base.isVisible = false;
          base.isPickable = false;
          this.projBase.set(p.visual, base);
        }
        m = base.clone('proj' + p.id);
        m.isVisible = true;
        this.projectiles.set(p.id, m);
      }
      const x = p.px + (p.x - p.px) * alpha;
      const y = p.py + (p.y - p.py) * alpha;
      const w = toWorld(x, y, p.visual === 'tower' || p.visual === 'nexus' ? 2.5 : 1.1);
      m.position.copyFrom(w);
    }
    for (const [id, m] of this.projectiles) {
      if (!live.has(id)) {
        m.dispose();
        this.projectiles.delete(id);
      }
    }
  }
}
