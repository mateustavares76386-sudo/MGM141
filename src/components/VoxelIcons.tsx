import React from 'react';

export function PixelHeart({
  state,
}: {
  state: 'full' | 'half' | 'empty';
}) {
  const fill = '#e0312b';
  const highlight = '#ff857e';
  const shade = '#9c1b17';

  return (
    <svg
      width="18"
      height="16"
      viewBox="0 0 9 8"
      className="shrink-0"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      <path
        d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1V0z"
        fill="#141414"
      />
      <path
        d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z"
        fill="#2b1d1d"
      />
      {state === 'full' && (
        <>
          <path
            d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1V1z"
            fill={fill}
          />
          <rect x="2" y="2" width="1" height="1" fill={highlight} />
          <path d="M7 2h1v2H7v1H6v1H5v1H4V6h1V5h1V4h1V2z" fill={shade} />
        </>
      )}
      {state === 'half' && (
        <>
          <path d="M1 1h2v1h1v5H4V6H3V5H2V4H1V1z" fill={fill} />
          <rect x="2" y="2" width="1" height="1" fill={highlight} />
        </>
      )}
    </svg>
  );
}

const SWORD_PALETTES: Record<
  string,
  { dark: string; main: string; highlight: string; guardDark: string; guardMid: string }
> = {
  netherite_sword: {
    dark: '#3b3145',
    main: '#594b66',
    highlight: '#b88ae6',
    guardDark: '#26202b',
    guardMid: '#44394f',
  },
  emerald_sword: {
    dark: '#1fa34f',
    main: '#35db72',
    highlight: '#b0ffce',
    guardDark: '#125c2c',
    guardMid: '#1f8744',
  },
  golden_sword: {
    dark: '#d6a01a',
    main: '#ffd042',
    highlight: '#fff4b0',
    guardDark: '#805a08',
    guardMid: '#b88212',
  },
  diamond_sword: {
    dark: '#2bc7d4',
    main: '#3be2ef',
    highlight: '#b4fcff',
    guardDark: '#136a70',
    guardMid: '#1a8d96',
  },
};

export function VoxelSwordIcon({
  size = 32,
  enchanted = false,
  fire = false,
  swordId = 'diamond_sword',
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
  swordId?: string;
}) {
  const pal = SWORD_PALETTES[swordId] ?? SWORD_PALETTES.diamond_sword;
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Blade */}
      <rect x="12" y="1" width="3" height="3" fill={pal.dark} />
      <rect x="13" y="2" width="1" height="1" fill={pal.highlight} />
      <rect x="10" y="3" width="3" height="3" fill={pal.main} />
      <rect x="11" y="4" width="1" height="1" fill={pal.highlight} />
      <rect x="8" y="5" width="3" height="3" fill={pal.dark} />
      <rect x="9" y="6" width="1" height="1" fill={pal.highlight} />
      <rect x="6" y="7" width="3" height="3" fill={pal.main} />
      <rect x="7" y="8" width="1" height="1" fill={pal.highlight} />
      {/* Guard */}
      <rect x="3" y="8" width="2" height="2" fill={pal.guardDark} />
      <rect x="5" y="9" width="2" height="2" fill={pal.guardMid} />
      <rect x="6" y="11" width="2" height="2" fill={pal.guardDark} />
      {/* Grip */}
      <rect x="3" y="11" width="2" height="2" fill="#7c522c" />
      <rect x="1" y="13" width="2" height="2" fill={pal.guardDark} />
      {fire && <rect x="11" y="2" width="2" height="2" fill="#ff9e42" opacity="0.88" />}
    </svg>
  );
}

export function VoxelBowIcon({
  size = 32,
  enchanted = false,
  fire = false,
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
}) {
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Curved oak bow limbs */}
      <rect x="4" y="1" width="3" height="2" fill="#5c3a1b" />
      <rect x="7" y="2" width="3" height="2" fill="#8a5a2b" />
      <rect x="9" y="3" width="2" height="2" fill="#c9a04c" />
      <rect x="10" y="5" width="2" height="2" fill="#8a5a2b" />
      <rect x="11" y="7" width="2" height="3" fill="#5c3a1b" />
      <rect x="10" y="10" width="2" height="2" fill="#8a5a2b" />
      <rect x="8" y="12" width="2" height="2" fill="#5c3a1b" />
      {/* Bowstring */}
      <rect x="3" y="3" width="1" height="2" fill="#ede9dc" />
      <rect x="4" y="5" width="1" height="2" fill="#ede9dc" />
      <rect x="5" y="7" width="1" height="2" fill="#ede9dc" />
      <rect x="6" y="9" width="1" height="2" fill="#ede9dc" />
      <rect x="7" y="11" width="1" height="2" fill="#ede9dc" />
      {/* Nocked arrow diagonal */}
      <rect x="2" y="12" width="2" height="2" fill="#f4f6f8" />
      <rect x="4" y="10" width="2" height="2" fill="#a37343" />
      <rect x="6" y="8" width="2" height="2" fill="#a37343" />
      <rect x="8" y="6" width="2" height="2" fill="#a37343" />
      <rect x="10" y="4" width="2" height="2" fill="#a37343" />
      {/* Arrowhead */}
      <rect x="12" y="1" width="3" height="3" fill={fire ? '#ff8426' : '#dce4ec'} />
      <rect x="13" y="2" width="1" height="1" fill={fire ? '#fff3a8' : '#ffffff'} />
    </svg>
  );
}

export function VoxelDualSwordIcon({
  size = 32,
  enchanted = false,
  fire = false,
  swordId = 'diamond_sword',
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
  swordId?: string;
}) {
  const pal = SWORD_PALETTES[swordId] ?? SWORD_PALETTES.diamond_sword;
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Left sword (angled top-left to bottom-right) */}
      <rect x="1" y="1" width="2" height="2" fill={pal.dark} />
      <rect x="2" y="2" width="2" height="2" fill={pal.main} />
      <rect x="4" y="4" width="2" height="2" fill={pal.dark} />
      <rect x="6" y="6" width="2" height="2" fill={pal.main} />
      <rect x="8" y="8" width="2" height="2" fill={pal.dark} />
      <rect x="10" y="9" width="2" height="2" fill={pal.guardMid} />
      <rect x="9" y="10" width="2" height="2" fill={pal.guardDark} />
      <rect x="12" y="12" width="2" height="2" fill="#7c522c" />
      <rect x="13" y="13" width="2" height="2" fill={pal.guardDark} />

      {/* Right sword (angled top-right to bottom-left) */}
      <rect x="13" y="1" width="2" height="2" fill={pal.dark} />
      <rect x="12" y="2" width="2" height="2" fill={pal.highlight} />
      <rect x="10" y="4" width="2" height="2" fill={pal.main} />
      <rect x="8" y="6" width="2" height="2" fill={pal.highlight} />
      <rect x="6" y="8" width="2" height="2" fill={pal.main} />
      <rect x="4" y="9" width="2" height="2" fill={pal.guardMid} />
      <rect x="5" y="10" width="2" height="2" fill={pal.guardDark} />
      <rect x="2" y="12" width="2" height="2" fill="#7c522c" />
      <rect x="1" y="13" width="2" height="2" fill={pal.guardDark} />

      {fire && (
        <>
          <rect x="2" y="2" width="2" height="2" fill="#ff9e42" opacity="0.88" />
          <rect x="12" y="2" width="2" height="2" fill="#ff9e42" opacity="0.88" />
        </>
      )}
    </svg>
  );
}

export function VoxelBlasterIcon({
  size = 32,
  enchanted = false,
  fire = false,
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
}) {
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : 'drop-shadow(0 0 5px rgba(78, 243, 255, 0.6))';

  const coreColor = fire ? '#ff8b38' : enchanted ? '#c496ff' : '#4ef3ff';
  const coreLight = fire ? '#ffe29a' : enchanted ? '#ecd8ff' : '#c6fcff';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Blaster barrel & body */}
      <rect x="2" y="5" width="9" height="4" fill="#3a434f" />
      <rect x="3" y="4" width="7" height="1" fill="#5e6b7c" />
      <rect x="11" y="5" width="3" height="3" fill="#272e38" />
      {/* Glowing energy core + muzzle */}
      <rect x="4" y="6" width="5" height="2" fill={coreColor} />
      <rect x="5" y="6" width="2" height="1" fill={coreLight} />
      <rect x="13" y="5" width="2" height="3" fill={coreColor} />
      <rect x="14" y="6" width="1" height="1" fill={coreLight} />
      {/* Grip & trigger guard */}
      <rect x="3" y="9" width="3" height="4" fill="#232830" />
      <rect x="6" y="9" width="2" height="1" fill="#4f5966" />
    </svg>
  );
}

export function VoxelFistIcon({
  size = 32,
  enchanted = false,
  fire = false,
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
}) {
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Knuckles & upper iron gauntlet */}
      <rect x="3" y="2" width="10" height="3" fill="#cfd6dd" />
      <rect x="3" y="2" width="10" height="1" fill="#edf2f7" />
      <rect x="5" y="4" width="1" height="2" fill="#7c8794" />
      <rect x="8" y="4" width="1" height="2" fill="#7c8794" />
      <rect x="11" y="4" width="1" height="2" fill="#7c8794" />
      {/* Clenched fist block + thumb */}
      <rect x="3" y="5" width="10" height="5" fill="#b4bec8" />
      <rect x="2" y="6" width="2" height="4" fill="#8f9aa5" />
      <rect x="4" y="8" width="8" height="2" fill="#78828e" />
      {/* Moss vine accent + wrist cuff */}
      <rect x="10" y="6" width="2" height="2" fill="#57803b" />
      <rect x="4" y="10" width="8" height="4" fill="#636d78" />
      <rect x="5" y="11" width="6" height="1" fill="#9ba6b2" />
      {fire && <rect x="4" y="2" width="8" height="2" fill="#ff9e42" opacity="0.72" />}
    </svg>
  );
}

export function VoxelCoreIcon({
  size = 32,
  active = false,
}: {
  size?: number;
  active?: boolean;
}) {
  const glow = active
    ? 'drop-shadow(0 0 8px rgba(78, 243, 255, 0.95))'
    : 'drop-shadow(0 0 5px rgba(78, 243, 255, 0.7))';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Dark steel octagon frame */}
      <rect x="4" y="1" width="8" height="14" fill="#1d2530" />
      <rect x="1" y="4" width="14" height="8" fill="#1d2530" />
      <rect x="2" y="2" width="12" height="12" fill="#2f3b4a" />
      {/* Inner recessed energy ring */}
      <rect x="3" y="3" width="10" height="10" fill="#0d1821" />
      <rect x="5" y="2" width="6" height="1" fill="#4ef3ff" />
      <rect x="5" y="13" width="6" height="1" fill="#4ef3ff" />
      <rect x="2" y="5" width="1" height="6" fill="#4ef3ff" />
      <rect x="13" y="5" width="1" height="6" fill="#4ef3ff" />
      {/* Glowing diamond energy crystal */}
      <rect x="6" y="4" width="4" height="8" fill="#1ecbe0" />
      <rect x="4" y="6" width="8" height="4" fill="#1ecbe0" />
      <rect x="5" y="5" width="6" height="6" fill="#4ef3ff" />
      <rect x="6" y="6" width="4" height="4" fill="#c6fcff" />
      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

export function VoxelJetpackIcon({
  size = 24,
  active = false,
}: {
  size?: number;
  active?: boolean;
}) {
  const glow = active
    ? 'drop-shadow(0 0 8px rgba(78, 243, 255, 0.95))'
    : 'drop-shadow(0 0 4px rgba(190, 224, 245, 0.5))';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Twin iron block thrusters + center bridge */}
      <rect x="2" y="2" width="5" height="9" fill="#d8dee4" />
      <rect x="9" y="2" width="5" height="9" fill="#d8dee4" />
      <rect x="2" y="2" width="5" height="2" fill="#f3f6f8" />
      <rect x="9" y="2" width="5" height="2" fill="#f3f6f8" />
      <rect x="7" y="4" width="2" height="5" fill="#6f7b87" />
      <rect x="3" y="5" width="3" height="2" fill="#9ba6b2" />
      <rect x="10" y="5" width="3" height="2" fill="#9ba6b2" />
      {/* Nozzles */}
      <rect x="3" y="10" width="3" height="2" fill="#2d3640" />
      <rect x="10" y="10" width="3" height="2" fill="#2d3640" />
      {/* Thruster flames */}
      <rect x="3" y="12" width="3" height={active ? 3 : 2} fill="#4ef3ff" />
      <rect x="10" y="12" width="3" height={active ? 3 : 2} fill="#4ef3ff" />
      <rect x="4" y="12" width="1" height={active ? 2 : 1} fill="#ffffff" />
      <rect x="11" y="12" width="1" height={active ? 2 : 1} fill="#ffffff" />
    </svg>
  );
}

export function VoxelSummonIcon({
  size = 24,
  active = false,
}: {
  size?: number;
  active?: boolean;
}) {
  const glow = active
    ? 'drop-shadow(0 0 6px rgba(242, 201, 76, 0.85))'
    : 'drop-shadow(0 0 3px rgba(0, 0, 0, 0.45))';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Olive general peaked cap crown */}
      <rect x="2" y="3" width="12" height="3" fill="#4b5f33" />
      <rect x="3" y="2" width="10" height="2" fill="#5e7640" />
      <rect x="3" y="6" width="10" height="3" fill="#374725" />
      {/* Gold hat band & star crest */}
      <rect x="3" y="8" width="10" height="1" fill="#f2c94c" />
      <rect x="7" y="4" width="2" height="2" fill="#f2c94c" />
      <rect x="7.5" y="3.5" width="1" height="3" fill="#ffe985" />
      {/* Black glossy visor */}
      <rect x="3" y="9" width="10" height="2" fill="#141812" />
      <rect x="4" y="9.5" width="8" height="0.8" fill="#2b3328" />
      {/* Rally chevron stripes below cap */}
      <rect x="5" y="12" width="6" height="1" fill="#b42d28" />
      <rect x="6" y="13.5" width="4" height="1" fill="#f2c94c" />
    </svg>
  );
}

export function VoxelTankCannonIcon({
  size = 32,
  enchanted = false,
  fire = false,
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
}) {
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.9))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : 'drop-shadow(0 0 4px rgba(255, 148, 46, 0.55))';

  const blast = fire ? '#ff7029' : enchanted ? '#c496ff' : '#ff9c38';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Olive armored turret */}
      <rect x="1" y="4" width="7" height="5" fill="#4b5e38" />
      <rect x="2" y="3" width="5" height="1" fill="#627a49" />
      <rect x="1" y="8" width="7" height="1" fill="#344226" />
      {/* Cannon barrel & muzzle brake */}
      <rect x="8" y="5" width="6" height="3" fill="#5c6670" />
      <rect x="8" y="5" width="6" height="1" fill="#828d98" />
      <rect x="13" y="4" width="2" height="5" fill="#262c33" />
      <rect x="15" y="5" width="1" height="3" fill={blast} />
      {/* Lower hull + caterpillar treads */}
      <rect x="1" y="9" width="9" height="2" fill="#344226" />
      <rect x="0" y="11" width="11" height="3" fill="#1e2224" />
      <rect x="1" y="12" width="2" height="1" fill="#7c8794" />
      <rect x="4" y="12" width="2" height="1" fill="#7c8794" />
      <rect x="7" y="12" width="2" height="1" fill="#7c8794" />
    </svg>
  );
}

export function VoxelEndermanCannonIcon({
  size = 32,
  enchanted = false,
  fire = false,
}: {
  size?: number;
  enchanted?: boolean;
  fire?: boolean;
}) {
  const glow = fire
    ? 'drop-shadow(0 0 6px rgba(255, 118, 42, 0.95))'
    : enchanted
    ? 'drop-shadow(0 0 6px rgba(176, 118, 255, 0.9))'
    : 'drop-shadow(0 0 5px rgba(255, 140, 46, 0.7))';

  const coreOuter = enchanted && !fire ? '#c97cff' : '#ff7b14';
  const coreInner = enchanted && !fire ? '#f3ddff' : '#fff0a6';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Shoulder collar + thick white/light-grey cylindrical cannon barrel */}
      <rect x="1" y="5" width="2" height="6" fill="#4b545f" />
      <rect x="3" y="4" width="7" height="8" fill="#dce2ea" />
      <rect x="3" y="5" width="7" height="2" fill="#eef3f8" />
      <rect x="3" y="10" width="7" height="2" fill="#b4bec8" />
      <rect x="5" y="4" width="1" height="8" fill="#4b545f" />
      <rect x="9" y="4" width="2" height="8" fill="#4b545f" />
      <rect x="11" y="5" width="1" height="6" fill="#1e242b" />
      {/* 4 flared white claws around glowing fiery orange muzzle core */}
      <rect x="11" y="2" width="2" height="2" fill="#dce2ea" />
      <rect x="13" y="1" width="2" height="2" fill="#eef3f8" />
      <rect x="11" y="12" width="2" height="2" fill="#b4bec8" />
      <rect x="13" y="13" width="2" height="2" fill="#dce2ea" />
      <rect x="12" y="5" width="2" height="6" fill={coreOuter} />
      <rect x="13" y="6" width="2" height="4" fill={coreInner} />
    </svg>
  );
}

export function VoxelOioioiIcon({
  size = 32,
  mode = 'burn',
}: {
  size?: number;
  mode?: 'burn' | 'transform';
}) {
  const isTransform = mode === 'transform';
  const glow = isTransform
    ? 'drop-shadow(0 0 6px rgba(230, 25, 25, 0.9))'
    : 'drop-shadow(0 0 6px rgba(94, 255, 82, 0.85))';
  const auraOuter = isTransform ? '#e61919' : '#ff7729';
  const auraInner = isTransform ? '#ff7066' : '#ffe078';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      style={{ imageRendering: 'pixelated', filter: glow }}
      aria-hidden="true"
    >
      {/* Hunched dark-haired Steve head + bright glowing neon-green eyes */}
      <rect x="4" y="1" width="8" height="7" fill="#c99672" />
      <rect x="4" y="1" width="8" height="2" fill="#3b2618" />
      <rect x="4" y="3" width="1" height="2" fill="#3b2618" />
      <rect x="11" y="3" width="1" height="2" fill="#3b2618" />
      <rect x="5" y="4" width="2" height="2" fill="#5eff52" />
      <rect x="9" y="4" width="2" height="2" fill="#5eff52" />
      <rect x="5.5" y="4.5" width="1" height="1" fill="#d8ffd4" />
      <rect x="9.5" y="4.5" width="1" height="1" fill="#d8ffd4" />
      {/* Cyan shirt & long hanging clawed arms */}
      <rect x="4" y="8" width="8" height="5" fill="#149ea8" />
      <rect x="1" y="8" width="3" height="3" fill="#149ea8" />
      <rect x="12" y="8" width="3" height="3" fill="#149ea8" />
      <rect x="1" y="11" width="2" height="4" fill="#c99672" />
      <rect x="13" y="11" width="2" height="4" fill="#c99672" />
      {/* Flame / Crimson transformation emblem at core */}
      <rect x="6" y="10" width="4" height="5" fill={auraOuter} />
      <rect x="7" y="11" width="2" height="3" fill={auraInner} />
    </svg>
  );
}
