// 2D minimap: lanes, structures, armies, champions, anchor and the camera view.
import { PLANES } from '../content/planes';
import * as C from '../sim/constants';
import { BASE_LINE, LANE_HALF_WIDTH, LANE_PATHS, MAP_H, MAP_W } from '../sim/map';
import type { MatchState, Team } from '../sim/types';
import { GROUND_TEXTURE } from './render/battlefield';

const SCALE = 2.4;

export class Minimap {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;

  constructor(parent: HTMLElement, private localTeam: Team, onClick: (x: number, y: number, button: number) => void) {
    this.el = document.createElement('div');
    this.el.id = 'minimap';
    this.el.className = 'interactive';
    this.canvas = document.createElement('canvas');
    this.canvas.width = MAP_W * SCALE;
    this.canvas.height = MAP_H * SCALE;
    this.el.appendChild(this.canvas);
    parent.appendChild(this.el);
    this.ctx = this.canvas.getContext('2d')!;
    this.bg = this.renderBackground();
    // Swap in the painted battlefield once it has loaded (same picture as the 3D ground, cropped to the map).
    const img = new Image();
    img.onload = () => {
      const [x0, y0, x1, y1] = GROUND_TEXTURE.rect;
      const kx = img.width / (x1 - x0);
      const ky = img.height / (y1 - y0);
      const g = this.bg.getContext('2d')!;
      g.drawImage(img, -x0 * kx, -y0 * ky, MAP_W * kx, MAP_H * ky, 0, 0, this.bg.width, this.bg.height);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, 0, this.bg.width, this.bg.height);
    };
    img.src = GROUND_TEXTURE.url;
    const handler = (e: MouseEvent) => {
      const r = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * MAP_W;
      const y = ((e.clientY - r.top) / r.height) * MAP_H;
      onClick(x, y, e.button);
    };
    this.canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      handler(e);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      if (e.buttons & 1) handler(e);
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private renderBackground(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    g.fillStyle = '#4a5538';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#5b5f62';
    g.fillRect(0, 0, BASE_LINE[0] * SCALE, c.height);
    g.fillStyle = '#7a6248';
    g.fillRect(BASE_LINE[1] * SCALE, 0, (MAP_W - BASE_LINE[1]) * SCALE, c.height);
    g.strokeStyle = '#a8977a';
    g.lineWidth = LANE_HALF_WIDTH * 2 * SCALE;
    g.lineJoin = 'round';
    for (const path of LANE_PATHS[0]) {
      g.beginPath();
      path.forEach((p, i) => (i ? g.lineTo(p.x * SCALE, p.y * SCALE) : g.moveTo(p.x * SCALE, p.y * SCALE)));
      g.stroke();
    }
    return c;
  }

  draw(state: MatchState, view: { x0: number; y0: number; x1: number; y1: number }): void {
    const g = this.ctx;
    g.drawImage(this.bg, 0, 0);
    const col = (t: Team) => (t === this.localTeam ? '#3fa9ff' : '#ff5a4a');
    for (const e of state.entities) {
      if (!e.alive) {
        if (e.structureType === 'gate') {
          g.fillStyle = '#333';
          g.fillRect(e.x * SCALE - 2, (e.y - LANE_HALF_WIDTH) * SCALE, 4, LANE_HALF_WIDTH * 2 * SCALE);
        }
        continue;
      }
      g.fillStyle = col(e.team);
      if (e.kind === 'structure') {
        if (e.structureType === 'gate') g.fillRect(e.x * SCALE - 2, (e.y - LANE_HALF_WIDTH) * SCALE, 4, LANE_HALF_WIDTH * 2 * SCALE);
        else {
          const s = e.structureType === 'nexus' ? 9 : 5;
          g.fillRect(e.x * SCALE - s / 2, e.y * SCALE - s / 2, s, s);
          g.strokeStyle = '#000';
          g.lineWidth = 1;
          g.strokeRect(e.x * SCALE - s / 2, e.y * SCALE - s / 2, s, s);
        }
      } else if (e.kind === 'champion') {
        g.beginPath();
        g.arc(e.x * SCALE, e.y * SCALE, 4.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.stroke();
      } else {
        const s = e.pop >= 3 ? 4 : 2.5;
        g.fillRect(e.x * SCALE - s / 2, e.y * SCALE - s / 2, s, s);
      }
    }
    for (const a of state.anchors) {
      if (!a.active) continue;
      g.strokeStyle = '#e2b8ff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(a.x * SCALE, a.y * SCALE, 6 + Math.sin(performance.now() / 200) * 1.5, 0, Math.PI * 2);
      g.stroke();
    }
    const z = state.manifest;
    if (z) {
      const col = PLANES[z.plane].color;
      const r = C.ZONE_RADIUS * (state.tick >= z.surgeTick ? C.ZONE_SURGE_RADIUS : 1) * SCALE;
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.setLineDash(state.tick < z.openTick ? [3, 3] : []);
      g.beginPath();
      g.arc(z.x * SCALE, z.y * SCALE, r, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      if (state.tick >= z.openTick) {
        g.globalAlpha = 0.2;
        g.fillStyle = col;
        g.fill();
        g.globalAlpha = 1;
      }
    }
    this.drawPings(g);
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 1;
    g.strokeRect(view.x0 * SCALE, view.y0 * SCALE, (view.x1 - view.x0) * SCALE, (view.y1 - view.y0) * SCALE);
  }

  private pings: Array<{ x: number; y: number; color: string; t0: number }> = [];

  /** WC3-style alert ping: expanding rings at a map position for a few seconds. */
  ping(x: number, y: number, color = '#ff3b2f'): void {
    this.pings.push({ x, y, color, t0: performance.now() });
  }

  private drawPings(g: CanvasRenderingContext2D): void {
    const now = performance.now();
    this.pings = this.pings.filter((p) => now - p.t0 < 3500);
    for (const p of this.pings) {
      const t = ((now - p.t0) % 1000) / 1000;
      g.strokeStyle = p.color;
      g.globalAlpha = 1 - t;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p.x * SCALE, p.y * SCALE, 4 + t * 16, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  dispose(): void {
    this.el.remove();
  }
}
