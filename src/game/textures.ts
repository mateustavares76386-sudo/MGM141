import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function toVoxelTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.generateMipmaps = true;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface VoxelTextureLibrary {
  grassTop: THREE.CanvasTexture;
  grassSide: THREE.CanvasTexture;
  snowTop: THREE.CanvasTexture;
  snowGrassSide: THREE.CanvasTexture;
  dirt: THREE.CanvasTexture;
  pathTop: THREE.CanvasTexture;
  snowPath: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  cobbleCracked: THREE.CanvasTexture;
  oakLogSide: THREE.CanvasTexture;
  oakLogTop: THREE.CanvasTexture;
  oakPlanks: THREE.CanvasTexture;
  oakLeaves: THREE.CanvasTexture;
  snowLeaves: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  frozenWater: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  tntSide: THREE.CanvasTexture;
  tntTop: THREE.CanvasTexture;
  craftingTop: THREE.CanvasTexture;
  craftingSide: THREE.CanvasTexture;
  diamondOre: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  steveFace: THREE.CanvasTexture;
  steveHair: THREE.CanvasTexture;
  steveShirt: THREE.CanvasTexture;
  stevePants: THREE.CanvasTexture;
  steveSkin: THREE.CanvasTexture;
  goldenSteveFace: THREE.CanvasTexture;
  goldenSteveHair: THREE.CanvasTexture;
  goldenSteveShirt: THREE.CanvasTexture;
  goldenStevePants: THREE.CanvasTexture;
  goldenSteveSkin: THREE.CanvasTexture;
  bowSteveShirt: THREE.CanvasTexture;
  bowStevePants: THREE.CanvasTexture;
  ninjaSteveFace: THREE.CanvasTexture;
  ninjaSteveHood: THREE.CanvasTexture;
  ninjaSteveShirt: THREE.CanvasTexture;
  ninjaStevePants: THREE.CanvasTexture;
  ninjaSteveSkin: THREE.CanvasTexture;
  ironGolemFace: THREE.CanvasTexture;
  ironGolemHair: THREE.CanvasTexture;
  ironGolemShirt: THREE.CanvasTexture;
  ironGolemPants: THREE.CanvasTexture;
  ironGolemSkin: THREE.CanvasTexture;
  natalSteveFace: THREE.CanvasTexture;
  natalSteveHair: THREE.CanvasTexture;
  natalSteveShirt: THREE.CanvasTexture;
  natalStevePants: THREE.CanvasTexture;
  natalSteveSkin: THREE.CanvasTexture;
  commanderSteveHair: THREE.CanvasTexture;
  commanderSteveShirt: THREE.CanvasTexture;
  commanderStevePants: THREE.CanvasTexture;
  commanderSteveSkin: THREE.CanvasTexture;
  blasterCamo: THREE.CanvasTexture;
  zombieFace: THREE.CanvasTexture;
  zombieRunnerFace: THREE.CanvasTexture;
  skeletonFace: THREE.CanvasTexture;
  tntBlasterFace: THREE.CanvasTexture;
  blasterZombieFace: THREE.CanvasTexture;
  largeZombieFace: THREE.CanvasTexture;
  creeperFace: THREE.CanvasTexture;
  zombieBossFace: THREE.CanvasTexture;
  endermanFace: THREE.CanvasTexture;
  zombieSkin: THREE.CanvasTexture;
  zombieRunnerSkin: THREE.CanvasTexture;
  skeletonBone: THREE.CanvasTexture;
  tntBlasterSkin: THREE.CanvasTexture;
  blasterZombieSkin: THREE.CanvasTexture;
  largeZombieSkin: THREE.CanvasTexture;
  creeperSkin: THREE.CanvasTexture;
  zombieBossSkin: THREE.CanvasTexture;
  endermanSkin: THREE.CanvasTexture;
  zombieShirt: THREE.CanvasTexture;
  tntBlasterShirt: THREE.CanvasTexture;
  blasterZombieShirt: THREE.CanvasTexture;
  largeZombieShirt: THREE.CanvasTexture;
  christmasZombieShirt: THREE.CanvasTexture;
  christmasBossShirt: THREE.CanvasTexture;
  christmasZombieFace: THREE.CanvasTexture;
  christmasSkeletonFace: THREE.CanvasTexture;
  christmasBossFace: THREE.CanvasTexture;
  zombiePants: THREE.CanvasTexture;
  christmasPants: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function drawNoisePixels(
  ctx: CanvasRenderingContext2D,
  size: number,
  palette: string[],
  seed: number,
) {
  const rnd = mulberry32(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function createGrassTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#59983a', '#63a641', '#528d34', '#6cb148', '#4d8530', '#5f9f3d'],
    101,
  );
  // Subtle clover/blade highlights
  const rnd = mulberry32(102);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rnd() > 0.5 ? '#76be50' : '#437628';
    ctx.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createDirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#7f5838', '#734f32', '#8a613f', '#6b492d', '#845d3c', '#5f4128'],
    201,
  );
  const rnd = mulberry32(202);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = '#99714d';
    ctx.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createGrassSide(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#7f5838', '#734f32', '#8a613f', '#6b492d', '#845d3c', '#5f4128'],
    203,
  );
  const rnd = mulberry32(204);
  const greens = ['#59983a', '#64a841', '#4d8530', '#6fb44a'];
  for (let x = 0; x < 16; x++) {
    const depth = 3 + Math.floor(rnd() * 4);
    for (let y = 0; y < depth; y++) {
      ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = '#4e3521';
    ctx.fillRect(x, depth, 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createSnowTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#f5f9ff', '#eaf2fc', '#ffffff', '#e1ecf9', '#eff6fe'],
    105,
  );
  const rnd = mulberry32(106);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rnd() > 0.45 ? '#ffffff' : '#cfe2f5';
    ctx.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createSnowGrassSide(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#7f5838', '#734f32', '#8a613f', '#6b492d', '#845d3c', '#5f4128'],
    205,
  );
  const rnd = mulberry32(206);
  const snows = ['#ffffff', '#eff6fe', '#e2eef9', '#f7fbff'];
  for (let x = 0; x < 16; x++) {
    const depth = 3 + Math.floor(rnd() * 4);
    for (let y = 0; y < depth; y++) {
      ctx.fillStyle = snows[Math.floor(rnd() * snows.length)];
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = '#c8daee';
    ctx.fillRect(x, depth - 1, 1, 1);
    ctx.fillStyle = '#4e3521';
    ctx.fillRect(x, depth, 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createPathTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#b49a67', '#a68c5b', '#bea572', '#9c8353', '#c6ad7a', '#8e764a'],
    301,
  );
  const rnd = mulberry32(302);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rnd() > 0.4 ? '#806d47' : '#d2bc8a';
    ctx.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createSnowPath(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#d7e2ee', '#c7d5e4', '#e3ebf5', '#b9c8d9', '#ecf3fa'],
    305,
  );
  const rnd = mulberry32(306);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rnd() > 0.55 ? '#96a5b5' : '#ffffff';
    ctx.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createStone(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#7f8382', '#747877', '#8a8e8d', '#6b6f6e', '#929695'],
    401,
  );
  const rnd = mulberry32(402);
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(rnd() * 12);
    const y = Math.floor(rnd() * 15);
    ctx.fillStyle = '#606463';
    ctx.fillRect(x, y, 2 + Math.floor(rnd() * 3), 1);
  }
  return toVoxelTexture(c, aniso);
}

function createCobble(aniso: number, cracked = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#4c504f';
  ctx.fillRect(0, 0, 16, 16);
  const blocks = [
    [0, 0, 7, 4], [8, 0, 8, 4],
    [0, 5, 4, 5], [5, 5, 6, 4], [12, 5, 4, 5],
    [0, 11, 7, 5], [8, 10, 8, 6],
  ];
  const shades = ['#8d9290', '#7e8381', '#9a9f9d', '#727775', '#878c8a'];
  blocks.forEach(([x, y, w, h], idx) => {
    ctx.fillStyle = shades[idx % shades.length];
    ctx.fillRect(x + 1, y + 1, Math.max(1, w - 1), Math.max(1, h - 1));
    ctx.fillStyle = '#aeb3b1';
    ctx.fillRect(x + 1, y + 1, Math.max(1, w - 2), 1);
    ctx.fillStyle = '#5c6160';
    ctx.fillRect(x + 1, y + h - 1, Math.max(1, w - 1), 1);
  });
  if (cracked) {
    ctx.fillStyle = '#1b1d1c';
    ctx.fillRect(4, 2, 1, 5);
    ctx.fillRect(5, 6, 2, 1);
    ctx.fillRect(7, 7, 1, 4);
    ctx.fillRect(8, 10, 3, 1);
    ctx.fillRect(10, 11, 1, 3);
    ctx.fillRect(6, 5, 1, 2);
    ctx.fillRect(11, 3, 2, 1);
    ctx.fillRect(12, 4, 1, 3);
  }
  return toVoxelTexture(c, aniso);
}

function createOakLogSide(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rnd = mulberry32(501);
  const cols = ['#684e32', '#5b432a', '#745838', '#4f3923', '#6c5235'];
  for (let x = 0; x < 16; x++) {
    const base = cols[x % cols.length];
    for (let y = 0; y < 16; y++) {
      ctx.fillStyle = rnd() > 0.65 ? cols[Math.floor(rnd() * cols.length)] : base;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return toVoxelTexture(c, aniso);
}

function createOakLogTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#5d442b';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#b49263';
  ctx.fillRect(2, 2, 12, 12);
  ctx.fillStyle = '#997a4f';
  ctx.fillRect(4, 4, 8, 8);
  ctx.fillStyle = '#be9b6b';
  ctx.fillRect(5, 5, 6, 6);
  ctx.fillStyle = '#8b6e45';
  ctx.fillRect(7, 7, 2, 2);
  return toVoxelTexture(c, aniso);
}

function createOakPlanks(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const rnd = mulberry32(520);
  const tones = ['#b58f58', '#a8834f', '#be9860', '#9f7b48'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (y % 4 === 0) {
        ctx.fillStyle = '#735733';
      } else {
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = '#735733';
  ctx.fillRect(7, 0, 1, 4);
  ctx.fillRect(12, 4, 1, 4);
  ctx.fillRect(4, 8, 1, 4);
  ctx.fillRect(10, 12, 1, 4);
  return toVoxelTexture(c, aniso);
}

function createOakLeaves(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#3c7729', '#498b32', '#2f6120', '#53993a', '#356a24', '#264f1a'],
    601,
  );
  return toVoxelTexture(c, aniso);
}

function createSnowLeaves(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#2a5430', '#316138', '#224527', '#396e41', '#1e3c23'],
    605,
  );
  const rnd = mulberry32(606);
  const snows = ['#ffffff', '#eef6ff', '#dceaf8'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const snowChance = y < 5 ? 0.65 : y < 10 ? 0.34 : 0.16;
      if (rnd() < snowChance) {
        ctx.fillStyle = snows[Math.floor(rnd() * snows.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return toVoxelTexture(c, aniso);
}

function createWater(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#2b78b8', '#3385c7', '#276da8', '#3d93d6', '#2e7ec0'],
    701,
  );
  ctx.fillStyle = '#72bde8';
  ctx.fillRect(2, 3, 4, 1);
  ctx.fillRect(9, 8, 5, 1);
  ctx.fillRect(4, 13, 3, 1);
  return toVoxelTexture(c, aniso, true);
}

function createFrozenWater(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#9bd4f5', '#8ccae9', '#ade0fa', '#7fc0e8', '#bbe8fc'],
    705,
  );
  // Crisp crystalline frost streaks
  ctx.fillStyle = '#eef8ff';
  ctx.fillRect(1, 2, 3, 1);
  ctx.fillRect(3, 3, 2, 1);
  ctx.fillRect(9, 6, 4, 1);
  ctx.fillRect(12, 7, 2, 1);
  ctx.fillRect(4, 12, 3, 1);
  ctx.fillStyle = '#d5effd';
  ctx.fillRect(6, 9, 3, 1);
  ctx.fillRect(10, 14, 4, 1);
  return toVoxelTexture(c, aniso, true);
}

function createSand(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(
    ctx,
    16,
    ['#dccd97', '#d4c48c', '#e4d6a2', '#cbb980'],
    750,
  );
  return toVoxelTexture(c, aniso);
}

function createTntSide(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  const reds = ['#c93529', '#b82e23', '#d73e31'];
  for (let x = 0; x < 16; x++) {
    ctx.fillStyle = reds[x % 3];
    ctx.fillRect(x, 0, 1, 16);
    if (x % 4 === 0) {
      ctx.fillStyle = '#8d2018';
      ctx.fillRect(x, 0, 1, 16);
    }
  }
  // White band
  ctx.fillStyle = '#ebeae4';
  ctx.fillRect(0, 5, 16, 6);
  ctx.fillStyle = '#d3d1c9';
  ctx.fillRect(0, 5, 16, 1);
  ctx.fillRect(0, 10, 16, 1);
  // Crisp "TNT" letters in black
  ctx.fillStyle = '#181818';
  // T
  ctx.fillRect(1, 6, 3, 1);
  ctx.fillRect(2, 7, 1, 3);
  // N
  ctx.fillRect(6, 6, 1, 4);
  ctx.fillRect(7, 7, 1, 1);
  ctx.fillRect(8, 8, 1, 1);
  ctx.fillRect(9, 6, 1, 4);
  // T
  ctx.fillRect(12, 6, 3, 1);
  ctx.fillRect(13, 7, 1, 3);
  return toVoxelTexture(c, aniso);
}

function createTntTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#8b241c';
  ctx.fillRect(0, 0, 16, 16);
  for (let y = 1; y < 15; y += 3) {
    for (let x = 1; x < 15; x += 3) {
      ctx.fillStyle = '#c83428';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = '#252525';
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  ctx.fillStyle = '#ece6d4';
  ctx.fillRect(7, 7, 2, 2);
  return toVoxelTexture(c, aniso);
}

function createCraftingTop(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#6c492a';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#b48752';
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillStyle = '#5c3c20';
  for (let i = 1; i <= 15; i += 4) {
    ctx.fillRect(i, 1, 1, 14);
    ctx.fillRect(1, i, 14, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createCraftingSide(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#9f7545';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#6c4a2b';
  ctx.fillRect(0, 0, 16, 2);
  ctx.fillRect(0, 14, 16, 2);
  ctx.fillRect(0, 0, 2, 16);
  ctx.fillRect(14, 0, 2, 16);
  // Saw & hammer silhouettes
  ctx.fillStyle = '#cfd6da';
  ctx.fillRect(4, 4, 2, 6);
  ctx.fillRect(9, 4, 4, 2);
  ctx.fillStyle = '#5b3c20';
  ctx.fillRect(4, 10, 2, 2);
  ctx.fillRect(10, 6, 2, 6);
  return toVoxelTexture(c, aniso);
}

function createDiamondOre(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  drawNoisePixels(ctx, 16, ['#787c7b', '#6d7170', '#858988', '#646867'], 808);
  const spots = [
    [3, 3, 2, 2], [10, 4, 3, 2], [5, 9, 2, 2], [11, 11, 2, 2], [2, 11, 2, 1],
  ];
  for (const [x, y, w, h] of spots) {
    ctx.fillStyle = '#29b6c7';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#7bf2ff';
    ctx.fillRect(x, y, 1, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createCrate(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  ctx.fillStyle = '#a47741';
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = '#6b4924';
  ctx.fillRect(0, 0, 16, 2);
  ctx.fillRect(0, 14, 16, 2);
  ctx.fillRect(0, 0, 2, 16);
  ctx.fillRect(14, 0, 2, 16);
  // Gold lock latch & emerald emblem
  ctx.fillStyle = '#2b2d2e';
  ctx.fillRect(0, 5, 16, 1);
  ctx.fillStyle = '#e7c14b';
  ctx.fillRect(6, 4, 4, 4);
  ctx.fillStyle = '#fff0a6';
  ctx.fillRect(7, 5, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createSteveFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Skin base
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(0, 0, 8, 8);
  // Hair top & sideburns
  ctx.fillStyle = '#3c2818';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillRect(0, 2, 1, 1);
  ctx.fillRect(7, 2, 1, 1);
  ctx.fillStyle = '#4e3521';
  ctx.fillRect(2, 0, 2, 1);
  ctx.fillRect(5, 1, 2, 1);
  // Subtle skin shading
  ctx.fillStyle = '#bd8f67';
  ctx.fillRect(1, 2, 1, 1);
  ctx.fillRect(6, 3, 1, 1);
  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 4, 1, 1);
  ctx.fillRect(6, 4, 1, 1);
  ctx.fillStyle = '#41409a';
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);
  // Nose
  ctx.fillStyle = '#9e7050';
  ctx.fillRect(3, 5, 2, 1);
  // Beard / goatee
  ctx.fillStyle = '#533520';
  ctx.fillRect(2, 6, 4, 1);
  ctx.fillRect(2, 7, 1, 1);
  ctx.fillRect(5, 7, 1, 1);
  ctx.fillStyle = '#a97758';
  ctx.fillRect(3, 7, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createSteveHair(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#3c2818', '#47301d', '#332214', '#4e3521'], 901);
  return toVoxelTexture(c, aniso);
}

function createSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#19a3a8', '#15959a', '#1fb0b5', '#138a8f'], 902);
  // V-neck collar hint
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(3, 0, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#3e489c', '#363f8b', '#4651ab', '#31397d'], 903);
  return toVoxelTexture(c, aniso);
}

function createSteveSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#c89b72', '#c09269', '#d0a37a'], 904);
  return toVoxelTexture(c, aniso);
}

function createGoldenSteveFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Gleaming polished gold face base
  ctx.fillStyle = '#f7c948';
  ctx.fillRect(0, 0, 8, 8);
  // Subtle specular gold highlights
  ctx.fillStyle = '#ffe680';
  ctx.fillRect(1, 2, 2, 1);
  ctx.fillRect(5, 3, 2, 1);
  ctx.fillStyle = '#fff5b8';
  ctx.fillRect(2, 2, 1, 1);
  // Burnished antique-gold hair top & sideburns
  ctx.fillStyle = '#9e6b08';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillRect(0, 2, 1, 1);
  ctx.fillRect(7, 2, 1, 1);
  ctx.fillStyle = '#c98d12';
  ctx.fillRect(2, 0, 2, 1);
  ctx.fillRect(5, 1, 2, 1);
  ctx.fillStyle = '#e0a91f';
  ctx.fillRect(1, 1, 1, 1);
  // Warm deeper gold cheek shading
  ctx.fillStyle = '#deb026';
  ctx.fillRect(0, 5, 1, 2);
  ctx.fillRect(7, 5, 1, 2);
  // Crisp radiant eyes (white sclera + deep amber-gold iris)
  ctx.fillStyle = '#fffef2';
  ctx.fillRect(1, 4, 1, 1);
  ctx.fillRect(6, 4, 1, 1);
  ctx.fillStyle = '#7a4b00';
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);
  // Gilded nose
  ctx.fillStyle = '#c48912';
  ctx.fillRect(3, 5, 2, 1);
  // Sculpted gold goatee
  ctx.fillStyle = '#8f5d06';
  ctx.fillRect(2, 6, 4, 1);
  ctx.fillRect(2, 7, 1, 1);
  ctx.fillRect(5, 7, 1, 1);
  ctx.fillStyle = '#d49a1a';
  ctx.fillRect(3, 7, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createGoldenSteveHair(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#9e6b08', '#b87f0c', '#8a5b05', '#cc9214'], 905);
  ctx.fillStyle = '#e3b029';
  ctx.fillRect(2, 1, 2, 1);
  ctx.fillRect(5, 4, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createGoldenSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#ffd247', '#f2bd29', '#e5ab19', '#ffde66'], 906);
  // Diagonal metallic ingot shine streak
  ctx.fillStyle = '#fff4b0';
  ctx.fillRect(1, 1, 2, 1);
  ctx.fillRect(2, 2, 2, 1);
  ctx.fillRect(4, 3, 1, 1);
  ctx.fillStyle = '#ffe985';
  ctx.fillRect(5, 4, 1, 1);
  // Lower edge trim shading
  ctx.fillStyle = '#c98f0e';
  ctx.fillRect(0, 7, 8, 1);
  // V-neck collar notch
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(3, 0, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createGoldenStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#d99f18', '#c78d10', '#e8b32a', '#b87f0b'], 907);
  ctx.fillStyle = '#f5cb4c';
  ctx.fillRect(1, 2, 1, 2);
  ctx.fillRect(5, 4, 1, 2);
  return toVoxelTexture(c, aniso);
}

function createGoldenSteveSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#f5c542', '#ffd65e', '#e3ad24', '#ffe98a'], 908);
  ctx.fillStyle = '#fff5bd';
  ctx.fillRect(2, 1, 1, 2);
  return toVoxelTexture(c, aniso);
}

function createBowSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#367a44', '#2e6b3b', '#3f8a4e', '#2a6136'], 909);
  // Diagonal leather quiver strap
  ctx.fillStyle = '#6e4726';
  ctx.fillRect(1, 0, 1, 2);
  ctx.fillRect(2, 2, 1, 2);
  ctx.fillRect(3, 4, 1, 2);
  ctx.fillRect(4, 6, 1, 2);
  // Brass strap clasp
  ctx.fillStyle = '#d9b14a';
  ctx.fillRect(2, 3, 1, 1);
  // V-neck collar hint
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(3, 0, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createBowStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#5c4632', '#523d2b', '#664e38', '#4a3726'], 913);
  return toVoxelTexture(c, aniso);
}

function createNinjaSteveFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Midnight-navy ninja hood & cloth face mask
  drawNoisePixels(ctx, 8, ['#191e2b', '#1e2433', '#151924', '#232a3b'], 930);
  // Exposed Steve skin slit around the eyes (rows 3..4)
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(1, 3, 6, 2);
  ctx.fillStyle = '#bd8f67';
  ctx.fillRect(3, 3, 2, 1);
  // Sharp Steve eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 4, 1, 1);
  ctx.fillRect(6, 4, 1, 1);
  ctx.fillStyle = '#41409a';
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);
  // Subtle mask pleat highlight on lower face
  ctx.fillStyle = '#293247';
  ctx.fillRect(2, 5, 4, 1);
  ctx.fillStyle = '#141822';
  ctx.fillRect(2, 6, 4, 1);
  return toVoxelTexture(c, aniso);
}

function createNinjaSteveHood(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#191e2b', '#1e2433', '#151924', '#232a3b'], 931);
  return toVoxelTexture(c, aniso);
}

function createNinjaSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#191e2b', '#1e2433', '#141822', '#222838'], 932);
  // Wrapped shinobi gi lapel diagonal
  ctx.fillStyle = '#2d364d';
  ctx.fillRect(2, 0, 1, 2);
  ctx.fillRect(3, 2, 1, 2);
  ctx.fillRect(4, 4, 1, 2);
  ctx.fillRect(5, 0, 1, 2);
  ctx.fillRect(4, 2, 1, 1);
  // Steel shinobi buckle / kunai clasp
  ctx.fillStyle = '#cbd4e0';
  ctx.fillRect(5, 3, 1, 1);
  // Crimson waist sash
  ctx.fillStyle = '#b82824';
  ctx.fillRect(0, 7, 8, 1);
  ctx.fillStyle = '#d93832';
  ctx.fillRect(3, 7, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createNinjaStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#151924', '#1a1f2d', '#11141d', '#202636'], 933);
  // Crimson shinobi leg-wrap accent
  ctx.fillStyle = '#9e2320';
  ctx.fillRect(0, 5, 8, 1);
  return toVoxelTexture(c, aniso);
}

function createNinjaSteveSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Ninja arm wraps / bracers with skin fingertips at bottom
  drawNoisePixels(ctx, 8, ['#1c2230', '#232a3b', '#171c28'], 934);
  ctx.fillStyle = '#b82824';
  ctx.fillRect(0, 4, 8, 1);
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(0, 6, 8, 2);
  return toVoxelTexture(c, aniso);
}

function createIronGolemFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Pale forged iron base
  drawNoisePixels(ctx, 8, ['#d5dce2', '#c8d0d7', '#e0e6eb', '#bec7d0'], 935);
  // Heavy iron brow across top
  ctx.fillStyle = '#9aa4b0';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillStyle = '#757f8a';
  ctx.fillRect(0, 2, 8, 1);
  // Dark recessed eye sockets + glowing crimson Iron Golem eyes
  ctx.fillStyle = '#25282c';
  ctx.fillRect(1, 3, 2, 1);
  ctx.fillRect(5, 3, 2, 1);
  ctx.fillStyle = '#d92921';
  ctx.fillRect(1, 3, 1, 1);
  ctx.fillRect(6, 3, 1, 1);
  ctx.fillStyle = '#ff6254';
  ctx.fillRect(2, 3, 1, 1);
  ctx.fillRect(5, 3, 1, 1);
  // Nose bridge shading (matches protruding 3D golem nose)
  ctx.fillStyle = '#aeb8c2';
  ctx.fillRect(3, 4, 2, 3);
  ctx.fillStyle = '#7b8591';
  ctx.fillRect(3, 7, 2, 1);
  // Creeping moss accent on upper right temple
  ctx.fillStyle = '#557a3a';
  ctx.fillRect(6, 0, 2, 1);
  ctx.fillStyle = '#689448';
  ctx.fillRect(7, 1, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createIronGolemHair(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#ced6de', '#c0c9d2', '#dce2e8', '#b1bbc4'], 936);
  // Forged plate seams & subtle moss patches
  ctx.fillStyle = '#87919c';
  ctx.fillRect(0, 3, 8, 1);
  ctx.fillStyle = '#557a3a';
  ctx.fillRect(5, 1, 2, 2);
  ctx.fillStyle = '#689448';
  ctx.fillRect(4, 2, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createIronGolemShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#d4dbe1', '#c4ccd4', '#dfe5eb', '#b7c0c9'], 937);
  // Iron chest rivets & dark seam shading
  ctx.fillStyle = '#858f9b';
  ctx.fillRect(0, 0, 8, 1);
  ctx.fillRect(3, 2, 2, 4);
  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(1, 1, 2, 1);
  ctx.fillRect(5, 1, 2, 1);
  // Diagonal creeping green moss vine across iron chest
  ctx.fillStyle = '#4e7533';
  ctx.fillRect(5, 0, 2, 2);
  ctx.fillRect(4, 2, 2, 2);
  ctx.fillRect(3, 4, 2, 2);
  ctx.fillStyle = '#6a9649';
  ctx.fillRect(6, 1, 1, 1);
  ctx.fillRect(4, 3, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createIronGolemPants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#bfc8d0', '#b2bbc4', '#cbd3db', '#a3adb7'], 938);
  ctx.fillStyle = '#7c8691';
  ctx.fillRect(0, 3, 8, 1);
  ctx.fillStyle = '#557a3a';
  ctx.fillRect(1, 1, 1, 2);
  ctx.fillRect(2, 2, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createIronGolemSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#ced6de', '#c1c9d1', '#dce2e8', '#b3bcc5'], 939);
  // Joint seams & moss vine fleck
  ctx.fillStyle = '#828c97';
  ctx.fillRect(0, 5, 8, 1);
  ctx.fillStyle = '#567c3b';
  ctx.fillRect(1, 2, 2, 1);
  ctx.fillRect(2, 3, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createNatalSteveFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Warm Steve skin base
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(0, 0, 8, 8);
  // White snowy hair & sideburns tucked under the Santa hat brim
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillRect(0, 2, 1, 2);
  ctx.fillRect(7, 2, 1, 2);
  ctx.fillStyle = '#dce3eb';
  ctx.fillRect(2, 0, 2, 1);
  ctx.fillRect(5, 1, 2, 1);
  // Subtle rosy Santa cheeks
  ctx.fillStyle = '#d97b6c';
  ctx.fillRect(1, 4, 1, 1);
  ctx.fillRect(6, 4, 1, 1);
  // Classic Steve eyes
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 3, 1, 1);
  ctx.fillRect(6, 3, 1, 1);
  ctx.fillStyle = '#41409a';
  ctx.fillRect(2, 3, 1, 1);
  ctx.fillRect(5, 3, 1, 1);
  // Snowy white brows & nose
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(1, 2, 2, 1);
  ctx.fillRect(5, 2, 2, 1);
  ctx.fillStyle = '#bd6c5a';
  ctx.fillRect(3, 4, 2, 1);
  // Full bushy white Santa mustache and beard
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1, 5, 6, 1);
  ctx.fillRect(1, 6, 6, 2);
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(1, 7, 1, 1);
  ctx.fillRect(6, 7, 1, 1);
  ctx.fillRect(3, 6, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createNatalSteveHair(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#eef2f6', '#dfe6ee', '#f6f8fb', '#d5dde6'], 944);
  return toVoxelTexture(c, aniso);
}

function createNatalSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Festive Santa crimson coat
  drawNoisePixels(ctx, 8, ['#c92420', '#b51d1a', '#d62d28', '#a81916'], 945);
  // Fluffy white fur collar, center placket & lower coat hem
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(0, 0, 8, 1);
  ctx.fillRect(3, 0, 2, 8);
  ctx.fillRect(0, 7, 8, 1);
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(3, 2, 1, 1);
  ctx.fillRect(4, 5, 1, 1);
  ctx.fillRect(0, 7, 2, 1);
  ctx.fillRect(6, 7, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createNatalStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#b8201c', '#a81b18', '#c72622', '#9b1815'], 946);
  // White fur trouser trim above black boots
  ctx.fillStyle = '#f2f5f9';
  ctx.fillRect(0, 6, 8, 2);
  ctx.fillStyle = '#dde4ec';
  ctx.fillRect(2, 7, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createNatalSteveSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Steve skin forearm topped with fluffy white Santa coat cuff
  drawNoisePixels(ctx, 8, ['#c89b72', '#c09269', '#d0a37a'], 947);
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(0, 0, 8, 2);
  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(1, 1, 2, 1);
  ctx.fillRect(5, 1, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createCommanderSteveHair(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#2e2016', '#38271b', '#241810', '#422f21'], 951);
  return toVoxelTexture(c, aniso);
}

function createCommanderSteveShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Crisp olive-drab military general dress coat
  drawNoisePixels(ctx, 8, ['#465934', '#3d4f2d', '#4f643b', '#364628'], 952);
  // Dark tailored collar & V-neck undershirt hint
  ctx.fillStyle = '#c89b72';
  ctx.fillRect(3, 0, 2, 1);
  ctx.fillStyle = '#2a3620';
  ctx.fillRect(2, 0, 1, 2);
  ctx.fillRect(5, 0, 1, 2);
  // Diagonal crimson-and-gold commander sash
  ctx.fillStyle = '#a82626';
  ctx.fillRect(1, 0, 1, 2);
  ctx.fillRect(2, 2, 1, 2);
  ctx.fillRect(3, 4, 1, 2);
  ctx.fillRect(4, 6, 1, 2);
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(2, 1, 1, 1);
  ctx.fillRect(3, 3, 1, 1);
  ctx.fillRect(4, 5, 1, 1);
  // Chest medal ribbon bar (right chest) & brass buttons down center
  ctx.fillStyle = '#e03b32';
  ctx.fillRect(5, 2, 1, 1);
  ctx.fillStyle = '#4794ff';
  ctx.fillRect(6, 2, 1, 1);
  ctx.fillStyle = '#f5cf52';
  ctx.fillRect(5, 3, 2, 1);
  ctx.fillRect(3, 2, 1, 1);
  ctx.fillRect(3, 4, 1, 1);
  ctx.fillRect(3, 6, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createCommanderStevePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#2d3822', '#26301d', '#344028', '#222b1a'], 953);
  // Gold officer trouser seam stripe
  ctx.fillStyle = '#d9b141';
  ctx.fillRect(0, 0, 1, 8);
  return toVoxelTexture(c, aniso);
}

function createCommanderSteveSkin(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Dark tactical officer gloves & gold rank cuff above Steve forearm
  drawNoisePixels(ctx, 8, ['#465934', '#3d4f2d', '#4f643b'], 954);
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(0, 2, 8, 1);
  ctx.fillStyle = '#252a22';
  ctx.fillRect(0, 4, 8, 4);
  ctx.fillStyle = '#363d32';
  ctx.fillRect(2, 5, 3, 2);
  return toVoxelTexture(c, aniso);
}

function createBlasterCamo(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16);
  // Mottled dark charcoal, slate-gray, and silver-ash voxel pixel pattern
  drawNoisePixels(
    ctx,
    16,
    ['#292f36', '#384049', '#4c5561', '#67717e', '#86909c', '#20252b'],
    942,
  );
  // Crisp mechanical seam accents & lighter pixel clusters
  const rnd = mulberry32(943);
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(rnd() * 15);
    const y = Math.floor(rnd() * 15);
    ctx.fillStyle = rnd() > 0.45 ? '#9ba5b0' : '#1b1f24';
    ctx.fillRect(x, y, 2, 1);
  }
  return toVoxelTexture(c, aniso);
}

function createZombieFace(
  aniso: number,
  palette: string[],
  eyeColor: string,
  seed: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, palette, seed);
  // Darker forehead rot
  ctx.fillStyle = palette[palette.length - 1];
  ctx.fillRect(0, 0, 8, 2);
  // Hollow eyes
  ctx.fillStyle = eyeColor;
  ctx.fillRect(1, 4, 2, 1);
  ctx.fillRect(5, 4, 2, 1);
  // Nose & mouth grimace
  ctx.fillStyle = '#2d4724';
  ctx.fillRect(3, 5, 2, 1);
  ctx.fillStyle = '#1b2b16';
  ctx.fillRect(2, 6, 4, 1);
  return toVoxelTexture(c, aniso);
}

function createZombieShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#1b7c80', '#166a6e', '#238c90', '#125a5d'], 950);
  // Torn green patch
  ctx.fillStyle = '#4e7c3a';
  ctx.fillRect(1, 5, 2, 2);
  ctx.fillRect(6, 2, 1, 2);
  return toVoxelTexture(c, aniso);
}

function createSkeletonFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#dcdcdc', '#cfcfcf', '#e6e6e6', '#c2c2c2'], 952);
  // Dark skull eye sockets
  ctx.fillStyle = '#202224';
  ctx.fillRect(1, 4, 2, 1);
  ctx.fillRect(5, 4, 2, 1);
  // Triangular nasal cavity & bony grin
  ctx.fillStyle = '#383a3d';
  ctx.fillRect(3, 5, 2, 1);
  ctx.fillStyle = '#242628';
  ctx.fillRect(1, 6, 6, 1);
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(2, 6, 1, 1);
  ctx.fillRect(5, 6, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createTntBlasterShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#2e3035', '#25272b', '#383b42', '#1d1f23'], 954);
  // Red TNT demolitions hazard cross-band
  ctx.fillStyle = '#d13428';
  ctx.fillRect(0, 2, 8, 2);
  ctx.fillStyle = '#f2efe6';
  ctx.fillRect(2, 2, 4, 1);
  ctx.fillStyle = '#181818';
  ctx.fillRect(3, 2, 2, 1);
  return toVoxelTexture(c, aniso);
}

function createBlasterZombieShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#1e2630', '#161c24', '#293442', '#12171d'], 955);
  // Glowing cyan energy core band across tactical vest
  ctx.fillStyle = '#25b8d9';
  ctx.fillRect(1, 2, 6, 2);
  ctx.fillStyle = '#a6f9ff';
  ctx.fillRect(3, 2, 2, 2);
  return toVoxelTexture(c, aniso);
}

function createLargeZombieShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#3c2c24', '#2e211b', '#4d392f', '#241a15'], 956);
  // Heavy iron belt + torn mossy zombie straps
  ctx.fillStyle = '#5c626b';
  ctx.fillRect(0, 5, 8, 1);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(3, 5, 2, 1);
  ctx.fillStyle = '#3d632e';
  ctx.fillRect(1, 1, 2, 2);
  return toVoxelTexture(c, aniso);
}

function createCreeperFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#48b33b', '#3ca130', '#5cc74d', '#318a26', '#72d462'], 957);
  // Classic Minecraft Creeper face (black 2x2 eyes, 2x1 nose, downturned frown)
  ctx.fillStyle = '#101410';
  ctx.fillRect(1, 2, 2, 2);
  ctx.fillRect(5, 2, 2, 2);
  ctx.fillRect(3, 4, 2, 1);
  ctx.fillRect(2, 5, 4, 2);
  ctx.fillRect(2, 7, 1, 1);
  ctx.fillRect(5, 7, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createEndermanFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#0d0a14', '#140f1e', '#08060d', '#181224'], 960);
  // Iconic horizontal Enderman purple/magenta glowing eyes
  ctx.fillStyle = '#cc38ff';
  ctx.fillRect(0, 4, 3, 1);
  ctx.fillRect(5, 4, 3, 1);
  ctx.fillStyle = '#f8c2ff';
  ctx.fillRect(1, 4, 1, 1);
  ctx.fillRect(6, 4, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createZombiePants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#3f3a7d', '#35316b', '#48428c'], 951);
  return toVoxelTexture(c, aniso);
}

function createChristmasZombieShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Festive crimson & evergreen knitted Christmas sweater
  drawNoisePixels(ctx, 8, ['#c42622', '#b31d19', '#d1302a', '#9c1714'], 961);
  ctx.fillStyle = '#246b35';
  ctx.fillRect(0, 3, 8, 2);
  ctx.fillStyle = '#f2f6fa';
  ctx.fillRect(0, 0, 8, 1);
  ctx.fillRect(1, 3, 1, 1);
  ctx.fillRect(3, 4, 1, 1);
  ctx.fillRect(5, 3, 1, 1);
  ctx.fillRect(7, 4, 1, 1);
  ctx.fillRect(0, 7, 8, 1);
  return toVoxelTexture(c, aniso);
}

function createChristmasBossShirt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  // Royal crimson festive coat with gold belt trim and white fur lapel
  drawNoisePixels(ctx, 8, ['#9e161b', '#871015', '#b51e22', '#700c11'], 962);
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(0, 0, 8, 1);
  ctx.fillRect(3, 0, 2, 8);
  ctx.fillStyle = '#f2c138';
  ctx.fillRect(0, 6, 8, 1);
  ctx.fillStyle = '#1f5e2e';
  ctx.fillRect(1, 2, 1, 2);
  ctx.fillRect(6, 2, 1, 2);
  return toVoxelTexture(c, aniso);
}

function createChristmasSkeletonFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#e6ecf2', '#d7e0ea', '#eff4fa', '#cad5e0'], 963);
  // Glowing festive icy-crimson sockets
  ctx.fillStyle = '#202226';
  ctx.fillRect(1, 4, 2, 1);
  ctx.fillRect(5, 4, 2, 1);
  ctx.fillStyle = '#ff4438';
  ctx.fillRect(2, 4, 1, 1);
  ctx.fillRect(5, 4, 1, 1);
  // Nasal cavity & bony grin
  ctx.fillStyle = '#3c424a';
  ctx.fillRect(3, 5, 2, 1);
  ctx.fillStyle = '#26292e';
  ctx.fillRect(1, 6, 6, 1);
  ctx.fillStyle = '#d7e0ea';
  ctx.fillRect(2, 6, 1, 1);
  ctx.fillRect(5, 6, 1, 1);
  return toVoxelTexture(c, aniso);
}

function createChristmasPants(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(8);
  drawNoisePixels(ctx, 8, ['#1e522b', '#174221', '#256134'], 964);
  ctx.fillStyle = '#f0f4f8';
  ctx.fillRect(0, 6, 8, 2);
  return toVoxelTexture(c, aniso);
}

function createContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createVoxelTextures(maxAnisotropy: number): VoxelTextureLibrary {
  const zombieBase = ['#5b8d44', '#507f3b', '#669b4d', '#446e31', '#3b612a'];
  const runnerBase = ['#6ec24b', '#60b03f', '#7cd158', '#4f9932', '#3f8026'];
  const skeletonBase = ['#dcdcdc', '#cfcfcf', '#e6e6e6', '#c2c2c2', '#b5b5b5'];
  const tntBlasterBase = ['#496e38', '#3c5b2d', '#547d41', '#314a25', '#273b1d'];
  const blasterZombieBase = ['#3d6b5e', '#32594e', '#4b7d6f', '#28473e', '#1f3831'];
  const largeZombieBase = ['#446936', '#38572b', '#517a40', '#2b4421', '#22361a'];
  const creeperBase = ['#48b33b', '#3ca130', '#5cc74d', '#318a26', '#72d462'];
  const bossBase = ['#3d5c33', '#334d2a', '#496e3d', '#283d21', '#1e2f19'];
  const endermanBase = ['#0d0a14', '#140f1e', '#08060d', '#191326', '#0f0c17'];

  const lib: VoxelTextureLibrary = {
    grassTop: createGrassTop(maxAnisotropy),
    grassSide: createGrassSide(maxAnisotropy),
    snowTop: createSnowTop(maxAnisotropy),
    snowGrassSide: createSnowGrassSide(maxAnisotropy),
    dirt: createDirt(maxAnisotropy),
    pathTop: createPathTop(maxAnisotropy),
    snowPath: createSnowPath(maxAnisotropy),
    stone: createStone(maxAnisotropy),
    cobble: createCobble(maxAnisotropy, false),
    cobbleCracked: createCobble(maxAnisotropy, true),
    oakLogSide: createOakLogSide(maxAnisotropy),
    oakLogTop: createOakLogTop(maxAnisotropy),
    oakPlanks: createOakPlanks(maxAnisotropy),
    oakLeaves: createOakLeaves(maxAnisotropy),
    snowLeaves: createSnowLeaves(maxAnisotropy),
    water: createWater(maxAnisotropy),
    frozenWater: createFrozenWater(maxAnisotropy),
    sand: createSand(maxAnisotropy),
    tntSide: createTntSide(maxAnisotropy),
    tntTop: createTntTop(maxAnisotropy),
    craftingTop: createCraftingTop(maxAnisotropy),
    craftingSide: createCraftingSide(maxAnisotropy),
    diamondOre: createDiamondOre(maxAnisotropy),
    crate: createCrate(maxAnisotropy),
    steveFace: createSteveFace(maxAnisotropy),
    steveHair: createSteveHair(maxAnisotropy),
    steveShirt: createSteveShirt(maxAnisotropy),
    stevePants: createStevePants(maxAnisotropy),
    steveSkin: createSteveSkin(maxAnisotropy),
    goldenSteveFace: createGoldenSteveFace(maxAnisotropy),
    goldenSteveHair: createGoldenSteveHair(maxAnisotropy),
    goldenSteveShirt: createGoldenSteveShirt(maxAnisotropy),
    goldenStevePants: createGoldenStevePants(maxAnisotropy),
    goldenSteveSkin: createGoldenSteveSkin(maxAnisotropy),
    bowSteveShirt: createBowSteveShirt(maxAnisotropy),
    bowStevePants: createBowStevePants(maxAnisotropy),
    ninjaSteveFace: createNinjaSteveFace(maxAnisotropy),
    ninjaSteveHood: createNinjaSteveHood(maxAnisotropy),
    ninjaSteveShirt: createNinjaSteveShirt(maxAnisotropy),
    ninjaStevePants: createNinjaStevePants(maxAnisotropy),
    ninjaSteveSkin: createNinjaSteveSkin(maxAnisotropy),
    ironGolemFace: createIronGolemFace(maxAnisotropy),
    ironGolemHair: createIronGolemHair(maxAnisotropy),
    ironGolemShirt: createIronGolemShirt(maxAnisotropy),
    ironGolemPants: createIronGolemPants(maxAnisotropy),
    ironGolemSkin: createIronGolemSkin(maxAnisotropy),
    natalSteveFace: createNatalSteveFace(maxAnisotropy),
    natalSteveHair: createNatalSteveHair(maxAnisotropy),
    natalSteveShirt: createNatalSteveShirt(maxAnisotropy),
    natalStevePants: createNatalStevePants(maxAnisotropy),
    natalSteveSkin: createNatalSteveSkin(maxAnisotropy),
    commanderSteveHair: createCommanderSteveHair(maxAnisotropy),
    commanderSteveShirt: createCommanderSteveShirt(maxAnisotropy),
    commanderStevePants: createCommanderStevePants(maxAnisotropy),
    commanderSteveSkin: createCommanderSteveSkin(maxAnisotropy),
    blasterCamo: createBlasterCamo(maxAnisotropy),
    zombieFace: createZombieFace(maxAnisotropy, zombieBase, '#162113', 910),
    zombieRunnerFace: createZombieFace(maxAnisotropy, runnerBase, '#102409', 911),
    skeletonFace: createSkeletonFace(maxAnisotropy),
    tntBlasterFace: createZombieFace(maxAnisotropy, tntBlasterBase, '#ff4824', 915),
    blasterZombieFace: createZombieFace(maxAnisotropy, blasterZombieBase, '#38f2ff', 916),
    largeZombieFace: createZombieFace(maxAnisotropy, largeZombieBase, '#ff8826', 917),
    creeperFace: createCreeperFace(maxAnisotropy),
    zombieBossFace: createZombieFace(maxAnisotropy, bossBase, '#ff3528', 912),
    endermanFace: createEndermanFace(maxAnisotropy),
    zombieSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, zombieBase, 920);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    zombieRunnerSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, runnerBase, 921);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    skeletonBone: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, skeletonBase, 926);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    tntBlasterSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, tntBlasterBase, 927);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    blasterZombieSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, blasterZombieBase, 928);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    largeZombieSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, largeZombieBase, 929);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    creeperSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, creeperBase, 930);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    zombieBossSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, bossBase, 922);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    endermanSkin: (() => {
      const [c, ctx] = makeCanvas(8);
      drawNoisePixels(ctx, 8, endermanBase, 925);
      return toVoxelTexture(c, maxAnisotropy);
    })(),
    zombieShirt: createZombieShirt(maxAnisotropy),
    tntBlasterShirt: createTntBlasterShirt(maxAnisotropy),
    blasterZombieShirt: createBlasterZombieShirt(maxAnisotropy),
    largeZombieShirt: createLargeZombieShirt(maxAnisotropy),
    christmasZombieShirt: createChristmasZombieShirt(maxAnisotropy),
    christmasBossShirt: createChristmasBossShirt(maxAnisotropy),
    christmasZombieFace: createZombieFace(maxAnisotropy, zombieBase, '#ffd047', 965),
    christmasSkeletonFace: createChristmasSkeletonFace(maxAnisotropy),
    christmasBossFace: createZombieFace(maxAnisotropy, bossBase, '#ff3528', 966),
    zombiePants: createZombiePants(maxAnisotropy),
    christmasPants: createChristmasPants(maxAnisotropy),
    contactShadow: createContactShadow(),
    dispose() {
      Object.values(this).forEach((v) => {
        if (v instanceof THREE.Texture) {
          v.dispose();
        }
      });
    },
  };

  return lib;
}
