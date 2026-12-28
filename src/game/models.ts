import * as THREE from 'three';
import { CharacterId, getCharacterMeta } from '../firebase/catalog';
import { VoxelTextureLibrary } from './textures';
import { ZombieKind } from './types';

export interface SteveRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  swordGroup: THREE.Group;
  leftSwordGroup: THREE.Group;
  bowGroup: THREE.Group;
  quiverGroup: THREE.Group;
  blasterGroup: THREE.Group;
  blasterMuzzle: THREE.Mesh;
  endermanCannonGroup: THREE.Group;
  endermanCannonMuzzle: THREE.Mesh;
  diamondCoreGroup: THREE.Group;
  jetpackGroup: THREE.Group;
  coreBeamGroup: THREE.Group;
  ninjaHeadbandGroup: THREE.Group;
  santaHatGroup: THREE.Group;
  ironHelmetGroup: THREE.Group;
  ironChestGroup: THREE.Group;
  ironLeftPauldron: THREE.Group;
  ironRightPauldron: THREE.Group;
  commanderCapGroup: THREE.Group;
  commanderChestGroup: THREE.Group;
  commanderLeftEpaulet: THREE.Group;
  commanderRightEpaulet: THREE.Group;
  golemHeadOverlay: THREE.Group;
  golemChestGroup: THREE.Group;
  golemLeftArmGroup: THREE.Group;
  golemRightArmGroup: THREE.Group;
  tankGroup: THREE.Group;
  tankTurretGroup: THREE.Group;
  tankBarrelGroup: THREE.Group;
  tankCannonMuzzle: THREE.Mesh;
  oioioiEyesGroup: THREE.Group;
  oioioiLeftArmGroup: THREE.Group;
  oioioiRightArmGroup: THREE.Group;
  slashArc: THREE.Mesh;
  leftSlashArc: THREE.Mesh;
  dodgeRing: THREE.Mesh;
  shadow: THREE.Mesh;
  hitMaterials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number;
  baseEmissiveIntensity: number;
  setEnchantGlow: (active: boolean, fire: boolean) => void;
  setCoreAttackVisual: (active: boolean, elapsed: number, airborne: boolean) => void;
  setBlasterLaserVisual: (active: boolean, elapsed: number, fire: boolean) => void;
  setCharacterAppearance: (characterId: CharacterId) => void;
  setSwordVisual: (bladeColor: number, edgeColor: number, emissiveColor: number) => void;
  dispose: () => void;
}

export interface ZombieRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shadow: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  fireMesh: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  scaleFactor: number;
  dispose: () => void;
}

function makeShadowMesh(tex: THREE.CanvasTexture, radius: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return mesh;
}

function buildDiamondSword(): {
  group: THREE.Group;
  bladeMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.MeshStandardMaterial;
  guardMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.85, metalness: 0.05 });
  const guardMat = new THREE.MeshStandardMaterial({ color: 0x166e75, roughness: 0.35, metalness: 0.72 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x3ce4ef,
    roughness: 0.16,
    metalness: 0.76,
    emissive: 0x0b4b54,
    emissiveIntensity: 0.3,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xb6fcff,
    roughness: 0.12,
    metalness: 0.88,
  });

  // Pommel
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), guardMat);
  pommel.position.set(0, -0.02, -0.02);
  group.add(pommel);

  // Grip
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.25, 0.085), handleMat);
  handle.position.set(0, 0.12, 0);
  group.add(handle);

  // Crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.095, 0.11), guardMat);
  guard.position.set(0, 0.27, 0);
  group.add(guard);

  // Main stepped voxel blade
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.78, 0.065), bladeMat);
  blade.position.set(0, 0.7, 0);
  blade.castShadow = true;
  group.add(blade);

  const core = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.68, 0.08), edgeMat);
  core.position.set(0, 0.69, 0);
  group.add(core);

  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 0.065), edgeMat);
  tip.position.set(0, 1.14, 0);
  group.add(tip);

  // Angle forward from right hand
  group.rotation.x = Math.PI * 0.36;
  group.position.set(0, -0.58, 0.15);
  return { group, bladeMat, edgeMat, guardMat };
}

function buildVoxelBow(): {
  group: THREE.Group;
  bowTipMat: THREE.MeshStandardMaterial;
  arrowTipMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c3a1b, roughness: 0.82, metalness: 0.04 });
  const woodMid = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.78, metalness: 0.04 });
  const bowTipMat = new THREE.MeshStandardMaterial({ color: 0xc9a04c, roughness: 0.45, metalness: 0.45 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xede9dc, roughness: 0.9, metalness: 0.0 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xa37343, roughness: 0.85, metalness: 0.02 });
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.85, metalness: 0.0 });
  const arrowTipMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    roughness: 0.25,
    metalness: 0.82,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });

  // Curved stepped voxel bow stave oriented vertically pointing forward (+Z)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.09), woodDark);
  grip.position.set(0, 0, 0.22);
  grip.castShadow = true;
  group.add(grip);

  const upperMid = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.08), woodMid);
  upperMid.position.set(0, 0.22, 0.17);
  upperMid.castShadow = true;
  group.add(upperMid);

  const lowerMid = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.08), woodMid);
  lowerMid.position.set(0, -0.22, 0.17);
  lowerMid.castShadow = true;
  group.add(lowerMid);

  const upperOuter = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.075), woodDark);
  upperOuter.position.set(0, 0.41, 0.08);
  group.add(upperOuter);

  const lowerOuter = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.22, 0.075), woodDark);
  lowerOuter.position.set(0, -0.41, 0.08);
  group.add(lowerOuter);

  const upperTip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.07), bowTipMat);
  upperTip.position.set(0, 0.53, 0.01);
  group.add(upperTip);

  const lowerTip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.07), bowTipMat);
  lowerTip.position.set(0, -0.53, 0.01);
  group.add(lowerTip);

  // Taut bowstring
  const stringMesh = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.04, 0.022), stringMat);
  stringMesh.position.set(0, 0, -0.02);
  group.add(stringMesh);

  // Nocked voxel arrow ready to fire
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.62), shaftMat);
  shaft.position.set(0, 0, 0.22);
  group.add(shaft);

  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), arrowTipMat);
  tip.position.set(0, 0, 0.56);
  group.add(tip);

  const fletchH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.12), featherMat);
  fletchH.position.set(0, 0, -0.05);
  group.add(fletchH);
  const fletchV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.12), featherMat);
  fletchV.position.set(0, 0, -0.05);
  group.add(fletchV);

  // Position in right hand (upright when arm aims forward at rotation.x ≈ -PI/2)
  group.rotation.x = Math.PI * 0.5;
  group.position.set(0, -0.58, 0.14);
  group.visible = false;
  return { group, bowTipMat, arrowTipMat };
}

function buildVoxelQuiver(): THREE.Group {
  const group = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85, metalness: 0.04 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc9a04c, roughness: 0.45, metalness: 0.4 });
  const shaft = new THREE.MeshStandardMaterial({ color: 0xa37343, roughness: 0.85 });
  const feather = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.14), leather);
  body.castShadow = true;
  group.add(body);
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.16), rim);
  topRim.position.y = 0.23;
  group.add(topRim);

  // Two protruding feathered arrows
  for (const offset of [-0.045, 0.045]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.032), shaft);
    st.position.set(offset, 0.32, 0);
    group.add(st);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.075), feather);
    fl.position.set(offset, 0.4, 0);
    group.add(fl);
  }

  group.position.set(0.06, 1.12, -0.2);
  group.rotation.z = -0.38;
  group.visible = false;
  return group;
}

function buildVoxelBlaster(textures: VoxelTextureLibrary): {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  muzzleCore: THREE.Mesh;
  laserGroup: THREE.Group;
  laserOuter: THREE.Mesh;
  laserInner: THREE.Mesh;
  laserOuterMat: THREE.MeshBasicMaterial;
  laserInnerMat: THREE.MeshBasicMaterial;
  laserRingMat: THREE.MeshBasicMaterial;
  laserRings: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const camoMat = new THREE.MeshStandardMaterial({
    map: textures.blasterCamo,
    roughness: 0.48,
    metalness: 0.55,
  });
  const darkMountMat = new THREE.MeshStandardMaterial({
    color: 0x1e2329,
    roughness: 0.52,
    metalness: 0.65,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x5c6773,
    roughness: 0.36,
    metalness: 0.72,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x4ef3ff,
    emissive: 0x19c8e6,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.25,
  });

  // Inner mounting bracket flush against outer (+X) side of Steve's left forearm
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.18), darkMountMat);
  bracket.position.set(0.115, -0.47, 0);
  group.add(bracket);

  // Upper stepped voxel block nestled right below the cyan sleeve
  const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.2), camoMat);
  upperBlock.position.set(0.16, -0.39, 0.01);
  upperBlock.castShadow = true;
  group.add(upperBlock);

  // Lower larger stepped voxel barrel block extending down along the outer forearm past the wrist
  const lowerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.23), camoMat);
  lowerBlock.position.set(0.2, -0.55, 0.02);
  lowerBlock.castShadow = true;
  group.add(lowerBlock);

  // Subtle side rib & dark muzzle shroud pointing down the arm (-Y -> forward +Z when arm aims)
  const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.15), trimMat);
  sidePlate.position.set(0.295, -0.54, 0.02);
  group.add(sidePlate);

  const muzzleShroud = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.18), darkMountMat);
  muzzleShroud.position.set(0.2, -0.73, 0.02);
  group.add(muzzleShroud);

  const muzzleCore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.11), coreMat);
  muzzleCore.position.set(0.2, -0.76, 0.02);
  group.add(muzzleCore);

  // Continuous Blaster Laser beam extending straight down -Y from the muzzle tip (forward +Z when arm aims)
  const laserGroup = new THREE.Group();
  laserGroup.position.set(0.2, -0.78, 0.02);

  const laserOuterMat = new THREE.MeshBasicMaterial({
    color: 0x3ce4ef,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const laserInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe6ffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const laserRingMat = new THREE.MeshBasicMaterial({
    color: 0x8efaff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const laserLen = 15.0;
  const laserOuter = new THREE.Mesh(new THREE.BoxGeometry(0.32, laserLen, 0.32), laserOuterMat);
  laserOuter.position.y = -laserLen * 0.5;
  laserGroup.add(laserOuter);

  const laserInner = new THREE.Mesh(new THREE.BoxGeometry(0.12, laserLen, 0.12), laserInnerMat);
  laserInner.position.y = -laserLen * 0.5;
  laserGroup.add(laserInner);

  const muzzleFlare = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.3), laserInnerMat);
  muzzleFlare.rotation.y = Math.PI / 4;
  muzzleFlare.position.y = -0.05;
  laserGroup.add(muzzleFlare);

  const laserRings: THREE.Mesh[] = [];
  const laserRingGeo = new THREE.RingGeometry(0.16, 0.25, 4);
  laserRingGeo.rotateX(Math.PI / 2);
  for (const dist of [1.8, 5.2, 9.0, 13.0]) {
    const r = new THREE.Mesh(laserRingGeo, laserRingMat);
    r.position.y = -dist;
    laserGroup.add(r);
    laserRings.push(r);
  }
  laserGroup.visible = false;
  group.add(laserGroup);

  group.visible = false;
  return {
    group,
    coreMat,
    muzzleCore,
    laserGroup,
    laserOuter,
    laserInner,
    laserOuterMat,
    laserInnerMat,
    laserRingMat,
    laserRings,
  };
}

function buildEndermanArmCannon(): {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  muzzleCore: THREE.Mesh;
} {
  const group = new THREE.Group();
  const barrelWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xdce2ea,
    roughness: 0.42,
    metalness: 0.38,
  });
  const clawWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xeef3f8,
    roughness: 0.35,
    metalness: 0.42,
  });
  const collarGreyMat = new THREE.MeshStandardMaterial({
    color: 0x4b545f,
    roughness: 0.48,
    metalness: 0.62,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.55,
    metalness: 0.65,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffb338,
    emissive: 0xff5e00,
    emissiveIntensity: 1.85,
    roughness: 0.16,
    metalness: 0.2,
  });
  const innerCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfff2b2,
    emissive: 0xffb830,
    emissiveIntensity: 2.1,
    roughness: 0.1,
    metalness: 0.1,
  });

  const cx = 0;
  const cz = 0;

  // Upper forearm collar cuff connecting Steve's sleeve to the white arm cannon
  const upperCollar = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.12, 0.27), collarGreyMat);
  upperCollar.position.set(cx, -0.3, cz);
  upperCollar.castShadow = true;
  group.add(upperCollar);

  // Thick stepped white/light-grey cylindrical voxel barrel encasing the left forearm
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.54, 8), barrelWhiteMat);
  barrel.position.set(cx, -0.58, cz);
  barrel.castShadow = true;
  group.add(barrel);

  // Stepped blocky armor ribs along the barrel sides
  const sideRibs = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.34, 0.14), barrelWhiteMat);
  sideRibs.position.set(cx, -0.56, cz);
  sideRibs.castShadow = true;
  group.add(sideRibs);

  const vertRibs = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.37), barrelWhiteMat);
  vertRibs.position.set(cx, -0.56, cz);
  vertRibs.castShadow = true;
  group.add(vertRibs);

  // Dark slate band collars (shoulder joint & muzzle neck)
  const midRing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.065, 8), collarGreyMat);
  midRing.position.set(cx, -0.43, cz);
  group.add(midRing);

  const muzzleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.195, 0.08, 8), collarGreyMat);
  muzzleNeck.position.set(cx, -0.82, cz);
  group.add(muzzleNeck);

  // Dark muzzle socket housing the glowing orange core
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 8), darkRecessMat);
  socket.position.set(cx, -0.865, cz);
  group.add(socket);

  // Glowing fiery orange-gold core inside the 4-claw emitter
  const muzzleCore = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), coreMat);
  muzzleCore.position.set(cx, -0.9, cz);
  group.add(muzzleCore);

  const hotCore = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), innerCoreMat);
  hotCore.position.set(cx, -0.91, cz);
  group.add(hotCore);

  // 4 flared white voxel claws splaying wide outward around the orange muzzle core (top, bottom, left, right)
  const clawOffsets: Array<{ ox: number; oz: number; rx: number; rz: number }> = [
    { ox: 0, oz: 0.19, rx: -0.72, rz: 0 },
    { ox: 0, oz: -0.19, rx: 0.72, rz: 0 },
    { ox: 0.19, oz: 0, rx: 0, rz: 0.72 },
    { ox: -0.19, oz: 0, rx: 0, rz: -0.72 },
  ];

  for (const c of clawOffsets) {
    const clawPivot = new THREE.Group();
    clawPivot.position.set(cx + c.ox, -0.84, cz + c.oz);
    clawPivot.rotation.set(c.rx, 0, c.rz);

    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.085), collarGreyMat);
    hinge.position.y = -0.02;
    clawPivot.add(hinge);

    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.23, 0.068), clawWhiteMat);
    prong.position.y = -0.14;
    prong.castShadow = true;
    clawPivot.add(prong);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.05), clawWhiteMat);
    tip.position.y = -0.27;
    clawPivot.add(tip);

    group.add(clawPivot);
  }

  group.visible = false;
  return { group, coreMat, muzzleCore };
}

function buildSuperSteveGear(): {
  diamondCoreGroup: THREE.Group;
  coreCrystalMat: THREE.MeshStandardMaterial;
  coreRimMat: THREE.MeshStandardMaterial;
  jetpackGroup: THREE.Group;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  flameMat: THREE.MeshStandardMaterial;
  coreBeamGroup: THREE.Group;
  beamOuter: THREE.Mesh;
  beamInner: THREE.Mesh;
  beamRings: THREE.Mesh[];
} {
  // 1. Chest Diamond Core
  const diamondCoreGroup = new THREE.Group();
  diamondCoreGroup.position.set(0, 1.14, 0.14);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x1d2530,
    roughness: 0.34,
    metalness: 0.86,
  });
  const coreRimMat = new THREE.MeshStandardMaterial({
    color: 0x1cb8cc,
    emissive: 0x0b6b7d,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.72,
  });
  const coreCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x9efbff,
    emissive: 0x3ce4ef,
    emissiveIntensity: 1.3,
    roughness: 0.12,
    metalness: 0.35,
  });

  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.27, 0.045), housingMat);
  frameOuter.castShadow = true;
  diamondCoreGroup.add(frameOuter);

  const frameInner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.056), coreRimMat);
  diamondCoreGroup.add(frameInner);

  const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.125, 0.072), coreCrystalMat);
  crystal.rotation.z = Math.PI / 4;
  diamondCoreGroup.add(crystal);

  const crystalCore = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.082), coreCrystalMat);
  diamondCoreGroup.add(crystalCore);

  diamondCoreGroup.visible = false;

  // 2. Iron Block Jetpack mounted on Steve's back
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 1.12, -0.15);

  const ironBlockMat = new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    roughness: 0.24,
    metalness: 0.82,
  });
  const ironHighlightMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.2,
    metalness: 0.85,
  });
  const ironSeamMat = new THREE.MeshStandardMaterial({
    color: 0x6b7682,
    roughness: 0.38,
    metalness: 0.74,
  });
  const nozzleMat = new THREE.MeshStandardMaterial({
    color: 0x222830,
    roughness: 0.45,
    metalness: 0.7,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x72f5ff,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.88,
    roughness: 0.2,
  });

  // Central iron block spine
  const centerPack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.16), ironBlockMat);
  centerPack.position.set(0, 0, -0.06);
  centerPack.castShadow = true;
  jetpackGroup.add(centerPack);

  const centerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.025), ironHighlightMat);
  centerPlate.position.set(0, 0, -0.14);
  jetpackGroup.add(centerPlate);

  const centerCoreGlow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.03), coreCrystalMat);
  centerCoreGlow.position.set(0, 0.02, -0.15);
  jetpackGroup.add(centerCoreGlow);

  // Twin Iron Block thruster pods
  const makePod = (xPos: number) => {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.22), ironBlockMat);
    pod.position.set(xPos, -0.01, -0.08);
    pod.castShadow = true;
    jetpackGroup.add(pod);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.07, 0.235), ironSeamMat);
    topCap.position.set(xPos, 0.21, -0.08);
    jetpackGroup.add(topCap);

    const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.055, 0.235), ironSeamMat);
    midBand.position.set(xPos, -0.02, -0.08);
    jetpackGroup.add(midBand);

    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.14), nozzleMat);
    nozzle.position.set(xPos, -0.26, -0.08);
    jetpackGroup.add(nozzle);

    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.09), flameMat);
    flame.position.set(xPos, -0.37, -0.08);
    jetpackGroup.add(flame);
    return flame;
  };
  const flameLeft = makePod(0.2);
  const flameRight = makePod(-0.2);

  // Shoulder straps over torso top
  const strapGeo = new THREE.BoxGeometry(0.11, 0.05, 0.28);
  const strapL = new THREE.Mesh(strapGeo, ironSeamMat);
  strapL.position.set(0.17, 0.31, 0.08);
  const strapR = new THREE.Mesh(strapGeo, ironSeamMat);
  strapR.position.set(-0.17, 0.31, 0.08);
  jetpackGroup.add(strapL, strapR);

  jetpackGroup.visible = false;

  // 3. Chest Diamond Core 5-second Hyper-Beam
  const coreBeamGroup = new THREE.Group();
  coreBeamGroup.position.set(0, 1.14, 0.2);

  const beamOuterMat = new THREE.MeshBasicMaterial({
    color: 0x3ce4ef,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const beamInnerMat = new THREE.MeshBasicMaterial({
    color: 0xe0feff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const beamRingMat = new THREE.MeshBasicMaterial({
    color: 0x8efaff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const beamOuter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 13.5), beamOuterMat);
  beamOuter.position.z = 6.75;
  coreBeamGroup.add(beamOuter);

  const beamInner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 13.5), beamInnerMat);
  beamInner.position.z = 6.75;
  coreBeamGroup.add(beamInner);

  const flare = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.28), beamInnerMat);
  flare.rotation.z = Math.PI / 4;
  flare.position.z = 0.14;
  coreBeamGroup.add(flare);

  const beamRings: THREE.Mesh[] = [];
  const ringGeo = new THREE.RingGeometry(0.32, 0.48, 4);
  for (const dist of [2.2, 5.6, 9.4, 12.6]) {
    const r = new THREE.Mesh(ringGeo, beamRingMat);
    r.position.z = dist;
    coreBeamGroup.add(r);
    beamRings.push(r);
  }

  coreBeamGroup.visible = false;

  return {
    diamondCoreGroup,
    coreCrystalMat,
    coreRimMat,
    jetpackGroup,
    flameLeft,
    flameRight,
    flameMat,
    coreBeamGroup,
    beamOuter,
    beamInner,
    beamRings,
  };
}

function buildNinjaHeadband(): THREE.Group {
  const group = new THREE.Group();
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xb82824, roughness: 0.72, metalness: 0.08 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xb4bec9, roughness: 0.25, metalness: 0.85 });

  // Headband wrapping around brow
  const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.085, 0.53), bandMat);
  wrap.position.y = 0.13;
  group.add(wrap);

  // Forehead shinobi steel crest plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.03), plateMat);
  plate.position.set(0, 0.13, 0.268);
  group.add(plate);

  // Back knot + two trailing ninja ribbon tails
  const knot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.085, 0.06), bandMat);
  knot.position.set(0, 0.125, -0.275);
  group.add(knot);

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.025), bandMat);
  tailL.position.set(0.07, 0.02, -0.31);
  tailL.rotation.z = 0.36;
  tailL.rotation.x = 0.28;
  group.add(tailL);

  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.025), bandMat);
  tailR.position.set(-0.07, 0.01, -0.31);
  tailR.rotation.z = -0.34;
  tailR.rotation.x = 0.24;
  group.add(tailR);

  group.visible = false;
  return group;
}

function buildSantaHatParts(): {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  furMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xc92420,
    roughness: 0.78,
    metalness: 0.04,
  });
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fa,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Fluffy white fur hat brim around forehead
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.56), furMat);
  brim.position.set(0, 0.21, 0);
  brim.castShadow = true;
  group.add(brim);

  // Stepped voxel Santa hat crown curving back
  const baseCap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.15, 0.48), redMat);
  baseCap.position.set(0, 0.34, -0.01);
  baseCap.castShadow = true;
  group.add(baseCap);

  const midCap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.35), redMat);
  midCap.position.set(0, 0.47, -0.05);
  midCap.castShadow = true;
  group.add(midCap);

  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.22), redMat);
  topCap.position.set(0, 0.57, -0.11);
  topCap.castShadow = true;
  group.add(topCap);

  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.16), redMat);
  tailTip.position.set(0, 0.55, -0.24);
  tailTip.castShadow = true;
  group.add(tailTip);

  const pomPom = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), furMat);
  pomPom.position.set(0, 0.51, -0.34);
  pomPom.castShadow = true;
  group.add(pomPom);

  // 3D fluffy white Santa beard on chin & cheeks
  const beardUpper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.06), furMat);
  beardUpper.position.set(0, -0.16, 0.245);
  beardUpper.castShadow = true;
  group.add(beardUpper);

  const beardChin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.06), furMat);
  beardChin.position.set(0, -0.25, 0.242);
  beardChin.castShadow = true;
  group.add(beardChin);

  group.visible = false;
  return { group, redMat, furMat };
}

function buildIronArmorParts() {
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    roughness: 0.24,
    metalness: 0.86,
  });
  const ironTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7e8a96,
    roughness: 0.34,
    metalness: 0.8,
  });

  // Iron Helmet (relative to 0.5x0.5x0.5 head center)
  const helmetGroup = new THREE.Group();
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.56), ironMat);
  crown.position.y = 0.205;
  crown.castShadow = true;
  helmetGroup.add(crown);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.564, 0.06, 0.062), ironMat);
  brow.position.set(0, 0.1, 0.254);
  brow.castShadow = true;
  helmetGroup.add(brow);

  const browTrim = new THREE.Mesh(new THREE.BoxGeometry(0.574, 0.036, 0.04), ironTrimMat);
  browTrim.position.set(0, 0.088, 0.272);
  helmetGroup.add(browTrim);

  const noseGuard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.05), ironMat);
  noseGuard.position.set(0, 0.025, 0.264);
  helmetGroup.add(noseGuard);

  const cheekGeo = new THREE.BoxGeometry(0.062, 0.23, 0.556);
  const leftCheek = new THREE.Mesh(cheekGeo, ironMat);
  leftCheek.position.set(0.255, 0.015, 0);
  leftCheek.castShadow = true;
  const rightCheek = new THREE.Mesh(cheekGeo, ironMat);
  rightCheek.position.set(-0.255, 0.015, 0);
  rightCheek.castShadow = true;
  helmetGroup.add(leftCheek, rightCheek);

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.556, 0.25, 0.062), ironMat);
  backPlate.position.set(0, 0.005, -0.255);
  backPlate.castShadow = true;
  helmetGroup.add(backPlate);
  helmetGroup.visible = false;

  // Iron Chestplate (relative to bodyGroup)
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 1.13, 0);
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.32), ironMat);
  chestCore.castShadow = true;
  chestCore.receiveShadow = true;
  chestGroup.add(chestCore);

  const chestCrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.34), ironTrimMat);
  chestCrest.position.set(0, 0.15, 0);
  chestGroup.add(chestCrest);

  const chestRim = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.08, 0.33), ironTrimMat);
  chestRim.position.set(0, -0.23, 0);
  chestGroup.add(chestRim);

  const strapGeo = new THREE.BoxGeometry(0.12, 0.05, 0.33);
  const lStrap = new THREE.Mesh(strapGeo, ironTrimMat);
  lStrap.position.set(0.19, 0.275, 0);
  const rStrap = new THREE.Mesh(strapGeo, ironTrimMat);
  rStrap.position.set(-0.19, 0.275, 0);
  chestGroup.add(lStrap, rStrap);
  chestGroup.visible = false;

  // Shoulder pauldrons attached to arm pivots (offset outward to clear chestCore)
  const makePauldron = (sideSign: 1 | -1) => {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.26, 0.29), ironMat);
    plate.position.set(sideSign * 0.045, -0.11, 0);
    plate.castShadow = true;
    g.add(plate);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.285, 0.06, 0.305), ironTrimMat);
    rim.position.set(sideSign * 0.045, -0.22, 0);
    g.add(rim);
    g.visible = false;
    return g;
  };

  return {
    helmetGroup,
    chestGroup,
    leftPauldron: makePauldron(1),
    rightPauldron: makePauldron(-1),
    ironMat,
    ironTrimMat,
  };
}

function buildCommanderParts() {
  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x465934,
    roughness: 0.72,
    metalness: 0.08,
  });
  const oliveDarkMat = new THREE.MeshStandardMaterial({
    color: 0x26311d,
    roughness: 0.76,
    metalness: 0.08,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    roughness: 0.24,
    metalness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c94c,
    roughness: 0.24,
    metalness: 0.86,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xa82626,
    roughness: 0.65,
    metalness: 0.1,
  });

  // Peaked General Officer Cap (attached to steveHeadMesh)
  const capGroup = new THREE.Group();
  const capBand = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.085, 0.54), oliveDarkMat);
  capBand.position.set(0, 0.185, 0);
  capBand.castShadow = true;
  capGroup.add(capBand);

  const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.6), oliveMat);
  capCrown.position.set(0, 0.275, -0.015);
  capCrown.rotation.x = -0.08;
  capCrown.castShadow = true;
  capGroup.add(capCrown);

  const capCord = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.028, 0.045), goldMat);
  capCord.position.set(0, 0.165, 0.268);
  capGroup.add(capCord);

  const capCrest = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.05), goldMat);
  capCrest.position.set(0, 0.245, 0.285);
  capGroup.add(capCrest);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.22), visorMat);
  visor.position.set(0, 0.135, 0.34);
  visor.rotation.x = 0.22;
  visor.castShadow = true;
  capGroup.add(visor);
  capGroup.visible = false;

  // Officer lapels, crimson sash & chest medal bar (attached to bodyGroup)
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 1.07, 0);
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), oliveDarkMat);
  collarL.position.set(0.16, 0.33, 0);
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), oliveDarkMat);
  collarR.position.set(-0.16, 0.33, 0);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.285), crimsonMat);
  sash.position.set(-0.02, 0, 0);
  sash.rotation.z = 0.34;
  const medalBar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.03), goldMat);
  medalBar.position.set(-0.13, 0.16, 0.142);
  chestGroup.add(collarL, collarR, sash, medalBar);
  chestGroup.visible = false;

  // Gold-fringed shoulder epaulets (attached to arm pivots)
  const makeEpaulet = (sideSign: 1 | -1) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055, 0.25), oliveDarkMat);
    base.position.set(sideSign * 0.01, 0.015, 0);
    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.03, 0.265), goldMat);
    goldTrim.position.set(sideSign * 0.015, 0.045, 0);
    g.add(base, goldTrim);
    g.visible = false;
    return g;
  };

  return {
    capGroup,
    chestGroup,
    leftEpaulet: makeEpaulet(1),
    rightEpaulet: makeEpaulet(-1),
    oliveMat,
    oliveDarkMat,
    goldMat,
    crimsonMat,
  };
}

function buildIronGolemParts(textures: VoxelTextureLibrary) {
  const ironFaceMat = new THREE.MeshStandardMaterial({
    map: textures.ironGolemFace,
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.52,
  });
  const ironHeadMat = new THREE.MeshStandardMaterial({
    map: textures.ironGolemHair,
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.56,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.ironGolemShirt,
    color: 0xffffff,
    roughness: 0.4,
    metalness: 0.6,
  });
  const ironArmMat = new THREE.MeshStandardMaterial({
    map: textures.ironGolemSkin,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.58,
  });
  const ironLegMat = new THREE.MeshStandardMaterial({
    map: textures.ironGolemPants,
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.56,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x6f7984,
    roughness: 0.44,
    metalness: 0.66,
  });
  const darkSeamMat = new THREE.MeshStandardMaterial({
    color: 0x4b535c,
    roughness: 0.55,
    metalness: 0.52,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x4f7834,
    roughness: 0.88,
    metalness: 0.04,
  });
  const mossLightMat = new THREE.MeshStandardMaterial({
    color: 0x6a9648,
    roughness: 0.85,
    metalness: 0.04,
  });
  // Kept outside hitMaterials so recessed eye glow stays vivid
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    roughness: 0.9,
    metalness: 0.1,
  });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xe0261b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Tall Villager-style Iron Golem Head with heavy brow, glowing crimson eyes & chunky nose
  const headGroup = new THREE.Group();
  const skull = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.58, 0.48),
    [ironHeadMat, ironHeadMat, ironHeadMat, ironHeadMat, ironFaceMat, ironHeadMat],
  );
  skull.position.set(0, 0.08, 0);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headGroup.add(skull);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.12, 0.52), trimMat);
  browRidge.position.set(0, 0.22, 0.015);
  browRidge.castShadow = true;
  headGroup.add(browRidge);

  const upperCrown = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), ironHeadMat);
  upperCrown.position.set(0, 0.39, 0);
  headGroup.add(upperCrown);

  // Recessed dark eye sockets + glowing red pupils
  for (const sx of [0.125, -0.125]) {
    const socket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.03), socketMat);
    socket.position.set(sx, 0.11, 0.235);
    headGroup.add(socket);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.062, 0.036), eyeGlowMat);
    pupil.position.set(sx * 0.94, 0.11, 0.242);
    headGroup.add(pupil);
  }

  // Iconic protruding voxel golem nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.12), ironArmMat);
  nose.position.set(0, -0.05, 0.29);
  nose.castShadow = true;
  headGroup.add(nose);

  const noseTip = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.06, 0.122), trimMat);
  noseTip.position.set(0, -0.15, 0.29);
  headGroup.add(noseTip);

  // Creeping moss vines on temple & top of skull
  const headVine1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.16), mossMat);
  headVine1.position.set(0.19, 0.31, 0.14);
  const headVine2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.11), mossLightMat);
  headVine2.position.set(0.245, 0.16, 0.08);
  headGroup.add(headVine1, headVine2);
  headGroup.visible = false;

  // Massive broad hunched barrel chest + riveted center plate + tapered waist + moss vines
  const chestGroup = new THREE.Group();
  const upperChest = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.58, 0.48), ironMat);
  upperChest.position.set(0, 1.3, 0.02);
  upperChest.castShadow = true;
  upperChest.receiveShadow = true;
  chestGroup.add(upperChest);

  const shoulderHunch = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.44), trimMat);
  shoulderHunch.position.set(0, 1.57, -0.06);
  shoulderHunch.castShadow = true;
  chestGroup.add(shoulderHunch);

  const centerCorePlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.51), trimMat);
  centerCorePlate.position.set(0, 1.29, 0.02);
  chestGroup.add(centerCorePlate);

  const chestRibSeam = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.055, 0.49), darkSeamMat);
  chestRibSeam.position.set(0, 1.09, 0.02);
  chestGroup.add(chestRibSeam);

  const lowerWaist = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.34), trimMat);
  lowerWaist.position.set(0, 0.87, 0);
  lowerWaist.castShadow = true;
  chestGroup.add(lowerWaist);

  const pelvisBand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.36), darkSeamMat);
  pelvisBand.position.set(0, 0.76, 0);
  chestGroup.add(pelvisBand);

  // Diagonal moss vine cluster across chest & back
  const chestVine1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.05), mossMat);
  chestVine1.position.set(0.24, 1.44, 0.26);
  const chestVine2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.05), mossLightMat);
  chestVine2.position.set(0.11, 1.3, 0.265);
  const chestVine3 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.05), mossMat);
  chestVine3.position.set(-0.02, 1.14, 0.265);
  const chestVine4 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.05), mossMat);
  chestVine4.position.set(-0.31, 1.18, 0.255);
  const backVine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), mossMat);
  backVine.position.set(-0.18, 1.34, -0.225);
  chestGroup.add(chestVine1, chestVine2, chestVine3, chestVine4, backVine);
  chestGroup.visible = false;

  // Wide, heavy forged iron legs
  const makeGolemLeg = (withMoss: boolean) => {
    const g = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.72, 0.3), ironLegMat);
    pillar.position.y = -0.36;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);

    const kneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), trimMat);
    kneeGuard.position.y = -0.32;
    kneeGuard.castShadow = true;
    g.add(kneeGuard);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.16, 0.36), darkSeamMat);
    foot.position.set(0, -0.64, 0.02);
    foot.castShadow = true;
    g.add(foot);

    if (withMoss) {
      const legMoss = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.14), mossMat);
      legMoss.position.set(0.145, -0.44, 0.04);
      g.add(legMoss);
    }

    g.visible = false;
    return g;
  };

  // Massive elongated iron arms with heavy shoulder pauldrons & knuckle fists
  const makeGolemArm = (sideSign: 1 | -1) => {
    const g = new THREE.Group();

    const shoulderCap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.34), trimMat);
    shoulderCap.position.set(0, -0.06, 0);
    shoulderCap.castShadow = true;
    g.add(shoulderCap);

    const shoulderBolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.11), darkSeamMat);
    shoulderBolt.position.set(sideSign * 0.165, -0.06, 0);
    g.add(shoulderBolt);

    const armShaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.28), ironArmMat);
    armShaft.position.set(0, -0.58, 0);
    armShaft.castShadow = true;
    armShaft.receiveShadow = true;
    g.add(armShaft);

    const wristCuff = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.3), darkSeamMat);
    wristCuff.position.set(0, -0.94, 0);
    g.add(wristCuff);

    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.32), trimMat);
    fist.position.set(0, -1.07, 0);
    fist.castShadow = true;
    g.add(fist);

    const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.08, 0.1), darkSeamMat);
    knuckles.position.set(0, -1.11, 0.13);
    g.add(knuckles);

    const armVine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.14), mossMat);
    armVine.position.set(sideSign * 0.145, -0.46, 0.04);
    g.add(armVine);
    if (sideSign > 0) {
      const shoulderVine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.18), mossLightMat);
      shoulderVine.position.set(0.04, 0.085, 0.04);
      g.add(shoulderVine);
    }

    g.visible = false;
    return g;
  };

  return {
    headGroup,
    chestGroup,
    leftLegGroup: makeGolemLeg(true),
    rightLegGroup: makeGolemLeg(false),
    leftArmGroup: makeGolemArm(1),
    rightArmGroup: makeGolemArm(-1),
    ironFaceMat,
    ironHeadMat,
    ironMat,
    ironArmMat,
    ironLegMat,
    trimMat,
    darkSeamMat,
    mossMat,
    mossLightMat,
  };
}

function buildTankParts(textures: VoxelTextureLibrary): {
  tankGroup: THREE.Group;
  turretGroup: THREE.Group;
  barrelGroup: THREE.Group;
  cannonMuzzle: THREE.Mesh;
  hitMats: THREE.MeshStandardMaterial[];
} {
  const tankGroup = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({ color: 0x4b5e38, roughness: 0.62, metalness: 0.34 });
  const armorDarkMat = new THREE.MeshStandardMaterial({ color: 0x344226, roughness: 0.68, metalness: 0.38 });
  const armorLightMat = new THREE.MeshStandardMaterial({ color: 0x627a49, roughness: 0.54, metalness: 0.28 });
  const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e2224, roughness: 0.84, metalness: 0.22 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.36, metalness: 0.78 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.45, metalness: 0.72 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6be45, roughness: 0.3, metalness: 0.75 });
  const muzzleGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff6a1a,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.4,
  });

  // Two normal Steve crew materials using classic Steve textures
  const crewSkinMat = new THREE.MeshStandardMaterial({ map: textures.steveSkin, roughness: 0.82, metalness: 0.02 });
  const crewFaceMat = new THREE.MeshStandardMaterial({ map: textures.steveFace, roughness: 0.8, metalness: 0.02 });
  const crewHairMat = new THREE.MeshStandardMaterial({ map: textures.steveHair, roughness: 0.92, metalness: 0.0 });
  const crewShirtMat = new THREE.MeshStandardMaterial({ map: textures.steveShirt, roughness: 0.78, metalness: 0.04 });

  // Heavy left & right armored caterpillar tracks + 4 roadwheels each
  const wheelGeo = new THREE.BoxGeometry(0.16, 0.22, 0.22);
  const cleatGeo = new THREE.BoxGeometry(0.32, 0.05, 0.14);
  for (const side of [-1, 1]) {
    const trackX = side * 0.76;
    const trackCore = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 1.98), treadMat);
    trackCore.position.set(trackX, 0.21, 0);
    trackCore.castShadow = true;
    trackCore.receiveShadow = true;
    tankGroup.add(trackCore);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.15, 2.04), armorDarkMat);
    skirt.position.set(trackX, 0.43, 0);
    skirt.castShadow = true;
    tankGroup.add(skirt);

    const skirtStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 1.42), goldTrimMat);
    skirtStripe.position.set(trackX, 0.44, 0.05);
    tankGroup.add(skirtStripe);

    for (const wz of [-0.72, -0.24, 0.24, 0.72]) {
      const wheel = new THREE.Mesh(wheelGeo, steelMat);
      wheel.position.set(trackX + side * 0.1, 0.19, wz);
      wheel.castShadow = true;
      tankGroup.add(wheel);
    }

    for (const cz of [-0.82, -0.42, 0, 0.42, 0.82]) {
      const cleat = new THREE.Mesh(cleatGeo, darkSteelMat);
      cleat.position.set(trackX, 0.03, cz);
      tankGroup.add(cleat);
    }
  }

  // Main armored hull body
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.36, 1.88), armorDarkMat);
  lowerHull.position.set(0, 0.3, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  tankGroup.add(lowerHull);

  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 1.82), armorMat);
  upperHull.position.set(0, 0.61, -0.02);
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  tankGroup.add(upperHull);

  // Sloped front glacis & headlight bars
  const frontGlacis = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.26, 0.32), armorLightMat);
  frontGlacis.position.set(0, 0.56, 0.96);
  frontGlacis.rotation.x = 0.46;
  frontGlacis.castShadow = true;
  tankGroup.add(frontGlacis);

  for (const lx of [-0.46, 0.46]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), goldTrimMat);
    headlight.position.set(lx, 0.66, 0.9);
    tankGroup.add(headlight);
  }

  // Rear engine deck & exhaust pipes
  const engineGrille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.44), darkSteelMat);
  engineGrille.position.set(0, 0.79, -0.68);
  tankGroup.add(engineGrille);
  for (const ex of [-0.36, 0.36]) {
    const pipe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), darkSteelMat);
    pipe.position.set(ex, 0.85, -0.92);
    tankGroup.add(pipe);
  }

  // Turret assembly
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 0.78, -0.02);
  tankGroup.add(turretGroup);

  const turretRing = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.1, 1.06), darkSteelMat);
  turretRing.position.set(0, 0.05, 0);
  turretGroup.add(turretRing);

  const turretBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.38, 1.18), armorMat);
  turretBody.position.set(0, 0.27, -0.04);
  turretBody.castShadow = true;
  turretBody.receiveShadow = true;
  turretGroup.add(turretBody);

  const turretCheek = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.72), armorLightMat);
  turretCheek.position.set(0, 0.27, 0.12);
  turretCheek.castShadow = true;
  turretGroup.add(turretCheek);

  const turretBustle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.34), armorDarkMat);
  turretBustle.position.set(0, 0.27, -0.74);
  turretBustle.castShadow = true;
  turretGroup.add(turretBustle);

  // Main tank cannon barrel (rotates/recoils along -Z)
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, 0.28, 0.56);
  turretGroup.add(barrelGroup);

  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.22), darkSteelMat);
  mantlet.position.set(0, 0, 0.04);
  mantlet.castShadow = true;
  barrelGroup.add(mantlet);

  const barrelBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.58), steelMat);
  barrelBase.position.set(0, 0, 0.42);
  barrelBase.castShadow = true;
  barrelGroup.add(barrelBase);

  const boreCollar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.16), armorDarkMat);
  boreCollar.position.set(0, 0, 0.64);
  barrelGroup.add(boreCollar);

  const barrelTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.56), steelMat);
  barrelTip.position.set(0, 0, 0.96);
  barrelTip.castShadow = true;
  barrelGroup.add(barrelTip);

  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.2, 0.14), darkSteelMat);
  muzzleBrake.position.set(0, 0, 1.24);
  barrelGroup.add(muzzleBrake);

  const cannonMuzzle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), muzzleGlowMat);
  cannonMuzzle.position.set(0, 0, 1.32);
  barrelGroup.add(cannonMuzzle);

  // Twin open crew hatches + TWO normal Steves sitting side-by-side inside the tank!
  const crewHeadGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
  const crewHeadMats = [
    crewHairMat,
    crewHairMat,
    crewHairMat,
    crewSkinMat,
    crewFaceMat,
    crewHairMat,
  ];
  const crewTorsoGeo = new THREE.BoxGeometry(0.38, 0.26, 0.22);
  const crewSleeveGeo = new THREE.BoxGeometry(0.15, 0.18, 0.15);
  const crewHandGeo = new THREE.BoxGeometry(0.13, 0.16, 0.13);

  for (const [idx, cx] of ([-0.31, 0.31] as const).entries()) {
    // Raised armored hatch collar
    const hatchCollar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), armorDarkMat);
    hatchCollar.position.set(cx, 0.49, -0.02);
    turretGroup.add(hatchCollar);

    // Open hatch lid hinged up toward the back
    const hatchLid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.4), armorLightMat);
    hatchLid.position.set(cx, 0.68, -0.26);
    hatchLid.rotation.x = -1.15;
    hatchLid.castShadow = true;
    turretGroup.add(hatchLid);

    // Normal Steve crewman inside the hatch!
    const crewRoot = new THREE.Group();
    crewRoot.position.set(cx, 0.49, -0.01);
    crewRoot.rotation.y = idx === 0 ? 0.08 : -0.08;
    turretGroup.add(crewRoot);

    const crewTorso = new THREE.Mesh(crewTorsoGeo, crewShirtMat);
    crewTorso.position.y = 0.12;
    crewTorso.castShadow = true;
    crewRoot.add(crewTorso);

    const crewHead = new THREE.Mesh(crewHeadGeo, crewHeadMats);
    crewHead.position.y = 0.43;
    crewHead.castShadow = true;
    crewRoot.add(crewHead);

    // Arms resting on the hatch rim
    for (const ax of [-0.26, 0.26]) {
      const sleeve = new THREE.Mesh(crewSleeveGeo, crewShirtMat);
      sleeve.position.set(ax, 0.15, 0.04);
      sleeve.rotation.x = -0.45;
      crewRoot.add(sleeve);

      const hand = new THREE.Mesh(crewHandGeo, crewSkinMat);
      hand.position.set(ax, 0.05, 0.13);
      crewRoot.add(hand);
    }
  }

  // Radio whip antenna on turret rear corner
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.68, 0.035), darkSteelMat);
  antenna.position.set(-0.46, 0.72, -0.58);
  turretGroup.add(antenna);

  tankGroup.visible = false;

  return {
    tankGroup,
    turretGroup,
    barrelGroup,
    cannonMuzzle,
    hitMats: [
      armorMat,
      armorDarkMat,
      armorLightMat,
      treadMat,
      steelMat,
      darkSteelMat,
      goldTrimMat,
      crewSkinMat,
      crewFaceMat,
      crewHairMat,
      crewShirtMat,
    ],
  };
}

function buildOioioiParts(
  shirtMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  eyeVariant: 'green' | 'red' = 'green',
): {
  eyesGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  extraMaterials: THREE.Material[];
} {
  // Glowing eyes (bright neon-green for playable Oioioi, intense crimson red for Oioioi 3 boss)
  const eyesGroup = new THREE.Group();
  const isRedEyes = eyeVariant === 'red';
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: isRedEyes ? 0xff1f1f : 0x5eff52 });
  const glowAuraMat = new THREE.MeshBasicMaterial({
    color: isRedEyes ? 0xd91818 : 0x2fd633,
    transparent: true,
    opacity: isRedEyes ? 0.56 : 0.48,
  });
  const eyeGeo = new THREE.BoxGeometry(0.11, 0.062, 0.032);
  const auraGeo = new THREE.BoxGeometry(0.145, 0.088, 0.02);

  for (const sx of [0.11, -0.11]) {
    const aura = new THREE.Mesh(auraGeo, glowAuraMat);
    aura.position.set(sx, -0.02, 0.252);
    eyesGroup.add(aura);

    const eye = new THREE.Mesh(eyeGeo, eyeCoreMat);
    eye.position.set(sx, -0.02, 0.259);
    eyesGroup.add(eye);
  }
  eyesGroup.visible = false;

  // Elongated creepy hanging arms reaching nearly to ankle height with long forked tan fingers
  const makeOioioiArm = () => {
    const g = new THREE.Group();

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 0.25), shirtMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    g.add(sleeve);

    const longArm = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.88, 0.215), skinMat);
    longArm.position.y = -0.7;
    longArm.castShadow = true;
    longArm.receiveShadow = true;
    g.add(longArm);

    const wrist = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.08, 0.19), skinMat);
    wrist.position.y = -1.16;
    wrist.castShadow = true;
    g.add(wrist);

    const fingerGeo = new THREE.BoxGeometry(0.065, 0.25, 0.12);
    const outerFinger = new THREE.Mesh(fingerGeo, skinMat);
    outerFinger.position.set(0.065, -1.31, 0.01);
    outerFinger.castShadow = true;
    g.add(outerFinger);

    const innerFinger = new THREE.Mesh(fingerGeo, skinMat);
    innerFinger.position.set(-0.065, -1.31, 0.01);
    innerFinger.castShadow = true;
    g.add(innerFinger);

    g.visible = false;
    return g;
  };

  return {
    eyesGroup,
    leftArmGroup: makeOioioiArm(),
    rightArmGroup: makeOioioiArm(),
    extraMaterials: [eyeCoreMat, glowAuraMat],
  };
}

export function createSteveRig(textures: VoxelTextureLibrary): SteveRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ map: textures.steveSkin, roughness: 0.82, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: textures.steveFace, roughness: 0.8, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ map: textures.steveHair, roughness: 0.92, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({ map: textures.steveShirt, roughness: 0.78, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ map: textures.stevePants, roughness: 0.85, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x43464b, roughness: 0.72, metalness: 0.18 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x2f2520, roughness: 0.55, metalness: 0.2 });

  const hitMaterials = [skinMat, faceMat, hairMat, shirtMat, pantsMat];

  const ironGolemParts = buildIronGolemParts(textures);
  hitMaterials.push(
    ironGolemParts.ironFaceMat,
    ironGolemParts.ironHeadMat,
    ironGolemParts.ironMat,
    ironGolemParts.ironArmMat,
    ironGolemParts.ironLegMat,
    ironGolemParts.trimMat,
    ironGolemParts.darkSeamMat,
    ironGolemParts.mossMat,
    ironGolemParts.mossLightMat,
  );

  const tankParts = buildTankParts(textures);
  hitMaterials.push(...tankParts.hitMats);
  bodyGroup.add(tankParts.tankGroup);

  const oioioiParts = buildOioioiParts(shirtMat, skinMat);

  // Legs (pivot at hip y = 0.72)
  const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.24);
  const bootGeo = new THREE.BoxGeometry(0.255, 0.16, 0.255);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0.125, 0.72, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.36;
  leftLeg.castShadow = true;
  leftLeg.receiveShadow = true;
  leftLegPivot.add(leftLeg);
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  leftBoot.position.y = -0.64;
  leftLegPivot.add(leftBoot);
  leftLegPivot.add(ironGolemParts.leftLegGroup);
  bodyGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(-0.125, 0.72, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.36;
  rightLeg.castShadow = true;
  rightLeg.receiveShadow = true;
  rightLegPivot.add(rightLeg);
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);
  rightBoot.position.y = -0.64;
  rightLegPivot.add(rightBoot);
  rightLegPivot.add(ironGolemParts.rightLegGroup);
  bodyGroup.add(rightLegPivot);

  // Torso (y = 0.72..1.42) — clean classic Steve with belt accent, no extra gear
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.26), shirtMat);
  torso.position.y = 1.07;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.28), beltMat);
  belt.position.y = 0.76;
  bodyGroup.add(belt);
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xd9b94f, metalness: 0.85, roughness: 0.2 });
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.09, 0.3),
    buckleMat,
  );
  buckle.position.y = 0.76;
  bodyGroup.add(buckle);
  bodyGroup.add(ironGolemParts.chestGroup);

  // Head pivot (+Z is forward face)
  const head = new THREE.Group();
  head.position.y = 1.67;
  const headMats = [hairMat, hairMat, hairMat, skinMat, faceMat, hairMat];
  const steveHeadMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), headMats);
  steveHeadMesh.castShadow = true;
  steveHeadMesh.receiveShadow = true;
  steveHeadMesh.add(oioioiParts.eyesGroup);
  const ninjaHeadbandGroup = buildNinjaHeadband();
  steveHeadMesh.add(ninjaHeadbandGroup);
  const santaParts = buildSantaHatParts();
  steveHeadMesh.add(santaParts.group);
  hitMaterials.push(santaParts.redMat, santaParts.furMat);
  const ironArmor = buildIronArmorParts();
  steveHeadMesh.add(ironArmor.helmetGroup);
  bodyGroup.add(ironArmor.chestGroup);
  hitMaterials.push(ironArmor.ironMat, ironArmor.ironTrimMat);
  const commanderParts = buildCommanderParts();
  steveHeadMesh.add(commanderParts.capGroup);
  bodyGroup.add(commanderParts.chestGroup);
  hitMaterials.push(
    commanderParts.oliveMat,
    commanderParts.oliveDarkMat,
    commanderParts.goldMat,
    commanderParts.crimsonMat,
  );
  head.add(steveHeadMesh);
  head.add(ironGolemParts.headGroup);
  bodyGroup.add(head);

  // Arms (pivot at shoulder y = 1.37)
  const sleeveGeo = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  const forearmGeo = new THREE.BoxGeometry(0.22, 0.44, 0.22);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.37, 1.37, 0);
  const lSleeve = new THREE.Mesh(sleeveGeo, shirtMat);
  lSleeve.position.y = -0.14;
  lSleeve.castShadow = true;
  leftArmPivot.add(lSleeve);
  const lForearm = new THREE.Mesh(forearmGeo, skinMat);
  lForearm.position.y = -0.46;
  lForearm.castShadow = true;
  leftArmPivot.add(lForearm);
  leftArmPivot.add(ironArmor.leftPauldron);
  leftArmPivot.add(commanderParts.leftEpaulet);
  leftArmPivot.add(ironGolemParts.leftArmGroup);
  leftArmPivot.add(oioioiParts.leftArmGroup);
  bodyGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.37, 1.37, 0);
  const rSleeve = new THREE.Mesh(sleeveGeo, shirtMat);
  rSleeve.position.y = -0.14;
  rSleeve.castShadow = true;
  rightArmPivot.add(rSleeve);
  const rForearm = new THREE.Mesh(forearmGeo, skinMat);
  rForearm.position.y = -0.46;
  rForearm.castShadow = true;
  rightArmPivot.add(rForearm);
  rightArmPivot.add(ironArmor.rightPauldron);
  rightArmPivot.add(commanderParts.rightEpaulet);
  rightArmPivot.add(ironGolemParts.rightArmGroup);
  rightArmPivot.add(oioioiParts.rightArmGroup);
  bodyGroup.add(rightArmPivot);

  // Primary sword (right hand) + off-hand sword (left hand, shown for dual-wield characters like Ninja Steve)
  const { group: swordGroup, bladeMat, edgeMat, guardMat } = buildDiamondSword();
  rightArmPivot.add(swordGroup);

  const {
    group: leftSwordGroup,
    bladeMat: leftBladeMat,
    edgeMat: leftEdgeMat,
    guardMat: leftGuardMat,
  } = buildDiamondSword();
  leftSwordGroup.visible = false;
  leftArmPivot.add(leftSwordGroup);

  // Voxel bow + back quiver shown exclusively when playing as Bow Steve
  const { group: bowGroup, arrowTipMat } = buildVoxelBow();
  rightArmPivot.add(bowGroup);
  const quiverGroup = buildVoxelQuiver();
  bodyGroup.add(quiverGroup);

  // Voxel energy blaster mounted on the outer left forearm for Blaster Steve / Super Steve
  const {
    group: blasterGroup,
    coreMat: blasterCoreMat,
    muzzleCore: blasterMuzzle,
    laserGroup: blasterLaserGroup,
    laserOuter: blasterLaserOuter,
    laserInner: blasterLaserInner,
    laserOuterMat: blasterLaserOuterMat,
    laserInnerMat: blasterLaserInnerMat,
    laserRingMat: blasterLaserRingMat,
    laserRings: blasterLaserRings,
  } = buildVoxelBlaster(textures);
  leftArmPivot.add(blasterGroup);

  // Enderman-style 4-claw white arm cannon with fiery orange core for Cannon Steve
  const {
    group: endermanCannonGroup,
    coreMat: endermanCannonCoreMat,
    muzzleCore: endermanCannonMuzzle,
  } = buildEndermanArmCannon();
  leftArmPivot.add(endermanCannonGroup);

  // Super Steve exclusive chest Diamond Core, Iron Block Jetpack, and Core Hyper-Beam
  const superGear = buildSuperSteveGear();
  bodyGroup.add(superGear.diamondCoreGroup);
  bodyGroup.add(superGear.jetpackGroup);
  bodyGroup.add(superGear.coreBeamGroup);

  let baseSwordEmissive = 0x0b4b54;
  let baseSlashColor = 0x7ffaff;
  let lastEnchantActive = false;
  let lastEnchantFire = false;

  // Sword sweeping slash arc meshes
  const arcGeo = new THREE.RingGeometry(1.1, 2.65, 20, 1, -Math.PI * 0.45, Math.PI * 0.9);
  arcGeo.rotateX(-Math.PI / 2);
  arcGeo.rotateY(Math.PI / 2);
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0x7ffaff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(arcGeo, arcMat);
  slashArc.position.y = 1.05;
  slashArc.visible = false;
  root.add(slashArc);

  const leftArcMat = arcMat.clone();
  const leftSlashArc = new THREE.Mesh(arcGeo, leftArcMat);
  leftSlashArc.position.y = 1.2;
  leftSlashArc.rotation.z = 0.28;
  leftSlashArc.visible = false;
  root.add(leftSlashArc);

  // Subtle cyan ring shown briefly during Esquivar (i-frames dash)
  const dodgeGeo = new THREE.RingGeometry(0.58, 0.78, 20);
  dodgeGeo.rotateX(-Math.PI / 2);
  const dodgeMat = new THREE.MeshBasicMaterial({
    color: 0x7df3ff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dodgeRing = new THREE.Mesh(dodgeGeo, dodgeMat);
  dodgeRing.position.y = 0.06;
  dodgeRing.visible = false;
  root.add(dodgeRing);

  const shadow = makeShadowMesh(textures.contactShadow, 0.52);
  root.add(shadow);

  const rig: SteveRig = {
    root,
    bodyGroup,
    head,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    swordGroup,
    leftSwordGroup,
    bowGroup,
    quiverGroup,
    blasterGroup,
    blasterMuzzle,
    endermanCannonGroup,
    endermanCannonMuzzle,
    diamondCoreGroup: superGear.diamondCoreGroup,
    jetpackGroup: superGear.jetpackGroup,
    coreBeamGroup: superGear.coreBeamGroup,
    ninjaHeadbandGroup,
    santaHatGroup: santaParts.group,
    ironHelmetGroup: ironArmor.helmetGroup,
    ironChestGroup: ironArmor.chestGroup,
    ironLeftPauldron: ironArmor.leftPauldron,
    ironRightPauldron: ironArmor.rightPauldron,
    commanderCapGroup: commanderParts.capGroup,
    commanderChestGroup: commanderParts.chestGroup,
    commanderLeftEpaulet: commanderParts.leftEpaulet,
    commanderRightEpaulet: commanderParts.rightEpaulet,
    golemHeadOverlay: ironGolemParts.headGroup,
    golemChestGroup: ironGolemParts.chestGroup,
    golemLeftArmGroup: ironGolemParts.leftArmGroup,
    golemRightArmGroup: ironGolemParts.rightArmGroup,
    tankGroup: tankParts.tankGroup,
    tankTurretGroup: tankParts.turretGroup,
    tankBarrelGroup: tankParts.barrelGroup,
    tankCannonMuzzle: tankParts.cannonMuzzle,
    oioioiEyesGroup: oioioiParts.eyesGroup,
    oioioiLeftArmGroup: oioioiParts.leftArmGroup,
    oioioiRightArmGroup: oioioiParts.rightArmGroup,
    slashArc,
    leftSlashArc,
    dodgeRing,
    shadow,
    hitMaterials,
    baseEmissiveHex: 0x000000,
    baseEmissiveIntensity: 0,
    setCoreAttackVisual(active: boolean, elapsed: number, airborne: boolean) {
      superGear.coreBeamGroup.visible = active && superGear.diamondCoreGroup.visible;
      if (superGear.diamondCoreGroup.visible) {
        const pulse = active
          ? 2.6 + Math.sin(elapsed * 22) * 0.45
          : 1.2 + Math.sin(elapsed * 4.2) * 0.2;
        superGear.coreCrystalMat.emissiveIntensity = pulse;
        superGear.coreRimMat.emissiveIntensity = active ? 1.55 : 0.55;
      }
      if (superGear.jetpackGroup.visible) {
        const thrust = active || airborne ? 1.55 + Math.sin(elapsed * 32) * 0.35 : 0.85 + Math.sin(elapsed * 18) * 0.18;
        superGear.flameLeft.scale.y = thrust;
        superGear.flameRight.scale.y = thrust;
        superGear.flameMat.emissiveIntensity = active || airborne ? 1.9 : 1.0;
      }
      if (active) {
        const widthPulse = 1 + Math.sin(elapsed * 28) * 0.14;
        superGear.beamOuter.scale.set(widthPulse, widthPulse, 1);
        superGear.beamInner.scale.set(1 + Math.cos(elapsed * 32) * 0.16, 1 + Math.cos(elapsed * 32) * 0.16, 1);
        for (let i = 0; i < superGear.beamRings.length; i++) {
          const ring = superGear.beamRings[i];
          ring.rotation.z = elapsed * (i % 2 === 0 ? 5.5 : -5.5) + i;
          const rs = 1 + Math.sin(elapsed * 16 + i * 1.4) * 0.18;
          ring.scale.set(rs, rs, 1);
        }
      }
    },
    setBlasterLaserVisual(active: boolean, elapsed: number, fire: boolean) {
      const show = active && blasterGroup.visible;
      blasterLaserGroup.visible = show;
      if (!show) return;
      blasterLaserOuterMat.color.setHex(fire ? 0xff7a29 : 0x3ce4ef);
      blasterLaserInnerMat.color.setHex(fire ? 0xfff0c2 : 0xe6ffff);
      blasterLaserRingMat.color.setHex(fire ? 0xffb366 : 0x8efaff);
      const widthPulse = 1 + Math.sin(elapsed * 30) * 0.16;
      blasterLaserOuter.scale.set(widthPulse, 1, widthPulse);
      const innerPulse = 1 + Math.cos(elapsed * 34) * 0.18;
      blasterLaserInner.scale.set(innerPulse, 1, innerPulse);
      for (let i = 0; i < blasterLaserRings.length; i++) {
        const ring = blasterLaserRings[i];
        ring.rotation.y = elapsed * (i % 2 === 0 ? 6.5 : -6.5) + i;
        const rs = 1 + Math.sin(elapsed * 18 + i * 1.4) * 0.2;
        ring.scale.set(rs, 1, rs);
      }
    },
    setEnchantGlow(active: boolean, fire: boolean) {
      lastEnchantActive = active;
      lastEnchantFire = fire;
      if (fire) {
        bladeMat.emissive.setHex(0xff5a1f);
        bladeMat.emissiveIntensity = 0.74;
        leftBladeMat.emissive.setHex(0xff5a1f);
        leftBladeMat.emissiveIntensity = 0.74;
        arrowTipMat.color.setHex(0xff9c4a);
        arrowTipMat.emissive.setHex(0xff5a1f);
        arrowTipMat.emissiveIntensity = 0.85;
        blasterCoreMat.color.setHex(0xffa44d);
        blasterCoreMat.emissive.setHex(0xff5a1f);
        blasterCoreMat.emissiveIntensity = 1.0;
        endermanCannonCoreMat.emissiveIntensity = 2.15;
        (slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xff9c4a);
        (leftSlashArc.material as THREE.MeshBasicMaterial).color.setHex(0xff9c4a);
      } else if (active) {
        bladeMat.emissive.setHex(0x8e4dff);
        bladeMat.emissiveIntensity = 0.6;
        leftBladeMat.emissive.setHex(0x8e4dff);
        leftBladeMat.emissiveIntensity = 0.6;
        arrowTipMat.color.setHex(0xdcc7ff);
        arrowTipMat.emissive.setHex(0x8e4dff);
        arrowTipMat.emissiveIntensity = 0.6;
        blasterCoreMat.color.setHex(0xd9beff);
        blasterCoreMat.emissive.setHex(0x8e4dff);
        blasterCoreMat.emissiveIntensity = 0.9;
        endermanCannonCoreMat.emissiveIntensity = 2.05;
        (slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xb896ff);
        (leftSlashArc.material as THREE.MeshBasicMaterial).color.setHex(0xb896ff);
      } else {
        bladeMat.emissive.setHex(baseSwordEmissive);
        bladeMat.emissiveIntensity = 0.3;
        leftBladeMat.emissive.setHex(baseSwordEmissive);
        leftBladeMat.emissiveIntensity = 0.3;
        arrowTipMat.color.setHex(0xd0d8e0);
        arrowTipMat.emissive.setHex(0x000000);
        arrowTipMat.emissiveIntensity = 0;
        blasterCoreMat.color.setHex(0x4ef3ff);
        blasterCoreMat.emissive.setHex(0x19c8e6);
        blasterCoreMat.emissiveIntensity = 0.85;
        endermanCannonCoreMat.emissiveIntensity = 1.85;
        (slashArc.material as THREE.MeshBasicMaterial).color.setHex(baseSlashColor);
        (leftSlashArc.material as THREE.MeshBasicMaterial).color.setHex(baseSlashColor);
      }
    },
    setCharacterAppearance(characterId: CharacterId) {
      const meta = getCharacterMeta(characterId);
      const s = meta.scale || 1.0;
      const isTank = meta.id === 'tank_steve';
      bodyGroup.scale.setScalar(s);
      shadow.scale.setScalar(isTank ? s * 1.48 : s);
      dodgeRing.scale.setScalar(isTank ? s * 1.38 : s);
      slashArc.position.y = 1.05 * s;
      leftSlashArc.position.y = 1.2 * s;

      const isSolidGold = meta.id === 'golden_steve' || meta.id === 'gold';
      const hasCore = Boolean(meta.hasCoreAttack);
      const hasJetpack = Boolean(meta.hasFlight);
      const isNatal = meta.id === 'santa_steve';
      const isCommander = meta.id === 'commander_steve';
      const isNinja = meta.id === 'ninja_steve';
      const isGolem = meta.id === 'iron_golem';
      const isOioioi = meta.id === 'oioioi';
      const isUpgraded =
        meta.id === 'upgraded_steve' ||
        meta.id === 'upgraded_large_steve' ||
        meta.id === 'upgraded_super_steve' ||
        meta.id === 'upgraded_titan_steve';
      const isBowSteve = meta.weaponType === 'bow';
      const isBlasterSteve = meta.weaponType === 'blaster';
      const isFists = meta.weaponType === 'fists';
      const isCannon = meta.weaponType === 'cannon';
      const isDualWield = Boolean(meta.dualWield);

      // Hide Steve's base limbs/torso/head when playing as the Iron Golem or Tank Steve model
      const hideBaseHuman = isGolem || isTank;
      steveHeadMesh.visible = !hideBaseHuman;
      steveHeadMesh.rotation.x = isOioioi ? 0.24 : 0;
      torso.visible = !hideBaseHuman;
      belt.visible = !hideBaseHuman && !isOioioi;
      buckle.visible = !hideBaseHuman && !isOioioi;
      leftLeg.visible = !hideBaseHuman;
      leftBoot.visible = !hideBaseHuman;
      rightLeg.visible = !hideBaseHuman;
      rightBoot.visible = !hideBaseHuman;
      const isEndermanCannon = meta.armCannonStyle === 'enderman';
      lSleeve.visible = !hideBaseHuman && !isOioioi;
      lForearm.visible = !hideBaseHuman && !isEndermanCannon && !isOioioi;
      rSleeve.visible = !hideBaseHuman && !isOioioi;
      rForearm.visible = !hideBaseHuman && !isOioioi;

      head.position.set(
        0,
        isGolem ? 1.78 : isOioioi ? 1.56 : 1.67,
        isGolem ? 0.12 : isOioioi ? 0.13 : 0,
      );
      leftLegPivot.position.set(isGolem ? 0.21 : 0.125, 0.72, 0);
      rightLegPivot.position.set(isGolem ? -0.21 : -0.125, 0.72, 0);
      leftArmPivot.position.set(
        isGolem ? 0.66 : isOioioi ? 0.39 : 0.37,
        isGolem ? 1.5 : isOioioi ? 1.42 : 1.37,
        isOioioi ? 0.04 : 0,
      );
      rightArmPivot.position.set(
        isGolem ? -0.66 : isOioioi ? -0.39 : -0.37,
        isGolem ? 1.5 : isOioioi ? 1.42 : 1.37,
        isOioioi ? 0.04 : 0,
      );

      swordGroup.visible = !isBowSteve && !isFists && !isCannon && !isTank;
      swordGroup.position.set(0, -0.58, 0.15);
      leftSwordGroup.visible = !isBowSteve && !isBlasterSteve && !isFists && !isCannon && !isTank && isDualWield;
      bowGroup.visible = isBowSteve;
      quiverGroup.visible = isBowSteve;
      blasterGroup.visible = isBlasterSteve && !isEndermanCannon;
      if (!blasterGroup.visible) blasterLaserGroup.visible = false;
      endermanCannonGroup.visible = isBlasterSteve && isEndermanCannon;
      tankParts.tankGroup.visible = isTank;
      superGear.diamondCoreGroup.visible = hasCore;
      superGear.diamondCoreGroup.position.z = isUpgraded ? 0.172 : 0.14;
      superGear.coreBeamGroup.position.z = isUpgraded ? 0.232 : 0.2;
      superGear.jetpackGroup.visible = hasJetpack;
      superGear.jetpackGroup.position.z = isUpgraded ? -0.18 : -0.15;
      if (!hasCore) superGear.coreBeamGroup.visible = false;
      ninjaHeadbandGroup.visible = isNinja;
      santaParts.group.visible = isNatal;
      ironArmor.helmetGroup.visible = isUpgraded;
      ironArmor.chestGroup.visible = isUpgraded;
      ironArmor.leftPauldron.visible = isUpgraded;
      ironArmor.rightPauldron.visible = isUpgraded;
      commanderParts.capGroup.visible = isCommander;
      commanderParts.chestGroup.visible = isCommander;
      commanderParts.leftEpaulet.visible = isCommander;
      commanderParts.rightEpaulet.visible = isCommander;
      ironGolemParts.headGroup.visible = isGolem;
      ironGolemParts.chestGroup.visible = isGolem;
      ironGolemParts.leftLegGroup.visible = isGolem;
      ironGolemParts.rightLegGroup.visible = isGolem;
      ironGolemParts.leftArmGroup.visible = isGolem;
      ironGolemParts.rightArmGroup.visible = isGolem;
      oioioiParts.eyesGroup.visible = isOioioi;
      oioioiParts.leftArmGroup.visible = isOioioi;
      oioioiParts.rightArmGroup.visible = isOioioi;
      if (isBowSteve || isBlasterSteve || isFists || isCannon) {
        slashArc.visible = false;
        leftSlashArc.visible = false;
      } else if (!isDualWield) {
        leftSlashArc.visible = false;
      }

      const targetFace = isSolidGold
        ? textures.goldenSteveFace
        : isNatal
        ? textures.natalSteveFace
        : isNinja
        ? textures.ninjaSteveFace
        : isGolem
        ? textures.ironGolemFace
        : textures.steveFace;
      const targetHair = isSolidGold
        ? textures.goldenSteveHair
        : isNatal
        ? textures.natalSteveHair
        : isCommander
        ? textures.commanderSteveHair
        : isNinja
        ? textures.ninjaSteveHood
        : isGolem
        ? textures.ironGolemHair
        : textures.steveHair;
      const targetShirt = isSolidGold
        ? textures.goldenSteveShirt
        : isNatal
        ? textures.natalSteveShirt
        : isCommander
        ? textures.commanderSteveShirt
        : isNinja
        ? textures.ninjaSteveShirt
        : isGolem
        ? textures.ironGolemShirt
        : isBowSteve
        ? textures.bowSteveShirt
        : textures.steveShirt;
      const targetPants = isSolidGold
        ? textures.goldenStevePants
        : isNatal
        ? textures.natalStevePants
        : isCommander
        ? textures.commanderStevePants
        : isNinja
        ? textures.ninjaStevePants
        : isGolem
        ? textures.ironGolemPants
        : isBowSteve
        ? textures.bowStevePants
        : textures.stevePants;
      const targetSkin = isSolidGold
        ? textures.goldenSteveSkin
        : isNatal
        ? textures.natalSteveSkin
        : isCommander
        ? textures.commanderSteveSkin
        : isNinja
        ? textures.ninjaSteveSkin
        : isGolem
        ? textures.ironGolemSkin
        : textures.steveSkin;

      if (
        faceMat.map !== targetFace ||
        hairMat.map !== targetHair ||
        shirtMat.map !== targetShirt ||
        pantsMat.map !== targetPants ||
        skinMat.map !== targetSkin
      ) {
        faceMat.map = targetFace;
        hairMat.map = targetHair;
        shirtMat.map = targetShirt;
        pantsMat.map = targetPants;
        skinMat.map = targetSkin;
        faceMat.needsUpdate = true;
        hairMat.needsUpdate = true;
        shirtMat.needsUpdate = true;
        pantsMat.needsUpdate = true;
        skinMat.needsUpdate = true;
      }

      if (isSolidGold) {
        shirtMat.color.setHex(0xffffff);
        pantsMat.color.setHex(0xffffff);
        hairMat.color.setHex(0xffffff);
        skinMat.color.setHex(0xffffff);
        faceMat.color.setHex(0xffffff);
        bootMat.color.setHex(0x9e6c08);
        beltMat.color.setHex(0x754e04);
        buckleMat.color.setHex(0xfff4ad);
        buckleMat.emissive.setHex(0x805d00);
        buckleMat.emissiveIntensity = 0.42;

        shirtMat.metalness = 0.8;
        shirtMat.roughness = 0.2;
        pantsMat.metalness = 0.78;
        pantsMat.roughness = 0.24;
        hairMat.metalness = 0.72;
        hairMat.roughness = 0.28;
        skinMat.metalness = 0.68;
        skinMat.roughness = 0.24;
        faceMat.metalness = 0.64;
        faceMat.roughness = 0.26;
        bootMat.metalness = 0.84;
        bootMat.roughness = 0.2;

        rig.baseEmissiveHex = 0x7a5200;
        rig.baseEmissiveIntensity = 0.26;
      } else {
        shirtMat.color.setHex(meta.shirtHex);
        pantsMat.color.setHex(meta.pantsHex);
        hairMat.color.setHex(meta.hairHex);
        skinMat.color.setHex(meta.skinHex);
        faceMat.color.setHex(meta.skinHex);
        bootMat.color.setHex(
          isNatal
            ? 0x1b1d22
            : isCommander
            ? 0x191d16
            : isNinja
            ? 0x131722
            : isGolem
            ? 0x636d78
            : isOioioi
            ? 0x262226
            : 0x43464b,
        );
        beltMat.color.setHex(
          isNatal ? 0x181a1f : isCommander ? 0x261d14 : isNinja ? 0x9e2320 : isGolem ? 0x4b545e : 0x2f2520,
        );
        buckleMat.color.setHex(meta.accentHex);
        buckleMat.emissive.setHex(0x000000);
        buckleMat.emissiveIntensity = 0;

        hairMat.metalness = isGolem ? 0.5 : 0.0;
        hairMat.roughness = isGolem ? 0.45 : 0.92;
        skinMat.metalness = isGolem ? 0.56 : 0.02;
        skinMat.roughness = isGolem ? 0.44 : 0.82;
        faceMat.metalness = isGolem ? 0.48 : 0.02;
        faceMat.roughness = isGolem ? 0.46 : 0.8;

        if (meta.metallic) {
          shirtMat.metalness = 0.72;
          shirtMat.roughness = 0.28;
          pantsMat.metalness = 0.62;
          pantsMat.roughness = 0.34;
          bootMat.metalness = 0.75;
          bootMat.roughness = 0.26;
        } else {
          shirtMat.metalness = 0.04;
          shirtMat.roughness = 0.78;
          pantsMat.metalness = 0.02;
          pantsMat.roughness = 0.85;
          bootMat.metalness = 0.18;
          bootMat.roughness = 0.72;
        }

        rig.baseEmissiveHex = 0x000000;
        rig.baseEmissiveIntensity = 0;
      }

      for (const m of hitMaterials) {
        m.emissive.setHex(rig.baseEmissiveHex);
        m.emissiveIntensity = rig.baseEmissiveIntensity;
      }
    },
    setSwordVisual(bladeColor: number, edgeColor: number, emissiveColor: number) {
      bladeMat.color.setHex(bladeColor);
      edgeMat.color.setHex(edgeColor);
      guardMat.color.setHex(bladeColor).multiplyScalar(0.55);
      leftBladeMat.color.setHex(bladeColor);
      leftEdgeMat.color.setHex(edgeColor);
      leftGuardMat.color.setHex(bladeColor).multiplyScalar(0.55);
      baseSwordEmissive = emissiveColor;
      baseSlashColor = edgeColor;
      if (!lastEnchantFire && !lastEnchantActive) {
        bladeMat.emissive.setHex(baseSwordEmissive);
        bladeMat.emissiveIntensity = 0.32;
        leftBladeMat.emissive.setHex(baseSwordEmissive);
        leftBladeMat.emissiveIntensity = 0.32;
        (slashArc.material as THREE.MeshBasicMaterial).color.setHex(baseSlashColor);
        (leftSlashArc.material as THREE.MeshBasicMaterial).color.setHex(baseSlashColor);
      }
    },
    dispose() {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
    },
  };
  return rig;
}

export function createZombieRig(
  kind: ZombieKind,
  textures: VoxelTextureLibrary,
  solidRed = false,
): ZombieRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scaleFactor =
    kind === 'runner'
      ? 0.76
      : kind === 'armored'
      ? 1.08
      : kind === 'tnt_blaster'
      ? 1.14
      : kind === 'blaster_zombie'
      ? 1.16
      : kind === 'large_zombie' || kind === 'enderman'
      ? 1.48
      : kind === 'crossover_01_boss'
      ? 1.62
      : kind === 'boss' || kind === 'christmas_boss'
      ? 1.78
      : kind === 'giant_skeleton'
      ? 2.08
      : 1.0;

  bodyGroup.scale.setScalar(scaleFactor);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  let headPivot: THREE.Group;
  let leftArmPivot: THREE.Group;
  let rightArmPivot: THREE.Group;
  let leftLegPivot: THREE.Group;
  let rightLegPivot: THREE.Group;

  if (kind === 'creeper') {
    const skinMat = new THREE.MeshStandardMaterial({
      map: textures.creeperSkin,
      roughness: 0.84,
      metalness: 0.04,
      emissive: 0x0b2608,
      emissiveIntensity: 0.12,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.creeperFace,
      roughness: 0.82,
      metalness: 0.04,
      emissive: 0x0b2608,
      emissiveIntensity: 0.14,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x9bff6e,
      emissive: 0x4dff33,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    flashMaterials.push(skinMat, faceMat, coreMat);

    // Classic 4 blocky Creeper feet grouped into front/back pairs for walk swing
    const footGeo = new THREE.BoxGeometry(0.22, 0.44, 0.22);
    geometries.push(footGeo);

    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0, 0.44, 0.19);
    const frontLeftFoot = new THREE.Mesh(footGeo, skinMat);
    frontLeftFoot.position.set(0.14, -0.22, 0);
    frontLeftFoot.castShadow = true;
    const frontRightFoot = new THREE.Mesh(footGeo, skinMat);
    frontRightFoot.position.set(-0.14, -0.22, 0);
    frontRightFoot.castShadow = true;
    leftLegPivot.add(frontLeftFoot, frontRightFoot);
    bodyGroup.add(leftLegPivot);

    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0, 0.44, -0.19);
    const backLeftFoot = new THREE.Mesh(footGeo, skinMat);
    backLeftFoot.position.set(0.14, -0.22, 0);
    backLeftFoot.castShadow = true;
    const backRightFoot = new THREE.Mesh(footGeo, skinMat);
    backRightFoot.position.set(-0.14, -0.22, 0);
    backRightFoot.castShadow = true;
    rightLegPivot.add(backLeftFoot, backRightFoot);
    bodyGroup.add(rightLegPivot);

    // Tall Creeper torso + subtle glowing volatile core band
    const torsoGeo = new THREE.BoxGeometry(0.46, 0.82, 0.28);
    const coreBandGeo = new THREE.BoxGeometry(0.48, 0.12, 0.3);
    geometries.push(torsoGeo, coreBandGeo);
    const torso = new THREE.Mesh(torsoGeo, skinMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const coreBand = new THREE.Mesh(coreBandGeo, coreMat);
    coreBand.position.y = 0.84;
    bodyGroup.add(coreBand);

    // Large square Creeper head
    headPivot = new THREE.Group();
    headPivot.position.y = 1.26;
    const headGeo = new THREE.BoxGeometry(0.52, 0.52, 0.52);
    geometries.push(headGeo);
    const head = new THREE.Mesh(headGeo, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
    head.position.y = 0.26;
    head.castShadow = true;
    headPivot.add(head);
    bodyGroup.add(headPivot);

    // Armless Creeper keeps empty pivots to satisfy ZombieRig interface
    leftArmPivot = new THREE.Group();
    rightArmPivot = new THREE.Group();
  } else if (kind === 'enderman') {
    const skinMat = new THREE.MeshStandardMaterial({
      map: textures.endermanSkin,
      roughness: 0.72,
      metalness: 0.14,
      emissive: 0x1e082e,
      emissiveIntensity: 0.35,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.endermanFace,
      roughness: 0.65,
      metalness: 0.12,
      emissive: 0x450b63,
      emissiveIntensity: 0.55,
    });
    const voidCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x9b2be0,
      roughness: 0.25,
      metalness: 0.45,
      emissive: 0xc23bff,
      emissiveIntensity: 0.85,
    });
    flashMaterials.push(skinMat, faceMat, voidCrystalMat);

    const legGeo = new THREE.BoxGeometry(0.14, 1.32, 0.14);
    geometries.push(legGeo);

    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0.12, 1.32, 0);
    const lLeg = new THREE.Mesh(legGeo, skinMat);
    lLeg.position.y = -0.66;
    lLeg.castShadow = true;
    leftLegPivot.add(lLeg);
    bodyGroup.add(leftLegPivot);

    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(-0.12, 1.32, 0);
    const rLeg = new THREE.Mesh(legGeo, skinMat);
    rLeg.position.y = -0.66;
    rLeg.castShadow = true;
    rightLegPivot.add(rLeg);
    bodyGroup.add(rightLegPivot);

    const torsoGeo = new THREE.BoxGeometry(0.46, 0.68, 0.24);
    const coreGeo = new THREE.BoxGeometry(0.18, 0.26, 0.27);
    geometries.push(torsoGeo, coreGeo);

    const torso = new THREE.Mesh(torsoGeo, skinMat);
    torso.position.y = 1.66;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const chestCore = new THREE.Mesh(coreGeo, voidCrystalMat);
    chestCore.position.y = 1.68;
    bodyGroup.add(chestCore);

    headPivot = new THREE.Group();
    headPivot.position.y = 2.0;
    const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    geometries.push(headGeo);
    const head = new THREE.Mesh(headGeo, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
    head.position.y = 0.25;
    head.castShadow = true;
    headPivot.add(head);

    // Bright glowing magenta Enderman eyes
    const eyeOuterMat = new THREE.MeshBasicMaterial({ color: 0xd136ff });
    const eyeInnerMat = new THREE.MeshBasicMaterial({ color: 0xfad2ff });
    extraMaterials.push(eyeOuterMat, eyeInnerMat);
    const eyeOuterGeo = new THREE.BoxGeometry(0.17, 0.058, 0.03);
    const eyeInnerGeo = new THREE.BoxGeometry(0.07, 0.058, 0.036);
    geometries.push(eyeOuterGeo, eyeInnerGeo);

    for (const sx of [0.135, -0.135]) {
      const outer = new THREE.Mesh(eyeOuterGeo, eyeOuterMat);
      outer.position.set(sx, 0.24, 0.255);
      const inner = new THREE.Mesh(eyeInnerGeo, eyeInnerMat);
      inner.position.set(sx, 0.24, 0.258);
      headPivot.add(outer, inner);
    }
    bodyGroup.add(headPivot);

    // Long slender arms
    const armGeo = new THREE.BoxGeometry(0.13, 1.28, 0.13);
    const shardGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    geometries.push(armGeo, shardGeo);

    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.31, 1.94, 0);
    leftArmPivot.rotation.x = -Math.PI * 0.24;
    const lArm = new THREE.Mesh(armGeo, skinMat);
    lArm.position.y = -0.62;
    lArm.castShadow = true;
    leftArmPivot.add(lArm);
    const lShard = new THREE.Mesh(shardGeo, voidCrystalMat);
    lShard.position.y = -0.02;
    lShard.rotation.y = Math.PI * 0.25;
    leftArmPivot.add(lShard);
    bodyGroup.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.31, 1.94, 0);
    rightArmPivot.rotation.x = -Math.PI * 0.24;
    const rArm = new THREE.Mesh(armGeo, skinMat);
    rArm.position.y = -0.62;
    rArm.castShadow = true;
    rightArmPivot.add(rArm);
    const rShard = new THREE.Mesh(shardGeo, voidCrystalMat);
    rShard.position.y = -0.02;
    rShard.rotation.y = Math.PI * 0.25;
    rightArmPivot.add(rShard);
    bodyGroup.add(rightArmPivot);
  } else if (
    kind === 'skeleton' ||
    kind === 'red_skeleton' ||
    kind === 'christmas_skeleton' ||
    kind === 'giant_skeleton'
  ) {
    const isChristmasSkel = kind === 'christmas_skeleton';
    const isGiantSkeleton = kind === 'giant_skeleton';
    const boneMat = new THREE.MeshStandardMaterial({
      map: textures.skeletonBone,
      color: isGiantSkeleton ? 0xd8cfc2 : 0xffffff,
      roughness: 0.78,
      metalness: 0.06,
    });
    const skullFaceMat = new THREE.MeshStandardMaterial({
      map: isChristmasSkel ? textures.christmasSkeletonFace : textures.skeletonFace,
      color: isGiantSkeleton ? 0xd8cfc2 : 0xffffff,
      roughness: 0.74,
      metalness: 0.06,
      emissive: isGiantSkeleton ? 0x3b0805 : 0x000000,
      emissiveIntensity: isGiantSkeleton ? 0.35 : 0,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: isGiantSkeleton ? 0x241f29 : 0x3b3d42,
      roughness: 0.88,
    });
    const bowWoodMat = new THREE.MeshStandardMaterial({
      color: isGiantSkeleton ? 0x2b2129 : isChristmasSkel ? 0xa3221d : 0x6b431f,
      roughness: isGiantSkeleton ? 0.58 : 0.82,
      metalness: isGiantSkeleton ? 0.25 : 0,
    });
    const bowStringMat = new THREE.MeshStandardMaterial({
      color: isGiantSkeleton ? 0xff7666 : 0xf0ede2,
      emissive: isGiantSkeleton ? 0xff2b1f : 0x000000,
      emissiveIntensity: isGiantSkeleton ? 0.55 : 0,
      roughness: 0.9,
    });
    flashMaterials.push(boneMat, skullFaceMat, spineMat, bowWoodMat, bowStringMat);

    const legGeo = new THREE.BoxGeometry(0.13, 0.72, 0.13);
    geometries.push(legGeo);

    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0.125, 0.72, 0);
    const lLeg = new THREE.Mesh(legGeo, boneMat);
    lLeg.position.y = -0.36;
    lLeg.castShadow = true;
    leftLegPivot.add(lLeg);
    bodyGroup.add(leftLegPivot);

    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(-0.125, 0.72, 0);
    const rLeg = new THREE.Mesh(legGeo, boneMat);
    rLeg.position.y = -0.36;
    rLeg.castShadow = true;
    rightLegPivot.add(rLeg);
    bodyGroup.add(rightLegPivot);

    // Skeletal torso: narrow spine + 3 horizontal bone ribs + pelvis
    const spineGeo = new THREE.BoxGeometry(0.14, 0.68, 0.14);
    const ribGeo = new THREE.BoxGeometry(0.46, 0.09, 0.24);
    const pelvisGeo = new THREE.BoxGeometry(0.42, 0.12, 0.22);
    geometries.push(spineGeo, ribGeo, pelvisGeo);

    const spine = new THREE.Mesh(spineGeo, spineMat);
    spine.position.y = 1.07;
    spine.castShadow = true;
    bodyGroup.add(spine);

    for (const ry of [1.34, 1.18, 1.02]) {
      const rib = new THREE.Mesh(ribGeo, boneMat);
      rib.position.y = ry;
      rib.castShadow = true;
      bodyGroup.add(rib);
    }

    const pelvis = new THREE.Mesh(pelvisGeo, boneMat);
    pelvis.position.y = 0.76;
    pelvis.castShadow = true;
    bodyGroup.add(pelvis);

    headPivot = new THREE.Group();
    headPivot.position.y = 1.42;
    const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    geometries.push(headGeo);
    const head = new THREE.Mesh(headGeo, [boneMat, boneMat, boneMat, boneMat, skullFaceMat, boneMat]);
    head.position.y = 0.25;
    head.castShadow = true;
    headPivot.add(head);
    bodyGroup.add(headPivot);

    // Thin bone arms holding a voxel bow aimed forward
    const armGeo = new THREE.BoxGeometry(0.13, 0.68, 0.13);
    geometries.push(armGeo);

    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.32, 1.35, 0);
    leftArmPivot.rotation.x = -Math.PI * 0.42;
    const lArm = new THREE.Mesh(armGeo, boneMat);
    lArm.position.y = -0.28;
    lArm.castShadow = true;
    leftArmPivot.add(lArm);
    bodyGroup.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.32, 1.35, 0);
    rightArmPivot.rotation.x = -Math.PI * 0.48;
    const rArm = new THREE.Mesh(armGeo, boneMat);
    rArm.position.y = -0.28;
    rArm.castShadow = true;
    rightArmPivot.add(rArm);

    // Voxel bow attached to Skeleton's right hand
    const bowGroup = new THREE.Group();
    const bowGripGeo = new THREE.BoxGeometry(0.07, 0.24, 0.08);
    const bowLimbGeo = new THREE.BoxGeometry(0.065, 0.26, 0.07);
    const bowTipGeo = new THREE.BoxGeometry(0.06, 0.18, 0.065);
    const bowStrGeo = new THREE.BoxGeometry(0.02, 0.92, 0.02);
    geometries.push(bowGripGeo, bowLimbGeo, bowTipGeo, bowStrGeo);

    const grip = new THREE.Mesh(bowGripGeo, bowWoodMat);
    grip.position.set(0, 0, 0.18);
    const upLimb = new THREE.Mesh(bowLimbGeo, bowWoodMat);
    upLimb.position.set(0, 0.22, 0.12);
    const loLimb = new THREE.Mesh(bowLimbGeo, bowWoodMat);
    loLimb.position.set(0, -0.22, 0.12);
    const upTip = new THREE.Mesh(bowTipGeo, bowWoodMat);
    upTip.position.set(0, 0.4, 0.03);
    const loTip = new THREE.Mesh(bowTipGeo, bowWoodMat);
    loTip.position.set(0, -0.4, 0.03);
    const bowStr = new THREE.Mesh(bowStrGeo, bowStringMat);
    bowStr.position.set(0, 0, -0.02);
    bowGroup.add(grip, upLimb, loLimb, upTip, loTip, bowStr);
    bowGroup.rotation.x = Math.PI * 0.5;
    bowGroup.position.set(0, -0.58, 0.12);
    rightArmPivot.add(bowGroup);
    bodyGroup.add(rightArmPivot);

    if (isChristmasSkel) {
      const santaRedMat = new THREE.MeshStandardMaterial({ color: 0xc92420, roughness: 0.78 });
      const santaFurMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.88 });
      const scarfGreenMat = new THREE.MeshStandardMaterial({ color: 0x22823a, roughness: 0.84 });
      flashMaterials.push(santaRedMat, santaFurMat, scarfGreenMat);

      // Festive scarf around skeletal neck
      const scarfNeckGeo = new THREE.BoxGeometry(0.46, 0.11, 0.28);
      const scarfTailGeo = new THREE.BoxGeometry(0.14, 0.34, 0.08);
      const brimGeo = new THREE.BoxGeometry(0.56, 0.13, 0.56);
      const baseCapGeo = new THREE.BoxGeometry(0.48, 0.15, 0.48);
      const midCapGeo = new THREE.BoxGeometry(0.35, 0.14, 0.35);
      const topCapGeo = new THREE.BoxGeometry(0.22, 0.13, 0.22);
      const tailTipGeo = new THREE.BoxGeometry(0.14, 0.13, 0.16);
      const pomGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
      geometries.push(scarfNeckGeo, scarfTailGeo, brimGeo, baseCapGeo, midCapGeo, topCapGeo, tailTipGeo, pomGeo);

      const scarfNeck = new THREE.Mesh(scarfNeckGeo, santaRedMat);
      scarfNeck.position.set(0, 1.38, 0);
      scarfNeck.castShadow = true;
      bodyGroup.add(scarfNeck);

      const scarfTail = new THREE.Mesh(scarfTailGeo, scarfGreenMat);
      scarfTail.position.set(0.14, 1.2, 0.15);
      scarfTail.castShadow = true;
      bodyGroup.add(scarfTail);

      const brim = new THREE.Mesh(brimGeo, santaFurMat);
      brim.position.set(0, 0.46, 0);
      brim.castShadow = true;
      const baseCap = new THREE.Mesh(baseCapGeo, santaRedMat);
      baseCap.position.set(0, 0.59, -0.01);
      baseCap.castShadow = true;
      const midCap = new THREE.Mesh(midCapGeo, santaRedMat);
      midCap.position.set(0, 0.72, -0.05);
      midCap.castShadow = true;
      const topCap = new THREE.Mesh(topCapGeo, santaRedMat);
      topCap.position.set(0, 0.82, -0.11);
      topCap.castShadow = true;
      const tailTip = new THREE.Mesh(tailTipGeo, santaRedMat);
      tailTip.position.set(0, 0.8, -0.24);
      tailTip.castShadow = true;
      const pom = new THREE.Mesh(pomGeo, santaFurMat);
      pom.position.set(0, 0.76, -0.34);
      pom.castShadow = true;
      headPivot.add(brim, baseCap, midCap, topCap, tailTip, pom);
    }

    if (isGiantSkeleton) {
      const darkArmorMat = new THREE.MeshStandardMaterial({
        color: 0x26212e,
        metalness: 0.7,
        roughness: 0.3,
      });
      const crimsonCrystalMat = new THREE.MeshStandardMaterial({
        color: 0xff3b2f,
        emissive: 0xff261b,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.35,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3224 });
      flashMaterials.push(darkArmorMat, crimsonCrystalMat);
      extraMaterials.push(eyeMat);

      const coreGeo = new THREE.BoxGeometry(0.2, 0.28, 0.26);
      const pauldronGeo = new THREE.BoxGeometry(0.26, 0.22, 0.26);
      const crownBaseGeo = new THREE.BoxGeometry(0.56, 0.11, 0.56);
      const spikeGeo = new THREE.BoxGeometry(0.09, 0.2, 0.09);
      const eyeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.03);
      geometries.push(coreGeo, pauldronGeo, crownBaseGeo, spikeGeo, eyeGeo);

      const ribCore = new THREE.Mesh(coreGeo, crimsonCrystalMat);
      ribCore.position.set(0, 1.16, 0.02);
      bodyGroup.add(ribCore);

      const lPauldron = new THREE.Mesh(pauldronGeo, darkArmorMat);
      lPauldron.position.y = -0.02;
      lPauldron.castShadow = true;
      leftArmPivot.add(lPauldron);

      const rPauldron = new THREE.Mesh(pauldronGeo, darkArmorMat);
      rPauldron.position.y = -0.02;
      rPauldron.castShadow = true;
      rightArmPivot.add(rPauldron);

      const crownBase = new THREE.Mesh(crownBaseGeo, darkArmorMat);
      crownBase.position.y = 0.52;
      headPivot.add(crownBase);

      const spikeCoords = [
        [-0.2, 0.65, 0.2],
        [0.2, 0.65, 0.2],
        [0, 0.68, 0.22],
        [-0.2, 0.65, -0.2],
        [0.2, 0.65, -0.2],
      ];
      for (const [sx, sy, sz] of spikeCoords) {
        const sp = new THREE.Mesh(spikeGeo, crimsonCrystalMat);
        sp.position.set(sx, sy, sz);
        headPivot.add(sp);
      }

      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(0.12, 0.24, 0.256);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(-0.12, 0.24, 0.256);
      headPivot.add(lEye, rEye);
    }
  } else if (kind === 'crossover_01_boss') {
    // Oioioi 3 (Crossover 01): horror Steve-like figure with glowing crimson eyes and elongated hanging arms
    const skinMat = new THREE.MeshStandardMaterial({
      map: textures.steveSkin,
      color: 0xc29876,
      roughness: 0.86,
      metalness: 0.02,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.steveFace,
      color: 0xb88b68,
      roughness: 0.84,
      metalness: 0.02,
      emissive: 0x3b0505,
      emissiveIntensity: 0.35,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      map: textures.steveHair,
      color: 0x2b1c12,
      roughness: 0.94,
      metalness: 0.0,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      map: textures.steveShirt,
      color: 0x2f8f88,
      roughness: 0.82,
      metalness: 0.04,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: textures.stevePants,
      color: 0x393370,
      roughness: 0.88,
      metalness: 0.02,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x181520,
      roughness: 0.72,
      metalness: 0.16,
    });
    flashMaterials.push(skinMat, faceMat, hairMat, shirtMat, pantsMat, bootMat);

    const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.24);
    const bootGeo = new THREE.BoxGeometry(0.255, 0.16, 0.255);
    const torsoGeo = new THREE.BoxGeometry(0.5, 0.7, 0.26);
    const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    geometries.push(legGeo, bootGeo, torsoGeo, headGeo);

    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0.125, 0.72, 0);
    const lLeg = new THREE.Mesh(legGeo, pantsMat);
    lLeg.position.y = -0.36;
    lLeg.castShadow = true;
    const lBoot = new THREE.Mesh(bootGeo, bootMat);
    lBoot.position.y = -0.64;
    leftLegPivot.add(lLeg, lBoot);
    bodyGroup.add(leftLegPivot);

    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(-0.125, 0.72, 0);
    const rLeg = new THREE.Mesh(legGeo, pantsMat);
    rLeg.position.y = -0.36;
    rLeg.castShadow = true;
    const rBoot = new THREE.Mesh(bootGeo, bootMat);
    rBoot.position.y = -0.64;
    rightLegPivot.add(rLeg, rBoot);
    bodyGroup.add(rightLegPivot);

    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 1.07;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const oioioi3Parts = buildOioioiParts(shirtMat, skinMat, 'red');
    extraMaterials.push(...oioioi3Parts.extraMaterials);

    headPivot = new THREE.Group();
    headPivot.position.set(0, 1.42, 0);
    const headMats = [hairMat, hairMat, hairMat, skinMat, faceMat, hairMat];
    const headMesh = new THREE.Mesh(headGeo, headMats);
    headMesh.position.y = 0.25;
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    oioioi3Parts.eyesGroup.visible = true;
    headMesh.add(oioioi3Parts.eyesGroup);
    headPivot.add(headMesh);
    bodyGroup.add(headPivot);

    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.375, 1.38, 0);
    oioioi3Parts.leftArmGroup.visible = true;
    leftArmPivot.add(oioioi3Parts.leftArmGroup);
    bodyGroup.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.375, 1.38, 0);
    oioioi3Parts.rightArmGroup.visible = true;
    rightArmPivot.add(oioioi3Parts.rightArmGroup);
    bodyGroup.add(rightArmPivot);
  } else {
    const skinTex =
      kind === 'runner'
        ? textures.zombieRunnerSkin
        : kind === 'tnt_blaster'
        ? textures.tntBlasterSkin
        : kind === 'blaster_zombie'
        ? textures.blasterZombieSkin
        : kind === 'large_zombie'
        ? textures.largeZombieSkin
        : kind === 'boss' || kind === 'christmas_boss'
        ? textures.zombieBossSkin
        : textures.zombieSkin;
    const faceTex =
      kind === 'runner'
        ? textures.zombieRunnerFace
        : kind === 'tnt_blaster'
        ? textures.tntBlasterFace
        : kind === 'blaster_zombie'
        ? textures.blasterZombieFace
        : kind === 'large_zombie'
        ? textures.largeZombieFace
        : kind === 'boss'
        ? textures.zombieBossFace
        : kind === 'christmas_zombie'
        ? textures.christmasZombieFace
        : kind === 'christmas_boss'
        ? textures.christmasBossFace
        : textures.zombieFace;

    const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.88, metalness: 0.02 });
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.85,
      metalness: 0.02,
      emissive:
        kind === 'boss' || kind === 'christmas_boss'
          ? 0x440800
          : kind === 'tnt_blaster'
          ? 0x3b0f04
          : kind === 'blaster_zombie'
          ? 0x093b47
          : kind === 'large_zombie'
          ? 0x361904
          : 0x000000,
      emissiveIntensity:
        kind === 'boss' || kind === 'christmas_boss'
          ? 0.45
          : kind === 'tnt_blaster' || kind === 'blaster_zombie'
          ? 0.32
          : kind === 'large_zombie'
          ? 0.28
          : 0,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      map:
        kind === 'tnt_blaster'
          ? textures.tntBlasterShirt
          : kind === 'blaster_zombie'
          ? textures.blasterZombieShirt
          : kind === 'large_zombie'
          ? textures.largeZombieShirt
          : kind === 'christmas_zombie'
          ? textures.christmasZombieShirt
          : kind === 'christmas_boss'
          ? textures.christmasBossShirt
          : textures.zombieShirt,
      color: kind === 'runner' ? 0x99d990 : kind === 'boss' ? 0x4b425e : 0xffffff,
      roughness: 0.86,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      map:
        kind === 'christmas_zombie' || kind === 'christmas_boss'
          ? textures.christmasPants
          : textures.zombiePants,
      roughness: 0.9,
    });

    flashMaterials.push(skinMat, faceMat, shirtMat, pantsMat);

    const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.24);
    geometries.push(legGeo);

    leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(0.125, 0.72, 0);
    const lLeg = new THREE.Mesh(legGeo, pantsMat);
    lLeg.position.y = -0.36;
    lLeg.castShadow = true;
    leftLegPivot.add(lLeg);
    bodyGroup.add(leftLegPivot);

    rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(-0.125, 0.72, 0);
    const rLeg = new THREE.Mesh(legGeo, pantsMat);
    rLeg.position.y = -0.36;
    rLeg.castShadow = true;
    rightLegPivot.add(rLeg);
    bodyGroup.add(rightLegPivot);

    const torsoGeo = new THREE.BoxGeometry(0.5, 0.7, 0.26);
    geometries.push(torsoGeo);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 1.07;
    torso.castShadow = true;
    bodyGroup.add(torso);

    headPivot = new THREE.Group();
    headPivot.position.y = 1.42;
    const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    geometries.push(headGeo);
    const head = new THREE.Mesh(headGeo, [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
    head.position.y = 0.25;
    head.castShadow = true;
    headPivot.add(head);
    bodyGroup.add(headPivot);

    // Arms stretched forward (iconic zombie pose!)
    const armGeo = new THREE.BoxGeometry(0.22, 0.68, 0.22);
    geometries.push(armGeo);

    leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(0.36, 1.35, 0);
    leftArmPivot.rotation.x = -Math.PI * 0.45;
    const lArm = new THREE.Mesh(armGeo, skinMat);
    lArm.position.y = -0.28;
    lArm.castShadow = true;
    leftArmPivot.add(lArm);
    bodyGroup.add(leftArmPivot);

    rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.36, 1.35, 0);
    rightArmPivot.rotation.x = -Math.PI * 0.45;
    const rArm = new THREE.Mesh(armGeo, skinMat);
    rArm.position.y = -0.28;
    rArm.castShadow = true;
    rightArmPivot.add(rArm);
    bodyGroup.add(rightArmPivot);

    // Distinct composite armor/weapon silhouettes per variant
    if (kind === 'armored') {
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0xcbd2d8,
        metalness: 0.86,
        roughness: 0.24,
      });
      flashMaterials.push(ironMat);

      const helmTopGeo = new THREE.BoxGeometry(0.57, 0.22, 0.57);
      const helmRimGeo = new THREE.BoxGeometry(0.58, 0.14, 0.12);
      const chestGeo = new THREE.BoxGeometry(0.56, 0.56, 0.32);
      const pauldronGeo = new THREE.BoxGeometry(0.28, 0.22, 0.28);
      geometries.push(helmTopGeo, helmRimGeo, chestGeo, pauldronGeo);

      const helmTop = new THREE.Mesh(helmTopGeo, ironMat);
      helmTop.position.y = 0.44;
      helmTop.castShadow = true;
      headPivot.add(helmTop);

      const helmBack = new THREE.Mesh(helmRimGeo, ironMat);
      helmBack.position.set(0, 0.26, -0.24);
      headPivot.add(helmBack);

      const chest = new THREE.Mesh(chestGeo, ironMat);
      chest.position.y = 1.12;
      chest.castShadow = true;
      bodyGroup.add(chest);

      const lPauld = new THREE.Mesh(pauldronGeo, ironMat);
      lPauld.position.y = -0.05;
      leftArmPivot.add(lPauld);

      const rPauld = new THREE.Mesh(pauldronGeo, ironMat);
      rPauld.position.y = -0.05;
      rightArmPivot.add(rPauld);
    } else if (kind === 'tnt_blaster') {
      const gunMetalMat = new THREE.MeshStandardMaterial({
        color: 0x333840,
        metalness: 0.78,
        roughness: 0.3,
      });
      const hazardRedMat = new THREE.MeshStandardMaterial({
        color: 0xd63327,
        metalness: 0.32,
        roughness: 0.45,
      });
      const muzzleGlowMat = new THREE.MeshStandardMaterial({
        color: 0xff922b,
        emissive: 0xff511a,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      const tntSideMat = new THREE.MeshStandardMaterial({ map: textures.tntSide, roughness: 0.8 });
      const tntTopMat = new THREE.MeshStandardMaterial({ map: textures.tntTop, roughness: 0.8 });
      flashMaterials.push(gunMetalMat, hazardRedMat, muzzleGlowMat, tntSideMat, tntTopMat);

      // TNT Backpack crate on zombie's back
      const tntPackGeo = new THREE.BoxGeometry(0.42, 0.42, 0.32);
      const vestGeo = new THREE.BoxGeometry(0.56, 0.52, 0.3);
      const visorGeo = new THREE.BoxGeometry(0.54, 0.14, 0.54);
      geometries.push(tntPackGeo, vestGeo, visorGeo);

      const tntPack = new THREE.Mesh(tntPackGeo, [
        tntSideMat,
        tntSideMat,
        tntTopMat,
        tntTopMat,
        tntSideMat,
        tntSideMat,
      ]);
      tntPack.position.set(0, 1.14, -0.28);
      tntPack.castShadow = true;
      bodyGroup.add(tntPack);

      const vest = new THREE.Mesh(vestGeo, hazardRedMat);
      vest.position.y = 1.12;
      bodyGroup.add(vest);

      const visor = new THREE.Mesh(visorGeo, gunMetalMat);
      visor.position.y = 0.44;
      headPivot.add(visor);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4824 });
      extraMaterials.push(eyeMat);
      const eyeGeo = new THREE.BoxGeometry(0.12, 0.06, 0.03);
      geometries.push(eyeGeo);
      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(0.11, 0.24, 0.255);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(-0.11, 0.24, 0.255);
      headPivot.add(lEye, rEye);

      // Chunky TNT Blaster Cannon attached to right arm (pointing forward when arm is raised)
      const blasterGroup = new THREE.Group();
      const bodyBlasterGeo = new THREE.BoxGeometry(0.28, 0.62, 0.28);
      const muzzleRingGeo = new THREE.BoxGeometry(0.32, 0.12, 0.32);
      const coreStripGeo = new THREE.BoxGeometry(0.3, 0.24, 0.12);
      const loadedTntGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
      geometries.push(bodyBlasterGeo, muzzleRingGeo, coreStripGeo, loadedTntGeo);

      const blasterBody = new THREE.Mesh(bodyBlasterGeo, gunMetalMat);
      blasterBody.castShadow = true;
      blasterGroup.add(blasterBody);

      const muzzleRing = new THREE.Mesh(muzzleRingGeo, hazardRedMat);
      muzzleRing.position.y = -0.32;
      blasterGroup.add(muzzleRing);

      const coreStrip = new THREE.Mesh(coreStripGeo, muzzleGlowMat);
      coreStrip.position.y = -0.05;
      blasterGroup.add(coreStrip);

      const loadedTnt = new THREE.Mesh(loadedTntGeo, [
        tntSideMat,
        tntSideMat,
        tntTopMat,
        tntTopMat,
        tntSideMat,
        tntSideMat,
      ]);
      loadedTnt.position.y = -0.4;
      blasterGroup.add(loadedTnt);

      blasterGroup.position.set(0, -0.44, 0.06);
      rightArmPivot.add(blasterGroup);
    } else if (kind === 'blaster_zombie') {
      const armorMat = new THREE.MeshStandardMaterial({
        map: textures.blasterCamo,
        roughness: 0.42,
        metalness: 0.48,
      });
      const darkAlloyMat = new THREE.MeshStandardMaterial({
        color: 0x1c222b,
        metalness: 0.78,
        roughness: 0.28,
      });
      const plasmaGlowMat = new THREE.MeshStandardMaterial({
        color: 0x40f4ff,
        emissive: 0x17b5ff,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      });
      flashMaterials.push(armorMat, darkAlloyMat, plasmaGlowMat);

      const chestGeo = new THREE.BoxGeometry(0.56, 0.56, 0.31);
      const packGeo = new THREE.BoxGeometry(0.36, 0.44, 0.22);
      const packCoreGeo = new THREE.BoxGeometry(0.16, 0.28, 0.25);
      const helmGeo = new THREE.BoxGeometry(0.54, 0.16, 0.54);
      const visorBandGeo = new THREE.BoxGeometry(0.55, 0.1, 0.12);
      geometries.push(chestGeo, packGeo, packCoreGeo, helmGeo, visorBandGeo);

      const chest = new THREE.Mesh(chestGeo, armorMat);
      chest.position.y = 1.11;
      chest.castShadow = true;
      bodyGroup.add(chest);

      const pack = new THREE.Mesh(packGeo, darkAlloyMat);
      pack.position.set(0, 1.14, -0.22);
      pack.castShadow = true;
      bodyGroup.add(pack);

      const packCore = new THREE.Mesh(packCoreGeo, plasmaGlowMat);
      packCore.position.set(0, 1.14, -0.23);
      bodyGroup.add(packCore);

      const helm = new THREE.Mesh(helmGeo, darkAlloyMat);
      helm.position.y = 0.44;
      headPivot.add(helm);

      const visorBand = new THREE.Mesh(visorBandGeo, plasmaGlowMat);
      visorBand.position.set(0, 0.25, 0.22);
      headPivot.add(visorBand);

      // Sleek cyber plasma blaster mounted on right forearm
      const barrelGeo = new THREE.BoxGeometry(0.24, 0.66, 0.26);
      const railGeo = new THREE.BoxGeometry(0.28, 0.12, 0.3);
      const coreStripGeo = new THREE.BoxGeometry(0.12, 0.42, 0.3);
      const muzzleTipGeo = new THREE.BoxGeometry(0.18, 0.12, 0.18);
      geometries.push(barrelGeo, railGeo, coreStripGeo, muzzleTipGeo);

      const blasterGroup = new THREE.Group();
      const barrel = new THREE.Mesh(barrelGeo, darkAlloyMat);
      barrel.castShadow = true;
      blasterGroup.add(barrel);

      const rail = new THREE.Mesh(railGeo, armorMat);
      rail.position.y = -0.22;
      blasterGroup.add(rail);

      const coreStrip = new THREE.Mesh(coreStripGeo, plasmaGlowMat);
      coreStrip.position.y = -0.06;
      blasterGroup.add(coreStrip);

      const muzzleTip = new THREE.Mesh(muzzleTipGeo, plasmaGlowMat);
      muzzleTip.position.y = -0.36;
      blasterGroup.add(muzzleTip);

      blasterGroup.position.set(0, -0.44, 0.06);
      rightArmPivot.add(blasterGroup);
    } else if (kind === 'large_zombie') {
      const ironPlateMat = new THREE.MeshStandardMaterial({
        color: 0x5c646d,
        metalness: 0.72,
        roughness: 0.34,
      });
      const leatherMat = new THREE.MeshStandardMaterial({
        color: 0x452d20,
        metalness: 0.12,
        roughness: 0.82,
      });
      flashMaterials.push(ironPlateMat, leatherMat);

      // Broad brute chest + iron shoulder pauldrons + heavy forearm gauntlets
      const chestGeo = new THREE.BoxGeometry(0.64, 0.68, 0.36);
      const strapGeo = new THREE.BoxGeometry(0.66, 0.14, 0.38);
      const pauldronGeo = new THREE.BoxGeometry(0.32, 0.28, 0.32);
      const gauntletGeo = new THREE.BoxGeometry(0.28, 0.3, 0.28);
      const browGeo = new THREE.BoxGeometry(0.55, 0.14, 0.55);
      geometries.push(chestGeo, strapGeo, pauldronGeo, gauntletGeo, browGeo);

      const chest = new THREE.Mesh(chestGeo, leatherMat);
      chest.position.y = 1.09;
      chest.castShadow = true;
      bodyGroup.add(chest);

      const beltStrap = new THREE.Mesh(strapGeo, ironPlateMat);
      beltStrap.position.y = 0.84;
      bodyGroup.add(beltStrap);

      const lPauld = new THREE.Mesh(pauldronGeo, ironPlateMat);
      lPauld.position.y = -0.02;
      leftArmPivot.add(lPauld);

      const rPauld = new THREE.Mesh(pauldronGeo, ironPlateMat);
      rPauld.position.y = -0.02;
      rightArmPivot.add(rPauld);

      const lGauntlet = new THREE.Mesh(gauntletGeo, ironPlateMat);
      lGauntlet.position.y = -0.46;
      leftArmPivot.add(lGauntlet);

      const rGauntlet = new THREE.Mesh(gauntletGeo, ironPlateMat);
      rGauntlet.position.y = -0.46;
      rightArmPivot.add(rGauntlet);

      const brow = new THREE.Mesh(browGeo, ironPlateMat);
      brow.position.y = 0.45;
      headPivot.add(brow);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff8826 });
      extraMaterials.push(eyeMat);
      const eyeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.03);
      geometries.push(eyeGeo);
      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(0.11, 0.24, 0.255);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(-0.11, 0.24, 0.255);
      headPivot.add(lEye, rEye);
    } else if (kind === 'boss') {
      const obsMat = new THREE.MeshStandardMaterial({
        color: 0x261f33,
        metalness: 0.55,
        roughness: 0.35,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf0be3c,
        metalness: 0.9,
        roughness: 0.18,
        emissive: 0x5c3c00,
        emissiveIntensity: 0.25,
      });
      flashMaterials.push(obsMat, goldMat);

      const chestGeo = new THREE.BoxGeometry(0.6, 0.58, 0.36);
      const pauldronGeo = new THREE.BoxGeometry(0.32, 0.28, 0.32);
      const crownBaseGeo = new THREE.BoxGeometry(0.56, 0.12, 0.56);
      const spikeGeo = new THREE.BoxGeometry(0.1, 0.18, 0.1);
      geometries.push(chestGeo, pauldronGeo, crownBaseGeo, spikeGeo);

      const chest = new THREE.Mesh(chestGeo, obsMat);
      chest.position.y = 1.12;
      chest.castShadow = true;
      bodyGroup.add(chest);

      const lP = new THREE.Mesh(pauldronGeo, goldMat);
      lP.position.y = -0.02;
      leftArmPivot.add(lP);
      const rP = new THREE.Mesh(pauldronGeo, goldMat);
      rP.position.y = -0.02;
      rightArmPivot.add(rP);

      const crown = new THREE.Mesh(crownBaseGeo, goldMat);
      crown.position.y = 0.54;
      headPivot.add(crown);
      const spikeCoords = [
        [-0.2, 0.66, 0.2],
        [0.2, 0.66, 0.2],
        [0, 0.69, 0.22],
        [-0.2, 0.66, -0.2],
        [0.2, 0.66, -0.2],
      ];
      for (const [sx, sy, sz] of spikeCoords) {
        const sp = new THREE.Mesh(spikeGeo, goldMat);
        sp.position.set(sx, sy, sz);
        headPivot.add(sp);
      }

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
      extraMaterials.push(eyeMat);
      const eyeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.03);
      geometries.push(eyeGeo);
      const lEye = new THREE.Mesh(eyeGeo, eyeMat);
      lEye.position.set(0.11, 0.24, 0.255);
      const rEye = new THREE.Mesh(eyeGeo, eyeMat);
      rEye.position.set(-0.11, 0.24, 0.255);
      headPivot.add(lEye, rEye);
    } else if (kind === 'christmas_zombie' || kind === 'christmas_boss') {
      const santaRedMat = new THREE.MeshStandardMaterial({ color: 0xc92420, roughness: 0.78 });
      const santaFurMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.88 });
      flashMaterials.push(santaRedMat, santaFurMat);

      const brimGeo = new THREE.BoxGeometry(0.56, 0.13, 0.56);
      const baseCapGeo = new THREE.BoxGeometry(0.48, 0.15, 0.48);
      const midCapGeo = new THREE.BoxGeometry(0.35, 0.14, 0.35);
      const topCapGeo = new THREE.BoxGeometry(0.22, 0.13, 0.22);
      const tailTipGeo = new THREE.BoxGeometry(0.14, 0.13, 0.16);
      const pomGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
      const cuffGeo = new THREE.BoxGeometry(0.26, 0.12, 0.26);
      geometries.push(brimGeo, baseCapGeo, midCapGeo, topCapGeo, tailTipGeo, pomGeo, cuffGeo);

      const brim = new THREE.Mesh(brimGeo, santaFurMat);
      brim.position.set(0, 0.46, 0);
      brim.castShadow = true;
      const baseCap = new THREE.Mesh(baseCapGeo, santaRedMat);
      baseCap.position.set(0, 0.59, -0.01);
      baseCap.castShadow = true;
      const midCap = new THREE.Mesh(midCapGeo, santaRedMat);
      midCap.position.set(0, 0.72, -0.05);
      midCap.castShadow = true;
      const topCap = new THREE.Mesh(topCapGeo, santaRedMat);
      topCap.position.set(0, 0.82, -0.11);
      topCap.castShadow = true;
      const tailTip = new THREE.Mesh(tailTipGeo, santaRedMat);
      tailTip.position.set(0, 0.8, -0.24);
      tailTip.castShadow = true;
      const pom = new THREE.Mesh(pomGeo, santaFurMat);
      pom.position.set(0, 0.76, -0.34);
      pom.castShadow = true;
      headPivot.add(brim, baseCap, midCap, topCap, tailTip, pom);

      const lCuff = new THREE.Mesh(cuffGeo, santaFurMat);
      lCuff.position.y = -0.04;
      leftArmPivot.add(lCuff);
      const rCuff = new THREE.Mesh(cuffGeo, santaFurMat);
      rCuff.position.y = -0.04;
      rightArmPivot.add(rCuff);

      if (kind === 'christmas_boss') {
        const goldMat = new THREE.MeshStandardMaterial({
          color: 0xf0be3c,
          metalness: 0.9,
          roughness: 0.18,
          emissive: 0x5c3c00,
          emissiveIntensity: 0.28,
        });
        flashMaterials.push(goldMat);

        const coatGeo = new THREE.BoxGeometry(0.6, 0.58, 0.34);
        const furCollarGeo = new THREE.BoxGeometry(0.56, 0.14, 0.32);
        const beltBuckleGeo = new THREE.BoxGeometry(0.2, 0.14, 0.36);
        const pauldronGeo = new THREE.BoxGeometry(0.32, 0.24, 0.32);
        const hatBandGeo = new THREE.BoxGeometry(0.5, 0.06, 0.5);
        const eyeGeo = new THREE.BoxGeometry(0.11, 0.06, 0.03);
        geometries.push(coatGeo, furCollarGeo, beltBuckleGeo, pauldronGeo, hatBandGeo, eyeGeo);

        const coat = new THREE.Mesh(coatGeo, santaRedMat);
        coat.position.y = 1.11;
        coat.castShadow = true;
        bodyGroup.add(coat);

        const furCollar = new THREE.Mesh(furCollarGeo, santaFurMat);
        furCollar.position.y = 1.38;
        furCollar.castShadow = true;
        bodyGroup.add(furCollar);

        const beltBuckle = new THREE.Mesh(beltBuckleGeo, goldMat);
        beltBuckle.position.y = 0.84;
        bodyGroup.add(beltBuckle);

        const lP = new THREE.Mesh(pauldronGeo, goldMat);
        lP.position.y = 0.02;
        leftArmPivot.add(lP);
        const rP = new THREE.Mesh(pauldronGeo, goldMat);
        rP.position.y = 0.02;
        rightArmPivot.add(rP);

        const hatBand = new THREE.Mesh(hatBandGeo, goldMat);
        hatBand.position.set(0, 0.53, -0.01);
        headPivot.add(hatBand);

        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
        extraMaterials.push(eyeMat);
        const lEye = new THREE.Mesh(eyeGeo, eyeMat);
        lEye.position.set(0.11, 0.24, 0.255);
        const rEye = new THREE.Mesh(eyeGeo, eyeMat);
        rEye.position.set(-0.11, 0.24, 0.255);
        headPivot.add(lEye, rEye);
      }
    }
  }

  // Contact shadow
  const shadowRadius = kind === 'enderman' ? 0.54 * scaleFactor : 0.48 * scaleFactor;
  const shadow = makeShadowMesh(textures.contactShadow, shadowRadius);
  root.add(shadow);

  // Subtle burning overlay box (Fire Aspect enchantment)
  const fireHeight = (kind === 'enderman' ? 1.65 : 1.1) * scaleFactor;
  const fireGeo = new THREE.BoxGeometry(0.62 * scaleFactor, fireHeight, 0.42 * scaleFactor);
  const fireMat = new THREE.MeshBasicMaterial({
    color: 0xff6e24,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  geometries.push(fireGeo);
  extraMaterials.push(fireMat);
  const fireMesh = new THREE.Mesh(fireGeo, fireMat);
  fireMesh.position.y = (kind === 'enderman' ? 1.3 : 0.9) * scaleFactor;
  fireMesh.visible = false;
  root.add(fireMesh);

  // Compact floating HP bar (hidden while full HP, hidden for bosses which use top HUD)
  const barW = 0.92 * Math.max(0.9, scaleFactor * 0.85);
  const bgGeo = new THREE.PlaneGeometry(barW, 0.11);
  const bgMat = new THREE.MeshBasicMaterial({ color: 0x111412, side: THREE.DoubleSide });
  const fillGeo = new THREE.PlaneGeometry(barW - 0.04, 0.07);
  fillGeo.translate((barW - 0.04) / 2, 0, 0);
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xdf3d33, side: THREE.DoubleSide });
  geometries.push(bgGeo, fillGeo);
  extraMaterials.push(bgMat, fillMat);

  const hpBarBg = new THREE.Mesh(bgGeo, bgMat);
  hpBarBg.position.y = (kind === 'enderman' ? 2.75 : 2.15) * scaleFactor;
  hpBarBg.visible = false;
  const hpBarFill = new THREE.Mesh(fillGeo, fillMat);
  hpBarFill.position.set(-(barW - 0.04) / 2, 0, 0.005);
  hpBarBg.add(hpBarFill);
  root.add(hpBarBg);

  const effectiveSolidRed = solidRed || kind === 'red_zombie' || kind === 'red_skeleton';
  const isEnemyRed = kind === 'red_zombie' || kind === 'red_skeleton';
  if (effectiveSolidRed) {
    const redBodyMat = new THREE.MeshStandardMaterial({
      color: 0xe61919,
      emissive: 0x700606,
      emissiveIntensity: 0.45,
      roughness: 0.45,
      metalness: 0.14,
    });
    const redEyeMat = new THREE.MeshBasicMaterial({ color: 0xff4c3d });
    extraMaterials.push(...flashMaterials, redEyeMat);
    bodyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const allBasic = mats.every((m) => m instanceof THREE.MeshBasicMaterial);
        obj.material = allBasic ? redEyeMat : redBodyMat;
      }
    });
    flashMaterials.length = 0;
    flashMaterials.push(redBodyMat);
    fillMat.color.setHex(isEnemyRed ? 0xdf3d33 : 0x5be84d);
  }

  const baseColors = flashMaterials.map((m) => m.color.clone());

  return {
    root,
    bodyGroup,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    shadow,
    hpBarBg,
    hpBarFill,
    fireMesh,
    flashMaterials,
    baseColors,
    scaleFactor,
    dispose() {
      geometries.forEach((g) => g.dispose());
      flashMaterials.forEach((m) => m.dispose());
      extraMaterials.forEach((m) => m.dispose());
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
    },
  };
}
