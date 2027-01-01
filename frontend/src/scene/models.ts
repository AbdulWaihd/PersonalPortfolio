import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MatcapTable, SceneAssetRegistry, TaggedMesh } from './materials';

const PI = Math.PI;
const { abs, cos, max, pow, sin } = Math;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export interface TypingLineMesh extends TaggedMesh {
  userData: { x: number; w: number };
}

export interface BracketMesh extends TaggedMesh {
  userData: { x: number };
}

export interface WahidRig {
  models: [Group, Group, Group, Group, Group];
  head: Group;
  elbow: Group;
  glove: Group;
  eyes: Group[];
  smiling: TaggedMesh[];
  blush: TaggedMesh[];
  upper: TaggedMesh;
  lower: TaggedMesh;
  tongue: TaggedMesh;
  lid: Group;
  segments: TypingLineMesh[];
  layers: Group[];
  steam: TaggedMesh[];
  brackets: BracketMesh[];
  slash: TaggedMesh;
  checkmark: Group;
  core: TaggedMesh;
  mouthPose: (weight: number, open: number, wide: number, round: number) => void;
}

export function buildWahidRig(assets: SceneAssetRegistry): WahidRig {
  const pearl = assets.getMatcap('f6f6ff', 'gloss');
  const black = assets.getMatcap('13141b', 'gloss');
  const nickel = assets.getMatcap('c3c7d3', 'metal');
  const indigo = assets.getMatcap('5946f6', 'gloss');
  const led = assets.getMatcap('8afff5', 'light');
  const visor = assets.getMatcap('040923', 'glass');
  const dark = '242533';
  const ink = '090b14';

  function add<T extends Object3D>(g: Object3D, obj: T, x = 0, y = 0, z = 0): T {
    g.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }

  const group = (g: Object3D, x = 0, y = 0, z = 0) => add(g, new Group(), x, y, z);

  function shape(g: Object3D, geometry: BufferGeometry, color: string | MatcapTable, x = 0, y = 0, z = 0): TaggedMesh {
    const tab = typeof color === 'string' ? assets.getMatcap(color) : color;
    const mesh = add(g, new Mesh(geometry, assets.getSurface(tab)), x, y, z) as TaggedMesh;
    mesh.tab = tab;
    return mesh;
  }

  function box(
    g: Object3D,
    c: string | MatcapTable,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    s = 3,
  ): TaggedMesh {
    const geom = r
      ? assets.getGeometry([w, h, d, r, s].join('/'), () => new RoundedBoxGeometry(w, h, d, s, r))
      : assets.getGeometry('box', () => new BoxGeometry());
    const m = shape(g, geom, c, x, y, z);
    if (!r) m.scale.set(w, h, d);
    return m;
  }

  function ball(
    g: Object3D,
    c: string | MatcapTable,
    x: number,
    y: number,
    z: number,
    a: number,
    b = a,
    d = a,
    s = 32,
  ): TaggedMesh {
    const m = shape(
      g,
      assets.getGeometry(`sphere${s}`, () => new SphereGeometry(1, s, (s * 0.625) | 0)),
      c,
      x,
      y,
      z,
    );
    m.scale.set(a, b, d);
    return m;
  }

  function cyl(
    g: Object3D,
    c: string | MatcapTable,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    axis: 'x' | 'y' | 'z' = 'y',
    top = 1,
    s = 32,
  ): TaggedMesh {
    const m = shape(
      g,
      assets.getGeometry(`c${s}/${top}`, () => new CylinderGeometry(top, 1, 1, s)),
      c,
      x,
      y,
      z,
    );
    m.scale.set(r, h, r);
    if (axis === 'x') m.rotation.z = -PI / 2;
    if (axis === 'z') m.rotation.x = PI / 2;
    return m;
  }

  function ring(
    g: Object3D,
    c: string | MatcapTable,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    axis: 'x' | 'y' | 'z' = 'z',
  ): TaggedMesh {
    const m = shape(
      g,
      assets.getGeometry(`ring${r}/${t}`, () => new TorusGeometry(r, t, 12, 52)),
      c,
      x,
      y,
      z,
    );
    if (axis === 'x') m.rotation.y = PI / 2;
    if (axis === 'y') m.rotation.x = PI / 2;
    return m;
  }

  function cable(
    g: Object3D,
    c: string | MatcapTable,
    points: readonly (readonly [number, number, number])[],
    r: number,
    steps = 36,
  ): TaggedMesh {
    const geom = assets.trackGeometry(
      new TubeGeometry(new CatmullRomCurve3(points.map(([px, py, pz]) => V(px, py, pz))), steps, r, 9),
    );
    return shape(g, geom, c);
  }

  const eyes: Group[] = [];
  const smiling: TaggedMesh[] = [];
  const blush: TaggedMesh[] = [];
  const segments: TypingLineMesh[] = [];
  const layers: Group[] = [];
  const steam: TaggedMesh[] = [];

  // Companion character
  const model = new Group();
  model.name = 'Wahid';
  const head = group(model, 0, 0.926, 0);
  head.name = 'Head';
  head.scale.setScalar(0.493);

  box(head, pearl, 0, 0, -0.06, 2.58, 2.03, 1.97, 0.86, 9);
  box(head, dark, 0, -0.02, 0.39, 2.49, 1.79, 1.28, 0.63, 7);
  box(head, nickel, 0, -0.02, 0.45, 2.46, 1.76, 1.24, 0.61, 8);
  box(head, visor, 0, -0.02, 0.54, 2.41, 1.71, 1.15, 0.56, 10);

  function buildLip(name: string): TaggedMesh {
    const geo = assets.trackGeometry(new BufferGeometry());
    const pos = new Float32Array(25 * 8 * 3);
    const indices: number[] = [];
    for (let i = 0; i < 24; i++) {
      for (let k = 0; k < 8; k++) {
        const a = i * 8 + k;
        const b = i * 8 + ((k + 1) % 8);
        indices.push(a, b, a + 8, b, b + 8, a + 8);
      }
    }
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setIndex(indices);
    const m = shape(head, geo, led);
    m.name = name;
    m.frustumCulled = false;
    return m;
  }

  const upper = buildLip('Upper_lip');
  const lower = buildLip('Lower_lip');
  const tongue = ball(head, assets.getMatcap('ff869f', 'light'), 0, -0.45, 1.124, 0.086, 0.022, 0.009, 18);

  function mouthPose(weight: number, open: number, wide: number, round: number) {
    const width = (0.18 + 0.129 * weight) * wide;
    const stretch = (0.062 + 0.072 * weight) * (1 - round * 0.88);
    const gap = open * 0.268;
    const lipPairs: readonly [TaggedMesh, 1 | -1][] = [
      [upper, 1],
      [lower, -1],
    ];
    for (const [m, side] of lipPairs) {
      const geo = m.geometry;
      const v = geo.attributes.position as Float32BufferAttribute;
      for (let i = 0; i <= 24; i++) {
        const u = (i - 12) / 12;
        const belly = pow(max(0, 1 - u * u), 0.85 - 0.36 * round);
        const y = -0.26 - stretch * belly + gap * (side > 0 ? 0.38 : -0.62) * belly;
        for (let k = 0; k < 8; k++) {
          const a = (k * PI) / 4;
          const r = (0.024 + 0.01 * weight) * (1 - 0.14 * abs(u));
          v.setXYZ(i * 8 + k, width * u, y + r * cos(a), 1.149 + 0.023 * round * belly + r * sin(a));
        }
      }
      v.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
    tongue.visible = open > 0.49;
    tongue.scale.x = width * 0.53;
    tongue.scale.y = open * 0.039;
    tongue.position.y = -0.26 - stretch - gap * 0.62 + 0.046;
  }

  for (const side of [-1, 1] as const) {
    const x = side * 0.44;
    smiling.push(
      cable(
        head,
        led,
        [
          [x - 0.169, 0.078, 1.137],
          [x - 0.117, 0.175, 1.137],
          [x, 0.228, 1.137],
          [x + 0.117, 0.175, 1.137],
          [x + 0.169, 0.078, 1.137],
        ],
        0.048,
        18,
      ),
    );
    blush.push(
      ball(head, assets.getMatcap('ff88aa', 'light'), side * 0.69, -0.149, 1.117, 0.117, 0.04, 0.016, 16),
    );
  }
  mouthPose(0, 0, 1, 0);

  for (const side of [-1, 1] as const) {
    const eye = group(head, side * 0.44, 0.035, 1.121);
    eyes.push(eye);
    box(eye, led, 0, 0, 0, 0.157, 0.45, 0.054, 0.026, 3);
    for (const j of [-1, 1]) cyl(eye, led, 0, j * 0.22, 0, 0.078, 0.05, 'z');
    for (let i = 0; i < 3; i++) {
      box(
        head,
        indigo,
        side * (0.65 + i * 0.073),
        -0.335,
        1.112 - i * 0.008,
        0.027,
        0.106,
        0.035,
        0.012,
        1,
      ).rotation.z = -0.3;
    }

    const ear = group(head, side * 1.23, -0.02, -0.07);
    cyl(ear, ink, 0, 0, 0, 0.647, 0.19, 'x');
    ring(ear, '363441', side * 0.05, 0, 0, 0.535, 0.145, 'x');
    cyl(ear, nickel, side * 0.17, 0, 0, 0.604, 0.13, 'x');
    cyl(ear, indigo, side * 0.269, 0, 0, 0.575, 0.16, 'x');
    ring(ear, indigo, side * 0.345, 0, 0, 0.5, 0.075, 'x');
    cyl(ear, indigo, side * 0.368, 0, 0, 0.495, 0.09, 'x');
    ring(ear, black, side * 0.418, 0, 0, 0.327, 0.016, 'x');
    cyl(ear, black, side * 0.424, 0, 0, 0.228, 0.034, 'x');
    for (let j = -1; j <= 1; j++) {
      box(
        ear,
        pearl,
        side * 0.445,
        0,
        j * 0.081,
        0.022,
        j ? 0.15 : 0.26,
        0.037,
        0.01,
        1,
      ).rotation.x = -0.22;
    }
    for (let j = 0; j < 6; j++) {
      cyl(
        ear,
        nickel,
        side * 0.421,
        0.394 * sin((j * PI) / 3),
        0.394 * cos((j * PI) / 3),
        0.022,
        0.02,
        'x',
        1,
        10,
      );
    }
    box(ear, black, side * 0.107, 0.695, 0, 0.21, 0.455, 0.37, 0.091);
    box(ear, nickel, side * 0.197, 0.704, 0, 0.058, 0.323, 0.24, 0.027);
    cyl(ear, dark, side * 0.23, 0.67, 0, 0.075, 0.028, 'x');
    for (let i = 0; i < 6; i++) {
      box(head, dark, side * (0.44 + 0.065 * i), 0.08, -1.05 + 0.003 * i, 0.031, 0.26, 0.03, 0.012, 1);
    }
  }

  for (const z of [-0.17, 0.035]) {
    cable(
      head,
      nickel,
      [
        [-1.34, 0.66, z],
        [-1.16, 1.08, z],
        [-0.63, 1.32, z],
        [0, 1.37, z],
        [0.63, 1.32, z],
        [1.16, 1.08, z],
        [1.34, 0.66, z],
      ],
      0.048,
    );
  }
  const bandGeom = assets.trackGeometry(new RoundedBoxGeometry(1.64, 0.235, 0.468, 5, 0.11));
  const pAttr = bandGeom.attributes.position as Float32BufferAttribute;
  for (let i = 0; i < pAttr.count; i++) {
    pAttr.setY(i, pAttr.getY(i) - pAttr.getX(i) ** 2 * 0.16);
  }
  bandGeom.computeVertexNormals();
  shape(head, bandGeom, black, 0, 1.332, -0.07);

  cable(
    head,
    indigo,
    [
      [-1.45, -0.36, 0],
      [-1.47, -0.89, 0],
      [-1.13, -1.19, -0.23],
      [-0.54, -1.05, -0.4],
      [0, -0.96, -0.26],
    ],
    0.041,
  );
  cyl(head, black, 0, -1, 0, 0.44, 0.21);
  cyl(head, nickel, 0, -1.13, 0, 0.37, 0.17);
  ring(head, indigo, 0, -1.17, 0, 0.351, 0.049, 'y');

  const cloth = 'f6f6ff';
  const cuff = 'dbdceb';
  const charcoal = '23243e';
  const sweater = group(model, 0, -0.05, 0);
  sweater.name = 'Hoodie';

  const torsoGeo = assets.trackGeometry(
    new LatheGeometry(
      [
        [0, -0.45],
        [0.36, -0.45],
        [0.44, -0.42],
        [0.485, -0.36],
        [0.492, -0.28],
        [0.467, 0.08],
        [0.43, 0.267],
        [0.38, 0.354],
        [0.31, 0.413],
        [0.22, 0.45],
        [0, 0.45],
      ].map(([r, h]) => new Vector2(r, h)),
      36,
    ),
  );
  shape(sweater, torsoGeo, cloth).scale.z = 0.8;
  cyl(sweater, cuff, 0, -0.439, 0, 0.444, 0.097).scale.z = 0.357;
  ball(sweater, cuff, 0, 0.294, -0.266, 0.49, 0.285, 0.285);
  ring(sweater, cloth, 0, 0.35, -0.06, 0.354, 0.109, 'y').scale.set(1.07, 0.93, 1);
  box(sweater, cuff, 0, -0.242, 0.375, 0.48, 0.19, 0.058, 0.028);

  for (const s of [-1, 1] as const) {
    cable(
      sweater,
      'b9b8ce',
      [
        [s * 0.11, 0.39, 0.32],
        [s * 0.12, 0.29, 0.375],
        [s * 0.112, 0.137, 0.398],
        [s * 0.145, 0.053, 0.396],
      ],
      0.014,
      9,
    );
    cyl(sweater, nickel, s * 0.145, 0.031, 0.396, 0.018, 0.061);
  }
  ball(sweater, indigo, 0.272, 0.109, 0.304, 0.079, 0.079, 0.03, 20);

  const arm = group(model, -0.423, 0.173, 0);
  arm.name = 'Left_arm';
  arm.rotation.z = -0.23;
  ball(arm, cloth, -0.035, -0.23, 0, 0.177, 0.394, 0.192);
  cyl(arm, cuff, -0.04, -0.542, 0.023, 0.141, 0.137);
  ball(arm, black, -0.04, -0.651, 0.027, 0.136, 0.142, 0.14, 20);
  ball(arm, pearl, -0.035, -0.731, 0.044, 0.149, 0.136, 0.163, 24);
  ball(arm, pearl, 0.058, -0.694, 0.153, 0.074, 0.104, 0.069, 16);

  const elbow = group(model, 0.406, 0.158, -0.017);
  elbow.name = 'Wave_arm';
  const up = group(elbow, 0.2, -0.099, 0);
  up.rotation.z = 1.078;
  ball(up, cloth, 0, 0, 0, 0.181, 0.358, 0.183);
  ball(elbow, cuff, 0.447, -0.187, 0.025, 0.177, 0.174, 0.182);

  const glove = group(elbow, 0.446, -0.18, 0.014);
  glove.name = 'Wave_hand';
  ball(glove, cloth, 0, 0.237, 0, 0.171, 0.349, 0.175);
  cyl(glove, cuff, 0, 0.499, 0, 0.145, 0.114);
  cyl(glove, black, 0, 0.593, 0, 0.108, 0.14);
  box(glove, pearl, 0, 0.726, 0, 0.358, 0.306, 0.209, 0.092, 4);
  for (let j = 0; j < 4; j++) {
    const h = [0.197, 0.244, 0.223, 0.167][j];
    const f = group(glove, (j - 1.5) * 0.094, 0.81, 0);
    f.rotation.z = (1.5 - j) * 0.141;
    box(f, pearl, 0, h / 2, 0, 0.088, h + 0.063, 0.112, 0.043, 3);
  }
  ball(glove, pearl, -0.202, 0.768, 0.056, 0.06, 0.137, 0.072, 20).rotation.z = 0.72;
  ball(glove, indigo, 0, 0.732, 0.099, 0.072, 0.072, 0.023, 20);

  for (const s of [-1, 1] as const) {
    const leg = group(model, s * 0.222, -0.478, 0);
    leg.name = s < 0 ? 'Left_leg' : 'Right_leg';
    leg.rotation.z = s * 0.079;
    leg.rotation.x = s * 0.137;
    ball(leg, charcoal, 0, -0.158, 0, 0.204, 0.32, 0.211);
    box(leg, charcoal, 0, -0.429, 0, 0.349, 0.634, 0.366, 0.157, 4);
    cyl(leg, ink, 0, -0.69, 0, 0.163, 0.143);
    const shoe = group(leg, 0, -0.846, 0.069);
    shoe.rotation.y = s * 0.17;
    box(shoe, indigo, 0, 0.003, 0.031, 0.43, 0.324, 0.67, 0.146, 4);
    box(shoe, pearl, 0, -0.109, 0.04, 0.45, 0.162, 0.707, 0.076, 3);
    box(shoe, dark, 0, -0.18, 0.04, 0.438, 0.051, 0.678, 0.024, 2);
    box(shoe, pearl, 0, -0.032, 0.275, 0.418, 0.139, 0.266, 0.068, 3);
    for (let i = 0; i < 3; i++) {
      box(shoe, cloth, 0, 0.15 - 0.024 * i, 0.066 + 0.061 * i, 0.259, 0.029, 0.036, 0.014, 1);
    }
    for (const j of [-1, 1] as const) {
      box(shoe, cloth, j * 0.213, 0.02, -0.048, 0.021, 0.051, 0.198, 0.009, 1).rotation.x = 0.33;
    }
  }

  // Prop 1: Code tile
  const codeGroup = new Group();
  codeGroup.name = 'Code';
  box(codeGroup, indigo, 0, 0, 0, 0.627, 0.627, 0.515, 0.115, 5);
  for (const s of [-1, 1] as const) {
    for (const d of [-1, 1] as const) {
      box(codeGroup, pearl, s * 0.151, d * 0.046, 0.266, 0.145, 0.038, 0.028, 0.013, 2).rotation.z =
        s * d * -0.73;
    }
  }
  const brackets = codeGroup.children.slice(1) as BracketMesh[];
  for (const b of brackets) b.userData = { x: b.position.x };
  const checkmark = group(codeGroup, 0, 0, 0.292);
  checkmark.visible = false;
  cable(
    checkmark,
    led,
    [
      [-0.149, 0.004, 0],
      [-0.044, -0.106, 0],
      [0.165, 0.117, 0],
    ],
    0.03,
    14,
  );
  const slash = box(codeGroup, pearl, 0, 0, 0.269, 0.036, 0.277, 0.029, 0.014, 2);
  slash.rotation.z = -0.308;

  // Prop 2: Database stack
  const dbGroup = new Group();
  dbGroup.name = 'Database';
  const core = cyl(dbGroup, dark, 0, 0, 0, 0.203, 0.461);
  for (let j = -1; j <= 1; j++) {
    const level = group(dbGroup);
    layers.push(level);
    cyl(level, '32c4b6', 0, j * 0.168, 0, 0.248, 0.104);
    ring(level, '42d8c6', 0, j * 0.168 + 0.036, 0, 0.219, 0.031, 'y');
    ring(level, '22968c', 0, j * 0.168 - 0.041, 0, 0.224, 0.024, 'y');
    for (let i = 0; i < 2; i++) {
      ball(level, pearl, -0.094 + i * 0.06, j * 0.168, 0.243, 0.016, 0.016, 0.016, 10);
    }
  }

  // Prop 3: Coffee mug
  const coffeeGroup = new Group();
  coffeeGroup.name = 'Coffee';
  for (let i = 0; i < 3; i++) {
    const puff = cable(
      coffeeGroup,
      assets.getMatcap('b3abda', 'light'),
      [
        [0, 0, 0],
        [-0.033, 0.099, 0],
        [0.018, 0.211, 0],
        [-0.01, 0.324, 0],
      ],
      0.012,
      14,
    );
    puff.visible = false;
    steam.push(puff);
  }
  cyl(coffeeGroup, pearl, 0, 0.016, 0, 0.185, 0.413, 'y', 1.13);
  ring(coffeeGroup, pearl, 0, 0.22, 0, 0.204, 0.018, 'y');
  cyl(coffeeGroup, '613420', 0, 0.224, 0, 0.193, 0.012);
  ring(coffeeGroup, pearl, 0.212, 0.047, 0, 0.122, 0.033);
  for (let i = 0; i < 3; i++) {
    box(coffeeGroup, indigo, (i - 1) * 0.05, 0.032, 0.197, 0.024, 0.117, 0.025, 0.01, 1).rotation.z =
      -0.228;
  }

  // Prop 4: Laptop
  const laptopGroup = new Group();
  laptopGroup.name = 'Laptop';
  box(laptopGroup, nickel, 0, 0, 0, 1.06, 0.055, 0.71, 0.026);
  box(laptopGroup, black, 0, 0.031, -0.097, 0.946, 0.012, 0.421);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 10; i++) {
      box(laptopGroup, '535467', -0.412 + i * 0.091, 0.044, -0.25 + j * 0.099, 0.079, 0.009, 0.075);
    }
  }
  box(laptopGroup, 'a6a8bb', 0, 0.03, 0.229, 0.333, 0.01, 0.165);
  const lid = group(laptopGroup, 0, 0.004, -0.343);
  lid.name = 'Lid';
  lid.rotation.x = -0.216;
  box(lid, nickel, 0, 0.368, 0, 1.062, 0.735, 0.06, 0.03);
  box(lid, ink, 0, 0.367, 0.03, 1.03, 0.711, 0.026, 0.012);
  box(lid, '202235', 0, 0.373, 0.045, 0.977, 0.614, 0.01);
  for (let i = 0; i < 3; i++) {
    ball(lid, [indigo, led, 'ffb783'][i], -0.42 + i * 0.053, 0.605, 0.055, 0.016, 0.016, 0.012, 10);
  }
  for (let j = 0; j < 6; j++) {
    const w = [0.58, 0.27, 0.417, 0.376, 0.241, 0.168][j];
    const line = box(
      lid,
      [indigo, led, pearl][j % 3],
      -0.432 + w / 2 + (j % 3) * 0.041,
      0.51 - 0.067 * j,
      0.055,
      w,
      0.027,
      0.009,
    ) as TypingLineMesh;
    line.userData = { x: line.position.x, w };
    segments.push(line);
  }

  return {
    models: [model, codeGroup, dbGroup, coffeeGroup, laptopGroup],
    head,
    elbow,
    glove,
    eyes,
    smiling,
    blush,
    upper,
    lower,
    tongue,
    lid,
    segments,
    layers,
    steam,
    brackets,
    slash,
    checkmark,
    core,
    mouthPose,
  };
}
