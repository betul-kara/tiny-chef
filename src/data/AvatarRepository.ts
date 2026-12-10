import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { AvatarItemDefinition } from '../core/types/DomainModels';

const AVATAR_ITEMS: readonly AvatarItemDefinition[] = [
  // Hair styles
  { id: 'hair_brown', slot: 'hair', nameKey: 'avatar.hairBrown', color: '#5c3317', style: 'classic', cashCost: 0, gemCost: 0 },
  { id: 'hair_blonde', slot: 'hair', nameKey: 'avatar.hairBlonde', color: '#e6b422', style: 'classic', cashCost: 30, gemCost: 0 },
  { id: 'hair_ginger', slot: 'hair', nameKey: 'avatar.hairGinger', color: '#c84b31', style: 'curly', cashCost: 45, gemCost: 0 },
  { id: 'hair_midnight', slot: 'hair', nameKey: 'avatar.hairMidnight', color: '#1f2937', style: 'spiky', cashCost: 45, gemCost: 0 },
  { id: 'hair_rose', slot: 'hair', nameKey: 'avatar.hairRose', color: '#ec4899', style: 'curly', cashCost: 0, gemCost: 4 },

  // Hats
  { id: 'hat_toque', slot: 'hat', nameKey: 'avatar.hatToque', color: '#ffffff', style: 'toque', cashCost: 0, gemCost: 0 },
  { id: 'hat_beret', slot: 'hat', nameKey: 'avatar.hatBeret', color: '#be123c', style: 'beret', cashCost: 60, gemCost: 0 },
  { id: 'hat_cap', slot: 'hat', nameKey: 'avatar.hatCap', color: '#2563eb', style: 'cap', cashCost: 75, gemCost: 0 },
  { id: 'hat_cat', slot: 'hat', nameKey: 'avatar.hatCat', color: '#f472b6', style: 'cat', cashCost: 0, gemCost: 6 },
  { id: 'hat_crown', slot: 'hat', nameKey: 'avatar.hatCrown', color: '#fbbf24', style: 'crown', cashCost: 0, gemCost: 10 },

  // Aprons
  { id: 'apron_white', slot: 'apron', nameKey: 'avatar.apronWhite', color: '#ffffff', style: 'classic', cashCost: 0, gemCost: 0 },
  { id: 'apron_barista', slot: 'apron', nameKey: 'avatar.apronBarista', color: '#78350f', style: 'barista', cashCost: 50, gemCost: 0 },
  { id: 'apron_bistro', slot: 'apron', nameKey: 'avatar.apronBistro', color: '#dc2626', style: 'bistro', cashCost: 85, gemCost: 0 },
  { id: 'apron_mint', slot: 'apron', nameKey: 'avatar.apronMint', color: '#0d9488', style: 'classic', cashCost: 110, gemCost: 0 },
  { id: 'apron_gold', slot: 'apron', nameKey: 'avatar.apronGold', color: '#f59e0b', style: 'royal', cashCost: 0, gemCost: 8 },
];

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
}
