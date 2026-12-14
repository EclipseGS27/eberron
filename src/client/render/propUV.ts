import { Mesh, VertexBuffer } from '@babylonjs/core';

// Project in local space before creating instance buffers. Keep vertex tint
// so the same painted value texture works for both amber and green trees.
export function propUV(mesh: Mesh, tree: boolean, scale = 1): void {
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const uv = new Float32Array(pos.length / 3 * 2);
  for (let i = 0, j = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (tree) {
      uv[j++] = .5 + (x + y * .18) / 4.8;
      uv[j++] = .5 + (z - y * .42) / 4.8;
    } else {
      const top = Math.abs(normals[i + 1]) > .72;
      const side = Math.abs(normals[i]) > Math.abs(normals[i + 2]);
      uv[j++] = (side && !top ? z : x) * scale / 4;
      uv[j++] = (top ? z : y) * scale / 3.5;
    }
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uv, false, 2);
}
