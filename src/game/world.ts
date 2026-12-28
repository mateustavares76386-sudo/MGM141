import * as THREE from 'three';
import { VoxelTextureLibrary } from './textures';

export interface StaticObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface TorchLightNode {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

export interface VoxelWorld {
  group: THREE.Group;
  playableRadius: number;
  obstacles: StaticObstacle[];
  torches: TorchLightNode[];
  clouds: THREE.Group;
  sunMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  campfireEmbers: THREE.InstancedMesh;
  emberSeeds: Float32Array;
  groundHeightAt: (x: number, z: number) => number;
  setWinterTheme: (enabled: boolean) => void;
  updateAtmosphere: (time: number, dt: number, nightFactor: number) => void;
  dispose: () => void;
}

function seededRand(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Flat playable village clearing out to radius ~17.5,
 * ringed by terraced natural Minecraft voxel hills extending to ±38.
 */
export function computeTerrainStepHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist < 17.5) return 0;
  const ridge =
    Math.sin(x * 0.14) * Math.cos(z * 0.14) * 1.4 +
    Math.sin((x + z) * 0.085) * 1.2 +
    (seededRand(Math.round(x * 0.5), Math.round(z * 0.5)) - 0.5) * 0.6;
  const slope = Math.max(0, (dist - 17.5) * 0.24);
  return Math.max(0, Math.min(7, Math.floor(slope + Math.max(0, ridge * (slope * 0.35 + 0.4)))));
}

export function buildVoxelWorld(
  textures: VoxelTextureLibrary,
  isSoftwareGl: boolean,
): VoxelWorld {
  const group = new THREE.Group();
  const obstacles: StaticObstacle[] = [];
  const torches: TorchLightNode[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const playableRadius = 16.5;

  // Extended distant ground skirt so there is never an abrupt floating edge
  const skirtGeo = new THREE.PlaneGeometry(180, 180);
  skirtGeo.rotateX(-Math.PI / 2);
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x45742c,
    roughness: 0.96,
    metalness: 0.0,
  });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = -0.15;
  skirt.receiveShadow = true;
  group.add(skirt);
  disposables.push(skirtGeo, skirtMat);

  // Materials for terrain voxels
  const grassTopMat = new THREE.MeshStandardMaterial({ map: textures.grassTop, roughness: 0.94 });
  const grassSideMat = new THREE.MeshStandardMaterial({ map: textures.grassSide, roughness: 0.94 });
  const dirtMat = new THREE.MeshStandardMaterial({ map: textures.dirt, roughness: 0.96 });
  const pathMat = new THREE.MeshStandardMaterial({ map: textures.pathTop, roughness: 0.92 });
  const sandMat = new THREE.MeshStandardMaterial({ map: textures.sand, roughness: 0.94 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stone, roughness: 0.88, metalness: 0.05 });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: textures.cobble, roughness: 0.9, metalness: 0.04 });
  const oakSideMat = new THREE.MeshStandardMaterial({ map: textures.oakLogSide, roughness: 0.9 });
  const oakTopMat = new THREE.MeshStandardMaterial({ map: textures.oakLogTop, roughness: 0.9 });
  const plankMat = new THREE.MeshStandardMaterial({ map: textures.oakPlanks, roughness: 0.86 });
  const leavesMat = new THREE.MeshStandardMaterial({ map: textures.oakLeaves, roughness: 0.9 });
  const diamondMat = new THREE.MeshStandardMaterial({
    map: textures.diamondOre,
    roughness: 0.55,
    metalness: 0.35,
  });

  const grassBoxMats = [grassSideMat, grassSideMat, grassTopMat, dirtMat, grassSideMat, grassSideMat];
  const logBoxMats = [oakSideMat, oakSideMat, oakTopMat, oakTopMat, oakSideMat, oakSideMat];
  disposables.push(
    grassTopMat,
    grassSideMat,
    dirtMat,
    pathMat,
    sandMat,
    stoneMat,
    cobbleMat,
    oakSideMat,
    oakTopMat,
    plankMat,
    leavesMat,
    diamondMat,
  );

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(unitBox);

  // Small shimmering pond centered around (11, 5)
  const isPondTile = (gx: number, gz: number) => {
    const dx = (gx - 11.2) / 3.2;
    const dz = (gz - 5.2) / 2.6;
    return dx * dx + dz * dz < 1.0;
  };
  const isPondBank = (gx: number, gz: number) => {
    const dx = (gx - 11.2) / 4.2;
    const dz = (gz - 5.2) / 3.5;
    return !isPondTile(gx, gz) && dx * dx + dz * dz < 1.0;
  };
  const isPathTile = (gx: number, gz: number) => {
    const dist = Math.hypot(gx, gz);
    if (dist < 3.4) return true;
    // Cross-roads village paths
    if (Math.abs(gx) <= 1 && gz >= -14 && gz <= 14) return seededRand(gx, gz) > 0.14;
    if (Math.abs(gz) <= 1 && gx >= -14 && gx <= 8) return seededRand(gx + 5, gz) > 0.14;
    return false;
  };

  // Collect instance transforms
  const grassPositions: Array<{ x: number; y: number; z: number; tint: number }> = [];
  const pathPositions: Array<{ x: number; y: number; z: number }> = [];
  const sandPositions: Array<{ x: number; y: number; z: number }> = [];
  const stonePositions: Array<{ x: number; y: number; z: number }> = [];
  const diamondPositions: Array<{ x: number; y: number; z: number }> = [];

  const gridHalf = 34;
  for (let gx = -gridHalf; gx <= gridHalf; gx++) {
    for (let gz = -gridHalf; gz <= gridHalf; gz++) {
      const dist = Math.hypot(gx, gz);
      if (dist > 36) continue;

      if (isPondTile(gx, gz)) {
        // Sunken sand bed beneath water
        sandPositions.push({ x: gx, y: -0.95, z: gz });
        continue;
      }

      const h = computeTerrainStepHeight(gx, gz);

      if (h === 0) {
        if (isPondBank(gx, gz)) {
          sandPositions.push({ x: gx, y: -0.5, z: gz });
        } else if (isPathTile(gx, gz)) {
          pathPositions.push({ x: gx, y: -0.5, z: gz });
        } else {
          const r = seededRand(gx * 1.7, gz * 2.3);
          const tint = r < 0.33 ? 0xf2f7ee : r < 0.66 ? 0xffffff : 0xe5f0de;
          grassPositions.push({ x: gx, y: -0.5, z: gz, tint });
        }
      } else {
        // Only fill visible surface & cliff walls up to h
        const nMin = Math.min(
          computeTerrainStepHeight(gx + 1, gz),
          computeTerrainStepHeight(gx - 1, gz),
          computeTerrainStepHeight(gx, gz + 1),
          computeTerrainStepHeight(gx, gz - 1),
        );
        const startY = Math.max(0, nMin);
        for (let y = startY; y <= h; y++) {
          if (y === h && h < 5) {
            const r = seededRand(gx * 3.1, gz * 1.9);
            const tint = r < 0.5 ? 0xf4f8f0 : 0xe4eedd;
            grassPositions.push({ x: gx, y: y - 0.5, z: gz, tint });
          } else if (h >= 4 && y === h - 1 && seededRand(gx * 7, gz * 13) > 0.94) {
            diamondPositions.push({ x: gx, y: y - 0.5, z: gz });
          } else {
            stonePositions.push({ x: gx, y: y - 0.5, z: gz });
          }
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  const buildInstanced = (
    list: Array<{ x: number; y: number; z: number; tint?: number }>,
    mat: THREE.Material | THREE.Material[],
    castShadow: boolean,
    receiveShadow: boolean,
  ) => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(unitBox, mat, list.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (p.tint !== undefined) {
        tmpColor.setHex(p.tint);
        mesh.setColorAt(i, tmpColor);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };

  buildInstanced(grassPositions, grassBoxMats, false, true);
  buildInstanced(pathPositions, pathMat, false, true);
  buildInstanced(sandPositions, sandMat, false, true);
  buildInstanced(stonePositions, stoneMat, !isSoftwareGl, true);
  buildInstanced(diamondPositions, diamondMat, false, true);

  // Shimmering Water Pond (offset below 0 so no Z-fighting)
  const waterGeo = new THREE.PlaneGeometry(7.2, 5.8);
  waterGeo.rotateX(-Math.PI / 2);
  textures.water.repeat.set(4, 3);
  textures.frozenWater.repeat.set(4, 3);
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.84,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(11.2, -0.18, 5.2);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Lilypads on pond
  const lilyGroup = new THREE.Group();
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x3b8c2c, roughness: 0.8 });
  const lilyGeo = new THREE.BoxGeometry(0.55, 0.04, 0.55);
  disposables.push(lilyMat, lilyGeo);
  [
    [10.2, 4.7],
    [12.3, 5.6],
    [11.4, 6.2],
  ].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(lilyGeo, lilyMat);
    pad.position.set(lx, -0.14, lz);
    pad.rotation.y = seededRand(lx, lz) * Math.PI;
    lilyGroup.add(pad);
  });
  group.add(lilyGroup);

  // Helper to place a torch with warm glow
  const torchStickGeo = new THREE.BoxGeometry(0.14, 0.62, 0.14);
  const torchFlameGeo = new THREE.BoxGeometry(0.18, 0.2, 0.18);
  const torchStickMat = new THREE.MeshStandardMaterial({ color: 0x6f4a27, roughness: 0.9 });
  const torchFlameMat = new THREE.MeshBasicMaterial({ color: 0xffc64b });
  disposables.push(torchStickGeo, torchFlameGeo, torchStickMat, torchFlameMat);

  const addTorch = (x: number, y: number, z: number, withLight: boolean, baseIntensity = 7) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, y, z);
    const stick = new THREE.Mesh(torchStickGeo, torchStickMat);
    stick.position.y = 0.31;
    tGroup.add(stick);
    const flame = new THREE.Mesh(torchFlameGeo, torchFlameMat);
    flame.position.y = 0.68;
    tGroup.add(flame);
    group.add(tGroup);

    if (withLight) {
      const light = new THREE.PointLight(0xff9f38, baseIntensity, 16, 1.8);
      light.position.set(x, y + 0.95, z);
      group.add(light);
      torches.push({ light, flame, baseIntensity, phase: Math.random() * Math.PI * 2 });
    }
  };

  // --- Landmark 1: Village Watch-Post (Composite multi-part structure at north-west (-9, -9)) ---
  const tower = new THREE.Group();
  tower.position.set(-9, 0, -9);
  const addPart = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material | THREE.Material[],
    shadow = true,
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Cobble foundation base
  addPart(tower, 3.2, 1.0, 3.2, 0, 0.5, 0, cobbleMat);
  // 4 oak log corner pillars
  for (const px of [-1.2, 1.2]) {
    for (const pz of [-1.2, 1.2]) {
      addPart(tower, 0.55, 4.2, 0.55, px, 3.1, pz, logBoxMats);
    }
  }
  // Upper wooden deck
  addPart(tower, 3.6, 0.45, 3.6, 0, 3.6, 0, plankMat);
  // Battlement parapet blocks
  for (const s of [-1.55, 1.55]) {
    addPart(tower, 3.4, 0.55, 0.32, 0, 4.1, s, cobbleMat);
    addPart(tower, 0.32, 0.55, 3.4, s, 4.1, 0, cobbleMat);
  }
  // Stepped pyramidal roof
  addPart(tower, 4.2, 0.45, 4.2, 0, 5.4, 0, plankMat);
  addPart(tower, 2.8, 0.45, 2.8, 0, 5.85, 0, plankMat);
  addPart(tower, 1.4, 0.45, 1.4, 0, 6.3, 0, plankMat);
  // Warm banner flag on watchtower
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x1e8c93, roughness: 0.75 });
  disposables.push(bannerMat);
  addPart(tower, 0.8, 1.5, 0.1, 0, 2.75, 1.65, bannerMat);
  group.add(tower);
  obstacles.push({ x: -9, z: -9, radius: 2.15 });
  addTorch(-7.3, 4.35, -7.3, true, 9);
  addTorch(-10.7, 4.35, -7.3, false);

  // --- Landmark 2: Campfire & Crafting Station near (-2.4, -3.2) ---
  const camp = new THREE.Group();
  camp.position.set(-2.5, 0, -3.5);
  // Ring of stone pebbles + crossed logs
  addPart(camp, 1.1, 0.22, 0.28, 0, 0.11, 0, logBoxMats);
  const log2 = addPart(camp, 0.28, 0.22, 1.1, 0, 0.14, 0, logBoxMats);
  log2.rotation.y = 0.2;
  const coalMat = new THREE.MeshStandardMaterial({
    color: 0x2b1d18,
    emissive: 0xff4b12,
    emissiveIntensity: 1.4,
    roughness: 0.9,
  });
  disposables.push(coalMat);
  addPart(camp, 0.65, 0.12, 0.65, 0, 0.08, 0, coalMat, false);
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xffa730 });
  disposables.push(fireCoreMat);
  const campFlame = addPart(camp, 0.36, 0.48, 0.36, 0, 0.36, 0, fireCoreMat, false);
  campFlame.rotation.y = Math.PI * 0.25;
  group.add(camp);
  const campLight = new THREE.PointLight(0xff8e2b, 10, 18, 1.6);
  campLight.position.set(-2.5, 1.0, -3.5);
  group.add(campLight);
  torches.push({ light: campLight, flame: campFlame, baseIntensity: 10, phase: 0.4 });
  obstacles.push({ x: -2.5, z: -3.5, radius: 0.72 });

  // Crafting table right beside the watch-camp
  const craftSideMat = new THREE.MeshStandardMaterial({ map: textures.craftingSide, roughness: 0.85 });
  const craftTopMat = new THREE.MeshStandardMaterial({ map: textures.craftingTop, roughness: 0.85 });
  disposables.push(craftSideMat, craftTopMat);
  const craftTable = new THREE.Mesh(unitBox, [
    craftSideMat,
    craftSideMat,
    craftTopMat,
    plankMat,
    craftSideMat,
    craftSideMat,
  ]);
  craftTable.position.set(-4.0, 0.5, -3.6);
  craftTable.castShadow = true;
  craftTable.receiveShadow = true;
  group.add(craftTable);
  obstacles.push({ x: -4.0, z: -3.6, radius: 0.72 });

  // Corner perimeter lanterns / torch posts framing the clearing
  const postPositions: Array<[number, number, boolean]> = [
    [5.5, -5.5, true],
    [-6.5, 5.5, false],
    [6.5, 5.5, false],
    [0, -10.5, false],
  ];
  postPositions.forEach(([px, pz, lit]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.4, 0.32), plankMat);
    disposables.push(post.geometry);
    post.position.set(px, 0.7, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
    addTorch(px, 1.4, pz, lit, 8);
    obstacles.push({ x: px, z: pz, radius: 0.38 });
  });

  // Campfire rising embers (InstancedMesh)
  const emberCount = 14;
  const emberGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffd056 });
  disposables.push(emberGeo, emberMat);
  const campfireEmbers = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
  campfireEmbers.frustumCulled = false;
  const emberSeeds = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberSeeds[i * 3] = Math.random(); // phase
    emberSeeds[i * 3 + 1] = (Math.random() - 0.5) * 0.55; // offset x
    emberSeeds[i * 3 + 2] = (Math.random() - 0.5) * 0.55; // offset z
  }
  group.add(campfireEmbers);

  // --- Landmark 3: Small Cobble Stone Well at (8, -8) ---
  const well = new THREE.Group();
  well.position.set(8, 0, -8);
  addPart(well, 2.2, 0.85, 0.4, 0, 0.425, 0.9, cobbleMat);
  addPart(well, 2.2, 0.85, 0.4, 0, 0.425, -0.9, cobbleMat);
  addPart(well, 0.4, 0.85, 1.4, 0.9, 0.425, 0, cobbleMat);
  addPart(well, 0.4, 0.85, 1.4, -0.9, 0.425, 0, cobbleMat);
  addPart(well, 1.4, 0.1, 1.4, 0, 0.55, 0, waterMat, false);
  addPart(well, 0.28, 2.2, 0.28, -0.85, 1.6, -0.85, plankMat);
  addPart(well, 0.28, 2.2, 0.28, 0.85, 1.6, -0.85, plankMat);
  addPart(well, 0.28, 2.2, 0.28, -0.85, 1.6, 0.85, plankMat);
  addPart(well, 0.28, 2.2, 0.28, 0.85, 1.6, 0.85, plankMat);
  addPart(well, 2.6, 0.35, 2.6, 0, 2.75, 0, plankMat);
  addPart(well, 1.6, 0.35, 1.6, 0, 3.1, 0, cobbleMat);
  group.add(well);
  obstacles.push({ x: 8, z: -8, radius: 1.45 });

  // --- Voxel Oak Trees (Instanced trunks & canopies for huge FPS!) ---
  const trunkTransforms: Array<{ x: number; y: number; z: number }> = [];
  const leafTransforms: Array<{ x: number; y: number; z: number; tint: number }> = [];

  const treeCoords: Array<[number, number, number]> = [
    [-14, -12, 4],
    [-16, -2, 5],
    [-15, 7, 4],
    [-10, 14, 5],
    [-2, 16, 4],
    [9, 14, 5],
    [16, 9, 4],
    [16, -3, 5],
    [14, -13, 4],
    [3, -16, 5],
    [-5, -16, 4],
    // Outer hill forest
    [-23, -15, 5],
    [-25, 4, 4],
    [-21, 17, 5],
    [-8, 24, 5],
    [12, 23, 4],
    [24, 15, 5],
    [25, -8, 5],
    [19, -22, 4],
    [-12, -24, 5],
    [0, -25, 4],
    [-27, -7, 4],
    [26, 4, 5],
  ];

  const leafTints = [0xffffff, 0xe2f3d8, 0xd4ebca, 0xf2fae8, 0xc7e2bc];

  treeCoords.forEach(([tx, tz, height], idx) => {
    const baseH = computeTerrainStepHeight(tx, tz);
    for (let y = 0; y < height; y++) {
      trunkTransforms.push({ x: tx, y: baseH + y + 0.5, z: tz });
    }
    const topY = baseH + height;
    // Two wide canopy layers + top cap
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy <= 0 ? 2 : dy === 1 ? 1 : 0;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (dy === -1 && dx === 0 && dz === 0) continue;
          const tint = leafTints[Math.floor(seededRand(tx + dx + idx, tz + dz + dy) * leafTints.length)];
          leafTransforms.push({ x: tx + dx, y: topY + dy + 0.5, z: tz + dz, tint });
        }
      }
    }
    // Only add collider for trees inside or near the playable ring
    if (Math.hypot(tx, tz) < playableRadius + 2) {
      obstacles.push({ x: tx, z: tz, radius: 0.72 });
    }
  });

  buildInstanced(trunkTransforms, logBoxMats, true, true);
  buildInstanced(leafTransforms, leavesMat, !isSoftwareGl, true);

  // --- Low Wooden Fence Segments along select edges for cozy Minecraft village feel ---
  const fenceGeo = new THREE.BoxGeometry(0.24, 0.95, 0.24);
  const railGeo = new THREE.BoxGeometry(1.0, 0.14, 0.12);
  disposables.push(fenceGeo, railGeo);
  const addFenceRun = (x1: number, z1: number, count: number, dx: number, dz: number) => {
    for (let i = 0; i < count; i++) {
      const fx = x1 + dx * i;
      const fz = z1 + dz * i;
      const post = new THREE.Mesh(fenceGeo, plankMat);
      post.position.set(fx, 0.475, fz);
      post.castShadow = true;
      group.add(post);
      if (i < count - 1) {
        const railTop = new THREE.Mesh(railGeo, plankMat);
        const railBot = new THREE.Mesh(railGeo, plankMat);
        railTop.position.set(fx + dx * 0.5, 0.72, fz + dz * 0.5);
        railBot.position.set(fx + dx * 0.5, 0.36, fz + dz * 0.5);
        if (dz !== 0) {
          railTop.rotation.y = Math.PI / 2;
          railBot.rotation.y = Math.PI / 2;
        }
        group.add(railTop, railBot);
      }
    }
  };
  addFenceRun(-12, -13, 5, 1, 0);
  addFenceRun(5, -13, 5, 1, 0);

  // --- Wildflowers (Poppies & Dandelions) & Tall Grass Tufts ---
  const flowersGroup = new THREE.Group();
  const stemGeo = new THREE.BoxGeometry(0.08, 0.34, 0.08);
  const petalGeo = new THREE.BoxGeometry(0.22, 0.14, 0.22);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x357d25, roughness: 0.9 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe6392e, roughness: 0.65 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf7cf2d, roughness: 0.65 });
  disposables.push(stemGeo, petalGeo, stemMat, redMat, yellowMat);

  for (let i = 0; i < 36; i++) {
    const angle = seededRand(i, 11) * Math.PI * 2;
    const rad = 4.2 + seededRand(i, 29) * 12.2;
    const fx = Math.cos(angle) * rad;
    const fz = Math.sin(angle) * rad;
    if (isPondTile(fx, fz) || isPondBank(fx, fz) || isPathTile(Math.round(fx), Math.round(fz))) continue;
    if (obstacles.some((o) => Math.hypot(o.x - fx, o.z - fz) < o.radius + 0.6)) continue;

    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(fx, 0.17, fz);
    flowersGroup.add(stem);

    const petal = new THREE.Mesh(petalGeo, i % 2 === 0 ? redMat : yellowMat);
    petal.position.set(fx, 0.36, fz);
    petal.rotation.y = seededRand(fx, fz) * Math.PI;
    flowersGroup.add(petal);
  }
  group.add(flowersGroup);

  // --- Winter Snow Caps, Drifts & Falling Snowflakes (toggled for Evento Natalino) ---
  const snowCapsGroup = new THREE.Group();
  snowCapsGroup.visible = false;
  const snowCapMat = new THREE.MeshStandardMaterial({
    map: textures.snowTop,
    roughness: 0.88,
    metalness: 0.02,
  });
  disposables.push(snowCapMat);

  const addSnowCap = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    disposables.push(g);
    const m = new THREE.Mesh(g, snowCapMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    snowCapsGroup.add(m);
  };

  // Watchtower pyramidal roof snow caps (centered at (-9, 0, -9))
  addSnowCap(4.22, 0.1, 4.22, -9, 5.675, -9);
  addSnowCap(2.82, 0.1, 2.82, -9, 6.125, -9);
  addSnowCap(1.42, 0.12, 1.42, -9, 6.585, -9);

  // Cobble well roof snow caps (centered at (8, 0, -8))
  addSnowCap(2.62, 0.1, 2.62, 8, 2.975, -8);
  addSnowCap(1.62, 0.12, 1.62, 8, 3.335, -8);

  // Fence post snow caps
  const fenceSnowGeo = new THREE.BoxGeometry(0.26, 0.08, 0.26);
  disposables.push(fenceSnowGeo);
  for (const startX of [-12, 5]) {
    for (let i = 0; i < 5; i++) {
      const cap = new THREE.Mesh(fenceSnowGeo, snowCapMat);
      cap.position.set(startX + i, 0.99, -13);
      snowCapsGroup.add(cap);
    }
  }

  // Scattered 3D snowdrift layers along outer clearing
  for (let i = 0; i < 24; i++) {
    const angle = seededRand(i, 41) * Math.PI * 2;
    const rad = 5.8 + seededRand(i, 53) * 10.2;
    const sx = Math.round(Math.cos(angle) * rad);
    const sz = Math.round(Math.sin(angle) * rad);
    if (isPondTile(sx, sz) || isPondBank(sx, sz) || isPathTile(sx, sz)) continue;
    if (Math.hypot(sx + 2.5, sz + 3.5) < 3.6) continue; // keep campfire warm & clear
    if (obstacles.some((o) => Math.hypot(o.x - sx, o.z - sz) < o.radius + 0.85)) continue;
    const size = 1 + (i % 2);
    addSnowCap(size, 0.09, size, sx, 0.045, sz);
  }
  group.add(snowCapsGroup);

  const snowFlakeCount = isSoftwareGl ? 140 : 280;
  const snowFlakeGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const snowFlakeMat = new THREE.MeshBasicMaterial({
    color: 0xf4f9ff,
    transparent: true,
    opacity: 0.92,
  });
  disposables.push(snowFlakeGeo, snowFlakeMat);
  const snowFlakes = new THREE.InstancedMesh(snowFlakeGeo, snowFlakeMat, snowFlakeCount);
  snowFlakes.frustumCulled = false;
  snowFlakes.visible = false;
  const snowSeeds = new Float32Array(snowFlakeCount * 5);
  for (let i = 0; i < snowFlakeCount; i++) {
    snowSeeds[i * 5] = (seededRand(i, 71) - 0.5) * 52; // base x
    snowSeeds[i * 5 + 1] = (seededRand(i, 73) - 0.5) * 52; // base z
    snowSeeds[i * 5 + 2] = seededRand(i, 79); // vertical phase
    snowSeeds[i * 5 + 3] = 2.2 + seededRand(i, 83) * 1.9; // fall speed
    snowSeeds[i * 5 + 4] = 0.7 + seededRand(i, 89) * 0.85; // scale
  }
  group.add(snowFlakes);

  let isWinter = false;

  // --- Iconic Blocky Minecraft Clouds ---
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(cloudMat);
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    const w = 5 + Math.floor(seededRand(i, 1) * 7);
    const d = 3 + Math.floor(seededRand(i, 2) * 5);
    const bGeo = new THREE.BoxGeometry(w, 0.9, d);
    disposables.push(bGeo);
    const main = new THREE.Mesh(bGeo, cloudMat);
    cg.add(main);
    if (i % 2 === 0) {
      const subGeo = new THREE.BoxGeometry(w * 0.55, 0.9, d * 0.6);
      disposables.push(subGeo);
      const sub = new THREE.Mesh(subGeo, cloudMat);
      sub.position.set(w * 0.3, 0, d * 0.25);
      cg.add(sub);
    }
    cg.position.set(
      (seededRand(i, 3) - 0.5) * 95,
      20 + (i % 3) * 1.4,
      (seededRand(i, 4) - 0.5) * 85,
    );
    clouds.add(cg);
  }
  group.add(clouds);

  // --- Square Sun & Moon ---
  const sunGeo = new THREE.BoxGeometry(7, 7, 0.5);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, fog: false });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  group.add(sunMesh);

  const moonGeo = new THREE.BoxGeometry(5.5, 5.5, 0.5);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xdbe8ff, fog: false });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  group.add(moonMesh);
  disposables.push(sunGeo, sunMat, moonGeo, moonMat);

  return {
    group,
    playableRadius,
    obstacles,
    torches,
    clouds,
    sunMesh,
    moonMesh,
    waterMesh,
    campfireEmbers,
    emberSeeds,
    groundHeightAt: () => 0,
    setWinterTheme(enabled: boolean) {
      if (isWinter === enabled) return;
      isWinter = enabled;
      grassTopMat.map = enabled ? textures.snowTop : textures.grassTop;
      grassTopMat.needsUpdate = true;
      grassSideMat.map = enabled ? textures.snowGrassSide : textures.grassSide;
      grassSideMat.needsUpdate = true;
      pathMat.map = enabled ? textures.snowPath : textures.pathTop;
      pathMat.needsUpdate = true;
      leavesMat.map = enabled ? textures.snowLeaves : textures.oakLeaves;
      leavesMat.needsUpdate = true;
      waterMat.map = enabled ? textures.frozenWater : textures.water;
      waterMat.roughness = enabled ? 0.1 : 0.16;
      waterMat.metalness = enabled ? 0.15 : 0.22;
      waterMat.opacity = enabled ? 0.94 : 0.84;
      waterMat.needsUpdate = true;
      sandMat.color.setHex(enabled ? 0xdbe7f2 : 0xffffff);
      skirtMat.color.setHex(enabled ? 0xdbe6f2 : 0x45742c);
      flowersGroup.visible = !enabled;
      lilyGroup.visible = !enabled;
      snowCapsGroup.visible = enabled;
      snowFlakes.visible = enabled;
    },
    updateAtmosphere(time: number, dt: number, nightFactor: number) {
      // Drift clouds slowly
      clouds.children.forEach((c) => {
        c.position.x += dt * 0.65;
        if (c.position.x > 52) c.position.x = -52;
      });
      cloudMat.color.setRGB(
        THREE.MathUtils.lerp(1.0, isWinter ? 0.56 : 0.36, nightFactor),
        THREE.MathUtils.lerp(0.99, isWinter ? 0.63 : 0.41, nightFactor),
        THREE.MathUtils.lerp(0.97, isWinter ? 0.76 : 0.54, nightFactor),
      );

      // Gentle water texture scroll (frozen still during winter)
      if (!isWinter) {
        textures.water.offset.x = (time * 0.06) % 1;
        textures.water.offset.y = Math.sin(time * 0.4) * 0.04;
      }

      // Falling winter snowflakes
      if (isWinter) {
        for (let i = 0; i < snowFlakeCount; i++) {
          const bx = snowSeeds[i * 5];
          const bz = snowSeeds[i * 5 + 1];
          const phase = snowSeeds[i * 5 + 2];
          const spd = snowSeeds[i * 5 + 3];
          const sc = snowSeeds[i * 5 + 4];
          const fallH = 19.5;
          const y = fallH - ((time * spd + phase * fallH) % fallH);
          const x = bx + Math.sin(time * 0.9 + phase * 12) * 0.9;
          const z = bz + Math.cos(time * 0.75 + phase * 9) * 0.7;
          dummy.position.set(x, y, z);
          dummy.scale.setScalar(sc);
          dummy.rotation.set(time * 1.4 + i, time * 1.1, 0);
          dummy.updateMatrix();
          snowFlakes.setMatrixAt(i, dummy.matrix);
        }
        snowFlakes.instanceMatrix.needsUpdate = true;
      }

      // Flickering torches & campfire boost at dusk/night
      const nightBoost = 0.55 + nightFactor * 1.45;
      for (let i = 0; i < torches.length; i++) {
        const t = torches[i];
        const flicker = 1 + Math.sin(time * 9.5 + t.phase) * 0.1 + Math.cos(time * 15.2 + t.phase * 2) * 0.07;
        t.light.intensity = t.baseIntensity * nightBoost * flicker;
        const s = 0.92 + Math.sin(time * 11 + t.phase) * 0.12;
        t.flame.scale.set(s, 0.9 + Math.cos(time * 13 + t.phase) * 0.18, s);
      }

      // Rising campfire voxel embers
      for (let i = 0; i < emberCount; i++) {
        const p = (time * 0.55 + emberSeeds[i * 3]) % 1;
        const ex = -2.5 + emberSeeds[i * 3 + 1] + Math.sin(time * 3 + i) * 0.15 * p;
        const ey = 0.35 + p * 2.6;
        const ez = -3.5 + emberSeeds[i * 3 + 2] + Math.cos(time * 2.5 + i) * 0.15 * p;
        const sc = (1 - p) * 0.9 + 0.1;
        dummy.position.set(ex, ey, ez);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(time + i, time * 0.7, 0);
        dummy.updateMatrix();
        campfireEmbers.setMatrixAt(i, dummy.matrix);
      }
      campfireEmbers.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
