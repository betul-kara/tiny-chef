import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ExteriorSceneEditorService, ResolvedExteriorEditorItem } from './ExteriorSceneEditorService';

/**
 * Renders developer-only grid lines, road corridor warning guides, expansion footprints,
 * selection bounding boxes, coordinate badges, and live placement ghosts over the canvas.
 */
export class ExteriorEditorOverlayRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly editor: ExteriorSceneEditorService;

  constructor(gridMap: IGridMap, projector: IIsometricProjector, editor: ExteriorSceneEditorService) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.editor = editor;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (!this.editor.isActive) return;

    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;

    if (this.editor.showGrid) {
      this.drawCoordinateGridAndRoadGuides(ctx, cols, rows);
    }

    if (this.editor.showExpansionBounds) {
      this.drawExpansionOutlines(ctx, scale);
    }

    const resolved = this.editor.getResolvedItems(cols, rows);
    for (const entry of resolved) {
      this.drawItemHandle(ctx, entry, scale);
    }

    if (this.editor.hoveredId && this.editor.hoveredId !== this.editor.selectedId) {
      const hovered = resolved.find((e) => e.item.id === this.editor.hoveredId);
      if (hovered) {
        this.drawSelectionOutline(ctx, hovered, scale, '#38bdf8', false);
      }
    }

    if (this.editor.selectedId) {
      const selected = resolved.find((e) => e.item.id === this.editor.selectedId);
      if (selected) {
        this.drawSelectionOutline(ctx, selected, scale, '#f59e0b', true);
      }
    }

    if (this.editor.toolMode === 'place' && this.editor.activeBrush && this.editor.cursorGrid) {
      this.drawPlacePreview(ctx, scale);
    }
  }

  private drawCoordinateGridAndRoadGuides(ctx: CanvasRenderingContext2D, cols: number, rows: number): void {
    const minC = -12;
    const maxC = cols + 12;
    const minR = -12;
    const maxR = rows + 12;

    ctx.save();
    // Highlight asphalt road corridors in faint amber-red so user avoids blocking traffic
    this.fillIsoRect(ctx, minC, maxC, -4.15, -1.65, 'rgba(239, 68, 68, 0.11)', 'rgba(239, 68, 68, 0.35)');
    this.fillIsoRect(ctx, -4.15, -1.65, minR, maxR, 'rgba(239, 68, 68, 0.11)', 'rgba(239, 68, 68, 0.35)');

    for (let c = minC; c <= maxC; c += 1) {
      const a = this.projector.gridToScreen(c, minR);
      const b = this.projector.gridToScreen(c, maxR);
      ctx.strokeStyle = c === 0 || c === cols ? 'rgba(245, 158, 11, 0.55)' : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = c === 0 || c === cols ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    for (let r = minR; r <= maxR; r += 1) {
      const a = this.projector.gridToScreen(minC, r);
      const b = this.projector.gridToScreen(maxC, r);
      ctx.strokeStyle = r === 0 || r === rows ? 'rgba(245, 158, 11, 0.55)' : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = r === 0 || r === rows ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawExpansionOutlines(ctx: CanvasRenderingContext2D, scale: number): void {
    const tiers = [8, 10, 12, 14];
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.font = `700 ${Math.max(10, Math.round(11 * scale))}px system-ui, sans-serif`;
    for (const size of tiers) {
      const p0 = this.projector.gridToScreen(0, 0);
      const p1 = this.projector.gridToScreen(size, 0);
      const p2 = this.projector.gridToScreen(size, size);
      const p3 = this.projector.gridToScreen(0, size);
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#0284c7';
      ctx.fillText(`${size}x${size}`, p2.x + 6, p2.y);
    }
    ctx.restore();
  }

  private drawItemHandle(ctx: CanvasRenderingContext2D, entry: ResolvedExteriorEditorItem, scale: number): void {
    const p = this.projector.gridToScreen(entry.col, entry.row);
    const isSelected = entry.item.id === this.editor.selectedId;
    const radius = isSelected ? Math.max(5.5, 6.5 * scale) : Math.max(4, 4.5 * scale);

    ctx.save();
    ctx.fillStyle = isSelected ? '#f59e0b' : 'rgba(15, 23, 42, 0.75)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawSelectionOutline(
    ctx: CanvasRenderingContext2D,
    entry: ResolvedExteriorEditorItem,
    scale: number,
    strokeColor: string,
    showBadge: boolean,
  ): void {
    ctx.save();
    const quad = this.editor.getScreenQuadForEntry(entry, this.projector);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = showBadge ? 2.6 : 2;
    if (!showBadge) ctx.setLineDash([5, 4]);

    let badgeAnchorX = 0;
    let badgeAnchorY = 0;

    if (quad) {
      ctx.fillStyle = showBadge ? 'rgba(245, 158, 11, 0.16)' : 'rgba(56, 189, 248, 0.12)';
      ctx.beginPath();
      ctx.moveTo(quad[0].x, quad[0].y);
      for (let i = 1; i < quad.length; i += 1) ctx.lineTo(quad[i].x, quad[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const center = this.projector.gridToScreen(entry.col, entry.row);
      badgeAnchorX = center.x;
      badgeAnchorY = Math.min(...quad.map((q) => q.y)) - 12;
    } else {
      const box = this.editor.getScreenBoundsForEntry(entry, this.projector, scale);
      ctx.fillStyle = showBadge ? 'rgba(245, 158, 11, 0.11)' : 'rgba(56, 189, 248, 0.08)';
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, 8);
      ctx.fill();
      ctx.stroke();
      badgeAnchorX = box.x + box.w * 0.5;
      badgeAnchorY = box.y - 14;
    }

    if (showBadge) {
      this.drawCoordBadge(ctx, badgeAnchorX, badgeAnchorY, `${entry.item.id} (${entry.col}, ${entry.row})`, strokeColor);
    }
    ctx.restore();
  }

  private drawPlacePreview(ctx: CanvasRenderingContext2D, scale: number): void {
    const cursor = this.editor.cursorGrid;
    const brush = this.editor.activeBrush;
    if (!cursor || !brush) return;

    let col = cursor.col;
    let row = cursor.row;
    if (brush.kind === 'crosswalk') {
      const axis = brush.defaults.crosswalkAxis ?? 'topRightRoad';
      if (axis === 'topRightRoad') row = -2.9;
      else col = -2.9;
    }

    ctx.save();
    if (brush.kind === 'walkway') {
      const hw = (brush.defaults.widthCols ?? 3.5) * 0.5;
      const hl = (brush.defaults.lengthRows ?? 1.2) * 0.5;
      this.fillIsoRect(ctx, col - hw, col + hw, row - hl, row + hl, 'rgba(16, 185, 129, 0.25)', '#10b981');
    } else if (brush.kind === 'crosswalk') {
      const axis = brush.defaults.crosswalkAxis ?? 'topRightRoad';
      if (axis === 'topRightRoad') {
        this.fillIsoRect(ctx, col - 0.35, col + 0.75, -3.95, -1.85, 'rgba(16, 185, 129, 0.28)', '#10b981');
      } else {
        this.fillIsoRect(ctx, -3.95, -1.85, row - 0.35, row + 0.75, 'rgba(16, 185, 129, 0.28)', '#10b981');
      }
    } else {
      this.fillIsoRect(ctx, col - 0.4, col + 0.4, row - 0.4, row + 0.4, 'rgba(16, 185, 129, 0.28)', '#10b981');
    }

    const p = this.projector.gridToScreen(col, row);
    ctx.font = `${Math.max(18, Math.round(22 * scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(brush.icon, p.x, p.y - 16 * scale);
    this.drawCoordBadge(ctx, p.x, p.y - 36 * scale, `+ ${brush.labelTr} (${col}, ${row})`, '#059669');
    ctx.restore();
  }

  private fillIsoRect(
    ctx: CanvasRenderingContext2D,
    c1: number,
    c2: number,
    r1: number,
    r2: number,
    fill: string,
    stroke: string,
  ): void {
    const a = this.projector.gridToScreen(c1, r1);
    const b = this.projector.gridToScreen(c2, r1);
    const c = this.projector.gridToScreen(c2, r2);
    const d = this.projector.gridToScreen(c1, r2);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawCoordBadge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    text: string,
    bgColor: string,
  ): void {
    ctx.save();
    ctx.font = '700 11px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 14;
    const h = 22;
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, 99);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }
}
