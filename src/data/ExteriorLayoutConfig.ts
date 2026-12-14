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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildExteriorLayout(cols: number, rows: number): ExteriorSceneLayout {
  const trBookshopCol = round2(cols * 0.4375);
  const tlFloristRow = round2(rows * 0.2333);
  const tlBakeryRow = round2(rows + 0.75);
  const rightBakeryCol = round2(cols + 1.75);

  const shops: ShopPlacement[] = [
    {
      id: 'across_bookshop_tr',
      spriteId: 'ext_shop_bookshop',
      col: trBookshopCol,
      row: -5.5,
      width: 328,
      side: 'topRight',
      entryCol: trBookshopCol,
      entryRow: -4.1,
      hasVisitor: false,
    },
    {
      id: 'across_florist_tl',
      spriteId: 'ext_shop_florist',
      col: -6.65,
      row: tlFloristRow,
      width: 360,
      side: 'topLeft',
      entryCol: -5.25,
      entryRow: tlFloristRow,
      hasVisitor: true,
    },
    {
      id: 'across_bakery_tl',
      spriteId: 'ext_shop_bakery',
      col: -6.75,
      row: tlBakeryRow,
      width: 360,
      side: 'topLeft',
      entryCol: -5.35,
      entryRow: tlBakeryRow,
      hasVisitor: false,
    },
    {
      id: 'shop_39',
      spriteId: 'ext_shop_bakery',
      col: rightBakeryCol,
      row: -5.5,
      width: 328,
      side: 'topLeft',
      entryCol: round2(rightBakeryCol + 1.4),
      entryRow: -5.5,
      hasVisitor: false,
    },
  ];

  const rawTrees: ExteriorPointProp[] = [
    { id: 'tree_1', kind: 'tree', col: -5.65, row: -5.75, scale: 1 },
    { id: 'tree_3', kind: 'tree', col: 0, row: round2(rows + 4.5), scale: 1 },
    { id: 'tree_4', kind: 'tree', col: round2(cols * 0.42), row: round2(rows + 4.35), scale: 1 },
    { id: 'tree_5', kind: 'tree', col: round2(cols + 4.45), row: round2(rows * 0.3667), scale: 1 },
    { id: 'tree_29', kind: 'tree', col: -7.5, row: -7.5, scale: 1 },
    { id: 'tree_30', kind: 'tree', col: -8.25, row: -5.75, scale: 1 },
    { id: 'tree_31', kind: 'tree', col: -9.75, row: -5.75, scale: 1 },
    { id: 'tree_32', kind: 'tree', col: -5.75, row: -7, scale: 1 },
    { id: 'tree_33', kind: 'tree', col: -5.75, row: -8, scale: 1 },
    { id: 'tree_34', kind: 'tree', col: -5.75, row: -9, scale: 1 },
    { id: 'tree_35', kind: 'tree', col: -7, row: -6.75, scale: 1 },
    { id: 'tree_36', kind: 'tree', col: -6.5, row: -7.5, scale: 1 },
    { id: 'tree_37', kind: 'tree', col: -7.75, row: -6.5, scale: 1 },
    { id: 'tree_38', kind: 'tree', col: -7, row: -5.75, scale: 1 },
  ];

  const rawBushes: ExteriorPointProp[] = [
    { id: 'bush_6', kind: 'flower_bush', col: round2(cols * 0.0938), row: round2(rows + 3), color: '#f472b6', scale: 1 },
    { id: 'bush_7', kind: 'flower_bush', col: round2(cols + 3), row: round2(rows + 1.5), color: '#fbbf24', scale: 1 },
    { id: 'bush_8', kind: 'flower_bush', col: round2(cols + 3.4), row: round2(rows * 0.0667), color: '#fb7185', scale: 1 },
  ];

  const fountainPos = { col: round2(cols + 3.75), row: round2(rows + 3.75) };

  return {
    shops,
    trees: rawTrees.filter((t) => isOutsideRoadCorridors(t.col, t.row)),
    planterTrees: [
      { id: 'ptree_1', kind: 'planter_tree', col: -0.75, row: round2(rows + 0.25), scale: 1 },
      { id: 'ptree_2', kind: 'planter_tree', col: round2(cols * 0.9688), row: -1, scale: 1 },
    ],
    lamps: [
      { id: 'lamp_1', kind: 'lamp', col: -4.5, row: -1, scale: 1.2 },
      { id: 'lamp_2', kind: 'lamp', col: 0, row: -4.5, scale: 1 },
      { id: 'lamp_3', kind: 'lamp', col: -1, row: round2(rows + 2.25), scale: 1.2 },
      { id: 'lamp_4', kind: 'lamp', col: round2(cols + 2.25), row: round2(rows * 0.52), scale: 1.2 },
      { id: 'lamp_24', kind: 'lamp', col: -4.5, row: round2(rows * 0.5417), scale: 1.2 },
      { id: 'lamp_25', kind: 'lamp', col: -4.5, row: round2(rows + 2.25), scale: 1.2 },
      { id: 'lamp_27', kind: 'lamp', col: round2(cols + 2.25), row: -1.25, scale: 1.2 },
      { id: 'lamp_28', kind: 'lamp', col: round2(cols * 0.8125), row: round2(rows + 2.25), scale: 1.2, flipX: false },
    ],
    flowerBushes: rawBushes.filter((b) => isOutsideRoadCorridors(b.col, b.row)),
    benches: [
      { id: 'bench_1', col: round2(cols * 0.24), row: round2(rows + 0.68), orientation: 'frontLeft', scale: 1 },
      { id: 'bench_2', col: round2(cols * 0.72), row: round2(rows + 0.68), orientation: 'frontLeft', scale: 1 },
      { id: 'bench_3', col: round2(cols + 0.5), row: round2(rows * 0.8125), orientation: 'frontRight', scale: 1 },
      { id: 'bench_26', col: round2(cols + 0.75), row: round2(rows * 0.3438), orientation: 'frontRight', scale: 1 },
    ],
    flowerBoxes: [
      { id: 'fbox_1', kind: 'flower_box', col: round2(cols * 0.4688), row: round2(rows + 0.75), color: '#f472b6', scale: 1, flipX: true },
      { id: 'fbox_2', kind: 'flower_box', col: round2(cols + 0.5), row: round2(rows * 0.6563), color: '#fbbf24', scale: 1 },
    ],
    fountainPos,
    fountains: [{ id: 'fountain_1', kind: 'fountain', col: fountainPos.col, row: fountainPos.row, scale: 2 }],
    walkways: [],
    crosswalks: [],
  };
}
