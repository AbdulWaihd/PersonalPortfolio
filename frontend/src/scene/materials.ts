import {
  DataTexture,
  LinearFilter,
  MeshStandardMaterial,
  ShaderMaterial,
  type BufferGeometry,
  type Material,
  type Mesh,
} from 'three';

export type MatStyle = 'matte' | 'gloss' | 'metal' | 'glass' | 'light';

export interface MatcapTable extends Uint32Array {
  hex: number;
  style: MatStyle;
}

export interface TaggedMesh extends Mesh {
  tab?: MatcapTable;
}

export interface SceneAssetRegistry {
  getMatcap: (color: string, style?: MatStyle) => MatcapTable;
  getSurface: (tab: MatcapTable) => Material;
  getGeometry: <T extends BufferGeometry>(key: string, factory: () => T) => T;
  trackGeometry: <T extends BufferGeometry>(geometry: T) => T;
  dispose: () => void;
}

const { abs, cos, max, min, pow, sin, sqrt } = Math;
const clamp = (n: number, a: number, b: number) => min(b, max(a, n));

/**
 * Per-instance asset registry so React StrictMode unmount/remount never leaks
 * GPU geometries, DataTextures, or ShaderMaterials, and never reuses disposed handles.
 */
export function createAssetRegistry(useWebGLShaders: boolean): SceneAssetRegistry {
  const matcaps = new Map<string, MatcapTable>();
  const materials = new Map<MatcapTable, Material>();
  const geometries = new Map<string, BufferGeometry>();
  const extraGeometries = new Set<BufferGeometry>();
  const textures: DataTexture[] = [];

  function getMatcap(color: string, style: MatStyle = 'matte'): MatcapTable {
    const key = `${color}:${style}`;
    const existing = matcaps.get(key);
    if (existing) return existing;

    const n = Number.parseInt(color, 16);
    const a = n >> 16;
    const b = (n >> 8) & 255;
    const c = n & 255;
    const tab = new Uint32Array(65536) as MatcapTable;

    const isGlass = style === 'glass';
    const isMetal = style === 'metal';
    const isEnamel = style === 'gloss';
    const isLit = style === 'light';

    for (let j = 0; j < 256; j++) {
      for (let i = 0; i < 256; i++) {
        const x = (i - 127.5) / 127.5;
        const y = (j - 127.5) / 127.5;
        const z = sqrt(max(0, 1 - x * x - y * y));

        const keyLight = max(0, -0.56 * x + 0.72 * y + 0.4 * z);
        const rim = pow(1 - z, 3);
        const hi = max(0, x * 0.79 + y * 0.48 - z * 0.37);

        let light = 0.54 + 0.16 * y + 0.46 * keyLight + 0.38 * hi;
        let white = 6 + rim * 42 + pow(keyLight, 14) * 17;

        if (isMetal || isGlass || isEnamel) {
          const rx = 2 * x * z;
          const ry = 2 * y * z;
          const rz = 2 * z * z - 1;
          const win = abs(rx + 0.52) < 0.32 && ry > 0.24 && ry < 0.82 && rz > -0.05 ? 1 : 0;
          const spec =
            pow(max(0, -0.44 * x + 0.47 * y + 0.765 * z), 90) * 110 +
            pow(max(0, 0.79 * x + 0.48 * y + 0.37 * z), 55) * 110;
          white =
            spec +
            rim * 105 +
            win * (isGlass ? 36 : 32) +
            max(0, ry) * 12 +
            pow(max(0, 1 - abs(rx - 0.82)), 20) * 67 * max(0, y + 0.25);

          if (isMetal) {
            light = 0.26 + 0.54 * keyLight + 0.2 * y + 0.19 * sin(ry * 7) + 0.12 * cos(rx * 12);
            white += pow(max(0, ry), 2) * 100 + 30 * (1 + sin(ry * 10));
          }
          if (isGlass) {
            white = white * 0.58 + pow(max(0, y), 2) * 42;
            light = 0.7;
          }
        }

        if (isLit) {
          white = 0;
          light = 1;
        }

        const r = clamp(a * light + white, 0, 255) | 0;
        const g = clamp(b * light + white, 0, 255) | 0;
        const bl =
          clamp(
            c * (light + (isLit ? 0 : 0.055 * (1 - keyLight))) + white * (isLit ? 1 : 1.09),
            0,
            255,
          ) | 0;

        tab[j * 256 + i] = 0xff000000 | (bl << 16) | (g << 8) | r;
      }
    }

    tab.hex = n;
    tab.style = style;
    matcaps.set(key, tab);
    return tab;
  }

  function getSurface(tab: MatcapTable): Material {
    const existing = materials.get(tab);
    if (existing) return existing;

    let mat: Material;
    if (useWebGLShaders) {
      const tex = new DataTexture(new Uint8Array(tab.buffer), 256, 256);
      tex.magFilter = LinearFilter;
      tex.minFilter = LinearFilter;
      tex.needsUpdate = true;
      textures.push(tex);

      mat = new ShaderMaterial({
        uniforms: { lookup: { value: tex } },
        vertexShader:
          'varying vec3 n; void main(){n=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform sampler2D lookup; varying vec3 n; void main(){gl_FragColor=texture2D(lookup,normalize(n).xy*.498+.5);}',
      });
    } else {
      mat = new MeshStandardMaterial({
        color: tab.hex,
        roughness: tab.style === 'glass' ? 0.15 : tab.style === 'gloss' ? 0.275 : 0.55,
        metalness: tab.style === 'metal' ? 0.84 : 0.05,
        emissive: tab.style === 'light' ? tab.hex : 0,
      });
    }

    materials.set(tab, mat);
    return mat;
  }

  function getGeometry<T extends BufferGeometry>(key: string, factory: () => T): T {
    const existing = geometries.get(key);
    if (existing) return existing as T;
    const created = factory();
    geometries.set(key, created);
    return created;
  }

  function trackGeometry<T extends BufferGeometry>(geometry: T): T {
    extraGeometries.add(geometry);
    return geometry;
  }

  function dispose() {
    for (const tex of textures) tex.dispose();
    textures.length = 0;
    for (const mat of materials.values()) mat.dispose();
    materials.clear();
    for (const geo of geometries.values()) geo.dispose();
    geometries.clear();
    for (const geo of extraGeometries) geo.dispose();
    extraGeometries.clear();
    matcaps.clear();
  }

  return { getMatcap, getSurface, getGeometry, trackGeometry, dispose };
}
