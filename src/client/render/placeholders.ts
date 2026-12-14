// Procedural placeholder silhouettes for units/buildings that have no GLB yet, plus map structures
// (Nexus, gates, towers). Shapes are deliberately distinct so roles stay readable.
import { Color3, Mesh, MeshBuilder, StandardMaterial, Texture, TransformNode, Vector3, type Scene } from '@babylonjs/core';
import type { FactionId } from '../../sim/types';
import castRangeUrl from '../../../assets/ui/world/ui_world_cast_range_normal.webp?url';
import telegraphCircleUrl from '../../../assets/ui/world/ui_world_telegraph_circle_normal.webp?url';
import selectionRingUrl from '../../../assets/ui/world/ui_world_selection_ring_normal.webp?url';

/** Painted UI decals (assets/ui/world): white artwork tinted per use. */
export const DECALS = { castRange: castRangeUrl, telegraphCircle: telegraphCircleUrl, selectionRing: selectionRingUrl };

/** A flat ground decal, `size` across, lying in the XZ plane (scale it with scaling.set(k, 1, k)). */
export function decal(scene: Scene, name: string, url: string, hex: string, size: number, alpha = 1): Mesh {
  const m = MeshBuilder.CreateGround(name, { width: size, height: size }, scene);
  const mt = new StandardMaterial(name + 'm', scene);
  const tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  // Unlit: the white artwork is the emissive colour, tinted, and its alpha is the coverage.
  mt.emissiveTexture = tex;
  mt.opacityTexture = tex;
  mt.emissiveColor = Color3.FromHexString(hex);
  mt.diffuseColor = Color3.Black();
  mt.specularColor = Color3.Black();
  mt.disableLighting = true;
  mt.alpha = alpha;
  mt.backFaceCulling = false;
  mt.zOffset = -2;
  m.material = mt;
  m.isPickable = false;
  m.isVisible = false;
  return m;
}

// One cache per scene: a new match builds a new scene, and materials from the disposed one must never be reused
// (they belong to the old WebGL context, which broke rendering in every match after the first).
const matCaches = new WeakMap<Scene, Map<string, StandardMaterial>>();

export function mat(scene: Scene, hex: string, emissive = 0, alpha = 1): StandardMaterial {
  const key = `${hex}|${emissive}|${alpha}`;
  let matCache = matCaches.get(scene);
  if (!matCache) matCaches.set(scene, (matCache = new Map()));
  let m = matCache.get(key);
  if (!m) {
    m = new StandardMaterial(`m_${key}`, scene);
    const c = Color3.FromHexString(hex);
    m.diffuseColor = c;
    m.specularColor = new Color3(0.08, 0.08, 0.08);
    if (emissive > 0) m.emissiveColor = c.scale(emissive);
    if (alpha < 1) {
      m.alpha = alpha;
      m.backFaceCulling = false;
    }
    matCache.set(key, m);
  }
  return m;
}

export const PALETTE: Record<FactionId | 'neutral', { base: string; trim: string; accent: string; glow: string }> = {
  karrnath: { base: '#4a525e', trim: '#2d3138', accent: '#9c2a2a', glow: '#3ad4ff' },
  talenta: { base: '#a8693a', trim: '#6b4423', accent: '#d9b56a', glow: '#7be36b' },
  neutral: { base: '#777777', trim: '#555555', accent: '#aaaaaa', glow: '#ffffff' },
};

type Part = Mesh;

function finish(scene: Scene, name: string, parts: Part[]): TransformNode {
  const root = new TransformNode(name, scene);
  for (const p of parts) {
    p.parent = root;
    p.isPickable = false;
  }
  return root;
}

function box(scene: Scene, w: number, h: number, d: number, y: number, color: string, x = 0, z = 0, emissive = 0): Mesh {
  const m = MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, scene);
  m.position.set(x, y + h / 2, z);
  m.material = mat(scene, color, emissive);
  return m;
}

function cyl(scene: Scene, dTop: number, dBottom: number, h: number, y: number, color: string, x = 0, z = 0, tess = 8, emissive = 0): Mesh {
  const m = MeshBuilder.CreateCylinder('c', { diameterTop: dTop, diameterBottom: dBottom, height: h, tessellation: tess }, scene);
  m.position.set(x, y + h / 2, z);
  m.material = mat(scene, color, emissive);
  return m;
}

function crystal(scene: Scene, size: number, y: number, color: string, x = 0, z = 0): Mesh {
  const m = MeshBuilder.CreatePolyhedron('p', { type: 1, size }, scene);
  m.position.set(x, y, z);
  m.material = mat(scene, color, 0.8);
  return m;
}

/** Placeholder troop by unit id. Height ≈ 1.5 units before role scaling. */
export function placeholderUnit(scene: Scene, unitId: string, faction: FactionId): TransformNode {
  const pal = PALETTE[faction];
  switch (unitId) {
    case 'obsidian_artillery': {
      const barrel = cyl(scene, 0.35, 0.45, 1.8, 0, '#1d1f24', 0, 0, 8);
      barrel.rotation.x = Math.PI / 2.6;
      barrel.position.set(0, 1.0, 0.4);
      return finish(scene, unitId, [
        box(scene, 1.4, 0.5, 1.6, 0.25, pal.base),
        cyl(scene, 0.6, 0.6, 0.25, 0, pal.trim, -0.75, 0.5, 10),
        cyl(scene, 0.6, 0.6, 0.25, 0, pal.trim, 0.75, 0.5, 10),
        cyl(scene, 0.6, 0.6, 0.25, 0, pal.trim, -0.75, -0.5, 10),
        cyl(scene, 0.6, 0.6, 0.25, 0, pal.trim, 0.75, -0.5, 10),
        barrel,
        crystal(scene, 0.22, 1.05, pal.glow, 0, -0.3),
      ]);
    }
    case 'tribal_mender':
      return finish(scene, unitId, [
        cyl(scene, 0.35, 0.9, 1.1, 0, '#6f8f4a'),
        MeshBuilder.CreateSphere('h', { diameter: 0.45 }, scene),
        cyl(scene, 0.06, 0.06, 1.7, 0, '#6b4423', 0.45, 0),
        crystal(scene, 0.16, 1.75, '#9cf08c', 0.45, 0),
      ].map((m, i) => {
        if (i === 1) {
          m.position.y = 1.35;
          m.material = mat(scene, '#b07b52');
        }
        return m;
      }));
    default:
      return finish(scene, unitId, [cyl(scene, 0.5, 0.8, 1.2, 0, pal.base), MeshBuilder.CreateSphere('h', { diameter: 0.5 }, scene)].map((m, i) => {
        if (i === 1) {
          m.position.y = 1.45;
          m.material = mat(scene, pal.accent);
        }
        return m;
      }));
  }
}

/** Placeholder building of footprint ~2.8 units. */
export function placeholderBuilding(scene: Scene, id: string, faction: FactionId): TransformNode {
  const pal = PALETTE[faction];
  const base = () => box(scene, 2.8, 0.25, 2.8, 0, pal.trim);
  switch (id) {
    case 'ashen_refinery':
      return finish(scene, id, [base(), box(scene, 2.0, 1.2, 1.8, 0.25, pal.base), cyl(scene, 0.45, 0.55, 2.2, 0.25, '#2b2b2b', 0.7, 0.5), cyl(scene, 0.35, 0.45, 1.8, 0.25, '#2b2b2b', -0.6, 0.6), box(scene, 1.2, 0.3, 0.2, 0.7, '#ff7a2a', 0, -0.95, 0.9)]);
    case 'trade_encampment':
      return finish(scene, id, [base(), cyl(scene, 0, 2.2, 1.6, 0.25, '#d8b27a', -0.3, 0, 6), cyl(scene, 0, 1.2, 1.1, 0.25, '#b5653a', 0.85, 0.7, 6), box(scene, 0.8, 0.5, 0.6, 0.25, '#7a4a28', 0.8, -0.8)]);
    case 'siege_laboratory': {
      const dome = MeshBuilder.CreateSphere('d', { diameter: 1.8, slice: 0.5 }, scene);
      dome.position.y = 1.35;
      dome.material = mat(scene, pal.base);
      return finish(scene, id, [base(), box(scene, 2.4, 1.1, 2.4, 0.25, pal.trim), dome, cyl(scene, 0.3, 0.3, 1.4, 1.4, '#1d1f24', 0.5, 0.2), crystal(scene, 0.3, 2.5, pal.glow)]);
    }
    case 'prototype_vault':
      return finish(scene, id, [base(), box(scene, 2.5, 1.9, 2.3, 0.25, pal.base), box(scene, 2.7, 0.3, 2.5, 2.15, pal.trim), box(scene, 1.0, 1.3, 0.1, 0.25, pal.accent, 0, -1.16), crystal(scene, 0.45, 3.0, pal.glow)]);
    case 'thunder_roost':
      return finish(scene, id, [base(), cyl(scene, 0.3, 0.5, 2.8, 0.25, pal.trim), cyl(scene, 1.7, 1.2, 0.5, 3.0, '#8a6a3a', 0, 0, 10), crystal(scene, 0.3, 3.8, '#9fd3ff')]);
    case 'great_beast_reserve': {
      const parts: Mesh[] = [base()];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        parts.push(cyl(scene, 0.14, 0.18, 1.2 + (i % 2) * 0.3, 0.25, '#e8dcc0', Math.cos(a) * 1.15, Math.sin(a) * 1.15, 5));
      }
      parts.push(box(scene, 1.0, 0.7, 1.0, 0.25, pal.trim));
      return finish(scene, id, parts);
    }
    case 'legion_barracks': {
      // Stone bunkhouse with a pitched slate roof and a standard by the door.
      const roof = cyl(scene, 0, 1.35, 2.5, 1.45, '#3a3d44', 0, 0, 3);
      roof.rotation.z = Math.PI / 2; // a triangular prism lying along the ridge
      roof.scaling.x = 0.6;
      roof.position.y = 1.75;
      return finish(scene, id, [base(), box(scene, 2.3, 1.2, 1.7, 0.25, pal.base), roof, cyl(scene, 0.05, 0.05, 2.4, 0.25, '#2b2b2b', 1.2, -0.95), box(scene, 0.04, 0.7, 0.5, 1.8, pal.accent, 1.2, -0.7)]);
    }
    case 'clan_longhouse':
      return finish(scene, id, [base(), cyl(scene, 2.3, 2.5, 0.9, 0.25, '#7a4a28', 0, 0, 10), cyl(scene, 0, 2.5, 1.3, 1.15, '#d8b27a', 0, 0, 10), cyl(scene, 0.12, 0.12, 0.5, 2.3, '#5b3a1e')]);
    case 'nexus_core':
    case 'worm_shrine':
      return finish(scene, id, [base(), cyl(scene, 1.6, 2.2, 0.6, 0.25, pal.trim, 0, 0, 6), cyl(scene, 0.3, 0.9, 2.4, 0.85, pal.base, 0, 0, 4), crystal(scene, 0.55, 3.8, pal.glow)]);
    default:
      return finish(scene, id, [base(), box(scene, 2.2, 1.4, 2.2, 0.25, pal.base)]);
  }
}

export function nexusMesh(scene: Scene, faction: FactionId): TransformNode {
  const pal = PALETTE[faction];
  const parts: Mesh[] = [
    cyl(scene, 5.6, 6.4, 0.6, 0, pal.trim, 0, 0, 8),
    cyl(scene, 4.2, 5.0, 3.2, 0.6, pal.base, 0, 0, 8),
    cyl(scene, 2.4, 3.2, 3.0, 3.8, pal.trim, 0, 0, 8),
    cyl(scene, 0, 3.0, 1.6, 6.8, pal.accent, 0, 0, 8),
    crystal(scene, 0.9, 9.4, pal.glow),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(cyl(scene, 0.8, 1.0, 4.2, 0.6, pal.base, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 6));
    parts.push(cyl(scene, 0, 1.1, 0.9, 4.8, pal.accent, Math.cos(a) * 2.6, Math.sin(a) * 2.6, 6));
  }
  return finish(scene, 'nexus', parts);
}

export function gateMesh(scene: Scene, faction: FactionId, inner: boolean, laneHalfWidth: number): TransformNode {
  const pal = PALETTE[faction];
  const span = laneHalfWidth * 2 + 1.5;
  const h = inner ? 2.6 : 2.1;
  return finish(scene, 'gate', [
    box(scene, 1.0, h, span, 0, pal.base),
    box(scene, 1.3, 0.4, span + 0.2, h, pal.trim),
    cyl(scene, 1.5, 1.7, h + 1.2, 0, pal.trim, 0, span / 2, 6),
    cyl(scene, 1.5, 1.7, h + 1.2, 0, pal.trim, 0, -span / 2, 6),
    box(scene, 0.15, h * 0.7, span * 0.35, 0.2, pal.accent, -0.55, 0, 0.25),
    box(scene, 0.15, h * 0.7, span * 0.35, 0.2, pal.accent, 0.55, 0, 0.25),
  ]);
}

export function gateRubble(scene: Scene, laneHalfWidth: number): TransformNode {
  const span = laneHalfWidth * 2 + 1.5;
  const parts: Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const b = box(scene, 0.6 + (i % 3) * 0.2, 0.3 + (i % 2) * 0.2, 0.7, 0, '#4b4640', (i % 2) * 0.5 - 0.25, -span / 2 + (i + 0.5) * (span / 6));
    b.rotation.y = i * 0.7;
    parts.push(b);
  }
  return finish(scene, 'rubble', parts);
}

export function towerMesh(scene: Scene, faction: FactionId): TransformNode {
  const pal = PALETTE[faction];
  return finish(scene, 'tower', [
    cyl(scene, 2.0, 2.4, 0.4, 0, pal.trim, 0, 0, 6),
    cyl(scene, 1.3, 1.7, 3.2, 0.4, pal.base, 0, 0, 6),
    cyl(scene, 1.9, 1.5, 0.5, 3.6, pal.trim, 0, 0, 6),
    crystal(scene, 0.4, 4.6, pal.glow),
  ]);
}

export function anchorMesh(scene: Scene): TransformNode {
  const ring = MeshBuilder.CreateTorus('ar', { diameter: 6, thickness: 0.15, tessellation: 48 }, scene);
  ring.position.y = 0.08;
  ring.material = mat(scene, '#d8a3ff', 0.9);
  return finish(scene, 'anchor', [
    cyl(scene, 1.2, 1.6, 0.5, 0, '#3c3450', 0, 0, 6),
    cyl(scene, 0.2, 0.5, 2.2, 0.5, '#6d5a94', 0, 0, 4),
    crystal(scene, 0.55, 3.2, '#e2b8ff'),
    ring,
  ]);
}

export function v3(x: number, y: number, z: number): Vector3 {
  return new Vector3(x, y, z);
}
