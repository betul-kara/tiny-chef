/**
 * Provides preloaded external WebP sprite assets (plus cached fabric-tinted color variants
 * and realistic wall decoration sprites) with graceful procedural fallback.
 */
export type SpriteAsset = HTMLImageElement | HTMLCanvasElement;

export interface ISpriteLoader {
  getSprite(definitionId: string): SpriteAsset | null;
  getTintedSprite(definitionId: string, colorVariantId?: string): SpriteAsset | null;
  getChairBackrestOverlay(colorVariantId?: string): SpriteAsset | null;
  getWallDecorSprite(decorId: string): SpriteAsset | null;
  getExteriorSprite(exteriorId: string, colorVariantId?: string): SpriteAsset | null;
  getCharacterSprite(characterId: string): SpriteAsset | null;
  getDishSprite(recipeId: string): SpriteAsset | null;
  getMaterialTexture(materialId: string): SpriteAsset | null;
}
