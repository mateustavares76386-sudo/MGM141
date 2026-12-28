export const BOOTSTRAPPED_DEV_EMAIL = 'mateustavares76386@gmail.com';

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  uidMax: 128,
  displayNameMax: 80,
  emailMax: 160,
  banReasonMax: 240,
  noteMax: 160,
  detailMax: 240,
  maxPoints: 100_000_000,
  maxBestWave: 9999,
  maxCharacters: 26,
  maxItems: 12,
  maxBadges: 10,
  maxPlayerMatchPointsDelta: 50_000,
} as const;

export type CharacterId =
  | 'steve'
  | 'bow_steve'
  | 'large_steve'
  | 'ninja_steve'
  | 'blaster_steve'
  | 'super_steve'
  | 'santa_steve'
  | 'cannon_steve'
  | 'laser_steve'
  | 'golden_steve'
  | 'commander_steve'
  | 'titan_steve'
  | 'upgraded_steve'
  | 'upgraded_large_steve'
  | 'upgraded_super_steve'
  | 'iron_golem'
  | 'oioioi'
  | 'tank_steve'
  | 'upgraded_titan_steve'
  | 'boombox_titan_steve'
  | 'alex'
  | 'knight'
  | 'gold'
  | 'nether'
  | 'zombie_hunter';

export type WeaponType = 'sword' | 'bow' | 'blaster' | 'fists' | 'cannon';

export type SummonAllyKind = 'steve' | 'large_steve' | 'ninja_steve' | 'bow_steve';

export type SummonSelection = 'auto' | SummonAllyKind;

export type ItemId =
  | 'diamond_sword'
  | 'netherite_sword'
  | 'golden_sword'
  | 'emerald_sword'
  | 'flame_blade'
  | 'vitality_charm'
  | 'swift_boots'
  | 'iron_crest'
  | 'Golden_bar';

export type BadgeId =
  | 'normal_champion'
  | 'hard_champion'
  | 'crossover_01_champion'
  | 'christmas_champion';

export type AuditAction =
  | 'ban'
  | 'unban'
  | 'grant_item'
  | 'revoke_item'
  | 'grant_badge'
  | 'revoke_badge'
  | 'grant_character'
  | 'revoke_character'
  | 'adjust_points'
  | 'add_developer'
  | 'remove_developer';

export interface CharacterMeta {
  id: CharacterId;
  name: string;
  description: string;
  price: number;
  requiredBadge?: BadgeId;
  requiredItem?: ItemId;
  scale: number;
  baseHp: number;
  baseDamage: number;
  swordBaseDamage?: number;
  coreBaseDamage?: number;
  speedMult?: number;
  weaponType: WeaponType;
  armCannonStyle?: 'blaster' | 'enderman';
  dualWield?: boolean;
  hasCoreAttack?: boolean;
  hasFlight?: boolean;
  hasSummons?: boolean;
  maxSummons?: number;
  hasTransformAbility?: boolean;
  maxConvertedAllies?: number;
  inShop: boolean;
  exclusive?: boolean;
  comingSoon?: boolean;
  hidePhoto?: boolean;
  featured?: boolean;
  swatch: string;
  shirtHex: number;
  pantsHex: number;
  hairHex: number;
  skinHex: number;
  accentHex: number;
  metallic: boolean;
}

export interface BadgeMeta {
  id: BadgeId;
  name: string;
  description: string;
  color: string;
}

export interface ItemMeta {
  id: ItemId;
  name: string;
  category: 'Espada' | 'Bônus' | 'Especial';
  effect: string;
  swatch: string;
}

export const CHARACTER_CATALOG: CharacterMeta[] = [
  {
    id: 'steve',
    name: 'Steve',
    description: 'Personagem clássico com espada corpo a corpo.',
    price: 0,
    scale: 1.0,
    baseHp: 100,
    baseDamage: 20,
    weaponType: 'sword',
    inShop: true,
    swatch: '#19a3a8',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xd9b94f,
    metallic: false,
  },
  {
    id: 'bow_steve',
    name: 'Bow Steve',
    description: 'Arqueiro com arco e flechas rápidas à distância.',
    price: 120,
    scale: 1.0,
    baseHp: 120,
    baseDamage: 25,
    weaponType: 'bow',
    inShop: true,
    swatch: '#3e8a4c',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xc99642,
    metallic: false,
  },
  {
    id: 'large_steve',
    name: 'Large Steve',
    description: 'O Steve normal bem maior (+50%), muito mais forte e resistente.',
    price: 280,
    scale: 1.5,
    baseHp: 200,
    baseDamage: 50,
    weaponType: 'sword',
    inShop: true,
    featured: true,
    swatch: '#19a3a8',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xd9b94f,
    metallic: false,
  },
  {
    id: 'ninja_steve',
    name: 'Ninja Steve',
    description: 'Roupa ninja de Steve equipada com duas espadas para ataques duplos.',
    price: 350,
    scale: 1.0,
    baseHp: 125,
    baseDamage: 75,
    weaponType: 'sword',
    dualWield: true,
    inShop: true,
    swatch: '#1c2230',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xc92c28,
    metallic: false,
  },
  {
    id: 'blaster_steve',
    name: 'Blaster Steve',
    description:
      'Steve clássico com Blaster no braço esquerdo (alterna entre Tiros e Laser do Blaster) e espada na mão direita.',
    price: 750,
    scale: 1.0,
    baseHp: 175,
    baseDamage: 250,
    swordBaseDamage: 100,
    weaponType: 'blaster',
    inShop: true,
    swatch: '#19a3a8',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x3ce4ef,
    metallic: false,
  },
  {
    id: 'super_steve',
    name: 'Super Steve',
    description:
      '525 HP · Espada (475), Blaster esquerdo (350), Laser do Núcleo (600 · 5s/30s) e Jetpack de bloco de ferro (voa 10s).',
    price: 2200,
    scale: 1.0,
    baseHp: 525,
    baseDamage: 350,
    swordBaseDamage: 475,
    coreBaseDamage: 600,
    weaponType: 'blaster',
    hasCoreAttack: true,
    hasFlight: true,
    inShop: true,
    comingSoon: false,
    swatch: '#3ce4ef',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x3ce4ef,
    metallic: false,
  },
  {
    id: 'santa_steve',
    name: 'Santa Steve',
    description: 'Steve com roupa de Papai Noel, gorro festivo e barba branca (150 HP · 125 dano). Requer a badge do Evento Natalino para liberar a compra na loja.',
    price: 400,
    requiredBadge: 'christmas_champion',
    scale: 1.0,
    baseHp: 150,
    baseDamage: 125,
    weaponType: 'sword',
    inShop: true,
    comingSoon: false,
    swatch: '#c92420',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xffd247,
    metallic: false,
  },
  {
    id: 'cannon_steve',
    name: 'Cannon Steve',
    description:
      'Steve armado com o Canhão do Enderman no braço esquerdo (750 dano) e espada na mão direita (650 dano).',
    price: 2800,
    scale: 1.0,
    baseHp: 600,
    baseDamage: 750,
    swordBaseDamage: 650,
    weaponType: 'blaster',
    armCannonStyle: 'enderman',
    inShop: true,
    featured: true,
    swatch: '#ff8c2e',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xff8c2e,
    metallic: false,
  },
  {
    id: 'laser_steve',
    name: 'Core Steve 1.0',
    description:
      'Steve equipado com núcleo de diamante no peito (500 HP · 350 de dano na espada · 550 no laser do núcleo).',
    price: 1600,
    scale: 1.0,
    baseHp: 500,
    baseDamage: 350,
    swordBaseDamage: 350,
    coreBaseDamage: 550,
    weaponType: 'sword',
    hasCoreAttack: true,
    hasFlight: false,
    inShop: true,
    featured: true,
    swatch: '#3ce4ef',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x4ef3ff,
    metallic: false,
  },
  {
    id: 'golden_steve',
    name: 'Golden Steve',
    description: 'Steve forjado em ouro maciço reluzente. Requer um item exclusivo para liberar a compra na loja.',
    price: 950,
    requiredItem: 'Golden_bar',
    scale: 1.0,
    baseHp: 500,
    baseDamage: 100,
    weaponType: 'sword',
    inShop: true,
    exclusive: false,
    swatch: '#f7c948',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xfff3a6,
    metallic: true,
  },
  {
    id: 'commander_steve',
    name: 'Commander Steve',
    description:
      'General com uniforme militar, 500 HP e espada de 250 de dano. Invoca Steve Normal, Large Steve, Ninja Steve e Bow Steve (máx. 10 aliados).',
    price: 1200,
    scale: 1.0,
    baseHp: 500,
    baseDamage: 250,
    weaponType: 'sword',
    hasSummons: true,
    maxSummons: 10,
    inShop: true,
    swatch: '#4b5f33',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xf2c94c,
    metallic: false,
  },
  {
    id: 'titan_steve',
    name: 'Titan Steve',
    description:
      'Steve clássico com tamanho titânico colossal (2,25×), lento, 1.000 de vida, Espada (150) e Blaster no braço esquerdo (150).',
    price: 2500,
    requiredBadge: 'normal_champion',
    scale: 2.25,
    baseHp: 1000,
    baseDamage: 150,
    swordBaseDamage: 150,
    speedMult: 0.65,
    weaponType: 'blaster',
    inShop: true,
    swatch: '#19a3a8',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xd9b94f,
    metallic: false,
  },
  {
    id: 'upgraded_steve',
    name: 'Upgraded Steve',
    description: 'Steve clássico com capacete e peitoral de ferro reforçado.',
    price: 200,
    scale: 1.0,
    baseHp: 150,
    baseDamage: 75,
    weaponType: 'sword',
    inShop: true,
    swatch: '#c4cdd6',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xcbd4de,
    metallic: false,
  },
  {
    id: 'upgraded_large_steve',
    name: 'Upgraded Large Steve',
    description: 'Large Steve (+50%) equipado com capacete e peitoral de ferro reforçado.',
    price: 550,
    scale: 1.5,
    baseHp: 225,
    baseDamage: 125,
    weaponType: 'sword',
    inShop: true,
    swatch: '#b8c6d4',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xcbd4de,
    metallic: false,
  },
  {
    id: 'upgraded_super_steve',
    name: 'Upgraded Super Steve',
    description:
      'Super Steve com capacete e peitoral de ferro (950 HP · 1.000 de dano na espada, blaster e laser do núcleo · Jetpack 10s).',
    price: 6500,
    scale: 1.0,
    baseHp: 950,
    baseDamage: 1000,
    swordBaseDamage: 1000,
    coreBaseDamage: 1000,
    weaponType: 'blaster',
    hasCoreAttack: true,
    hasFlight: true,
    inShop: true,
    featured: true,
    swatch: '#4ef3ff',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xcbd4de,
    metallic: true,
  },
  {
    id: 'iron_golem',
    name: 'Iron Golem',
    description: 'Guardião colossal e lento de ferro forjado com 475 HP que ataca com as mãos (450 de dano).',
    price: 1100,
    scale: 1.45,
    baseHp: 475,
    baseDamage: 450,
    speedMult: 0.65,
    weaponType: 'fists',
    inShop: true,
    swatch: '#cfd6dd',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x628c42,
    metallic: true,
  },
  {
    id: 'oioioi',
    name: 'Oioioi',
    description:
      'Criatura sombria de olhos verdes brilhantes e braços longos (1.200 HP). Mata zumbis queimando-os com chamas ou alterna para transformá-los em seres completamente vermelhos aliados aos Steves. Requer a badge do Crossover 01 para liberar a compra na loja.',
    price: 4500,
    requiredBadge: 'crossover_01_champion',
    scale: 1.45,
    baseHp: 1200,
    baseDamage: 320,
    speedMult: 0.96,
    weaponType: 'fists',
    hasTransformAbility: true,
    maxConvertedAllies: 14,
    inShop: true,
    featured: true,
    swatch: '#5eff52',
    shirtHex: 0xffffff,
    pantsHex: 0x5c47b8,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xe61c1c,
    metallic: false,
  },
  {
    id: 'tank_steve',
    name: 'Tank Steve',
    description:
      'Dois Steves normais pilotando um tanque blindado com canhão explosivo (900 HP · 800 dano).',
    price: 3500,
    scale: 1.35,
    baseHp: 900,
    baseDamage: 800,
    speedMult: 0.78,
    weaponType: 'cannon',
    inShop: true,
    featured: true,
    swatch: '#4e633b',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0xf2c94c,
    metallic: true,
  },
  {
    id: 'upgraded_titan_steve',
    name: 'Upgraded Titan Steve',
    description:
      'Titan Steve (2,25×) com capacete e peitoral de ferro, Núcleo (875), Blaster esquerdo (725), Espada (750) e Jetpack de bloco de ferro (voa 10s). Requer a badge do Modo Difícil para liberar a compra na loja.',
    price: 8500,
    requiredBadge: 'hard_champion',
    scale: 2.25,
    baseHp: 1500,
    baseDamage: 725,
    swordBaseDamage: 750,
    coreBaseDamage: 875,
    speedMult: 0.65,
    weaponType: 'blaster',
    hasCoreAttack: true,
    hasFlight: true,
    inShop: true,
    comingSoon: false,
    hidePhoto: false,
    featured: true,
    swatch: '#3ce4ef',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x3ce4ef,
    metallic: false,
  },
  {
    id: 'boombox_titan_steve',
    name: 'Boombox Titan Steve',
    description: 'Personagem especial misterioso em desenvolvimento. Em breve disponível na loja.',
    price: 0,
    scale: 2.25,
    baseHp: 100,
    baseDamage: 20,
    speedMult: 0.65,
    weaponType: 'sword',
    inShop: false,
    comingSoon: true,
    hidePhoto: true,
    swatch: '#1c2430',
    shirtHex: 0xffffff,
    pantsHex: 0xffffff,
    hairHex: 0xffffff,
    skinHex: 0xffffff,
    accentHex: 0x5ea2eb,
    metallic: false,
  },
  {
    id: 'alex',
    name: 'Alex',
    description: 'Exploradora de túnica verde e cabelo ruivo.',
    price: 0,
    scale: 0.98,
    baseHp: 100,
    baseDamage: 20,
    weaponType: 'sword',
    inShop: false,
    swatch: '#62a343',
    shirtHex: 0x7be062,
    pantsHex: 0x99795a,
    hairHex: 0xe6843c,
    skinHex: 0xffebd6,
    accentHex: 0x5c3e24,
    metallic: false,
  },
  {
    id: 'zombie_hunter',
    name: 'Caçador de Zumbis',
    description: 'Uniforme tático esmeralda-escuro.',
    price: 0,
    scale: 1.0,
    baseHp: 120,
    baseDamage: 25,
    weaponType: 'sword',
    inShop: false,
    swatch: '#1f7053',
    shirtHex: 0x2a8c69,
    pantsHex: 0x2b3330,
    hairHex: 0x24211f,
    skinHex: 0xf2d2b6,
    accentHex: 0x54e3a5,
    metallic: false,
  },
  {
    id: 'knight',
    name: 'Cavaleiro de Ferro',
    description: 'Traje metálico forjado em ferro polido.',
    price: 0,
    scale: 1.02,
    baseHp: 160,
    baseDamage: 32,
    weaponType: 'sword',
    inShop: false,
    swatch: '#c4ccd4',
    shirtHex: 0xd2dae2,
    pantsHex: 0x8d97a3,
    hairHex: 0x626b75,
    skinHex: 0xf7e1cc,
    accentHex: 0x3b78b8,
    metallic: true,
  },
  {
    id: 'gold',
    name: 'Steve Dourado',
    description: 'Edição rara com armadura reluzente de ouro.',
    price: 0,
    scale: 1.02,
    baseHp: 500,
    baseDamage: 100,
    weaponType: 'sword',
    inShop: false,
    swatch: '#f2c138',
    shirtHex: 0xffd24d,
    pantsHex: 0xd9a11e,
    hairHex: 0xffdf70,
    skinHex: 0xffe4b8,
    accentHex: 0xfff2a6,
    metallic: true,
  },
  {
    id: 'nether',
    name: 'Guerreiro Netherita',
    description: 'Armadura escura de obsidiana com brilho rubi.',
    price: 0,
    scale: 1.05,
    baseHp: 240,
    baseDamage: 55,
    weaponType: 'sword',
    inShop: false,
    swatch: '#4a3d52',
    shirtHex: 0x453a4c,
    pantsHex: 0x2d2633,
    hairHex: 0x241d29,
    skinHex: 0xd9b296,
    accentHex: 0xd93c36,
    metallic: true,
  },
];

export const SHOP_CHARACTER_CATALOG: CharacterMeta[] = CHARACTER_CATALOG.filter((c) => c.inShop);

export const ITEM_CATALOG: ItemMeta[] = [
  {
    id: 'diamond_sword',
    name: 'Espada de Diamante',
    category: 'Espada',
    effect: 'Espada padrão equilibrada.',
    swatch: '#3ce4ef',
  },
  {
    id: 'golden_sword',
    name: 'Espada Dourada',
    category: 'Espada',
    effect: '+22% velocidade de ataque.',
    swatch: '#f5c73d',
  },
  {
    id: 'emerald_sword',
    name: 'Espada de Esmeralda',
    category: 'Espada',
    effect: '+25% pontos e XP por zumbi.',
    swatch: '#3ad972',
  },
  {
    id: 'netherite_sword',
    name: 'Espada de Netherita',
    category: 'Espada',
    effect: '+38% dano base nos golpes.',
    swatch: '#6b5a78',
  },
  {
    id: 'flame_blade',
    name: 'Lâmina Flamejante',
    category: 'Bônus',
    effect: 'Incendeia zumbis desde a onda 1.',
    swatch: '#ff7029',
  },
  {
    id: 'vitality_charm',
    name: 'Amuleto de Vitalidade',
    category: 'Bônus',
    effect: '+40 HP máximo extra.',
    swatch: '#e03e52',
  },
  {
    id: 'swift_boots',
    name: 'Botas Velozes',
    category: 'Bônus',
    effect: '+16% velocidade de movimento.',
    swatch: '#57c7ff',
  },
  {
    id: 'iron_crest',
    name: 'Brasão de Ferro',
    category: 'Bônus',
    effect: 'Reduz 5 de dano recebido (mín. 5).',
    swatch: '#b8c2cc',
  },
  {
    id: 'Golden_bar',
    name: 'Golden_bar',
    category: 'Especial',
    effect: 'Possibilita a compra do Golden Steve na loja.',
    swatch: '#ffd247',
  },
];

export const SHOP_ONLY_CHARACTER_IDS = new Set<CharacterId>([
  'steve',
  'bow_steve',
  'large_steve',
  'ninja_steve',
  'golden_steve',
]);

export const DB_GRANTABLE_CHARACTER_CATALOG: CharacterMeta[] = CHARACTER_CATALOG.filter(
  (c) => !SHOP_ONLY_CHARACTER_IDS.has(c.id) && !c.hidePhoto,
);

export const ALLOWED_CHARACTER_IDS = new Set<string>(CHARACTER_CATALOG.map((c) => c.id));
// Synced verbatim with firestore.rules allowedCharacters() so manual Console entries pass validation
export const FIRESTORE_ALLOWED_CHARACTER_TOKENS = new Set<string>([
  ...CHARACTER_CATALOG.filter((c) => !c.hidePhoto).map((c) => c.id),
  'Steve',
  'bow steve',
  'Bow steve',
  'Bow Steve',
  'Bow_steve',
  'Bow_Steve',
  'bom steve',
  'Bom steve',
  'Bom Steve',
  'large steve',
  'Large steve',
  'Large Steve',
  'Large_steve',
  'Large_Steve',
  'ninja steve',
  'Ninja steve',
  'Ninja Steve',
  'Ninja_steve',
  'Ninja_Steve',
  'blaster steve',
  'Blaster steve',
  'Blaster Steve',
  'Blaster_steve',
  'Blaster_Steve',
  'super steve',
  'Super steve',
  'Super Steve',
  'Super_steve',
  'Super_Steve',
  'santa steve',
  'Santa steve',
  'Santa Steve',
  'Santa_steve',
  'Santa_Steve',
  'cannon steve',
  'Cannon steve',
  'Cannon Steve',
  'Cannon_steve',
  'Cannon_Steve',
  'laser steve',
  'Laser steve',
  'Laser Steve',
  'Laser_steve',
  'Laser_Steve',
  'golden steve',
  'Golden steve',
  'Golden Steve',
  'Golden_steve',
  'Golden_Steve',
  'commander steve',
  'Commander steve',
  'Commander Steve',
  'Commander_steve',
  'Commander_Steve',
  'titan steve',
  'Titan steve',
  'Titan Steve',
  'Titan_steve',
  'Titan_Steve',
  'upgraded steve',
  'Upgraded steve',
  'Upgraded Steve',
  'Upgraded_steve',
  'Upgraded_Steve',
  'upgraded large steve',
  'Upgraded large steve',
  'Upgraded Large Steve',
  'Upgraded_large_steve',
  'Upgraded_Large_Steve',
  'upgraded super steve',
  'Upgraded super steve',
  'Upgraded Super Steve',
  'Upgraded_super_steve',
  'Upgraded_Super_Steve',
  'upgraded titan steve',
  'Upgraded titan steve',
  'Upgraded Titan Steve',
  'Upgraded_titan_steve',
  'Upgraded_Titan_Steve',
  'tank steve',
  'Tank steve',
  'Tank Steve',
  'Tank_steve',
  'Tank_Steve',
  'iron golem',
  'Iron golem',
  'Iron Golem',
  'Iron_golem',
  'Iron_Golem',
  'Oioioi',
  'Alex',
  'Knight',
  'Gold',
  'Nether',
  'Zombie_hunter',
  'Zombie hunter',
  'Zombie Hunter',
  'zombie hunter',
]);
// Synced verbatim with firestore.rules dbGrantableCharacters() (excludes shop-only characters & golden_steve)
export const FIRESTORE_DB_GRANTABLE_TOKENS = new Set<string>([
  ...DB_GRANTABLE_CHARACTER_CATALOG.map((c) => c.id),
  'blaster steve',
  'Blaster steve',
  'Blaster Steve',
  'Blaster_steve',
  'Blaster_Steve',
  'super steve',
  'Super steve',
  'Super Steve',
  'Super_steve',
  'Super_Steve',
  'santa steve',
  'Santa steve',
  'Santa Steve',
  'Santa_steve',
  'Santa_Steve',
  'cannon steve',
  'Cannon steve',
  'Cannon Steve',
  'Cannon_steve',
  'Cannon_Steve',
  'laser steve',
  'Laser steve',
  'Laser Steve',
  'Laser_steve',
  'Laser_Steve',
  'commander steve',
  'Commander steve',
  'Commander Steve',
  'Commander_steve',
  'Commander_Steve',
  'titan steve',
  'Titan steve',
  'Titan Steve',
  'Titan_steve',
  'Titan_Steve',
  'upgraded steve',
  'Upgraded steve',
  'Upgraded Steve',
  'Upgraded_steve',
  'Upgraded_Steve',
  'upgraded large steve',
  'Upgraded large steve',
  'Upgraded Large Steve',
  'Upgraded_large_steve',
  'Upgraded_Large_Steve',
  'upgraded super steve',
  'Upgraded super steve',
  'Upgraded Super Steve',
  'Upgraded_super_steve',
  'Upgraded_Super_Steve',
  'upgraded titan steve',
  'Upgraded titan steve',
  'Upgraded Titan Steve',
  'Upgraded_titan_steve',
  'Upgraded_Titan_Steve',
  'tank steve',
  'Tank steve',
  'Tank Steve',
  'Tank_steve',
  'Tank_Steve',
  'iron golem',
  'Iron golem',
  'Iron Golem',
  'Iron_golem',
  'Iron_Golem',
  'Oioioi',
  'Alex',
  'Knight',
  'Gold',
  'Nether',
  'Zombie_hunter',
  'Zombie hunter',
  'Zombie Hunter',
  'zombie hunter',
]);
export const ALLOWED_ITEM_IDS = new Set<string>(ITEM_CATALOG.map((i) => i.id));
// Synced verbatim with firestore.rules allowedItems() so manual Console entries pass validation
export const FIRESTORE_ALLOWED_ITEM_TOKENS = new Set<string>([
  ...ITEM_CATALOG.map((i) => i.id),
  'golden_bar',
  'Golden Bar',
  'golden bar',
]);

export const BADGE_CATALOG: BadgeMeta[] = [
  {
    id: 'normal_champion',
    name: 'Campeão do Modo Normal',
    description: 'Obtida ao vencer todas as 20 ondas do Modo Normal e derrotar o Enderman.',
    color: '#64a8ff',
  },
  {
    id: 'hard_champion',
    name: 'Campeão do Modo Difícil',
    description: 'Obtida ao vencer todas as 30 ondas do Modo Difícil e derrotar o Esqueleto Gigante. Requisito para comprar o Upgraded Titan Steve na loja.',
    color: '#ff6454',
  },
  {
    id: 'crossover_01_champion',
    name: 'Campeão do Crossover 01',
    description: 'Obtida ao derrotar o Oioioi no modo Crossover 01 jogando com o Steve. Requisito para comprar o Oioioi na loja.',
    color: '#ff2e2e',
  },
  {
    id: 'christmas_champion',
    name: 'Campeão do Evento Natalino',
    description: 'Obtida ao vencer todas as 10 ondas do Evento Natalino e derrotar o Zumbi Gigante Natalino. Libera a compra do Santa Steve na loja.',
    color: '#ff524a',
  },
];

export const ALLOWED_BADGE_IDS = new Set<string>(BADGE_CATALOG.map((b) => b.id));

export function normalizeBadgeId(raw: unknown): BadgeId | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (ALLOWED_BADGE_IDS.has(trimmed)) return trimmed as BadgeId;
  if (/^normal[\s_\-]*champion$/i.test(trimmed)) return 'normal_champion';
  if (/^(hard|dificil|dif[ií]cil)[\s_\-]*champion$/i.test(trimmed)) return 'hard_champion';
  if (/^crossover[\s_\-]*0?1[\s_\-]*champion$/i.test(trimmed)) return 'crossover_01_champion';
  if (/^(christmas|natal)[\s_\-]*champion$/i.test(trimmed)) return 'christmas_champion';
  return null;
}

export function getBadgeMeta(id: string): BadgeMeta | undefined {
  return BADGE_CATALOG.find((b) => b.id === id);
}

export function normalizeCharacterId(raw: unknown): CharacterId | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (ALLOWED_CHARACTER_IDS.has(trimmed)) return trimmed as CharacterId;
  const lower = trimmed.toLowerCase();
  if (ALLOWED_CHARACTER_IDS.has(lower)) return lower as CharacterId;
  if (/^golden[\s_\-]*steve$/i.test(trimmed)) return 'golden_steve';
  if (/^upgraded[\s_\-]*titan[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_titan_steve';
  if (/^titan[\s_\-]*upgraded[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_titan_steve';
  if (/^boombox[\s_\-]*titan[\s_\-]*steve$/i.test(trimmed)) return 'boombox_titan_steve';
  if (/^upgraded[\s_\-]*large[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_large_steve';
  if (/^large[\s_\-]*upgraded[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_large_steve';
  if (/^large[\s_\-]*steve$/i.test(trimmed)) return 'large_steve';
  if (/^ninja[\s_\-]*steve$/i.test(trimmed)) return 'ninja_steve';
  if (/^blaster[\s_\-]*steve$/i.test(trimmed)) return 'blaster_steve';
  if (/^cannon[\s_\-]*steve$/i.test(trimmed)) return 'cannon_steve';
  if (/^upgraded[\s_\-]*super[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_super_steve';
  if (/^super[\s_\-]*upgraded[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_super_steve';
  if (/^super[\s_\-]*steve$/i.test(trimmed)) return 'super_steve';
  if (/^(laser|core)[\s_\-]*steve([\s_\-]*1\.0)?$/i.test(trimmed)) return 'laser_steve';
  if (/^(santa|natal)[\s_\-]*steve$/i.test(trimmed)) return 'santa_steve';
  if (/^(bow|bom)[\s_\-]*steve$/i.test(trimmed)) return 'bow_steve';
  if (/^commander[\s_\-]*steve$/i.test(trimmed)) return 'commander_steve';
  if (/^tank[\s_\-]*steve$/i.test(trimmed)) return 'tank_steve';
  if (/^titan[\s_\-]*steve$/i.test(trimmed)) return 'titan_steve';
  if (/^upgraded[\s_\-]*steve$/i.test(trimmed)) return 'upgraded_steve';
  if (/^iron[\s_\-]*golem$/i.test(trimmed)) return 'iron_golem';
  if (/^oioioi$/i.test(trimmed)) return 'oioioi';
  if (/^(unknown|\?{1,3})$/i.test(trimmed)) return 'upgraded_titan_steve';
  if (/^zombie[\s_\-]*hunter$/i.test(trimmed)) return 'zombie_hunter';
  return null;
}

export function normalizeItemId(raw: unknown): ItemId | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (ALLOWED_ITEM_IDS.has(trimmed)) return trimmed as ItemId;
  const lower = trimmed.toLowerCase();
  if (lower === 'golden_bar' || /^golden[\s_\-]*bar$/i.test(lower) || /barra.*ouro/i.test(lower)) {
    return 'Golden_bar';
  }
  if (ALLOWED_ITEM_IDS.has(lower)) return lower as ItemId;
  const snake = lower.replace(/[\s\-]+/g, '_');
  if (ALLOWED_ITEM_IDS.has(snake)) return snake as ItemId;
  if (/espada.*diamante|diamond/i.test(lower)) return 'diamond_sword';
  if (/espada.*netherit|netherite/i.test(lower)) return 'netherite_sword';
  if (/espada.*dourad|golden[\s_\-]*sword/i.test(lower)) return 'golden_sword';
  if (/espada.*esmerald|emerald/i.test(lower)) return 'emerald_sword';
  if (/flamejante|flame/i.test(lower)) return 'flame_blade';
  if (/vitalidade|vitality/i.test(lower)) return 'vitality_charm';
  if (/botas|veloz|swift/i.test(lower)) return 'swift_boots';
  if (/bras[aã]o|ferro|iron/i.test(lower)) return 'iron_crest';
  return null;
}

export function getCharacterMeta(id: string): CharacterMeta {
  const normalized = normalizeCharacterId(id) ?? id;
  return CHARACTER_CATALOG.find((c) => c.id === normalized) ?? CHARACTER_CATALOG[0];
}

export function getItemMeta(id: string): ItemMeta | undefined {
  return ITEM_CATALOG.find((i) => i.id === id);
}

export function getBestSwordFromItems(items: ItemId[]): {
  id: ItemId;
  label: string;
  bladeColor: number;
  edgeColor: number;
  emissiveColor: number;
  damageMult: number;
  cooldownMult: number;
  rewardMult: number;
} {
  if (items.includes('netherite_sword')) {
    return {
      id: 'netherite_sword',
      label: 'Espada de Netherita',
      bladeColor: 0x4e4357,
      edgeColor: 0xb082db,
      emissiveColor: 0x3b1f54,
      damageMult: 1.38,
      cooldownMult: 0.96,
      rewardMult: items.includes('emerald_sword') ? 1.25 : 1.0,
    };
  }
  if (items.includes('emerald_sword')) {
    return {
      id: 'emerald_sword',
      label: 'Espada de Esmeralda',
      bladeColor: 0x2fd16b,
      edgeColor: 0xa6ffca,
      emissiveColor: 0x0d592a,
      damageMult: 1.15,
      cooldownMult: 0.98,
      rewardMult: 1.25,
    };
  }
  if (items.includes('golden_sword')) {
    return {
      id: 'golden_sword',
      label: 'Espada Dourada',
      bladeColor: 0xffcf40,
      edgeColor: 0xfff3a8,
      emissiveColor: 0x6e4a00,
      damageMult: 1.08,
      cooldownMult: 0.78,
      rewardMult: 1.0,
    };
  }
  return {
    id: 'diamond_sword',
    label: 'Espada de Diamante',
    bladeColor: 0x3ce4ef,
    edgeColor: 0xb6fcff,
    emissiveColor: 0x0b4b54,
    damageMult: 1.0,
    cooldownMult: 1.0,
    rewardMult: 1.0,
  };
}
