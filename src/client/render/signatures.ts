import {
  Color3,
  Constants,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  StandardMaterial,
  type Scene,
  type Vector3,
} from '@babylonjs/core';
import { toWorld } from './world';
import type { GameEvent } from '../../sim/types';

type Layer = 'gear' | 'bolt' | 'wall' | 'repair' | 'weave' | 'song' | 'sweep' | 'notes' | 'wings' | 'spear';
const tau = Math.PI * 2;

// Paint once per scene. Bright cores sit inside a soft coloured edge.
function paint(c: CanvasRenderingContext2D, layer: Layer, half: number) {
  c.translate(256, 256);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  function ink(color: string, width = 5) {
    c.shadowColor = color;
    c.shadowBlur = 16;
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = width;
  }
  function stroke(...p: number[]) {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  }
  function arc(r: number, a = 0, b = tau) {
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.stroke();
  }
  function radial(n: number, draw: () => void) {
    c.save();
    for (let i = 0; i < n; i++) {
      draw();
      c.rotate(tau / n);
    }
    c.restore();
  }
  switch (layer) {
    case 'gear':
      ink('#ffab36', 13);
      radial(12, () => stroke(177, -44, 177, -19, 205, -17, 205, 17, 177, 19, 177, 44));
      ink('#ffedb4', 6);
      arc(146);
      radial(6, () => stroke(112, 0, 146, 0));
      break;
    case 'bolt':
      for (const [color, width] of [
        ['#196aff', 27],
        ['#e2ffff', 8],
      ] as const) {
        ink(color, width);
        stroke(32, -224, -25, -94, 13, -103, -43, 12, 0, 0, -9, 119, 0, 212);
        stroke(-35, 8, -100, 40, -120, 130);
        stroke(8, -89, 65, -115, 110, -62);
      }
      break;
    case 'wall':
      ink('#36dfff', 4);
      for (let j = 0; j < 4; j++)
        for (let i = -2; i <= 2; i++) {
          const x = i * 128 + (j % 2) * 64,
            y = j * 112 - 168;
          stroke(x - 64, y + 38, x - 64, y - 37, x, y - 74, x + 64, y - 37);
        }
      ink('#a8ffff', 11);
      stroke(-256, 205, 256, 205);
      break;
    case 'repair':
      ink('#55ff99', 13);
      radial(4, () => stroke(26, -26, 26, -88, -26, -88, -26, -26));
      ink('#c5ff94', 9);
      radial(3, () => {
        arc(164, 0, 1.35);
        stroke(164, 0, 182, 0, 182, -36);
      });
      break;
    case 'weave':
      ink('#a463ff', 6);
      arc(210);
      radial(8, () => stroke(209, 0, 85, 85, 0, 209));
      ink('#ffcf62', 3);
      radial(8, () => {
        arc(200, 0.065, 0.72);
        stroke(184, 0, 209, -11, 232, 0, 209, 11, 184, 0);
        stroke(158, 0, 61, 61, 0, 158);
      });
      break;
    case 'song':
    case 'sweep': {
      const song = layer === 'song';
      ink(song ? '#ffae35' : '#46dfc8', 12);
      arc(207, -half, half);
      ink('#fff3cb', 5);
      arc(215, -half, half);
      if (song) {
        arc(184, -half, half);
        arc(164, -half, half);
      }
      break;
    }
    case 'notes':
      ink('#abff80', 8);
      for (const [x, y] of [
        [-145, 90],
        [18, -104],
        [137, 34],
      ]) {
        c.beginPath();
        c.ellipse(x, y, 26, 16, -0.5, 0, tau);
        c.fill();
        stroke(x + 21, y - 9, x + 21, y - 105, x + 55, y - 78);
      }
      break;
    case 'wings':
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        for (let j = 0; j < 6; j++) {
          ink(j < 2 ? '#fff4bc' : '#ffab39');
          c.beginPath();
          c.shadowBlur = 7;
          c.moveTo(7, 91 + j * 12);
          c.quadraticCurveTo(61, -39 + j * 36, 235 - j * 16, -172 + j * 58);
          c.quadraticCurveTo(114, -24 + j * 41, 7, 91 + j * 12);
          c.fill();
        }
        c.restore();
      }
      break;
    case 'spear':
      ink('#51ffe7', 14);
      stroke(0, 222, 0, -177);
      stroke(0, -227, -34, -110, 0, -134, 34, -110, 0, -227);
      ink('#ffec94', 5);
      stroke(0, 206, 0, -207);
      radial(2, () => stroke(12, 139, 54, 66, 28, -50));
  }
}

type Register = (m: Mesh, duration: number, update: (k: number) => void) => void;
export class Signatures {
  private textures = new Map<string, DynamicTexture>();
  constructor(
    private scene: Scene,
    private register: Register,
  ) {}

  private layer(
    id: Layer,
    p: Vector3,
    size: number,
    duration: number,
    pose: (mesh: Mesh, k: number) => void,
    upright = false,
    half = 0,
  ) {
    const key = id + half;
    let texture = this.textures.get(key);
    if (!texture) {
      texture = new DynamicTexture(id, 512, this.scene, true);
      texture.hasAlpha = true;
      paint(texture.getContext() as CanvasRenderingContext2D, id, half);
      texture.update();
      if (id === 'wall') texture.uScale = 9;
      this.textures.set(key, texture);
    }
    const m =
      id === 'wall'
        ? MeshBuilder.CreateCylinder(
            id,
            { diameter: size, height: 1.6, cap: Mesh.NO_CAP, tessellation: 48 },
            this.scene,
          )
        : MeshBuilder.CreatePlane(id, { size }, this.scene);
    const mat = new StandardMaterial('fxc', this.scene);
    mat.disableLighting = true;
    mat.diffuseColor = Color3.Black();
    mat.emissiveColor = Color3.Black();
    mat.emissiveTexture = mat.opacityTexture = texture;
    mat.alphaMode = Constants.ALPHA_COMBINE;
    mat.backFaceCulling = false;
    m.material = mat;
    m.position.set(p.x, 0.17, p.z);
    if (upright) m.billboardMode = Mesh.BILLBOARDMODE_ALL;
    else if (id !== 'wall') m.rotation.x = Math.PI / 2;
    this.register(m, duration, (k) => {
      mat.alpha = Math.min(1, k * 12, (1 - k) * 2);
      pose(m, k);
    });
  }

  handle(ev: GameEvent) {
    if (ev.t === 'impact' && ev.kind === 'griffon_dive') {
      this.layer(
        'wings',
        toWorld(ev.x, ev.y),
        4.6,
        0.58,
        (m, k) => {
          m.position.y = 1.3 + k;
          m.scaling.x = 0.35 + 0.75 * Math.sin(k * 2.2);
          m.scaling.y = 1 - 0.55 * k;
        },
        true,
      );
    }
    if (ev.t === 'cone' && (ev.kind === 'lores_refrain' || ev.kind === 'spear_sweep')) {
      const song = ev.kind === 'lores_refrain';
      this.layer(
        song ? 'song' : 'sweep',
        toWorld(ev.x, ev.y),
        2.4 * ev.range,
        song ? 0.52 : 0.32,
        (m, k) => {
          const r = 1 - (1 - k) ** 3;
          m.rotation.y = ev.dir;
          m.scaling.set(r, r, 1);
        },
        false,
        ev.halfAngle,
      );
    }
    if (ev.t !== 'cast') return;
    const p = toWorld(ev.x, ev.y),
      q = toWorld(ev.tx, ev.ty);
    switch (ev.ability) {
      case 'arcbolt_turret':
        this.layer('gear', q, 3, 0.82, (m, k) => {
          m.rotation.y = k * 1.5;
          m.scaling.setAll(Math.min(1, k * 5));
        });
        this.layer(
          'bolt',
          q,
          3.6,
          0.38,
          (m, k) => {
            m.position.y = 1.8;
            m.scaling.x = 0.8 + 0.2 * Math.sin(k * 33);
          },
          true,
        );
        break;
      case 'shield_projector':
        this.layer('wall', q, 6, 1.2, (m, k) => {
          m.scaling.y = Math.min(1, k * 4);
          m.position.y = 0.8 * m.scaling.y;
          m.rotation.y = k * 0.42;
          m.visibility = 0.81;
        });
        break;
      case 'repair_drone':
        this.layer(
          'repair',
          q,
          1.9,
          1,
          (m, k) => {
            m.position.y = 1.1 + 1.6 * k;
          },
          true,
        );
        break;
      case 'tapestry_array':
        this.layer('weave', p, 11, 1.65, (m, k) => {
          m.rotation.y = k * 0.55;
          m.scaling.setAll(1 - (1 - k) ** 6);
        });
        break;
      case 'inspiring_ballad':
        this.layer(
          'notes',
          q,
          3.1,
          1.18,
          (m, k) => {
            m.position.y = 0.8 + 2 * k;
            m.position.x = q.x + 0.18 * Math.sin(k * tau);
          },
          true,
        );
        break;
      case 'spear_of_resolve':
        this.layer(
          'spear',
          p,
          5,
          1,
          (m, k) => {
            m.position.y = 1.6 + 1.6 * k;
            m.scaling.y = Math.min(1, k * 6);
          },
          true,
        );
        this.layer(
          'wings',
          p,
          4.2,
          0.85,
          (m, k) => {
            m.position.y = 1.6;
            m.scaling.x = Math.sin(k * Math.PI);
          },
          true,
        );
        break;
    }
  }
}
