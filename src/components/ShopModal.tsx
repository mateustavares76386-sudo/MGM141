import React, { useEffect } from 'react';
import { Award, Check, Clock, Coins, Lock, LogIn, Store, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CHARACTER_CATALOG,
  CharacterId,
  CharacterMeta,
  getBadgeMeta,
  getItemMeta,
  SHOP_CHARACTER_CATALOG,
} from '../firebase/catalog';
import { UserAccount } from '../firebase/userService';

import type { PointsSyncState } from '../App';

interface ShopModalProps {
  open: boolean;
  user: User | null;
  account: UserAccount | null;
  authLoading: boolean;
  buyingId: CharacterId | null;
  feedback: { tone: 'ok' | 'err'; text: string } | null;
  pendingPoints?: number;
  pointsSyncState?: PointsSyncState;
  pointsSyncError?: string | null;
  onRetrySync?: () => void;
  onClose: () => void;
  onBuy: (characterId: CharacterId) => void;
  onEquip: (characterId: CharacterId) => void;
  onPreview: (characterId: CharacterId | null) => void;
  onSignIn: () => void;
}

interface Palette {
  hair: string;
  skin: string;
  eyes: string;
  shirt: string;
  shirtShade: string;
  belt: string;
  buckle: string;
  pants: string;
  boots: string;
}

function getSpritePalette(id: CharacterId): Palette {
  switch (id) {
    case 'alex':
      return {
        hair: '#c96528',
        skin: '#f2cba9',
        eyes: '#3b7a2a',
        shirt: '#5fa845',
        shirtShade: '#4a8734',
        belt: '#5c3e24',
        buckle: '#8a623c',
        pants: '#6b5742',
        boots: '#3d352e',
      };
    case 'zombie_hunter':
      return {
        hair: '#24211f',
        skin: '#e0b792',
        eyes: '#2d6e58',
        shirt: '#257a5b',
        shirtShade: '#1a5c44',
        belt: '#1c2421',
        buckle: '#54e3a5',
        pants: '#28302d',
        boots: '#171c1a',
      };
    case 'knight':
      return {
        hair: '#6e7782',
        skin: '#e8c5a5',
        eyes: '#2e4e73',
        shirt: '#c8d1db',
        shirtShade: '#9aa5b2',
        belt: '#4b5561',
        buckle: '#3b78b8',
        pants: '#838e9c',
        boots: '#525b66',
      };
    case 'golden_steve':
      return {
        hair: '#a67008',
        skin: '#f7c948',
        eyes: '#7a4b00',
        shirt: '#ffd247',
        shirtShade: '#cf9511',
        belt: '#754e04',
        buckle: '#fff4ad',
        pants: '#d99f18',
        boots: '#946306',
      };
    case 'gold':
      return {
        hair: '#c79216',
        skin: '#f0c79e',
        eyes: '#593e06',
        shirt: '#f5c73b',
        shirtShade: '#cfa01f',
        belt: '#7a5709',
        buckle: '#fff2a6',
        pants: '#d49d1a',
        boots: '#8c620a',
      };
    case 'nether':
      return {
        hair: '#261f2b',
        skin: '#cca080',
        eyes: '#d93c36',
        shirt: '#483c50',
        shirtShade: '#312838',
        belt: '#1e1824',
        buckle: '#d93c36',
        pants: '#2e2636',
        boots: '#1b1521',
      };
    case 'bow_steve':
      return {
        hair: '#3b2618',
        skin: '#c99672',
        eyes: '#3b3c8f',
        shirt: '#367a44',
        shirtShade: '#295e34',
        belt: '#4a311a',
        buckle: '#d9b14a',
        pants: '#5c4632',
        boots: '#3d3024',
      };
    case 'ninja_steve':
      return {
        hair: '#191e2b',
        skin: '#c89b72',
        eyes: '#41409a',
        shirt: '#1b202e',
        shirtShade: '#141822',
        belt: '#b82824',
        buckle: '#cbd4e0',
        pants: '#161a26',
        boots: '#11141d',
      };
    case 'iron_golem':
      return {
        hair: '#8f99a3',
        skin: '#cfd6dd',
        eyes: '#e62c24',
        shirt: '#d6dde3',
        shirtShade: '#9aa4b0',
        belt: '#57616b',
        buckle: '#57803b',
        pants: '#b9c2cb',
        boots: '#68737e',
      };
    case 'super_steve':
      return {
        hair: '#000000',
        skin: '#000000',
        eyes: '#000000',
        shirt: '#000000',
        shirtShade: '#000000',
        belt: '#000000',
        buckle: '#000000',
        pants: '#000000',
        boots: '#000000',
      };
    case 'santa_steve':
      return {
        hair: '#eef2f6',
        skin: '#c89b72',
        eyes: '#41409a',
        shirt: '#c92420',
        shirtShade: '#a81916',
        belt: '#181a1f',
        buckle: '#ffd247',
        pants: '#b8201c',
        boots: '#1b1d22',
      };
    case 'commander_steve':
      return {
        hair: '#2e2016',
        skin: '#c99672',
        eyes: '#3b3c8f',
        shirt: '#465934',
        shirtShade: '#364628',
        belt: '#261d14',
        buckle: '#f2c94c',
        pants: '#2d3822',
        boots: '#191d16',
      };
    case 'tank_steve':
      return {
        hair: '#3b2618',
        skin: '#c99672',
        eyes: '#3b3c8f',
        shirt: '#4b5e38',
        shirtShade: '#344226',
        belt: '#262c33',
        buckle: '#e6be45',
        pants: '#1e2224',
        boots: '#5c6670',
      };
    case 'oioioi':
      return {
        hair: '#3b2618',
        skin: '#c99672',
        eyes: '#5eff52',
        shirt: '#149ea8',
        shirtShade: '#0f7d85',
        belt: '#241c4a',
        buckle: '#493994',
        pants: '#3b2f80',
        boots: '#242024',
      };
    case 'titan_steve':
    case 'upgraded_titan_steve':
    case 'upgraded_steve':
    case 'upgraded_large_steve':
    case 'large_steve':
    case 'steve':
    default:
      return {
        hair: '#3b2618',
        skin: '#c99672',
        eyes: '#3b3c8f',
        shirt: '#149ea8',
        shirtShade: '#0f7d85',
        belt: '#382a1e',
        buckle: '#d9b94f',
        pants: '#3a4b9c',
        boots: '#4a4a4f',
      };
  }
}

function VoxelCharacterSprite({
  meta,
  locked = false,
}: {
  meta: CharacterMeta;
  locked?: boolean;
}) {
  const isSuper = meta.id === 'super_steve';
  const isSuperLocked = isSuper && locked;
  const isSuperUnlocked = isSuper && !locked;
  const hasCore = Boolean(meta.hasCoreAttack) && !isSuperLocked;
  const hasJetpack = Boolean(meta.hasFlight) && !isSuperLocked;
  const isNatal = meta.id === 'santa_steve';
  const p = getSpritePalette(isSuperUnlocked ? 'steve' : meta.id);
  const isUnknown = Boolean(meta.hidePhoto);
  const isGolden = meta.id === 'golden_steve';
  const isCommander = meta.id === 'commander_steve';
  const isOioioi = meta.id === 'oioioi';
  const isTank = meta.id === 'tank_steve';
  const isTitan = meta.id === 'titan_steve' || meta.id === 'upgraded_titan_steve';
  const isGolem = meta.id === 'iron_golem';
  const isLarge = meta.id === 'large_steve' || meta.id === 'upgraded_large_steve' || isGolem;
  const isNinja = meta.id === 'ninja_steve';
  const isUpgraded =
    meta.id === 'upgraded_steve' ||
    meta.id === 'upgraded_large_steve' ||
    meta.id === 'upgraded_super_steve' ||
    meta.id === 'upgraded_titan_steve';
  const isBow = meta.weaponType === 'bow';
  const isBlaster = meta.weaponType === 'blaster';
  const isEndermanCannon = meta.armCannonStyle === 'enderman';
  const isDual = Boolean(meta.dualWield);

  if (isUnknown) {
    return (
      <div className="relative h-28 w-full flex items-center justify-center border bg-[#0d1015] border-[#2d3646]/75 pt-3 pb-2 overflow-hidden">
        {meta.comingSoon && locked && (
          <span className="absolute top-2 left-2 z-20 px-2 py-0.5 bg-[#1b2c42] border border-[#5ea2eb]/60 text-[10px] font-display tracking-wider text-[#bfe0ff]">
            EM BREVE
          </span>
        )}
        <div
          className="flex flex-col items-center justify-center gap-1 select-none"
          aria-hidden="true"
        >
          <span className="font-display text-3xl text-white/25 leading-none">?</span>
          <span className="text-[10px] uppercase tracking-widest text-white/30 font-medium">
            Sem foto
          </span>
        </div>
      </div>
    );
  }

  // True scale proportions against the dashed Steve 1× reference line without clipping h-28
  const baseHeight = isTitan ? 40 : isTank ? 62 : isOioioi ? 60 : isLarge ? 60 : 72;
  const renderedHeight = Math.round(baseHeight * meta.scale);
  const svgViewBox = isTank
    ? '-5 0 26 28'
    : isEndermanCannon
    ? '-2 0 24 28'
    : isBlaster
    ? isUpgraded
      ? '-2 -1 23 29'
      : '-2 0 23 28'
    : isGolem
    ? '-3.5 -2 23 30'
    : isNatal
    ? '-2 -4 20 32'
    : isCommander
    ? '-2 -2 20 30'
    : isUpgraded
    ? '-2 -1 20 29'
    : '-2 0 20 28';
  const [vbW, vbH] = isTank
    ? [26, 28]
    : isEndermanCannon
    ? [24, 28]
    : isBlaster
    ? isUpgraded
      ? [23, 29]
      : [23, 28]
    : isGolem
    ? [23, 30]
    : isNatal
    ? [20, 32]
    : isCommander
    ? [20, 30]
    : isUpgraded
    ? [20, 29]
    : [20, 28];
  const renderedWidth = Math.round((renderedHeight * vbW) / vbH);

  return (
    <div
      className={`relative h-28 w-full flex items-end justify-center border pt-3 pb-2 overflow-hidden ${
        isGolden && !locked
          ? 'bg-[#1f190b] border-[#f7c948]/45'
          : isCommander && !locked
          ? 'bg-[#151c10] border-[#8aa35a]/55'
          : isTank && !locked
          ? 'bg-[#151d12] border-[#9ab863]/55'
          : (isSuperUnlocked || (hasCore && !locked))
          ? 'bg-[#0f1f26] border-[#4ef3ff]/65'
          : isSuperLocked
          ? 'bg-[#1f2630] border-[#3d82f6]/50'
          : isNatal
          ? 'bg-[#211214] border-[#d63630]/55'
          : isEndermanCannon && !locked
          ? 'bg-[#1e1812] border-[#ff8c2e]/65'
          : isNinja && !locked
          ? 'bg-[#121621] border-[#c42b27]/50'
          : isBlaster && !locked
          ? 'bg-[#111c20] border-[#3ce4ef]/50'
          : isGolem && !locked
          ? 'bg-[#161c1a] border-[#c8d4de]/55'
          : isOioioi && !locked
          ? 'bg-[#111b13] border-[#5eff52]/60'
          : isUpgraded && !locked
          ? 'bg-[#161c22] border-[#b7c4d1]/50'
          : isTitan && !locked
          ? 'bg-[#121f22] border-[#19a3a8]/55'
          : 'bg-[#121614] border-white/10'
      }`}
    >
      {meta.comingSoon && locked && (
        <span className="absolute top-2 left-2 z-20 px-2 py-0.5 bg-[#1b2c42] border border-[#5ea2eb]/60 text-[10px] font-display tracking-wider text-[#bfe0ff]">
          EM BREVE
        </span>
      )}
      {/* Subtle voxel ground shadow line */}
      <div
        className="absolute bottom-1.5 left-1/2 -translate-x-1/2 h-2 bg-black/55 rounded-full"
        style={{ width: Math.round(renderedWidth * 0.92) }}
        aria-hidden="true"
      />
      {/* Reference dashed height marker for normal Steve so Large Steve's extra size reads instantly */}
      {meta.scale > 1.1 && (
        <div
          className="absolute left-3 right-3 border-t border-dashed border-white/20 pointer-events-none flex justify-end"
          style={{ bottom: `${baseHeight + 8}px` }}
          aria-hidden="true"
        >
          <span className="text-[9px] text-white/45 -mt-3.5 pr-0.5 tabular-nums">Steve 1×</span>
        </div>
      )}
      <svg
        viewBox={svgViewBox}
        width={renderedWidth}
        height={renderedHeight}
        shapeRendering="crispEdges"
        className={`relative z-10 ${
          isSuperLocked
            ? 'drop-shadow-[0_0_6px_rgba(255,255,255,0.14)]'
            : isSuperUnlocked
            ? 'drop-shadow-[0_0_8px_rgba(78,243,255,0.45)]'
            : isNatal
            ? 'drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]'
            : `drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)] ${locked ? 'opacity-55 saturate-75' : ''}`
        }`}
        aria-hidden="true"
      >
        {isSuperLocked ? (
          <>
            {/* All-black Steve silhouette */}
            <rect x="4" y="0" width="8" height="8" fill="#000000" />
            <rect x="4" y="8" width="8" height="10" fill="#000000" />
            <rect x="1" y="8" width="3" height="10" fill="#000000" />
            <rect x="12" y="8" width="3" height="10" fill="#000000" />
            <rect x="4" y="18" width="4" height="10" fill="#000000" />
            <rect x="8" y="18" width="4" height="10" fill="#000000" />
          </>
        ) : isTank ? (
          <>
            {/* Two Normal Steves peeking side-by-side from twin open hatches */}
            {[1.6, 9.4].map((sx, idx) => (
              <g key={idx}>
                {/* Open hatch lid behind */}
                <rect x={sx + 0.5} y="3.2" width="4" height="1.5" fill="#627a49" />
                {/* Classic Steve head */}
                <rect x={sx} y="4.2" width="5" height="5" fill="#c99672" />
                <rect x={sx} y="4.2" width="5" height="1.4" fill="#3b2618" />
                <rect x={sx} y="5.6" width="0.8" height="1.2" fill="#3b2618" />
                <rect x={sx + 4.2} y="5.6" width="0.8" height="1.2" fill="#3b2618" />
                {/* Eyes & nose */}
                <rect x={sx + 0.9} y="6.6" width="0.8" height="0.8" fill="#ffffff" />
                <rect x={sx + 1.5} y="6.6" width="0.7" height="0.8" fill="#3b3c8f" />
                <rect x={sx + 3.3} y="6.6" width="0.8" height="0.8" fill="#ffffff" />
                <rect x={sx + 2.8} y="6.6" width="0.7" height="0.8" fill="#3b3c8f" />
                <rect x={sx + 2.0} y="7.5" width="1.0" height="0.6" fill="#9c6c4e" />
                {/* Cyan Steve shirt torso */}
                <rect x={sx + 0.2} y="9.2" width="4.6" height="2.4" fill="#149ea8" />
                <rect x={sx + 1.8} y="9.2" width="1.4" height="0.7" fill="#c99672" opacity="0.8" />
              </g>
            ))}

            {/* Hatch collars + Radio antenna */}
            <rect x="1.2" y="10.8" width="5.8" height="1.1" fill="#344226" />
            <rect x="9.0" y="10.8" width="5.8" height="1.1" fill="#344226" />
            <rect x="-1.2" y="4.8" width="0.6" height="7" fill="#262c33" />

            {/* Armored Turret */}
            <rect x="-1.6" y="11.7" width="19.2" height="5.2" fill="#4b5e38" />
            <rect x="-0.8" y="12.3" width="17.6" height="2.6" fill="#627a49" />

            {/* Main Cannon Barrel extending right */}
            <rect x="12.8" y="13.0" width="6.2" height="2.2" fill="#5c6670" />
            <rect x="12.8" y="13.0" width="6.2" height="0.7" fill="#85909c" />
            <rect x="18.2" y="12.5" width="2.0" height="3.2" fill="#262c33" />
            <rect x="20.0" y="13.2" width="0.8" height="1.8" fill="#ff942e" />

            {/* Main Tank Hull & Sloped Front */}
            <rect x="-3.4" y="16.9" width="22.8" height="4.4" fill="#344226" />
            <rect x="-2.4" y="17.4" width="20.8" height="1.4" fill="#4b5e38" />
            <rect x="16.6" y="17.6" width="2.2" height="1.1" fill="#e6be45" />
            <rect x="3.5" y="18.8" width="9" height="0.7" fill="#e6be45" />

            {/* Caterpillar Treads + 4 Roadwheels */}
            <rect x="-4.0" y="21.3" width="24.0" height="5.8" fill="#1e2224" />
            <rect x="-3.0" y="20.8" width="22.0" height="1.0" fill="#2b3328" />
            <rect x="-2.5" y="22.4" width="3.4" height="3.4" fill="#5c6670" />
            <rect x="3.0" y="22.4" width="3.4" height="3.4" fill="#5c6670" />
            <rect x="8.8" y="22.4" width="3.4" height="3.4" fill="#5c6670" />
            <rect x="14.6" y="22.4" width="3.4" height="3.4" fill="#5c6670" />
            <rect x="-1.4" y="23.5" width="1.2" height="1.2" fill="#262c33" />
            <rect x="4.1" y="23.5" width="1.2" height="1.2" fill="#262c33" />
            <rect x="9.9" y="23.5" width="1.2" height="1.2" fill="#262c33" />
            <rect x="15.7" y="23.5" width="1.2" height="1.2" fill="#262c33" />
          </>
        ) : (
          <>
        {/* Iron Block Jetpack thrusters peeking behind shoulders & torso */}
        {hasJetpack && (
          <>
            <rect x="2.2" y="7.4" width="2.4" height="9.4" fill="#d8dfe6" />
            <rect x="2.2" y="10.2" width="2.4" height="0.8" fill="#7c8794" />
            <rect x="2.2" y="14.2" width="2.4" height="0.8" fill="#7c8794" />
            <rect x="2.6" y="16.8" width="1.6" height="1.1" fill="#232930" />
            <rect x="2.8" y="17.9" width="1.2" height="1.6" fill="#4ef3ff" />
            <rect x="11.4" y="7.4" width="2.4" height="9.4" fill="#d8dfe6" />
            <rect x="11.4" y="10.2" width="2.4" height="0.8" fill="#7c8794" />
            <rect x="11.4" y="14.2" width="2.4" height="0.8" fill="#7c8794" />
            <rect x="11.8" y="16.8" width="1.6" height="1.1" fill="#232930" />
            <rect x="12.0" y="17.9" width="1.2" height="1.6" fill="#4ef3ff" />
          </>
        )}
        {/* Quiver tips peeking behind Bow Steve's shoulder */}
        {isBow && (
          <>
            <rect x="11" y="5" width="1" height="3" fill="#a37343" />
            <rect x="11" y="4" width="2" height="1" fill="#f4f6f8" />
            <rect x="13" y="6" width="1" height="2" fill="#a37343" />
          </>
        )}
        {/* Trailing ninja headband tail behind head */}
        {isNinja && (
          <>
            <rect x="12" y="2" width="1" height="1" fill="#b82824" />
            <rect x="13" y="3" width="1" height="2" fill="#9e2320" />
          </>
        )}
        {/* Head */}
        {isGolem ? (
          <>
            {/* Tall Villager-style Iron Golem skull, brow ridge, crimson eyes & protruding nose */}
            <rect x="4.5" y="-1.8" width="7" height="8.8" fill="#cfd6dd" />
            <rect x="4.2" y="-1.8" width="7.6" height="2.4" fill="#828d98" />
            <rect x="9.6" y="-1.6" width="2" height="1.5" fill="#4f7834" />
            <rect x="5" y="1.6" width="2" height="1.1" fill="#1e2126" />
            <rect x="9" y="1.6" width="2" height="1.1" fill="#1e2126" />
            <rect x="5.4" y="1.7" width="1.1" height="0.8" fill="#ff3b30" />
            <rect x="9.5" y="1.7" width="1.1" height="0.8" fill="#ff3b30" />
            <rect x="7" y="3" width="2" height="4.4" fill="#b4bec8" />
            <rect x="7" y="6.6" width="2" height="0.9" fill="#6f7984" />
          </>
        ) : (
          <>
            <rect x="4" y="0" width="8" height="8" fill={p.skin} />
            <rect x="4" y="0" width="8" height={isNinja ? '3' : '2'} fill={p.hair} />
            <rect x="4" y="2" width="1" height={isNinja ? '3' : '2'} fill={p.hair} />
            <rect x="11" y="2" width="1" height={isNinja ? '3' : '2'} fill={p.hair} />
            {isNinja && (
              <>
                {/* Crimson ninja headband + steel plate + lower face mask */}
                <rect x="4" y="1" width="8" height="1" fill="#c42b27" />
                <rect x="7" y="1" width="2" height="1" fill="#cdd5df" />
                <rect x="4" y="5" width="8" height="3" fill={p.hair} />
                <rect x="6" y="5" width="4" height="1" fill="#293247" />
              </>
            )}
            {isGolden && (
              <>
                <rect x="5" y="0" width="2" height="1" fill="#e0a91f" />
                <rect x="5" y="2" width="2" height="1" fill="#fff4b0" />
              </>
            )}
            {/* Eyes */}
            {isOioioi ? (
              <>
                <rect x="4.6" y="3.7" width="2.4" height="1.6" fill="#5eff52" opacity="0.28" />
                <rect x="9.0" y="3.7" width="2.4" height="1.6" fill="#5eff52" opacity="0.28" />
                <rect x="5" y="4" width="1.8" height="1" fill="#5eff52" />
                <rect x="5.5" y="4.2" width="0.8" height="0.6" fill="#d8ffd4" />
                <rect x="9.2" y="4" width="1.8" height="1" fill="#5eff52" />
                <rect x="9.7" y="4.2" width="0.8" height="0.6" fill="#d8ffd4" />
              </>
            ) : (
              <>
                <rect x="5" y="4" width="1" height="1" fill="#ffffff" />
                <rect x="6" y="4" width="1" height="1" fill={p.eyes} />
                <rect x="10" y="4" width="1" height="1" fill="#ffffff" />
                <rect x="9" y="4" width="1" height="1" fill={p.eyes} />
              </>
            )}
            {/* Nose / mouth (hidden behind Ninja Steve's cloth mask or Santa beard) */}
            {!isNinja && !isNatal && (
              <>
                <rect x="7" y="5" width="2" height="1" fill={isGolden ? '#c48912' : '#9c6c4e'} />
                <rect x="6" y="6" width="4" height="1" fill={p.hair} opacity={isGolden ? '0.9' : '0.65'} />
              </>
            )}
            {/* Santa Hat, brows & bushy white beard for Natal Steve */}
            {isNatal && (
              <>
                <rect x="4" y="-2.2" width="8" height="2" fill="#c92420" />
                <rect x="5" y="-3.4" width="6" height="1.4" fill="#c92420" />
                <rect x="9" y="-2.8" width="3.5" height="1.6" fill="#b31d19" />
                <rect x="12" y="-2.2" width="2" height="2" fill="#f4f7fa" />
                <rect x="3.5" y="-0.4" width="9" height="1.8" fill="#f4f7fa" />
                <rect x="5" y="2.6" width="2" height="0.8" fill="#f4f7fa" />
                <rect x="9" y="2.6" width="2" height="0.8" fill="#f4f7fa" />
                <rect x="7" y="4.5" width="2" height="1" fill="#bd6c5a" />
                <rect x="4.5" y="5.4" width="7" height="1.2" fill="#ffffff" />
                <rect x="4.8" y="6.6" width="6.4" height="1.6" fill="#f4f7fa" />
                <rect x="5.8" y="7.8" width="4.4" height="1" fill="#dfe6ee" />
              </>
            )}
          </>
        )}
            {/* General's Peaked Cap for Commander Steve */}
            {isCommander && (
              <>
                <rect x="3.2" y="-1.9" width="9.6" height="1.7" fill="#4f6339" />
                <rect x="3.8" y="-0.3" width="8.4" height="1.8" fill="#374725" />
                <rect x="3.8" y="0.9" width="8.4" height="0.7" fill="#f2c94c" />
                <rect x="7.3" y="-1.2" width="1.4" height="1.3" fill="#f2c94c" />
                <rect x="3.5" y="1.6" width="9" height="0.9" fill="#141812" />
              </>
            )}
            {/* Iron Helmet for Upgraded Steve */}
            {isUpgraded && (
          <>
            <rect x="3.5" y="-0.3" width="9" height="3.3" fill="#cfd8e0" />
            <rect x="3.5" y="-0.3" width="9" height="1" fill="#edf2f7" />
            <rect x="4" y="2.2" width="8" height="0.8" fill="#7c8894" />
            <rect x="3.5" y="3" width="1.2" height="3" fill="#b7c3cf" />
            <rect x="11.3" y="3" width="1.2" height="3" fill="#b7c3cf" />
            <rect x="7.3" y="2.5" width="1.4" height="2.2" fill="#cfd8e0" />
          </>
        )}

        {/* Torso */}
        {isGolem ? (
          <>
            {/* Massive broad barrel chest, riveted core, tapered waist & creeping moss */}
            <rect x="0.8" y="6.8" width="14.4" height="7.4" fill="#d6dde3" />
            <rect x="1.8" y="5.8" width="12.4" height="1.2" fill="#828d98" />
            <rect x="5.4" y="7.5" width="5.2" height="5" fill="#8e98a3" />
            <rect x="0.8" y="12.6" width="14.4" height="1.1" fill="#59626c" />
            <rect x="3.5" y="14.2" width="9" height="3.8" fill="#7d8792" />
            <rect x="10.2" y="7.4" width="2.4" height="2" fill="#4f7834" />
            <rect x="8.6" y="9.2" width="2.2" height="2.2" fill="#6a9648" />
            <rect x="2.6" y="10.8" width="2" height="2" fill="#4f7834" />
          </>
        ) : (
          <>
            <rect x="4" y="8" width="8" height="10" fill={p.shirt} />
            <rect x="4" y="16" width="8" height="2" fill={p.shirtShade} />
            {!isNinja && <rect x="7" y="8" width="2" height="1" fill={p.skin} opacity="0.7" />}
            {isNinja && (
              <>
                <rect x="6" y="8" width="1" height="2" fill="#2d364d" />
                <rect x="7" y="10" width="1" height="2" fill="#2d364d" />
                <rect x="8" y="12" width="1" height="2" fill="#2d364d" />
                <rect x="9" y="8" width="1" height="2" fill="#2d364d" />
                <rect x="9" y="11" width="1" height="1" fill="#cdd5df" />
              </>
            )}
            {isBow && (
              <>
                <rect x="5" y="8" width="1" height="2" fill="#6e4726" />
                <rect x="6" y="10" width="1" height="2" fill="#6e4726" />
                <rect x="7" y="12" width="1" height="2" fill="#6e4726" />
                <rect x="8" y="14" width="1" height="3" fill="#6e4726" />
                <rect x="6" y="11" width="1" height="1" fill="#d9b14a" />
              </>
            )}
            {isGolden && (
              <>
                <rect x="5" y="9" width="2" height="1" fill="#fff5bd" />
                <rect x="6" y="10" width="2" height="1" fill="#fff5bd" />
                <rect x="8" y="11" width="1" height="1" fill="#ffe985" />
              </>
            )}
            {/* Santa fur coat trim for Natal Steve */}
            {isNatal && (
              <>
                <rect x="4" y="8" width="8" height="1" fill="#f4f7fa" />
                <rect x="7.1" y="8" width="1.8" height="8.5" fill="#f4f7fa" />
                <rect x="4" y="15.9" width="8" height="1.1" fill="#f4f7fa" />
              </>
            )}
            {/* General uniform lapels, crimson sash & medal ribbons */}
            {isCommander && (
              <>
                <rect x="7.6" y="8" width="0.8" height="9" fill="#2c381f" />
                <rect x="7.7" y="9.5" width="0.6" height="0.8" fill="#f2c94c" />
                <rect x="7.7" y="12" width="0.6" height="0.8" fill="#f2c94c" />
                <rect x="7.7" y="14.5" width="0.6" height="0.8" fill="#f2c94c" />
                <rect x="4.5" y="9.8" width="2.4" height="1.1" fill="#c9322c" />
                <rect x="5.3" y="9.8" width="0.8" height="1.1" fill="#f2c94c" />
                <rect x="9.3" y="8" width="1.2" height="2" fill="#a82723" />
                <rect x="8.3" y="10" width="1.2" height="2" fill="#a82723" />
                <rect x="7.3" y="12" width="1.2" height="2" fill="#a82723" />
                <rect x="6.3" y="14" width="1.2" height="2" fill="#a82723" />
                <rect x="5.3" y="16" width="1.2" height="1" fill="#a82723" />
              </>
            )}
            {/* Belt + buckle */}
            <rect x="4" y="17" width="8" height="1" fill={p.belt} />
            <rect x="7" y="17" width="2" height="1" fill={p.buckle} />
          </>
        )}

        {/* Left & Right Arms */}
        {isGolem ? (
          <>
            {/* Huge shoulder caps, long heavy iron arms & clenched fists (no sword) */}
            <rect x="-3.0" y="6.6" width="3.6" height="3.2" fill="#8e98a3" />
            <rect x="-2.8" y="9.8" width="3.2" height="10.2" fill="#cfd6dd" />
            <rect x="-3.0" y="18.6" width="3.6" height="3" fill="#7c8794" />
            <rect x="15.4" y="6.6" width="3.6" height="3.2" fill="#8e98a3" />
            <rect x="15.6" y="9.8" width="3.2" height="10.2" fill="#cfd6dd" />
            <rect x="15.4" y="18.6" width="3.6" height="3" fill="#7c8794" />
            <rect x="16.8" y="11.2" width="1.8" height="2.4" fill="#4f7834" />
          </>
        ) : isOioioi ? (
          <>
            {/* Very long creepy hanging arms reaching ankle height with forked tan fingers */}
            <rect x="1" y="8" width="3" height="4.4" fill={p.shirt} />
            <rect x="1" y="12.4" width="3" height="11.6" fill={p.skin} />
            <rect x="1" y="24" width="1" height="3.2" fill="#b3825f" />
            <rect x="2.9" y="24" width="1" height="3.2" fill={p.skin} />
            <rect x="12" y="8" width="3" height="4.4" fill={p.shirt} />
            <rect x="12" y="12.4" width="3" height="11.6" fill={p.skin} />
            <rect x="12.1" y="24" width="1" height="3.2" fill={p.skin} />
            <rect x="14" y="24" width="1" height="3.2" fill="#b3825f" />
          </>
        ) : (
          <>
            <rect x="1" y="8" width="3" height="4" fill={p.shirt} />
            <rect x="1" y="12" width="3" height={isNinja ? '4' : '6'} fill={isNinja ? '#1c2230' : p.skin} />
            <rect x="12" y="8" width="3" height="4" fill={p.shirt} />
            <rect x="12" y="12" width="3" height={isNinja ? '4' : '6'} fill={isNinja ? '#1c2230' : p.skin} />
            {isNinja && (
              <>
                <rect x="1" y="15" width="3" height="1" fill="#b82824" />
                <rect x="12" y="15" width="3" height="1" fill="#b82824" />
                <rect x="1" y="16" width="3" height="2" fill={p.skin} />
                <rect x="12" y="16" width="3" height="2" fill={p.skin} />
              </>
            )}
            {isNatal && (
              <>
                <rect x="1" y="11.4" width="3" height="1.3" fill="#f4f7fa" />
                <rect x="12" y="11.4" width="3" height="1.3" fill="#f4f7fa" />
              </>
            )}
            {isGolden && (
              <>
                <rect x="2" y="13" width="1" height="2" fill="#fff5bd" />
                <rect x="13" y="9" width="1" height="2" fill="#fff5bd" />
              </>
            )}
            {isCommander && (
              <>
                {/* Gold-fringed shoulder epaulets & officer sleeve cuffs */}
                <rect x="0.8" y="7.5" width="3.2" height="1.4" fill="#f2c94c" />
                <rect x="12" y="7.5" width="3.2" height="1.4" fill="#f2c94c" />
                <rect x="1" y="12" width="3" height="3.5" fill={p.shirt} />
                <rect x="12" y="12" width="3" height="3.5" fill={p.shirt} />
                <rect x="1" y="14.6" width="3" height="0.9" fill="#f2c94c" />
                <rect x="12" y="14.6" width="3" height="0.9" fill="#f2c94c" />
                <rect x="1" y="15.5" width="3" height="2.5" fill="#1e221d" />
                <rect x="12" y="15.5" width="3" height="2.5" fill="#1e221d" />
              </>
            )}
            {/* Iron Chestplate & Shoulder Pauldrons for Upgraded Steve */}
            {isUpgraded && (
              <>
                <rect x="3.8" y="8" width="8.4" height="8.6" fill="#cfd8e0" />
                <rect x="4.5" y="8.4" width="7" height="1.4" fill="#edf2f7" />
                <rect x="6" y="8" width="4" height="2.5" fill="#7c8894" />
                <rect x="7" y="8" width="2" height="1" fill={p.skin} opacity="0.85" />
                <rect x="3.8" y="15.4" width="8.4" height="1.2" fill="#7c8894" />
                <rect x="0.7" y="8" width="3.1" height="4.4" fill="#cfd8e0" />
                <rect x="0.7" y="11.4" width="3.1" height="1" fill="#7c8894" />
                <rect x="12.2" y="8" width="3.1" height="4.4" fill="#cfd8e0" />
                <rect x="12.2" y="11.4" width="3.1" height="1" fill="#7c8894" />
              </>
            )}
            {/* Diamond Energy Core layered cleanly above torso & iron chestplate */}
            {hasCore && (
              <>
                <rect x="5.4" y="9.8" width="5.2" height="5.2" fill="#1d2530" />
                <rect x="6.0" y="10.4" width="4.0" height="4.0" fill="#179eb0" />
                <rect x="6.6" y="11.0" width="2.8" height="2.8" fill="#4ef3ff" />
                <rect x="7.3" y="11.7" width="1.4" height="1.4" fill="#d8feff" />
              </>
            )}
          </>
        )}

        {/* Legs */}
        {isGolem ? (
          <>
            <rect x="2.6" y="18" width="4.8" height="8" fill="#bfc8d0" />
            <rect x="8.6" y="18" width="4.8" height="8" fill="#bfc8d0" />
            <rect x="2.4" y="20.6" width="5.2" height="1.4" fill="#7c8794" />
            <rect x="8.4" y="20.6" width="5.2" height="1.4" fill="#7c8794" />
            <rect x="2.6" y="26" width="4.8" height="2" fill="#59626c" />
            <rect x="8.6" y="26" width="4.8" height="2" fill="#59626c" />
          </>
        ) : (
          <>
            <rect x="4" y="18" width="4" height="8" fill={p.pants} />
            <rect x="8" y="18" width="4" height="8" fill={p.pants} />
            {isNinja && (
              <>
                <rect x="4" y="23" width="4" height="1" fill="#9e2320" />
                <rect x="8" y="23" width="4" height="1" fill="#9e2320" />
              </>
            )}
            {isGolden && (
              <>
                <rect x="5" y="20" width="1" height="2" fill="#f5cb4c" />
                <rect x="10" y="22" width="1" height="2" fill="#f5cb4c" />
              </>
            )}
            {isNatal && (
              <>
                <rect x="4" y="24.5" width="4" height="1.5" fill="#f4f7fa" />
                <rect x="8" y="24.5" width="4" height="1.5" fill="#f4f7fa" />
              </>
            )}
            {isCommander && (
              <>
                <rect x="4" y="18" width="0.8" height="8" fill="#f2c94c" />
                <rect x="11.2" y="18" width="0.8" height="8" fill="#f2c94c" />
              </>
            )}
            <rect x="7.8" y="18" width="0.4" height="8" fill="#000000" opacity="0.35" />

            {/* Boots */}
            <rect x="4" y="26" width="4" height="2" fill={p.boots} />
            <rect x="8" y="26" width="4" height="2" fill={p.boots} />
          </>
        )}

        {/* Dual voxel swords held by Ninja Steve */}
        {isDual && (
          <>
            {/* Left-hand sword */}
            <rect x="-1" y="7" width="1" height="3" fill="#b6fcff" />
            <rect x="-0.5" y="10" width="1" height="5" fill="#3be2ef" />
            <rect x="-1" y="15" width="3" height="1" fill="#166e75" />
            <rect x="0" y="16" width="1" height="2" fill="#6b4728" />
            {/* Right-hand sword */}
            <rect x="16" y="7" width="1" height="3" fill="#b6fcff" />
            <rect x="15.5" y="10" width="1" height="5" fill="#3be2ef" />
            <rect x="14" y="15" width="3" height="1" fill="#166e75" />
            <rect x="15" y="16" width="1" height="2" fill="#6b4728" />
          </>
        )}

        {/* Voxel bow held by Bow Steve */}
        {isBow && (
          <>
            <rect x="15" y="8" width="1" height="2" fill="#5c3a1b" />
            <rect x="16" y="10" width="1" height="2" fill="#8a5a2b" />
            <rect x="16.5" y="12" width="1" height="4" fill="#5c3a1b" />
            <rect x="16" y="16" width="1" height="2" fill="#8a5a2b" />
            <rect x="15" y="18" width="1" height="2" fill="#5c3a1b" />
            <rect x="14.5" y="9" width="0.6" height="10" fill="#ede9dc" />
          </>
        )}

        {/* Blaster Steve / Cannon Steve: sword in right hand (viewer left) + left-arm Blaster or Enderman Cannon (viewer right) */}
        {isBlaster && (
          <>
            {/* Diamond sword in right hand (viewer left) */}
            <rect x="-1" y="7" width="1" height="3" fill="#b6fcff" />
            <rect x="-0.5" y="10" width="1" height="5" fill="#3be2ef" />
            <rect x="-1" y="15" width="3" height="1" fill="#166e75" />
            <rect x="0" y="16" width="1" height="2" fill="#6b4728" />

            {isEndermanCannon ? (
              <>
                {/* Dark collar cuff connecting left sleeve to white cylindrical Enderman cannon */}
                <rect x="11.7" y="11.4" width="3.6" height="1.1" fill="#4b545f" />
                {/* Thick white/light-grey cylindrical voxel cannon barrel */}
                <rect x="11.4" y="12.5" width="4.2" height="5.4" fill="#dce2ea" />
                <rect x="12.2" y="12.7" width="1.6" height="5.0" fill="#eef3f8" />
                {/* Dark slate collar rings */}
                <rect x="11.2" y="13.9" width="4.6" height="0.8" fill="#4b545f" />
                <rect x="11.2" y="17.3" width="4.6" height="0.9" fill="#4b545f" />
                {/* Recessed dark muzzle & glowing orange energy core */}
                <rect x="11.8" y="18.2" width="3.4" height="0.7" fill="#1e242b" />
                <rect x="12.4" y="18.6" width="2.2" height="1.5" fill="#ff7714" />
                <rect x="12.9" y="18.8" width="1.2" height="1.1" fill="#fff0a6" />
                {/* Wide-open flared white claws framing the glowing orange core */}
                <rect x="10.4" y="18.1" width="1.1" height="1.2" fill="#dce2ea" />
                <rect x="9.3" y="19.1" width="1.2" height="1.5" fill="#eef3f8" />
                <rect x="15.5" y="18.1" width="1.1" height="1.2" fill="#dce2ea" />
                <rect x="16.5" y="19.1" width="1.2" height="1.5" fill="#eef3f8" />
                <rect x="13.0" y="20.5" width="1.0" height="1.1" fill="#dce2ea" />
              </>
            ) : (
              <>
                {/* Stepped blocky gray mottled Blaster mounted on outer left forearm (viewer right) */}
                <rect x="14.7" y="11.8" width="0.5" height="5.6" fill="#1e2329" />
                {/* Upper stepped housing block */}
                <rect x="15.2" y="11.6" width="2.2" height="2.6" fill="#4f5761" />
                <rect x="15.4" y="12.0" width="0.9" height="0.9" fill="#86909c" />
                <rect x="16.4" y="12.6" width="0.8" height="0.8" fill="#2c323a" />
                <rect x="15.5" y="13.2" width="1.1" height="0.8" fill="#67717e" />
                {/* Lower stepped barrel block */}
                <rect x="15.2" y="13.6" width="3.8" height="4.0" fill="#3b434d" />
                <rect x="15.6" y="14.0" width="1.1" height="1.0" fill="#7c8794" />
                <rect x="17.1" y="14.2" width="1.3" height="1.1" fill="#252b32" />
                <rect x="15.9" y="15.4" width="1.4" height="1.0" fill="#606a76" />
                <rect x="17.5" y="15.7" width="1.2" height="1.1" fill="#8b95a1" />
                <rect x="16.1" y="16.6" width="1.1" height="0.8" fill="#292f36" />
                {/* Subtle muzzle emitter rim at bottom */}
                <rect x="15.8" y="17.6" width="2.4" height="0.6" fill="#1e2329" />
                <rect x="16.3" y="18.1" width="1.4" height="0.5" fill="#4ef3ff" />
              </>
            )}
          </>
        )}
          </>
        )}
      </svg>
    </div>
  );
}

export function ShopModal({
  open,
  user,
  account,
  authLoading,
  buyingId,
  feedback,
  pendingPoints = 0,
  pointsSyncState = 'idle',
  pointsSyncError = null,
  onRetrySync,
  onClose,
  onBuy,
  onEquip,
  onPreview,
  onSignIn,
}: ShopModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const unlocked = account?.unlockedCharacters ?? ['steve'];
  const badges = account?.badges ?? [];
  const items = account?.items ?? [];
  const active = account?.activeCharacter ?? 'steve';
  const points = account?.points ?? 0;

  // Keep exact catalog order (Upgraded Steve after Golden Steve, Upgraded Large Steve after Upgraded Steve)
  const displayedCharacters = CHARACTER_CATALOG.filter(
    (c) => c.inShop || c.exclusive || c.comingSoon,
  );
  const unlockedShopCount = SHOP_CHARACTER_CATALOG.filter((c) => unlocked.includes(c.id)).length;
  const specialUnlocked: string[] = [];
  if (unlocked.includes('santa_steve')) specialUnlocked.push('Santa Steve');
  const hasNormalBadge = badges.includes('normal_champion');
  const hasHardBadge = badges.includes('hard_champion');
  const hasCrossover01Badge = badges.includes('crossover_01_champion');
  const hasChristmasBadge = badges.includes('christmas_champion');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(11, 16, 13, 0.72)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Loja de Personagens"
    >
      <div className="voxel-panel w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/12 bg-[#121714]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-[#3a2c0f] border-2 border-[#e0b23c] flex items-center justify-center text-[#ffe082] shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl text-white text-voxel-shadow-sm truncate">
                LOJA
              </h2>
              <p className="text-xs text-white/70 tabular-nums">
                Personagens · {unlockedShopCount}/{SHOP_CHARACTER_CATALOG.length} desbloqueados
                {specialUnlocked.length > 0 ? ` · ${specialUnlocked.join(' e ')} liberado${specialUnlocked.length > 1 ? 's' : ''}` : ''}
                {hasNormalBadge ? ' · Badge Normal obtida' : ''}
                {hasHardBadge ? ' · Badge Difícil obtida' : ''}
                {hasCrossover01Badge ? ' · Badge Crossover 01 obtida' : ''}
                {hasChristmasBadge ? ' · Badge Natal obtida' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user && account ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1b211d] border border-[#e0b23c]/45 text-xs sm:text-sm font-semibold text-[#ffe082] tabular-nums whitespace-nowrap">
                <Coins className="w-4 h-4 shrink-0" />
                <span>{points.toLocaleString('pt-BR')} pts</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="voxel-btn-stone flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authLoading ? 'Entrando...' : 'Entrar com Google'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar loja"
              className="voxel-btn-stone p-2 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline feedback or guest hint */}
        {feedback && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b border-white/10 ${
              feedback.tone === 'ok'
                ? 'bg-[#1c3318] text-[#b8ff9c]'
                : 'bg-[#381615] text-[#ffb4ab]'
            }`}
          >
            {feedback.text}
          </div>
        )}
        {!user && !feedback && (
          <div className="px-5 py-2 text-xs text-[#ffe082] bg-[#242012] border-b border-white/10">
            Entre com sua conta Google para comprar personagens com seus pontos e salvar no banco de dados.
          </div>
        )}
        {user && account && pointsSyncState === 'error' && pointsSyncError && (
          <div className="px-5 py-2 text-xs bg-[#381615] text-[#ffb4ab] border-b border-white/10 flex items-center justify-between gap-2">
            <span>{pointsSyncError}</span>
            {onRetrySync && (
              <button
                type="button"
                onClick={onRetrySync}
                className="underline text-white font-semibold shrink-0 cursor-pointer"
              >
                Sincronizar agora
              </button>
            )}
          </div>
        )}
        {user && account && pointsSyncState === 'saving' && pendingPoints > 0 && !feedback && (
          <div className="px-5 py-2 text-xs bg-[#18241b] text-[#b8ff9c] border-b border-white/10">
            Sincronizando +{pendingPoints.toLocaleString('pt-BR')} pts e conquistas...
          </div>
        )}

        {/* Character Grid (2×2 balanced layout) */}
        <div
          className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto overscroll-contain grid grid-cols-1 sm:grid-cols-2 gap-4 touch-pan-y"
          onMouseLeave={() => onPreview(null)}
        >
          {displayedCharacters.map((meta) => {
            const isOwned = unlocked.includes(meta.id);
            const isActive = active === meta.id;
            const isBuying = buyingId === meta.id;
            const isExclusiveLocked = Boolean(meta.exclusive && !isOwned);
            const isExclusiveOwned = Boolean(meta.exclusive && isOwned);
            const isComingSoonLocked = Boolean(meta.comingSoon && (!isOwned || meta.hidePhoto));
            const isLockedSpecial = isExclusiveLocked || isComingSoonLocked;
            const isUnknown = Boolean(meta.hidePhoto);
            const isSuper = meta.id === 'super_steve';
            const isNatal = meta.id === 'santa_steve';
            const isGolden = meta.id === 'golden_steve';
            const isCommander = meta.id === 'commander_steve';
            const isTank = meta.id === 'tank_steve';
            const isOioioi = meta.id === 'oioioi';
            const isTitan = meta.id === 'titan_steve' || meta.id === 'upgraded_titan_steve';
            const isNinja = meta.id === 'ninja_steve';
            const isGolem = meta.id === 'iron_golem';
            const isUpgraded =
              meta.id === 'upgraded_steve' ||
              meta.id === 'upgraded_large_steve' ||
              meta.id === 'upgraded_super_steve' ||
              meta.id === 'upgraded_titan_steve';
            const requiredBadgeMeta = meta.requiredBadge ? getBadgeMeta(meta.requiredBadge) : undefined;
            const requiredModeLabel =
              meta.requiredBadge === 'christmas_champion'
                ? 'Evento Natalino'
                : meta.requiredBadge === 'hard_champion'
                ? 'Modo Difícil'
                : meta.requiredBadge === 'crossover_01_champion'
                ? 'Crossover 01'
                : 'Modo Normal';
            const requiredItemMeta = meta.requiredItem ? getItemMeta(meta.requiredItem) : undefined;
            const hasRequiredBadge = !meta.requiredBadge || badges.includes(meta.requiredBadge);
            const hasRequiredItem = !meta.requiredItem || items.includes(meta.requiredItem);
            const isItemLocked = Boolean(
              meta.requiredItem && !hasRequiredItem && !isOwned,
            );
            const isSpriteLocked = isLockedSpecial || isItemLocked;
            const canAfford = Boolean(
              user &&
                account &&
                meta.inShop &&
                hasRequiredBadge &&
                hasRequiredItem &&
                points >= meta.price,
            );
            const isLarge = meta.id === 'large_steve' || meta.id === 'upgraded_large_steve';
            const isBow = meta.weaponType === 'bow';
            const isBlaster = meta.weaponType === 'blaster';
            const isEndermanCannon = meta.armCannonStyle === 'enderman';
            const isCannon = meta.weaponType === 'cannon';
            const sizeLabel = isComingSoonLocked
              ? 'EM BREVE'
              : meta.hasTransformAbility
              ? '1,45× · Queima / Vermelho'
              : meta.hasCoreAttack
              ? meta.scale > 1.05
                ? `${meta.scale.toFixed(2).replace('.', ',')}× · 3 Ataques`
                : !isBlaster
                ? 'Espada + Laser'
                : isUpgraded
                ? 'Armadura · 3 Ataques'
                : '3 Ataques'
              : meta.exclusive
              ? 'Exclusivo'
              : isGolden
              ? 'Ouro Maciço'
              : isTank
              ? 'Tanque · 2 Steves'
              : isCommander
              ? 'General · Invocações'
              : isNatal
              ? 'Papai Noel'
              : isGolem
              ? 'Punhos · Lento'
              : isTitan
              ? `${meta.scale.toFixed(2).replace('.', ',')}× · Lento`
              : isUpgraded
              ? 'Armadura'
              : meta.dualWield
              ? '2 espadas'
              : isEndermanCannon
              ? 'Canhão + Espada'
              : isBlaster
              ? 'Blaster'
              : isBow
              ? 'Arco'
              : meta.scale > 1.05
              ? `${meta.scale.toFixed(2).replace('.', ',')}× tamanho`
              : meta.scale < 1
              ? 'Compacto'
              : 'Padrão';

            return (
              <div
                key={meta.id}
                onMouseEnter={() => {
                  if (!isSpriteLocked) onPreview(meta.id);
                }}
                className={`flex flex-col justify-between p-3.5 border-2 transition-colors ${
                  isActive
                    ? 'bg-[#1d2c1b] border-[#8ce067]'
                    : isExclusiveOwned || (isGolden && isOwned)
                    ? 'bg-[#241d0c] border-[#f7c948]'
                    : isExclusiveLocked || isItemLocked
                    ? 'bg-[#161511] border-[#6b5318]/65'
                    : isGolden
                    ? 'bg-[#221b0c] border-[#f7c948]/85'
                    : isTank
                    ? 'bg-[#171f13] border-[#9ab863]/85'
                    : isCommander
                    ? 'bg-[#171f11] border-[#96b35e]/85'
                    : isComingSoonLocked && isUnknown
                    ? 'bg-[#101318] border-[#2d3542]/75'
                    : isComingSoonLocked && isNatal
                    ? 'bg-[#1b1214] border-[#b8322c]/65'
                    : isComingSoonLocked
                    ? 'bg-[#121720] border-[#3c6ca8]/60'
                    : isNatal
                    ? 'bg-[#221215] border-[#e03e36]'
                    : isEndermanCannon
                    ? 'bg-[#1e1711] border-[#ff8c2e]/85'
                    : isSuper || meta.hasCoreAttack
                    ? 'bg-[#0f1f26] border-[#4ef3ff]'
                    : isTitan
                    ? 'bg-[#142030] border-[#5ce8ff]'
                    : isBlaster
                    ? 'bg-[#111e24] border-[#3ce4ef]/80'
                    : isGolem
                    ? 'bg-[#171d1b] border-[#cfd8e0]/80'
                    : isOioioi
                    ? 'bg-[#131e15] border-[#5eff52]/80'
                    : isNinja
                    ? 'bg-[#161a26] border-[#c42b27]/80'
                    : isUpgraded
                    ? 'bg-[#171e24] border-[#b7c4d1]/75'
                    : isLarge
                    ? 'bg-[#1a2224] border-[#d9aa36]'
                    : 'bg-[#181d1a] border-[#0c0f0d] hover:border-white/25'
                }`}
              >
                <div>
                  <VoxelCharacterSprite meta={meta} locked={isSpriteLocked} />

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <h3
                      className={`font-display text-sm leading-tight truncate ${
                        isExclusiveOwned
                          ? 'text-[#ffe88a]'
                          : isComingSoonLocked
                          ? 'text-[#c2dbff]'
                          : isExclusiveLocked
                          ? 'text-white/75'
                          : 'text-white'
                      }`}
                    >
                      {meta.name}
                    </h3>
                    <span
                      className={`text-[11px] font-medium tabular-nums shrink-0 ${
                        isExclusiveOwned
                          ? 'text-[#ffd859]'
                          : isComingSoonLocked
                          ? 'text-[#7ec2ff]'
                          : isExclusiveLocked
                          ? 'text-[#c9a545]/80'
                          : isTank
                          ? 'text-[#ffd06b]'
                          : isCommander
                          ? 'text-[#d8f285]'
                          : isNinja
                          ? 'text-[#ff8a84]'
                          : isEndermanCannon
                          ? 'text-[#ffab54]'
                          : isBlaster
                          ? 'text-[#72f5ff]'
                          : isGolem
                          ? 'text-[#a3df8c]'
                          : isOioioi
                          ? 'text-[#7aff6e]'
                          : isUpgraded
                          ? 'text-[#cfe0ef]'
                          : isBow
                          ? 'text-[#8ee69c]'
                          : isLarge
                          ? 'text-[#ffe082]'
                          : 'text-white/55'
                      }`}
                    >
                      {sizeLabel}
                    </span>
                  </div>

                  {isComingSoonLocked && !isNatal ? (
                    isUnknown ? (
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold text-white/50">
                        <span>Personagem desconhecido</span>
                        <span className="text-white/25" aria-hidden="true">·</span>
                        <span>Indisponível</span>
                      </div>
                    ) : (
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold text-[#8fb8e6]/80">
                        <span>{meta.scale.toFixed(2).replace('.', ',')}× tamanho</span>
                        <span className="text-white/25" aria-hidden="true">·</span>
                        <span>Atributos em breve</span>
                      </div>
                    )
                  ) : meta.hasCoreAttack ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tabular-nums">
                      <span className="text-[#ff9c96]">{meta.baseHp} HP</span>
                      <span className="text-white/30" aria-hidden="true">·</span>
                      <span className="text-[#ffe082]">{meta.swordBaseDamage ?? meta.baseDamage} espada</span>
                      {isBlaster && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#72f5ff]">{meta.baseDamage} blaster</span>
                        </>
                      )}
                      <span className="text-white/30" aria-hidden="true">·</span>
                      <span className="text-[#9cf8ff]">{meta.coreBaseDamage ?? 600} núcleo</span>
                      {meta.hasFlight && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#b8ff9c]">Voo 10s</span>
                        </>
                      )}
                      {meta.speedMult !== undefined && meta.speedMult < 1 && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#9fb8cc]">Lento</span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tabular-nums">
                      <span className="text-[#ff9c96]">{meta.baseHp} HP</span>
                      <span className="text-white/30" aria-hidden="true">·</span>
                      {meta.hasTransformAbility ? (
                        <>
                          <span className="text-[#ff9b54]">Queima zumbis</span>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#ff7066]">Transforma em aliados vermelhos</span>
                        </>
                      ) : isEndermanCannon ? (
                        <>
                          <span className="text-[#ffe082]">{meta.swordBaseDamage ?? 650} espada</span>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#ffab54]">{meta.baseDamage} canhão</span>
                        </>
                      ) : (
                        <span className="text-[#ffe082]">
                          {meta.baseDamage} dano{isBlaster || isCannon ? '/tiro' : isBow ? '/flecha' : ''}
                        </span>
                      )}
                      {isCannon && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#ffb347]">Canhão explosivo</span>
                        </>
                      )}
                      {meta.hasSummons && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#b8ff9c]">
                            Invoca 4 Steves (máx. {meta.maxSummons ?? 10})
                          </span>
                        </>
                      )}
                      {meta.speedMult !== undefined && meta.speedMult < 1 && (
                        <>
                          <span className="text-white/30" aria-hidden="true">·</span>
                          <span className="text-[#9fb8cc]">Lento</span>
                        </>
                      )}
                    </div>
                  )}

                  <p className="mt-1 text-xs text-white/75 leading-relaxed min-h-[2.2rem]">
                    {isSuper && isComingSoonLocked
                      ? 'Personagem especial misterioso. Disponível em breve.'
                      : meta.description}
                  </p>

                  {requiredBadgeMeta && !isOwned && (
                    <div
                      className={`mt-2 px-2 py-1.5 border text-[11px] flex items-center gap-1.5 ${
                        hasRequiredBadge
                          ? 'bg-[#172b1c] border-[#5cc466]/55 text-[#b8ff9c]'
                          : 'bg-[#152030] border-[#4c86cf]/60 text-[#a8d0ff]'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5 shrink-0" />
                      <span className="leading-tight">
                        {hasRequiredBadge
                          ? `Badge obtida: ${requiredBadgeMeta.name}`
                          : `Requer badge: ${requiredBadgeMeta.name} (${requiredModeLabel})`}
                      </span>
                    </div>
                  )}

                  {requiredItemMeta && !isOwned && (
                    <div
                      className={`mt-2 px-2 py-1.5 border text-[11px] flex items-center gap-1.5 ${
                        hasRequiredItem
                          ? 'bg-[#241f0d] border-[#f7c948]/65 text-[#ffe88a]'
                          : 'bg-[#1c170e] border-[#8c6b22]/60 text-[#f5d073]'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5 shrink-0" />
                      <span className="leading-tight">
                        {hasRequiredItem
                          ? 'Item exclusivo obtido — compra liberada'
                          : 'Requer um item exclusivo para liberar a compra'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3.5 pt-2.5 border-t border-white/10">
                  {isActive ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#2b4d23] border-2 border-[#75cc54] text-[#d6ffca] cursor-default"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Equipado</span>
                    </button>
                  ) : isOwned ? (
                    <button
                      type="button"
                      onClick={() => onEquip(meta.id)}
                      disabled={buyingId !== null}
                      className="voxel-btn-stone w-full py-2 px-3 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      Equipar
                    </button>
                  ) : isComingSoonLocked ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#0f141c] border-2 border-[#233a57] text-[#8fc4ff]/85 cursor-not-allowed"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Indisponível · EM BREVE</span>
                    </button>
                  ) : isExclusiveLocked ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-medium bg-[#14130f] border-2 border-[#0b0b09] text-white/45 cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>Indisponível</span>
                    </button>
                  ) : !user ? (
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={authLoading}
                      className="voxel-btn-stone w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[#ffe082] cursor-pointer tabular-nums disabled:opacity-50"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>
                        {meta.price.toLocaleString('pt-BR')} pts
                        {requiredBadgeMeta
                          ? ' + Badge'
                          : requiredItemMeta
                          ? ' + Item exclusivo'
                          : ''}{' '}
                        · Entrar
                      </span>
                    </button>
                  ) : !hasRequiredItem ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-medium bg-[#17140d] border-2 border-[#4d3d18] text-[#e6c56c]/80 cursor-not-allowed tabular-nums"
                      title={`Requer um item exclusivo para comprar por ${meta.price.toLocaleString('pt-BR')} pts`}
                    >
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>
                        Requer item exclusivo · {meta.price.toLocaleString('pt-BR')} pts
                      </span>
                    </button>
                  ) : !hasRequiredBadge ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-medium bg-[#121924] border-2 border-[#2a4569] text-[#9ec7f7]/80 cursor-not-allowed tabular-nums"
                      title={`Vença o ${requiredModeLabel} para obter a badge e comprar por ${meta.price.toLocaleString('pt-BR')} pts`}
                    >
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>
                        Vença o {requiredModeLabel} · {meta.price.toLocaleString('pt-BR')} pts
                      </span>
                    </button>
                  ) : canAfford ? (
                    <button
                      type="button"
                      onClick={() => onBuy(meta.id)}
                      disabled={buyingId !== null}
                      className="voxel-btn w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-display text-white cursor-pointer tabular-nums disabled:opacity-60"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>
                        {isBuying
                          ? 'Comprando...'
                          : `Comprar · ${meta.price.toLocaleString('pt-BR')} pts`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 flex items-center justify-center gap-1.5 text-xs font-medium bg-[#141715] border-2 border-[#0b0d0b] text-white/45 cursor-not-allowed tabular-nums"
                      title={`Custa ${meta.price.toLocaleString('pt-BR')} pts`}
                    >
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>{meta.price.toLocaleString('pt-BR')} pts</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
