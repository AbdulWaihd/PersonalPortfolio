import type { Group } from 'three';
import type { TaggedMesh } from './materials';

/**
 * Software 3D z-buffer rasterizer fallback preserved from Wahid-Interactive-Source.
 * Renders the exact same Three.js mesh hierarchy if WebGL2 is unavailable or loses context.
 */
export class SoftwareRasterizer {
  private readonly ctx: CanvasRenderingContext2D;
  private image: ImageData | null = null;
  private out: Uint32Array | null = null;
  private depth: Float32Array | null = null;
  private scratch = new Float32Array(100000);
  private width = 0;
  private height = 0;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.image = this.ctx.createImageData(width, height);
    this.out = new Uint32Array(this.image.data.buffer);
    this.depth = new Float32Array(width * height);
  }

  render(root: Group, cam: number, scale: number, origin: number): void {
    if (!this.image || !this.out || !this.depth || !this.width || !this.height) return;
    root.updateMatrixWorld(true);
    this.out.fill(0);
    this.depth.fill(0);
    root.traverseVisible((obj) => {
      const mesh = obj as TaggedMesh;
      if (mesh.isMesh && mesh.tab) {
        this.rasterMesh(mesh, cam, scale, origin);
      }
    });
    this.ctx.putImageData(this.image, 0, 0);
  }

  private rasterMesh(m: TaggedMesh, cam: number, scale: number, origin: number): void {
    const out = this.out;
    const depth = this.depth;
    const tab = m.tab;
    if (!out || !depth || !tab) return;

    const geo = m.geometry;
    const pos = geo.attributes.position?.array as Float32Array | undefined;
    const norm = geo.attributes.normal?.array as Float32Array | undefined;
    if (!pos || !norm) return;

    const els = geo.index?.array;
    const me = m.matrixWorld.elements;
    const W = this.width;
    const H = this.height;

    if (pos.length * 2 > this.scratch.length) {
      this.scratch = new Float32Array(pos.length * 2);
    }
    const points = this.scratch;

    const sx = 1 / (me[0] ** 2 + me[1] ** 2 + me[2] ** 2);
    const sy = 1 / (me[4] ** 2 + me[5] ** 2 + me[6] ** 2);
    const sz = 1 / (me[8] ** 2 + me[9] ** 2 + me[10] ** 2);

    for (let i = 0, v = 0; i < pos.length; i += 3, v += 5) {
      const x = pos[i];
      const y = pos[i + 1];
      const z = pos[i + 2];
      const iz = cam / (cam - (me[2] * x + me[6] * y + me[10] * z + me[14]));
      points[v] = W / 2 + scale * iz * (me[0] * x + me[4] * y + me[8] * z + me[12]);
      points[v + 1] = origin - scale * iz * (me[1] * x + me[5] * y + me[9] * z + me[13]);
      points[v + 2] = iz;

      const nx = norm[i] * sx;
      const ny = norm[i + 1] * sy;
      const nz = norm[i + 2] * sz;
      const len = 127.46 / Math.sqrt(nx * norm[i] + ny * norm[i + 1] + nz * norm[i + 2]);
      points[v + 3] = 127.5 + len * (me[0] * nx + me[4] * ny + me[8] * nz);
      points[v + 4] = 127.5 + len * (me[1] * nx + me[5] * ny + me[9] * nz);
    }

    const count = els ? els.length : pos.length / 3;
    for (let i = 0; i < count; i += 3) {
      const a = (els ? els[i] : i) * 5;
      const b = (els ? els[i + 1] : i + 1) * 5;
      const c = (els ? els[i + 2] : i + 2) * 5;

      const x = points[a];
      const y = points[a + 1];
      const x1 = points[b];
      const y1 = points[b + 1];
      const x2 = points[c];
      const y2 = points[c + 1];

      const ux = x1 - x;
      const uy = y1 - y;
      const vx = x2 - x;
      const vy = y2 - y;
      const D = ux * vy - uy * vx;
      if (D >= -0.00001) continue;

      const L = Math.max(0, Math.ceil(Math.min(x, x1, x2)));
      const R = Math.min(W - 1, Math.max(x, x1, x2) | 0);
      const T = Math.max(0, Math.ceil(Math.min(y, y1, y2)));
      const B = Math.min(H - 1, Math.max(y, y1, y2) | 0);

      const z = points[a + 2];
      const u = points[a + 3];
      const v = points[a + 4];
      const zu = points[b + 2] - z;
      const zv = points[c + 2] - z;
      const uu = points[b + 3] - u;
      const uv = points[c + 3] - u;
      const vu = points[b + 4] - v;
      const vv = points[c + 4] - v;

      const da = vy / D;
      const db = -uy / D;

      for (let row = T; row <= B; row++) {
        let p = ((L - x) * vy - (row - y) * vx) / D;
        let q = ((row - y) * ux - (L - x) * uy) / D;
        let offset = row * W + L;
        for (let col = L; col <= R; col++, offset++, p += da, q += db) {
          if (p < -0.00001 || q < -0.00001 || p + q > 1.00001) continue;
          const zz = z + p * zu + q * zv;
          if (zz <= depth[offset]) continue;
          depth[offset] = zz;
          out[offset] = tab[((v + p * vu + q * vv) << 8) + ((u + p * uu + q * uv) | 0)];
        }
      }
    }
  }
}
