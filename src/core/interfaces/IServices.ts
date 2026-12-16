import { FacingDirection, LocaleCode } from '../types/GameEnums';
import { GridPoint, ScreenPoint } from '../types/GridPoint';
import { MissionSnapshot, PlacedFurniture } from '../types/DomainModels';

export interface IUpdatable {
  update(deltaSeconds: number): void;
}

export interface IEconomyService {
  readonly cash: number;
  readonly gems: number;
  readonly xp: number;
  readonly level: number;
  readonly xpForNextLevel: number;
  readonly totalEarnedCash: number;

  canAfford(cashAmount: number, gemAmount?: number): boolean;
  spend(cashAmount: number, gemAmount?: number): boolean;
  addCash(amount: number, countAsRevenue?: boolean): void;
  addGems(amount: number): void;
  addXp(amount: number): void;
  hydrate(state: EconomySaveData): void;
  serialize(): EconomySaveData;
}

export interface EconomySaveData {
  cash: number;
  gems: number;
  xp: number;
  level: number;
  totalEarnedCash: number;
}

export interface ILocalizationService {
  getLocale(): LocaleCode;
  setLocale(locale: LocaleCode): void;
  t(key: string, params?: Record<string, string | number>): string;
}

export interface IAudioService {
  isMuted(): boolean;
  toggleMute(): void;
  playClick(): void;
  playCookStart(): void;
  playDishReady(): void;
  playCash(): void;
  playClean(): void;
  playMissionComplete(): void;
  playError(): void;
}

export interface IIsometricProjector {
  readonly tileWidth: number;
  readonly tileHeight: number;
  setOrigin(x: number, y: number): void;
  gridToScreen(col: number, row: number): ScreenPoint;
  screenToGrid(x: number, y: number): GridPoint;
  screenToFloatGrid(x: number, y: number): { col: number; row: number };
}

export interface IMissionService {
  getActiveMission(): MissionSnapshot | undefined;
  claimActiveMission(): boolean;
  serialize(): MissionSaveData;
  hydrate(data: MissionSaveData): void;
}

export interface MissionSaveData {
  currentIndex: number;
  counters: Record<string, number>;
}

export interface MovingGroupPreviewItem {
  readonly item: PlacedFurniture;
  readonly position: GridPoint;
  readonly facing: FacingDirection;
}

export interface IBuildService {
  readonly isBuildMode: boolean;
  readonly selectedCatalogId: string | null;
  readonly selectedColorVariant: string | null;
  readonly movingInstanceId: string | null;
  readonly isCopyingGroup: boolean;
  readonly previewFacing: FacingDirection;

  toggleBuildMode(): void;
  exitBuildMode(): void;
  selectCatalogItem(definitionId: string): void;
  selectColorVariant(definitionId: string, variantId: string): void;
  startMovingItem(instanceId: string): void;
  recolorMovingItem(variantId: string): boolean;
  startCopyingMovingTableGroup(): boolean;
  getCopyingGroupCost(): number;
  getCopyingGroupPreview(targetTile: GridPoint): readonly MovingGroupPreviewItem[];
  isPartOfMovingGroup(instanceId: string): boolean;
  getMovingGroupPreview(targetTile: GridPoint): readonly MovingGroupPreviewItem[];
  rotatePreview(): void;
  updateHoverTile(tile: GridPoint | null): void;
  cancelSelection(): void;
  canPlaceAt(tile: GridPoint): { valid: boolean; reasonKey?: string };
  tryPlaceAt(tile: GridPoint): boolean;
  getInventoryCount(definitionId: string): number;
  getDynamicPurchaseCost(definitionId: string): number;
  getSellRefund(instanceId: string): { cash: number; gems: number };
  canRemoveMovingItem(): { allowed: boolean; reasonKey?: string };
  storeMovingItem(): boolean;
  sellMovingItem(): boolean;
  serializeInventory(): Record<string, number>;
  hydrateInventory(data: Record<string, number>): void;
}

export interface ICameraController {
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly isDevFreeCamera: boolean;
  setDevFreeCamera(enabled: boolean): void;
  zoomBy(delta: number, pivotX?: number, pivotY?: number, viewportW?: number, viewportH?: number): void;
  panBy(dx: number, dy: number): void;
  clampToViewport(
    viewportW: number,
    viewportH: number,
    roomPixelW: number,
    roomPixelH: number,
    isBuildMode: boolean,
  ): void;
  reset(): void;
}

export interface IFurniturePreviewRenderer {
  renderThumbnail(canvas: HTMLCanvasElement, definitionId: string, colorVariant?: string): void;
}
