import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { AvatarItemDefinition } from '../core/types/DomainModels';

const AVATAR_ITEMS: readonly AvatarItemDefinition[] = [
  // Skin tones (free customization)
  { id: 'skin_porcelain', slot: 'skin', nameKey: 'avatar.skinPorcelain', color: '#fde2cf', style: 'skin', cashCost: 0, gemCost: 0 },
  { id: 'skin_peach', slot: 'skin', nameKey: 'avatar.skinPeach', color: '#fbd8be', style: 'skin', cashCost: 0, gemCost: 0 },
  { id: 'skin_olive', slot: 'skin', nameKey: 'avatar.skinOlive', color: '#e5b085', style: 'skin', cashCost: 0, gemCost: 0 },
  { id: 'skin_cocoa', slot: 'skin', nameKey: 'avatar.skinCocoa', color: '#9c6644', style: 'skin', cashCost: 0, gemCost: 0 },

  // Hair styles & colors
  { id: 'hair_brown', slot: 'hair', nameKey: 'avatar.hairBrown', color: '#5c3317', style: 'classic', cashCost: 0, gemCost: 0 },
  { id: 'hair_ebony', slot: 'hair', nameKey: 'avatar.hairEbony', color: '#1f2937', style: 'bun', cashCost: 0, gemCost: 0 },
  { id: 'hair_blonde', slot: 'hair', nameKey: 'avatar.hairBlonde', color: '#eab308', style: 'wavy', cashCost: 30, gemCost: 0 },
  { id: 'hair_ginger', slot: 'hair', nameKey: 'avatar.hairGinger', color: '#c84b31', style: 'curly', cashCost: 45, gemCost: 0 },
  { id: 'hair_midnight', slot: 'hair', nameKey: 'avatar.hairMidnight', color: '#1e1b4b', style: 'spiky', cashCost: 45, gemCost: 0 },
  { id: 'hair_caramel', slot: 'hair', nameKey: 'avatar.hairCaramel', color: '#b45309', style: 'wavy', cashCost: 65, gemCost: 0 },
  { id: 'hair_rose', slot: 'hair', nameKey: 'avatar.hairRose', color: '#ec4899', style: 'curly', cashCost: 0, gemCost: 4 },

  // Headwear (unmistakable silhouettes)
  { id: 'hat_toque', slot: 'hat', nameKey: 'avatar.hatToque', color: '#ffffff', style: 'toque', cashCost: 0, gemCost: 0 },
  { id: 'hat_none', slot: 'hat', nameKey: 'avatar.hatNone', color: '#cbd5e1', style: 'none', cashCost: 0, gemCost: 0 },
  { id: 'hat_beret', slot: 'hat', nameKey: 'avatar.hatBeret', color: '#be123c', style: 'beret', cashCost: 60, gemCost: 0 },
  { id: 'hat_cap', slot: 'hat', nameKey: 'avatar.hatCap', color: '#2563eb', style: 'cap', cashCost: 75, gemCost: 0 },
  { id: 'hat_headband', slot: 'hat', nameKey: 'avatar.hatHeadband', color: '#16a34a', style: 'headband', cashCost: 90, gemCost: 0 },
  { id: 'hat_cat', slot: 'hat', nameKey: 'avatar.hatCat', color: '#f472b6', style: 'cat', cashCost: 0, gemCost: 6 },
  { id: 'hat_laurel', slot: 'hat', nameKey: 'avatar.hatLaurel', color: '#f59e0b', style: 'laurel', cashCost: 0, gemCost: 8 },
  { id: 'hat_crown', slot: 'hat', nameKey: 'avatar.hatCrown', color: '#fbbf24', style: 'crown', cashCost: 0, gemCost: 10 },

  // Outfits & Aprons
  { id: 'apron_white', slot: 'apron', nameKey: 'avatar.apronWhite', color: '#ffffff', style: 'classic', cashCost: 0, gemCost: 0 },
  { id: 'apron_barista', slot: 'apron', nameKey: 'avatar.apronBarista', color: '#78350f', style: 'barista', cashCost: 50, gemCost: 0 },
  { id: 'apron_bistro', slot: 'apron', nameKey: 'avatar.apronBistro', color: '#dc2626', style: 'bistro', cashCost: 85, gemCost: 0 },
  { id: 'apron_mint', slot: 'apron', nameKey: 'avatar.apronMint', color: '#0d9488', style: 'mint', cashCost: 110, gemCost: 0 },
  { id: 'apron_navy', slot: 'apron', nameKey: 'avatar.apronNavy', color: '#1d4ed8', style: 'navy', cashCost: 145, gemCost: 0 },
  { id: 'apron_berry', slot: 'apron', nameKey: 'avatar.apronBerry', color: '#9333ea', style: 'berry', cashCost: 180, gemCost: 0 },
  { id: 'apron_gold', slot: 'apron', nameKey: 'avatar.apronGold', color: '#f59e0b', style: 'royal', cashCost: 0, gemCost: 8 },
];

const SLOT_COLOR_PALETTES: Record<AvatarItemDefinition['slot'], readonly string[]> = {
  skin: [],
  hair: ['#5c3317', '#1f2937', '#eab308', '#c84b31', '#1e1b4b', '#b45309', '#ec4899', '#e2e8f0'],
  hat: ['#ffffff', '#be123c', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#0d9488', '#1e293b'],
  apron: ['#ffffff', '#78350f', '#dc2626', '#0d9488', '#1d4ed8', '#9333ea', '#f59e0b', '#ec4899'],
};

export class AvatarRepository implements IAvatarRepository {
  public getAll(): readonly AvatarItemDefinition[] {
    return AVATAR_ITEMS;
  }

  public getBySlot(slot: AvatarItemDefinition['slot']): readonly AvatarItemDefinition[] {
    return AVATAR_ITEMS.filter((item) => item.slot === slot);
  }

  public getById(id: string): AvatarItemDefinition | undefined {
    return AVATAR_ITEMS.find((item) => item.id === id);
  }

  public getColorPalette(slot: AvatarItemDefinition['slot']): readonly string[] {
    return SLOT_COLOR_PALETTES[slot] ?? [];
  }
}
