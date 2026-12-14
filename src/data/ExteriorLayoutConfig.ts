/**
 * TINY CHEF — UNITY-STYLE EXTERIOR SCENE LAYOUT CONFIG
 * ---------------------------------------------------------------------------
 * TR: Tıpkı Unity Inspector içindeki Transform (col, row, scale/width) ayarları gibi,
 *     oyunun dış mekanındaki binaların, ağaçların, bankların, lambaların, çiçeklerin
 *     ve sokağa girip çıkan yayaların koordinatlarını buradan tek noktadan
 *     kolayca düzenleyebilirsiniz. Renderer koduna dokunmanıza gerek kalmaz.
 *
 * EN: Declarative scene layout descriptor for exterior shops, trees, lamps,
 *     benches, flower boxes, bushes, and shop-visiting pedestrians.
 *
 * Coordinate Guide (İzometrik Grid):
 * - Café interior occupies: col ∈ [0 .. cols], row ∈ [0 .. rows]
 * - Road corridors (NO trees/props here!):
 *     • Top-Right Street (row): [-4.15 .. -1.65]
 *     • Top-Left Street  (col): [-4.15 .. -1.65]
 * - Across-street shops & sidewalks lie at col < -5.05 or row < -5.05
 * - Café patio & front sidewalks lie at col > cols or row > rows
 */

export interface ShopPlacement {
  readonly id: string;
  readonly spriteId: string;
  readonly col: number;
  readonly row: number;
  readonly width: number;
  readonly side: 'topRight' | 'topLeft';
  /** Walk-in doorway coordinates connected directly to the sidewalk */
  readonly entryCol: number;
  readonly entryRow: number;
  readonly hasVisitor?: boolean;
}

export type ExteriorPointKind =
  | 'tree'
  | 'planter_tree'
  | 'lamp'
  | 'flower_box'
  | 'flower_bush'
  | 'fountain';

export interface ExteriorPointProp {
  readonly id?: string;
  readonly kind: ExteriorPointKind;
  readonly col: number;
  readonly row: number;
  readonly scale?: number;
  readonly flipX?: boolean;
  readonly color?: string;
}

export interface ExteriorBenchProp {
  readonly id?: string;
  readonly col: number;
  readonly row: number;
  readonly orientation: 'frontLeft' | 'frontRight' | 'backLeft';
  readonly scale?: number;
  readonly flipX?: boolean;
}

export type WalkwayStyle = 'sidewalk' | 'cobble' | 'plaza' | 'wood_deck';

export interface ExteriorWalkwayProp {
  readonly id: string;
  readonly col: number;
  readonly row: number;
  readonly widthCols: number;
  readonly lengthRows: number;
  readonly style: WalkwayStyle;
  readonly hasPedestrians?: boolean;
}

export interface ExteriorCrosswalkProp {
  readonly id: string;
  readonly col: number;
  readonly row: number;
  readonly axis: 'topRightRoad' | 'topLeftRoad';
  readonly span?: number;
}

export interface ExteriorSceneLayout {
  readonly shops: readonly ShopPlacement[];
  readonly trees: readonly ExteriorPointProp[];
  readonly planterTrees: readonly ExteriorPointProp[];
  readonly lamps: readonly ExteriorPointProp[];
  readonly flowerBushes: readonly ExteriorPointProp[];
  readonly benches: readonly ExteriorBenchProp[];
  readonly flowerBoxes: readonly ExteriorPointProp[];
  readonly fountainPos: { readonly col: number; readonly row: number };
  readonly fountains?: readonly ExteriorPointProp[];
  readonly walkways?: readonly ExteriorWalkwayProp[];
  readonly crosswalks?: readonly ExteriorCrosswalkProp[];
}

/**
 * Safety guard so dynamically expanded rooms (6x6 -> 14x14) never drop
 * a tree or bush inside either asphalt road corridor.
 */
function isOutsideRoadCorridors(col: number, row: number): boolean {
  const onTopRightRoad = row >= -4.35 && row <= -1.45;
  const onTopLeftRoad = col >= -4.35 && col <= -1.45;
  return !onTopRightRoad && !onTopLeftRoad;
}

export function buildExteriorLayout(cols: number, rows: number): ExteriorSceneLayout {
  const trMidCol = Math.max(5.2, cols * 0.42);
  const trRightCol = Math.max(8.8, cols + 0.4);
  const tlBotRow = Math.max(5.2, rows * 0.42);

  const shops: ShopPlacement[] = [
    // Upper-Right across-street block (yolun üst sağ karşısı — büyütülmüş gerçek ölçekli binalar)
    {
      id: 'across_bakery_tr',
      spriteId: 'ext_shop_bakery',
      col: 1.4,
      row: -6.65,
      width: 268,
      side: 'topRight',
      entryCol: 1.4,
      entryRow: -5.25,
      hasVisitor: true,
    },
    {
      id: 'across_florist_tr',
      spriteId: 'ext_shop_florist',
      col: trMidCol,
      row: -6.65,
      width: 276,
      side: 'topRight',
      entryCol: trMidCol,
      entryRow: -5.25,
      hasVisitor: false,
    },
    {
      id: 'across_bookshop_tr',
      spriteId: 'ext_shop_bookshop',
      col: trRightCol,
      row: -6.65,
      width: 268,
      side: 'topRight',
      entryCol: trRightCol,
      entryRow: -5.25,
      hasVisitor: false,
    },
    // Upper-Left across-street block (yolun üst sol karşısı — büyütülmüş gerçek ölçekli binalar)
    {
      id: 'across_florist_tl',
      spriteId: 'ext_shop_florist',
      col: -6.65,
      row: 1.4,
      width: 266,
      side: 'topLeft',
      entryCol: -5.25,
      entryRow: 1.4,
      hasVisitor: true,
    },
    {
      id: 'across_bakery_tl',
      spriteId: 'ext_shop_bakery',
      col: -6.65,
      row: tlBotRow,
      width: 268,
      side: 'topLeft',
      entryCol: -5.25,
      entryRow: tlBotRow,
      hasVisitor: false,
    },
  ];

  const rawTrees: ExteriorPointProp[] = [
    // Far upper intersection park corner (safely behind sidewalks, never on road)
    { id: 'tree_1', kind: 'tree', col: -5.65, row: -5.75, scale: 1 },
    // Left lawn across upper-left road (fixes old tree that sat inside the road!)
    { id: 'tree_2', kind: 'tree', col: -5.95, row: rows + 1.55, scale: 1 },
    // Front cafe lawns (outside sidewalk & completely clear of roads)
    { id: 'tree_3', kind: 'tree', col: -0.35, row: rows + 3.75, scale: 1 },
    { id: 'tree_4', kind: 'tree', col: Math.max(2.3, cols * 0.42), row: rows + 4.35, scale: 1 },
    { id: 'tree_5', kind: 'tree', col: cols + 4.45, row: Math.max(2.2, rows * 0.36), scale: 1 },
    // Right across-street park tree
    { id: 'tree_6', kind: 'tree', col: Math.max(5.55, cols - 0.1), row: -5.95, scale: 1 },
  ];

  const rawBushes: ExteriorPointProp[] = [
    { id: 'bush_1', kind: 'flower_bush', col: -5.3, row: -4.9, color: '#f472b6', scale: 1 },
    { id: 'bush_2', kind: 'flower_bush', col: 1.95, row: -5.05, color: '#fbbf24', scale: 1 },
    { id: 'bush_3', kind: 'flower_bush', col: cols + 2.35, row: -5.0, color: '#fb7185', scale: 1 },
    { id: 'bush_4', kind: 'flower_bush', col: -5.2, row: 2.35, color: '#f472b6', scale: 1 },
    { id: 'bush_5', kind: 'flower_bush', col: -5.2, row: rows - 0.35, color: '#a855f7', scale: 1 },
    { id: 'bush_6', kind: 'flower_bush', col: 1.2, row: rows + 3.15, color: '#f472b6', scale: 1 },
    { id: 'bush_7', kind: 'flower_bush', col: cols + 3.1, row: rows + 2.2, color: '#fbbf24', scale: 1 },
    { id: 'bush_8', kind: 'flower_bush', col: cols + 3.4, row: 0.4, color: '#fb7185', scale: 1 },
  ];

  const fountainPos = { col: cols + 3.8, row: rows + 3.6 };

  return {
    shops,
    trees: rawTrees.filter((t) => isOutsideRoadCorridors(t.col, t.row)),
    planterTrees: [
      { id: 'ptree_1', kind: 'planter_tree', col: -0.75, row: rows + 2.1, scale: 1 },
      { id: 'ptree_2', kind: 'planter_tree', col: cols + 2.1, row: 0.55, scale: 1 },
    ],
    lamps: [
      { id: 'lamp_1', kind: 'lamp', col: -4.55, row: -0.4, scale: 1 },
      { id: 'lamp_2', kind: 'lamp', col: 1.85, row: -4.55, scale: 1 },
      { id: 'lamp_3', kind: 'lamp', col: 0.45, row: rows + 2.25, scale: 1 },
      { id: 'lamp_4', kind: 'lamp', col: cols + 2.25, row: rows * 0.52, scale: 1 },
    ],
    flowerBushes: rawBushes.filter((b) => isOutsideRoadCorridors(b.col, b.row)),
    benches: [
      { id: 'bench_1', col: Math.max(1.2, cols * 0.24), row: rows + 0.68, orientation: 'frontLeft', scale: 1 },
      { id: 'bench_2', col: Math.min(cols - 0.9, cols * 0.72), row: rows + 0.68, orientation: 'frontLeft', scale: 1 },
      { id: 'bench_3', col: cols + 0.68, row: Math.min(rows - 0.9, rows * 0.72), orientation: 'frontRight', scale: 1 },
    ],
    flowerBoxes: [
      { id: 'fbox_1', kind: 'flower_box', col: cols + 0.62, row: rows * 0.22, color: '#f472b6', scale: 1 },
      { id: 'fbox_2', kind: 'flower_box', col: cols + 0.62, row: rows * 0.44, color: '#fbbf24', scale: 1 },
    ],
    fountainPos,
    fountains: [{ id: 'fountain_1', kind: 'fountain', col: fountainPos.col, row: fountainPos.row, scale: 1 }],
    walkways: [],
    crosswalks: [
      { id: 'crosswalk_tr_1', col: -1.5, row: -2.9, axis: 'topRightRoad', span: 1.9 },
      { id: 'crosswalk_tl_1', col: -2.9, row: -1.5, axis: 'topLeftRoad', span: 1.9 },
    ],
  };
}
