import { IEventBus } from '../core/interfaces/IEventBus';
import { ISpriteLoader, SpriteAsset } from '../core/interfaces/ISpriteLoader';

const ITEM_SPRITE_IDS: readonly string[] = [
  'espresso_machine',
  'bakery_oven',
  'stove',
  'table_top',
  'table_chair',
  'table_chair_back',
  'counter_corner_decor',
  'pastry_display',
  'coffee_cart',
  'armchair',
  'cafe_sofa',
  'menu_easel',
  'bookshelf',
  'grandfather_clock',
  'plant',
  'flowerpot',
  'hedge_divider',
  'lamp',
  'aquarium',
  'cat_tree',
  'jukebox',
  'vintage_piano',
  'fountain',
  'gold_statue',
  'rug',
  'teal_rug',
];

const WALL_DECOR_IDS: readonly string[] = [
  'wall_art_botanical',
  'wall_clock_vintage',
  'wall_shelf_cups',
  'wall_hanging_ivy',
  'wall_neon_coffee',
  'wall_mirror_gold',
];

const EXTERIOR_SPRITE_IDS: readonly string[] = [
  'ext_tree',
  'ext_planter_tree',
  'ext_bench',
  'ext_lamp',
  'ext_flower_box',
  'ext_flower_bush',
  'ext_car_pink',
  'ext_car_blue',
  'ext_car_pink_back',
  'ext_car_blue_back',
  'ext_shop_bakery',
  'ext_shop_florist',
  'ext_shop_bookshop',
  'ext_plaza_fountain',
];

const CHARACTER_SPRITE_IDS: readonly string[] = [
  'char_chef_female',
  'char_chef_female_walk_a',
  'char_chef_female_walk_b',
  'char_chef_male',
  'char_chef_male_walk_a',
  'char_chef_male_walk_b',
  'char_waiter',
  'char_waiter_walk_a',
  'char_waiter_walk_b',
  'char_waiter_carry',
  'char_waiter_carry_walk_a',
  'char_waiter_carry_walk_b',
  'char_sous_chef',
  'char_chef_female_back',
  'char_chef_female_back_walk_a',
  'char_chef_female_back_walk_b',
  'char_chef_male_back',
  'char_chef_male_back_walk_a',
  'char_chef_male_back_walk_b',
  'char_waiter_back',
  'char_waiter_back_walk_a',
  'char_waiter_back_walk_b',
  'char_waiter_carry_back',
  'char_waiter_carry_back_walk_a',
  'char_waiter_carry_back_walk_b',
  'char_sous_chef_back',
  'char_guest_maya',
  'char_guest_maya_walk_a',
  'char_guest_maya_walk_b',
  'char_guest_chloe',
  'char_guest_chloe_walk_a',
  'char_guest_chloe_walk_b',
  'char_guest_leo',
  'char_guest_leo_walk_a',
  'char_guest_leo_walk_b',
  'char_guest_mert',
  'char_guest_mert_walk_a',
  'char_guest_mert_walk_b',
  'char_vip',
  'char_vip_walk_a',
  'char_vip_walk_b',
  'char_guest_maya_back',
  'char_guest_chloe_back',
  'char_guest_male_back',
  'char_guest_maya_sit_front',
  'char_guest_chloe_sit_front',
  'char_guest_leo_sit_front',
  'char_guest_mert_sit_front',
  'char_vip_sit_front',
  'char_guest_maya_sit_back',
  'char_guest_chloe_sit_back',
  'char_guest_leo_sit_back',
  'char_guest_mert_sit_back',
  'char_vip_sit_back',
];

const DISH_SPRITE_IDS: readonly string[] = [
  'espresso',
  'croissant',
  'cupcake',
  'burger',
  'pasta',
  'pizza',
  'matcha',
  'sushi',
  'souffle',
  'steak',
];

const MATERIAL_TEXTURE_IDS: readonly string[] = [
  'tex_wood_floor',
  'tex_ceramic_floor',
  'tex_plaster_wall',
  'tex_meadow_grass',
];

interface HueTintRule {
  readonly defaultVariantId: string;
  readonly sourceFilter: (hue: number, sat: number, lum: number) => boolean;
  readonly targets: Readonly<Record<string, { readonly targetHue: number; readonly satScale: number; readonly lumShift: number }>>;
}

const BISTRO_CRIMSON_TINT_RULE: HueTintRule = {
  defaultVariantId: 'classic_crimson',
  sourceFilter: (h, s, l) => (h >= 325 || h <= 16) && s > 0.24 && l > 0.22 && l < 0.78,
  targets: {
    mint_cream: { targetHue: 154, satScale: 0.9, lumShift: 0.04 },
    royal_navy: { targetHue: 218, satScale: 0.95, lumShift: -0.03 },
    butter_cream: { targetHue: 40, satScale: 1.12, lumShift: 0.08 },
    rose_blush: { targetHue: 334, satScale: 0.9, lumShift: 0.06 },
  },
};

const TINT_RULES: Readonly<Record<string, HueTintRule>> = {
  armchair: {
    defaultVariantId: 'rose_blush',
    sourceFilter: (h, s, l) => (h >= 312 || h <= 18) && s > 0.14 && l > 0.24 && l < 0.86,
    targets: {
      emerald_velvet: { targetHue: 152, satScale: 1.05, lumShift: -0.02 },
      sapphire_blue: { targetHue: 214, satScale: 1.1, lumShift: 0.01 },
      amber_ochre: { targetHue: 40, satScale: 1.25, lumShift: 0.05 },
    },
  },
  cafe_sofa: {
    defaultVariantId: 'teal_breeze',
    sourceFilter: (h, s, l) => h >= 132 && h <= 212 && s > 0.12 && l > 0.22 && l < 0.86,
    targets: {
      velvet_plum: { targetHue: 294, satScale: 1.15, lumShift: -0.02 },
      espresso_tan: { targetHue: 34, satScale: 1.35, lumShift: 0.02 },
      slate_denim: { targetHue: 218, satScale: 1.1, lumShift: -0.02 },
    },
  },
  table_top: BISTRO_CRIMSON_TINT_RULE,
  table_chair: BISTRO_CRIMSON_TINT_RULE,
  table_chair_back: BISTRO_CRIMSON_TINT_RULE,
  ext_car_blue: {
    defaultVariantId: 'sky_blue',
    sourceFilter: (h, s, l) => h >= 175 && h <= 235 && s > 0.16 && l > 0.25 && l < 0.85,
    targets: {
      butter_yellow: { targetHue: 45, satScale: 1.25, lumShift: 0.08 },
    },
  },
  ext_car_blue_back: {
    defaultVariantId: 'sky_blue',
    sourceFilter: (h, s, l) => h >= 175 && h <= 235 && s > 0.16 && l > 0.25 && l < 0.85,
    targets: {
      butter_yellow: { targetHue: 45, satScale: 1.25, lumShift: 0.08 },
    },
  },
};

/**
 * Preloads all 30 WebP item & wall-decor sprites and generates cached selective-hue
 * fabric variants (preserving honey-oak wood and cream cushions intact).
 */
export class SpriteAssetLoader implements ISpriteLoader {
  private readonly itemImages = new Map<string, HTMLImageElement>();
  private readonly wallImages = new Map<string, HTMLImageElement>();
  private readonly exteriorImages = new Map<string, HTMLImageElement>();
  private readonly characterImages = new Map<string, HTMLImageElement>();
  private readonly dishImages = new Map<string, HTMLImageElement>();
  private readonly materialImages = new Map<string, HTMLImageElement>();
  private readonly tintCache = new Map<string, HTMLCanvasElement>();
  private readonly eventBus?: IEventBus;

  constructor(eventBus?: IEventBus) {
    this.eventBus = eventBus;
    if (typeof Image === 'undefined') return;

    for (const id of ITEM_SPRITE_IDS) {
      this.preload(this.itemImages, id, `/assets/items/${id}.webp`);
    }
    for (const id of WALL_DECOR_IDS) {
      this.preload(this.wallImages, id, `/assets/wall/${id}.webp`);
    }
    for (const id of EXTERIOR_SPRITE_IDS) {
      this.preload(this.exteriorImages, id, `/assets/exterior/${id}.webp`);
    }
    for (const id of CHARACTER_SPRITE_IDS) {
      this.preload(this.characterImages, id, `/assets/characters/${id}.webp`);
    }
    for (const id of DISH_SPRITE_IDS) {
      this.preload(this.dishImages, id, `/assets/dishes/dish_${id}.webp`);
    }
    for (const id of MATERIAL_TEXTURE_IDS) {
      this.preload(this.materialImages, id, `/assets/textures/${id}.webp`);
    }
  }

  public getSprite(definitionId: string): SpriteAsset | null {
    return this.getReadyImage(this.itemImages.get(definitionId));
  }

  public getWallDecorSprite(decorId: string): SpriteAsset | null {
    return this.getReadyImage(this.wallImages.get(decorId));
  }

  public getCharacterSprite(characterId: string): SpriteAsset | null {
    return this.getReadyImage(this.characterImages.get(characterId));
  }

  public getDishSprite(recipeId: string): SpriteAsset | null {
    return this.getReadyImage(this.dishImages.get(recipeId));
  }

  public getMaterialTexture(materialId: string): SpriteAsset | null {
    return this.getReadyImage(this.materialImages.get(materialId));
  }

  public getExteriorSprite(exteriorId: string, colorVariantId?: string): SpriteAsset | null {
    const base = this.getReadyImage(this.exteriorImages.get(exteriorId));
    if (!base) return null;

    const rule = TINT_RULES[exteriorId];
    if (!rule || !colorVariantId || colorVariantId === rule.defaultVariantId) {
      return base;
    }
    const target = rule.targets[colorVariantId];
    if (!target) return base;

    const cacheKey = `${exteriorId}:${colorVariantId}`;
    const cached = this.tintCache.get(cacheKey);
    if (cached) return cached;

    const recolored = this.buildTintedCanvas(base, rule.sourceFilter, target);
    this.tintCache.set(cacheKey, recolored);
    return recolored;
  }

  public getTintedSprite(definitionId: string, colorVariantId?: string): SpriteAsset | null {
    const base = this.getReadyImage(this.itemImages.get(definitionId));
    if (!base) return null;

    const rule = TINT_RULES[definitionId];
    if (!rule || !colorVariantId || colorVariantId === rule.defaultVariantId) {
      return base;
    }
    const target = rule.targets[colorVariantId];
    if (!target) return base;

    const cacheKey = `${definitionId}:${colorVariantId}`;
    const cached = this.tintCache.get(cacheKey);
    if (cached) return cached;

    const recolored = this.buildTintedCanvas(base, rule.sourceFilter, target);
    this.tintCache.set(cacheKey, recolored);
    return recolored;
  }

  public getChairBackrestOverlay(_colorVariantId?: string): SpriteAsset | null {
    const base = this.getReadyImage(this.itemImages.get('table_chair_back'));
    if (!base) return null;

    const cacheKey = '__chair_backrest_overlay__';
    const cached = this.tintCache.get(cacheKey);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = base.naturalWidth;
    canvas.height = base.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(base, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    const w = canvas.width;
    for (let y = 0; y < canvas.height; y += 1) {
      const slopeY = 109 - (0 / w) * 26;
      void slopeY;
      for (let x = 0; x < w; x += 1) {
        const idx = (y * w + x) * 4;
        if (d[idx + 3] < 10) continue;
        const [h, s] = rgbToHsl(d[idx], d[idx + 1], d[idx + 2]);
        const isCushionHue = (h >= 318 || h <= 14) && s > 0.2;
        const maxY = 109 - (x / w) * 26;
        const keep = y < maxY && x < w * 0.6 && !isCushionHue;
        if (!keep) {
          d[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    this.tintCache.set(cacheKey, canvas);
    return canvas;
  }

  private preload(map: Map<string, HTMLImageElement>, id: string, src: string): void {
    const img = new Image();
    img.decoding = 'async';
    img.addEventListener('load', () => {
      this.eventBus?.emit('assets:loaded', undefined);
    });
    img.src = src;
    map.set(id, img);
  }

  private getReadyImage(img: HTMLImageElement | undefined): HTMLImageElement | null {
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  private buildTintedCanvas(
    base: HTMLImageElement,
    sourceFilter: HueTintRule['sourceFilter'],
    target: { readonly targetHue: number; readonly satScale: number; readonly lumShift: number },
  ): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = base.naturalWidth;
    canvas.height = base.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.drawImage(base, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      if (!sourceFilter(h, s, l)) continue;

      const nextS = Math.min(0.95, Math.max(0.08, s * target.satScale));
      const nextL = Math.min(0.92, Math.max(0.12, l + target.lumShift));
      const [r, g, b] = hslToRgb(target.targetHue, nextS, nextL);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }
}

function rgbToHsl(rByte: number, gByte: number, bByte: number): [number, number, number] {
  const r = rByte / 255;
  const g = gByte / 255;
  const b = bByte / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const toChan = (tRaw: number): number => {
    let t = tRaw;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 0.5) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(toChan(h + 1 / 3) * 255), Math.round(toChan(h) * 255), Math.round(toChan(h - 1 / 3) * 255)];
}
