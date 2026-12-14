import { IGridMap } from '../core/interfaces/IGridMap';
import { IBuildService, ICameraController, IIsometricProjector } from '../core/interfaces/IServices';
import {
  buildExteriorLayout,
  ExteriorBenchProp,
  ExteriorCrosswalkProp,
  ExteriorPointProp,
  ExteriorSceneLayout,
  ExteriorWalkwayProp,
  ShopPlacement,
  WalkwayStyle,
} from '../data/ExteriorLayoutConfig';

export const DEV_EXTERIOR_STORAGE_KEY = 'tiny_chef_dev_exterior_v1';
const MAX_UNDO_STEPS = 30;

export interface IExteriorLayoutProvider {
  getLayout(cols: number, rows: number): ExteriorSceneLayout;
}

export type ExteriorItemKind =
  | 'shop'
  | 'tree'
  | 'planter_tree'
  | 'lamp'
  | 'flower_box'
  | 'flower_bush'
  | 'bench'
  | 'fountain'
  | 'walkway'
  | 'crosswalk';

export type AxisAnchorMode = 'origin' | 'afterRoom' | 'roomRatio';

export interface AxisAnchor {
  readonly mode: AxisAnchorMode;
  readonly value: number;
}

export interface ExteriorEditableItem {
  readonly id: string;
  readonly kind: ExteriorItemKind;
  readonly colAnchor: AxisAnchor;
  readonly rowAnchor: AxisAnchor;
  readonly lockFixedCoords?: boolean;
  readonly fixedCol?: number;
  readonly fixedRow?: number;
  // Shop properties
  readonly spriteId?: string;
  readonly width?: number;
  readonly side?: 'topRight' | 'topLeft';
  readonly hasVisitor?: boolean;
  // Scale / flip / bench / point properties
  readonly scale?: number;
  readonly flipX?: boolean;
  readonly orientation?: 'frontLeft' | 'frontRight' | 'backLeft';
  readonly color?: string;
  // Walkway properties
  readonly widthCols?: number;
  readonly lengthRows?: number;
  readonly walkwayStyle?: WalkwayStyle;
  readonly hasPedestrians?: boolean;
  // Crosswalk properties
  readonly crosswalkAxis?: 'topRightRoad' | 'topLeftRoad';
  readonly span?: number;
}

export interface ResolvedExteriorEditorItem {
  readonly item: ExteriorEditableItem;
  readonly col: number;
  readonly row: number;
}

export type ExteriorBrushId =
  | 'shop_bakery'
  | 'shop_florist'
  | 'shop_bookshop'
  | 'tree'
  | 'planter_tree'
  | 'flower_bush'
  | 'flower_box'
  | 'bench'
  | 'lamp'
  | 'fountain'
  | 'walkway'
  | 'crosswalk';

export interface ExteriorBrushPreset {
  readonly brushId: ExteriorBrushId;
  readonly category: 'buildings' | 'nature' | 'street' | 'paths';
  readonly labelTr: string;
  readonly icon: string;
  readonly kind: ExteriorItemKind;
  readonly defaults: Partial<ExteriorEditableItem>;
}

export const EXTERIOR_BRUSH_PRESETS: readonly ExteriorBrushPreset[] = [
  {
    brushId: 'shop_bakery',
    category: 'buildings',
    labelTr: 'Fırın Binası',
    icon: '🥐',
    kind: 'shop',
    defaults: { spriteId: 'ext_shop_bakery', width: 268, side: 'topRight', hasVisitor: false },
  },
  {
    brushId: 'shop_florist',
    category: 'buildings',
    labelTr: 'Çiçekçi Binası',
    icon: '💐',
    kind: 'shop',
    defaults: { spriteId: 'ext_shop_florist', width: 272, side: 'topRight', hasVisitor: false },
  },
  {
    brushId: 'shop_bookshop',
    category: 'buildings',
    labelTr: 'Kitapçı Binası',
    icon: '📚',
    kind: 'shop',
    defaults: { spriteId: 'ext_shop_bookshop', width: 268, side: 'topRight', hasVisitor: false },
  },
  {
    brushId: 'tree',
    category: 'nature',
    labelTr: 'Büyük Ağaç',
    icon: '🌳',
    kind: 'tree',
    defaults: { scale: 1 },
  },
  {
    brushId: 'planter_tree',
    category: 'nature',
    labelTr: 'Saksılı Ağaç',
    icon: '🪴',
    kind: 'planter_tree',
    defaults: { scale: 1 },
  },
  {
    brushId: 'flower_bush',
    category: 'nature',
    labelTr: 'Çiçekli Çalı',
    icon: '🌺',
    kind: 'flower_bush',
    defaults: { color: '#f472b6', scale: 1 },
  },
  {
    brushId: 'flower_box',
    category: 'nature',
    labelTr: 'Çiçek Kasası',
    icon: '🌷',
    kind: 'flower_box',
    defaults: { color: '#fbbf24', scale: 1 },
  },
  {
    brushId: 'bench',
    category: 'street',
    labelTr: 'Sokak Bankı',
    icon: '🪑',
    kind: 'bench',
    defaults: { orientation: 'frontLeft', scale: 1 },
  },
  {
    brushId: 'lamp',
    category: 'street',
    labelTr: 'Sokak Lambası',
    icon: '🏮',
    kind: 'lamp',
    defaults: { scale: 1 },
  },
  {
    brushId: 'fountain',
    category: 'street',
    labelTr: 'Meydan Çeşmesi',
    icon: '⛲',
    kind: 'fountain',
    defaults: { scale: 1 },
  },
  {
    brushId: 'walkway',
    category: 'paths',
    labelTr: 'Yaya Yolu / Patika',
    icon: '🚶',
    kind: 'walkway',
    defaults: { widthCols: 3.5, lengthRows: 1.2, walkwayStyle: 'sidewalk', hasPedestrians: true },
  },
  {
    brushId: 'crosswalk',
    category: 'paths',
    labelTr: 'Yaya Geçidi',
    icon: '🚸',
    kind: 'crosswalk',
    defaults: { crosswalkAxis: 'topRightRoad', span: 1.9 },
  },
];

export type EditorToolMode = 'select' | 'place';
export type EditorSnapStep = 0 | 0.25 | 0.5;

export interface EditorHitRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface EditorEditablePatch {
  col?: number;
  row?: number;
  lockFixedCoords?: boolean;
  spriteId?: string;
  width?: number;
  side?: 'topRight' | 'topLeft';
  hasVisitor?: boolean;
  scale?: number;
  flipX?: boolean;
  orientation?: 'frontLeft' | 'frontRight' | 'backLeft';
  color?: string;
  widthCols?: number;
  lengthRows?: number;
  walkwayStyle?: WalkwayStyle;
  hasPedestrians?: boolean;
  crosswalkAxis?: 'topRightRoad' | 'topLeftRoad';
  span?: number;
}

function roundCoord(n: number): number {
  return Math.round(n * 100) / 100;
}

export function encodeAxisAnchor(coord: number, roomSpan: number): AxisAnchor {
  if (coord < 0) {
    return { mode: 'origin', value: roundCoord(coord) };
  }
  if (coord > roomSpan) {
    return { mode: 'afterRoom', value: roundCoord(coord - roomSpan) };
  }
  const safeSpan = Math.max(1, roomSpan);
  return { mode: 'roomRatio', value: Math.round((coord / safeSpan) * 10000) / 10000 };
}

export function resolveAxisAnchor(anchor: AxisAnchor, roomSpan: number): number {
  switch (anchor.mode) {
    case 'origin':
      return anchor.value;
    case 'afterRoom':
      return roomSpan + anchor.value;
    case 'roomRatio':
      return anchor.value * Math.max(1, roomSpan);
  }
}

function pointInQuad(px: number, py: number, quad: readonly { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = quad.length - 1; i < quad.length; j = i++) {
    const xi = quad[i].x;
    const yi = quad[i].y;
    const xj = quad[j].x;
    const yj = quad[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Developer-only Scene Editor state, persistence, coordinate anchoring, and hit-testing.
 */
export class ExteriorSceneEditorService implements IExteriorLayoutProvider {
  private readonly gridMap: IGridMap;
  private readonly buildService: IBuildService;
  private readonly camera: ICameraController;

  private items: ExteriorEditableItem[] = [];
  private undoStack: ExteriorEditableItem[][] = [];
  private idCounter = 1;
  private revision = 1;

  private cachedKey = '';
  private cachedLayout: ExteriorSceneLayout | null = null;

  private _isActive = false;
  private _toolMode: EditorToolMode = 'select';
  private _activeBrush: ExteriorBrushPreset | null = null;
  private _selectedId: string | null = null;
  private _hoveredId: string | null = null;
  private _cursorGrid: { col: number; row: number } | null = null;
  private _snapStep: EditorSnapStep = 0.25;
  private _showGrid = true;
  private _showExpansionBounds = false;

  private dragSnapshot: { id: string; beforeItems: ExteriorEditableItem[]; startCol: number; startRow: number; offsetCol: number; offsetRow: number } | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(gridMap: IGridMap, buildService: IBuildService, camera: ICameraController) {
    this.gridMap = gridMap;
    this.buildService = buildService;
    this.camera = camera;
    this.loadOrSeed();
  }

  public get isActive(): boolean {
    return this._isActive;
  }

  public get toolMode(): EditorToolMode {
    return this._toolMode;
  }

  public get activeBrush(): ExteriorBrushPreset | null {
    return this._activeBrush;
  }

  public get selectedId(): string | null {
    return this._selectedId;
  }

  public get hoveredId(): string | null {
    return this._hoveredId;
  }

  public get cursorGrid(): { col: number; row: number } | null {
    return this._cursorGrid;
  }

  public get snapStep(): EditorSnapStep {
    return this._snapStep;
  }

  public get showGrid(): boolean {
    return this._showGrid;
  }

  public get showExpansionBounds(): boolean {
    return this._showExpansionBounds;
  }

  public get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  public setActive(active: boolean): void {
    if (this._isActive === active) return;
    if (active && this.buildService.isBuildMode) {
      this.buildService.exitBuildMode();
    }
    this._isActive = active;
    if (!active) {
      this.dragSnapshot = null;
      this._hoveredId = null;
      this._cursorGrid = null;
      this._toolMode = 'select';
    }
    this.camera.setDevFreeCamera(active);
    this.emitChange();
  }

  public toggleActive(): void {
    this.setActive(!this._isActive);
  }

  public setSelectMode(): void {
    this._toolMode = 'select';
    this._activeBrush = null;
    this.emitChange();
  }

  public selectBrush(brushId: ExteriorBrushId): void {
    const preset = EXTERIOR_BRUSH_PRESETS.find((p) => p.brushId === brushId) ?? null;
    this._activeBrush = preset;
    this._toolMode = preset ? 'place' : 'select';
    this.emitChange();
  }

  public selectItem(id: string | null): void {
    if (this._selectedId === id) return;
    this._selectedId = id;
    this.emitChange();
  }

  public setHoveredId(id: string | null): void {
    if (this._hoveredId === id) return;
    this._hoveredId = id;
  }

  public setCursorGrid(pos: { col: number; row: number } | null, disableSnap = false): void {
    this._cursorGrid = pos ? this.applySnap(pos.col, pos.row, disableSnap) : null;
  }

  public setSnapStep(step: EditorSnapStep): void {
    this._snapStep = step;
    this.emitChange();
  }

  public setShowGrid(show: boolean): void {
    this._showGrid = show;
    this.emitChange();
  }

  public setShowExpansionBounds(show: boolean): void {
    this._showExpansionBounds = show;
    this.emitChange();
  }

  public getResolvedItems(cols = this.gridMap.cols, rows = this.gridMap.rows): readonly ResolvedExteriorEditorItem[] {
    return this.items.map((item) => ({
      item,
      col: roundCoord(item.lockFixedCoords && item.fixedCol !== undefined ? item.fixedCol : resolveAxisAnchor(item.colAnchor, cols)),
      row: roundCoord(item.lockFixedCoords && item.fixedRow !== undefined ? item.fixedRow : resolveAxisAnchor(item.rowAnchor, rows)),
    }));
  }

  public getResolvedSelectedItem(cols = this.gridMap.cols, rows = this.gridMap.rows): ResolvedExteriorEditorItem | null {
    if (!this._selectedId) return null;
    const item = this.items.find((it) => it.id === this._selectedId);
    if (!item) return null;
    return {
      item,
      col: roundCoord(item.lockFixedCoords && item.fixedCol !== undefined ? item.fixedCol : resolveAxisAnchor(item.colAnchor, cols)),
      row: roundCoord(item.lockFixedCoords && item.fixedRow !== undefined ? item.fixedRow : resolveAxisAnchor(item.rowAnchor, rows)),
    };
  }

  public getLayout(cols: number, rows: number): ExteriorSceneLayout {
    const key = `${this.revision}:${cols}x${rows}`;
    if (this.cachedKey === key && this.cachedLayout) {
      return this.cachedLayout;
    }

    const shops: ShopPlacement[] = [];
    const trees: ExteriorPointProp[] = [];
    const planterTrees: ExteriorPointProp[] = [];
    const lamps: ExteriorPointProp[] = [];
    const flowerBushes: ExteriorPointProp[] = [];
    const benches: ExteriorBenchProp[] = [];
    const flowerBoxes: ExteriorPointProp[] = [];
    const fountains: ExteriorPointProp[] = [];
    const walkways: ExteriorWalkwayProp[] = [];
    const crosswalks: ExteriorCrosswalkProp[] = [];

    for (const { item, col, row } of this.getResolvedItems(cols, rows)) {
      switch (item.kind) {
        case 'shop': {
          const side = item.side ?? 'topRight';
          shops.push({
            id: item.id,
            spriteId: item.spriteId ?? 'ext_shop_bakery',
            col,
            row,
            width: item.width ?? 268,
            side,
            entryCol: side === 'topRight' ? col : roundCoord(col + 1.4),
            entryRow: side === 'topRight' ? roundCoord(row + 1.4) : row,
            hasVisitor: Boolean(item.hasVisitor),
          });
          break;
        }
        case 'tree':
          trees.push({ id: item.id, kind: 'tree', col, row, scale: item.scale ?? 1, flipX: item.flipX });
          break;
        case 'planter_tree':
          planterTrees.push({ id: item.id, kind: 'planter_tree', col, row, scale: item.scale ?? 1, flipX: item.flipX });
          break;
        case 'lamp':
          lamps.push({ id: item.id, kind: 'lamp', col, row, scale: item.scale ?? 1, flipX: item.flipX });
          break;
        case 'flower_bush':
          flowerBushes.push({
            id: item.id,
            kind: 'flower_bush',
            col,
            row,
            scale: item.scale ?? 1,
            flipX: item.flipX,
            color: item.color ?? '#f472b6',
          });
          break;
        case 'flower_box':
          flowerBoxes.push({
            id: item.id,
            kind: 'flower_box',
            col,
            row,
            scale: item.scale ?? 1,
            flipX: item.flipX,
            color: item.color ?? '#fbbf24',
          });
          break;
        case 'bench':
          benches.push({
            id: item.id,
            col,
            row,
            orientation: item.orientation ?? 'frontLeft',
            scale: item.scale ?? 1,
            flipX: item.flipX,
          });
          break;
        case 'fountain':
          fountains.push({ id: item.id, kind: 'fountain', col, row, scale: item.scale ?? 1, flipX: item.flipX });
          break;
        case 'walkway':
          walkways.push({
            id: item.id,
            col,
            row,
            widthCols: item.widthCols ?? 3.5,
            lengthRows: item.lengthRows ?? 1.2,
            style: item.walkwayStyle ?? 'sidewalk',
            hasPedestrians: Boolean(item.hasPedestrians),
          });
          break;
        case 'crosswalk':
          crosswalks.push({
            id: item.id,
            col,
            row,
            axis: item.crosswalkAxis ?? 'topRightRoad',
            span: item.span ?? 1.9,
          });
          break;
      }
    }

    const firstFountain = fountains[0];
    const layout: ExteriorSceneLayout = {
      shops,
      trees,
      planterTrees,
      lamps,
      flowerBushes,
      benches,
      flowerBoxes,
      fountainPos: firstFountain
        ? { col: firstFountain.col, row: firstFountain.row }
        : { col: cols + 3.8, row: rows + 3.6 },
      fountains,
      walkways,
      crosswalks,
    };

    this.cachedKey = key;
    this.cachedLayout = layout;
    return layout;
  }

  public addItemFromBrush(
    brush: ExteriorBrushPreset,
    rawCol: number,
    rawRow: number,
    disableSnap = false,
  ): ExteriorEditableItem {
    this.pushUndo(this.items);
    const snapped = this.applySnap(rawCol, rawRow, disableSnap);
    let col = snapped.col;
    let row = snapped.row;
    if (brush.kind === 'crosswalk') {
      const axis = brush.defaults.crosswalkAxis ?? 'topRightRoad';
      if (axis === 'topRightRoad') row = -2.9;
      else col = -2.9;
    }

    const id = this.generateUniqueId(brush.kind);
    const cols = this.gridMap.cols;
    const rows = this.gridMap.rows;

    const created: ExteriorEditableItem = {
      id,
      kind: brush.kind,
      ...brush.defaults,
      colAnchor: encodeAxisAnchor(col, cols),
      rowAnchor: encodeAxisAnchor(row, rows),
      fixedCol: col,
      fixedRow: row,
    };
    this.items = [...this.items, created];
    this._selectedId = created.id;
    this.markDirtyAndSave();
    return created;
  }

  public beginDragMove(id: string, pointerCol: number, pointerRow: number): boolean {
    const resolved = this.getResolvedItems().find((entry) => entry.item.id === id);
    if (!resolved) return false;
    this._selectedId = id;
    this.dragSnapshot = {
      id,
      beforeItems: this.cloneItems(this.items),
      startCol: resolved.col,
      startRow: resolved.row,
      offsetCol: resolved.col - pointerCol,
      offsetRow: resolved.row - pointerRow,
    };
    this.emitChange();
    return true;
  }

  public updateDragMove(pointerCol: number, pointerRow: number, disableSnap = false): void {
    if (!this.dragSnapshot) return;
    const target = this.items.find((it) => it.id === this.dragSnapshot!.id);
    if (!target) return;

    const next = this.applySnap(
      pointerCol + this.dragSnapshot.offsetCol,
      pointerRow + this.dragSnapshot.offsetRow,
      disableSnap,
    );
    let nextCol = next.col;
    let nextRow = next.row;
    if (target.kind === 'crosswalk') {
      const axis = target.crosswalkAxis ?? 'topRightRoad';
      if (axis === 'topRightRoad') nextRow = -2.9;
      else nextCol = -2.9;
    }

    this.items = this.items.map((it) => (it.id === target.id ? this.withMovedCoords(it, nextCol, nextRow) : it));
    this.revision += 1;
    this.emitChange();
  }

  public commitDragMove(): void {
    if (!this.dragSnapshot) return;
    const snap = this.dragSnapshot;
    this.dragSnapshot = null;

    const current = this.getResolvedItems().find((e) => e.item.id === snap.id);
    if (current && (Math.abs(current.col - snap.startCol) > 0.001 || Math.abs(current.row - snap.startRow) > 0.001)) {
      this.pushUndo(snap.beforeItems);
      this.persistToStorage();
    }
    this.emitChange();
  }

  public updateSelectedPatch(patch: EditorEditablePatch): void {
    if (!this._selectedId) return;
    const idx = this.items.findIndex((it) => it.id === this._selectedId);
    if (idx === -1) return;

    const currentResolved = this.getResolvedSelectedItem();
    if (!currentResolved) return;

    this.pushUndo(this.items);
    let updated = { ...this.items[idx] };

    if (patch.lockFixedCoords !== undefined) {
      updated.lockFixedCoords = patch.lockFixedCoords;
      if (patch.lockFixedCoords) {
        updated.fixedCol = currentResolved.col;
        updated.fixedRow = currentResolved.row;
      } else {
        updated.colAnchor = encodeAxisAnchor(currentResolved.col, this.gridMap.cols);
        updated.rowAnchor = encodeAxisAnchor(currentResolved.row, this.gridMap.rows);
      }
    }

    const nextCol = patch.col !== undefined ? roundCoord(patch.col) : currentResolved.col;
    const nextRow = patch.row !== undefined ? roundCoord(patch.row) : currentResolved.row;
    if (patch.col !== undefined || patch.row !== undefined) {
      updated = this.withMovedCoords(updated, nextCol, nextRow);
    }

    if (patch.spriteId !== undefined) updated.spriteId = patch.spriteId;
    if (patch.width !== undefined) updated.width = Math.max(120, Math.min(460, Math.round(patch.width)));
    if (patch.side !== undefined) updated.side = patch.side;
    if (patch.hasVisitor !== undefined) updated.hasVisitor = patch.hasVisitor;
    if (patch.scale !== undefined) updated.scale = Math.max(0.4, Math.min(2.4, Math.round(patch.scale * 20) / 20));
    if (patch.flipX !== undefined) updated.flipX = patch.flipX;
    if (patch.orientation !== undefined) updated.orientation = patch.orientation;
    if (patch.color !== undefined) updated.color = patch.color;
    if (patch.widthCols !== undefined) updated.widthCols = Math.max(0.6, Math.min(24, roundCoord(patch.widthCols)));
    if (patch.lengthRows !== undefined) updated.lengthRows = Math.max(0.6, Math.min(24, roundCoord(patch.lengthRows)));
    if (patch.walkwayStyle !== undefined) updated.walkwayStyle = patch.walkwayStyle;
    if (patch.hasPedestrians !== undefined) updated.hasPedestrians = patch.hasPedestrians;
    if (patch.crosswalkAxis !== undefined) {
      updated.crosswalkAxis = patch.crosswalkAxis;
      updated = this.withMovedCoords(
        updated,
        patch.crosswalkAxis === 'topLeftRoad' ? -2.9 : nextCol,
        patch.crosswalkAxis === 'topRightRoad' ? -2.9 : nextRow,
      );
    }
    if (patch.span !== undefined) updated.span = Math.max(1, Math.min(4, roundCoord(patch.span)));

    const copy = [...this.items];
    copy[idx] = updated;
    this.items = copy;
    this.markDirtyAndSave();
  }

  public rotateOrFlipSelected(): void {
    const resolved = this.getResolvedSelectedItem();
    if (!resolved) return;
    const { item } = resolved;

    if (item.kind === 'bench') {
      const order: readonly ('frontLeft' | 'frontRight' | 'backLeft')[] = ['frontLeft', 'frontRight', 'backLeft'];
      const curIdx = order.indexOf(item.orientation ?? 'frontLeft');
      this.updateSelectedPatch({ orientation: order[(curIdx + 1) % order.length] });
    } else if (item.kind === 'walkway') {
      this.updateSelectedPatch({
        widthCols: item.lengthRows ?? 1.2,
        lengthRows: item.widthCols ?? 3.5,
      });
    } else if (item.kind === 'crosswalk') {
      this.updateSelectedPatch({
        crosswalkAxis: item.crosswalkAxis === 'topLeftRoad' ? 'topRightRoad' : 'topLeftRoad',
      });
    } else if (item.kind === 'shop') {
      this.updateSelectedPatch({
        side: item.side === 'topLeft' ? 'topRight' : 'topLeft',
      });
    } else {
      this.updateSelectedPatch({ flipX: !item.flipX });
    }
  }

  public duplicateSelected(): void {
    const resolved = this.getResolvedSelectedItem();
    if (!resolved) return;

    this.pushUndo(this.items);
    const id = this.generateUniqueId(resolved.item.kind);
    const dupCol = roundCoord(resolved.col + (resolved.item.kind === 'crosswalk' && resolved.item.crosswalkAxis === 'topLeftRoad' ? 0 : 0.75));
    const dupRow = roundCoord(resolved.row + (resolved.item.kind === 'crosswalk' && resolved.item.crosswalkAxis === 'topRightRoad' ? 0 : 0.75));
    const copy = this.withMovedCoords({ ...resolved.item, id }, dupCol, dupRow);
    this.items = [...this.items, copy];
    this._selectedId = id;
    this.markDirtyAndSave();
  }

  public deleteSelected(): void {
    if (!this._selectedId) return;
    const idx = this.items.findIndex((it) => it.id === this._selectedId);
    if (idx === -1) return;
    this.pushUndo(this.items);
    this.items = this.items.filter((it) => it.id !== this._selectedId);
    this._selectedId = null;
    this.markDirtyAndSave();
  }

  public undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.items = prev;
    if (this._selectedId && !this.items.some((it) => it.id === this._selectedId)) {
      this._selectedId = null;
    }
    this.markDirtyAndSave();
    return true;
  }

  public resetToDefault(): void {
    this.pushUndo(this.items);
    this.items = this.buildDefaultEditableItems(this.gridMap.cols, this.gridMap.rows);
    this._selectedId = null;
    this.markDirtyAndSave();
  }

  public exportJson(cols = this.gridMap.cols, rows = this.gridMap.rows): string {
    const resolved = this.getLayout(cols, rows);
    return JSON.stringify(
      {
        version: 1,
        exportedAtRoomSize: { cols, rows },
        items: this.items,
        resolvedLayout: resolved,
      },
      null,
      2,
    );
  }

  public importJson(jsonText: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Geçersiz JSON nesnesi.' };
      }

      if (Array.isArray(parsed.items)) {
        const validItems = parsed.items.filter(
          (entry): entry is ExteriorEditableItem =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof (entry as ExteriorEditableItem).id === 'string' &&
            typeof (entry as ExteriorEditableItem).kind === 'string' &&
            Boolean((entry as ExteriorEditableItem).colAnchor) &&
            Boolean((entry as ExteriorEditableItem).rowAnchor),
        );
        if (validItems.length === 0 && parsed.items.length > 0) {
          return { ok: false, error: 'Öğe listesi geçerli formatta değil.' };
        }
        this.pushUndo(this.items);
        this.items = this.cloneItems(validItems);
        this._selectedId = null;
        this.markDirtyAndSave();
        return { ok: true };
      }

      if (Array.isArray(parsed.shops) || Array.isArray(parsed.trees)) {
        const roomSize = parsed.exportedAtRoomSize as { cols?: number; rows?: number } | undefined;
        const c = Number(roomSize?.cols ?? this.gridMap.cols);
        const r = Number(roomSize?.rows ?? this.gridMap.rows);
        this.pushUndo(this.items);
        this.items = this.convertLayoutToEditableItems(parsed as unknown as ExteriorSceneLayout, c, r);
        this._selectedId = null;
        this.markDirtyAndSave();
        return { ok: true };
      }

      return { ok: false, error: 'JSON içinde `items` veya yerleşim alanları bulunamadı.' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'JSON ayrıştırma hatası.' };
    }
  }

  public pickItemAtScreen(
    screenX: number,
    screenY: number,
    projector: IIsometricProjector,
  ): ResolvedExteriorEditorItem | null {
    const resolved = this.getResolvedItems(this.gridMap.cols, this.gridMap.rows);
    const scale = projector.tileWidth / 96;

    const nonGround: ResolvedExteriorEditorItem[] = [];
    const ground: ResolvedExteriorEditorItem[] = [];
    for (const entry of resolved) {
      if (entry.item.kind === 'walkway' || entry.item.kind === 'crosswalk') {
        ground.push(entry);
      } else {
        nonGround.push(entry);
      }
    }

    nonGround.sort((a, b) => b.col + b.row - (a.col + a.row));
    for (const entry of nonGround) {
      const box = this.getScreenBoundsForEntry(entry, projector, scale);
      if (screenX >= box.x && screenX <= box.x + box.w && screenY >= box.y && screenY <= box.y + box.h) {
        return entry;
      }
    }

    for (let i = ground.length - 1; i >= 0; i -= 1) {
      const entry = ground[i];
      const quad = this.getScreenQuadForEntry(entry, projector);
      if (quad && pointInQuad(screenX, screenY, quad)) {
        return entry;
      }
    }

    return null;
  }

  public getScreenQuadForEntry(
    entry: ResolvedExteriorEditorItem,
    projector: IIsometricProjector,
  ): readonly { x: number; y: number }[] | null {
    if (entry.item.kind === 'walkway') {
      const hw = (entry.item.widthCols ?? 3.5) * 0.5;
      const hl = (entry.item.lengthRows ?? 1.2) * 0.5;
      return [
        projector.gridToScreen(entry.col - hw, entry.row - hl),
        projector.gridToScreen(entry.col + hw, entry.row - hl),
        projector.gridToScreen(entry.col + hw, entry.row + hl),
        projector.gridToScreen(entry.col - hw, entry.row + hl),
      ];
    }
    if (entry.item.kind === 'crosswalk') {
      const axis = entry.item.crosswalkAxis ?? 'topRightRoad';
      if (axis === 'topRightRoad') {
        return [
          projector.gridToScreen(entry.col - 0.35, -3.95),
          projector.gridToScreen(entry.col + 0.75, -3.95),
          projector.gridToScreen(entry.col + 0.75, -1.85),
          projector.gridToScreen(entry.col - 0.35, -1.85),
        ];
      }
      return [
        projector.gridToScreen(-3.95, entry.row - 0.35),
        projector.gridToScreen(-1.85, entry.row - 0.35),
        projector.gridToScreen(-1.85, entry.row + 0.75),
        projector.gridToScreen(-3.95, entry.row + 0.75),
      ];
    }
    return null;
  }

  public getScreenBoundsForEntry(
    entry: ResolvedExteriorEditorItem,
    projector: IIsometricProjector,
    scale = projector.tileWidth / 96,
  ): EditorHitRect {
    const quad = this.getScreenQuadForEntry(entry, projector);
    if (quad) {
      const xs = quad.map((q) => q.x);
      const ys = quad.map((q) => q.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      return {
        x: minX,
        y: minY,
        w: Math.max(...xs) - minX,
        h: Math.max(...ys) - minY,
      };
    }

    const p = projector.gridToScreen(entry.col, entry.row);
    const itemScale = (entry.item.scale ?? 1) * scale;
    switch (entry.item.kind) {
      case 'shop': {
        const dw = (entry.item.width ?? 268) * scale;
        const dh = dw * 0.92;
        return { x: p.x - dw * 0.5, y: p.y + 22 * scale - dh, w: dw, h: dh };
      }
      case 'tree': {
        const dw = 88 * itemScale;
        const dh = 98 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 8 * itemScale - dh, w: dw, h: dh };
      }
      case 'planter_tree': {
        const dw = 56 * itemScale;
        const dh = 74 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 10 * itemScale - dh, w: dw, h: dh };
      }
      case 'lamp': {
        const dw = 34 * itemScale;
        const dh = 64 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 6 * itemScale - dh, w: dw, h: dh };
      }
      case 'fountain': {
        const dw = 90 * itemScale;
        const dh = 72 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 18 * itemScale - dh, w: dw, h: dh };
      }
      case 'bench': {
        const dw = 54 * itemScale;
        const dh = 42 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 11 * itemScale - dh, w: dw, h: dh };
      }
      case 'flower_box':
      case 'flower_bush':
      default: {
        const dw = 46 * itemScale;
        const dh = 36 * itemScale;
        return { x: p.x - dw * 0.5, y: p.y + 8 * itemScale - dh, w: dw, h: dh };
      }
    }
  }

  private withMovedCoords(item: ExteriorEditableItem, col: number, row: number): ExteriorEditableItem {
    const cleanCol = roundCoord(col);
    const cleanRow = roundCoord(row);
    return {
      ...item,
      colAnchor: encodeAxisAnchor(cleanCol, this.gridMap.cols),
      rowAnchor: encodeAxisAnchor(cleanRow, this.gridMap.rows),
      fixedCol: cleanCol,
      fixedRow: cleanRow,
    };
  }

  private applySnap(col: number, row: number, disableSnap: boolean): { col: number; row: number } {
    const step = disableSnap ? 0 : this._snapStep;
    if (step <= 0) {
      return { col: roundCoord(col), row: roundCoord(row) };
    }
    return {
      col: roundCoord(Math.round(col / step) * step),
      row: roundCoord(Math.round(row / step) * step),
    };
  }

  private generateUniqueId(kind: ExteriorItemKind): string {
    let candidate = `${kind}_${this.idCounter++}`;
    while (this.items.some((it) => it.id === candidate)) {
      candidate = `${kind}_${this.idCounter++}`;
    }
    return candidate;
  }

  private pushUndo(snapshot: readonly ExteriorEditableItem[]): void {
    this.undoStack.push(this.cloneItems(snapshot));
    if (this.undoStack.length > MAX_UNDO_STEPS) {
      this.undoStack.shift();
    }
  }

  private cloneItems(list: readonly ExteriorEditableItem[]): ExteriorEditableItem[] {
    return list.map((it) => ({
      ...it,
      colAnchor: { ...it.colAnchor },
      rowAnchor: { ...it.rowAnchor },
    }));
  }

  private markDirtyAndSave(): void {
    this.revision += 1;
    this.persistToStorage();
    this.emitChange();
  }

  private loadOrSeed(): void {
    const raw = this.readStorage();
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { items?: ExteriorEditableItem[] };
        if (Array.isArray(parsed.items)) {
          this.items = this.cloneItems(parsed.items);
          return;
        }
      } catch {
        // Fallback to default starter layout
      }
    }
    this.items = this.buildDefaultEditableItems(this.gridMap.cols, this.gridMap.rows);
  }

  private buildDefaultEditableItems(cols: number, rows: number): ExteriorEditableItem[] {
    return this.convertLayoutToEditableItems(buildExteriorLayout(cols, rows), cols, rows);
  }

  private convertLayoutToEditableItems(
    layout: ExteriorSceneLayout,
    cols: number,
    rows: number,
  ): ExteriorEditableItem[] {
    const out: ExteriorEditableItem[] = [];
    const pushPoint = (kind: ExteriorItemKind, col: number, row: number, extra: Partial<ExteriorEditableItem>, fallbackId: string) => {
      out.push({
        id: extra.id ?? fallbackId,
        kind,
        colAnchor: encodeAxisAnchor(col, cols),
        rowAnchor: encodeAxisAnchor(row, rows),
        fixedCol: col,
        fixedRow: row,
        ...extra,
      });
    };

    layout.shops.forEach((s, idx) => {
      pushPoint(
        'shop',
        s.col,
        s.row,
        {
          id: s.id || `shop_${idx + 1}`,
          spriteId: s.spriteId,
          width: s.width,
          side: s.side,
          hasVisitor: s.hasVisitor,
        },
        `shop_${idx + 1}`,
      );
    });
    layout.trees.forEach((t, idx) =>
      pushPoint('tree', t.col, t.row, { id: t.id, scale: t.scale ?? 1, flipX: t.flipX }, `tree_${idx + 1}`),
    );
    layout.planterTrees.forEach((t, idx) =>
      pushPoint('planter_tree', t.col, t.row, { id: t.id, scale: t.scale ?? 1, flipX: t.flipX }, `ptree_${idx + 1}`),
    );
    layout.lamps.forEach((l, idx) =>
      pushPoint('lamp', l.col, l.row, { id: l.id, scale: l.scale ?? 1, flipX: l.flipX }, `lamp_${idx + 1}`),
    );
    layout.flowerBushes.forEach((b, idx) =>
      pushPoint(
        'flower_bush',
        b.col,
        b.row,
        { id: b.id, color: b.color, scale: b.scale ?? 1, flipX: b.flipX },
        `bush_${idx + 1}`,
      ),
    );
    layout.benches.forEach((b, idx) =>
      pushPoint(
        'bench',
        b.col,
        b.row,
        { id: b.id, orientation: b.orientation, scale: b.scale ?? 1, flipX: b.flipX },
        `bench_${idx + 1}`,
      ),
    );
    layout.flowerBoxes.forEach((b, idx) =>
      pushPoint(
        'flower_box',
        b.col,
        b.row,
        { id: b.id, color: b.color, scale: b.scale ?? 1, flipX: b.flipX },
        `fbox_${idx + 1}`,
      ),
    );

    const fountains = layout.fountains ?? [{ id: 'fountain_1', kind: 'fountain', col: layout.fountainPos.col, row: layout.fountainPos.row, scale: 1 }];
    fountains.forEach((f, idx) =>
      pushPoint('fountain', f.col, f.row, { id: f.id, scale: f.scale ?? 1, flipX: f.flipX }, `fountain_${idx + 1}`),
    );

    (layout.walkways ?? []).forEach((w, idx) =>
      pushPoint(
        'walkway',
        w.col,
        w.row,
        {
          id: w.id || `walkway_${idx + 1}`,
          widthCols: w.widthCols,
          lengthRows: w.lengthRows,
          walkwayStyle: w.style,
          hasPedestrians: w.hasPedestrians,
        },
        `walkway_${idx + 1}`,
      ),
    );

    (layout.crosswalks ?? []).forEach((cw, idx) =>
      pushPoint(
        'crosswalk',
        cw.col,
        cw.row,
        {
          id: cw.id || `crosswalk_${idx + 1}`,
          crosswalkAxis: cw.axis,
          span: cw.span ?? 1.9,
        },
        `crosswalk_${idx + 1}`,
      ),
    );

    return out;
  }

  private readStorage(): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(DEV_EXTERIOR_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private persistToStorage(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(DEV_EXTERIOR_STORAGE_KEY, JSON.stringify({ version: 1, items: this.items }));
    } catch {
      // Ignore storage quota errors in dev tool
    }
  }
}
