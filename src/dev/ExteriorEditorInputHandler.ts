import { IIsometricProjector } from '../core/interfaces/IServices';
import { ExteriorSceneEditorService } from './ExteriorSceneEditorService';

/**
 * Single-responsibility input delegate for the developer-only Exterior Scene Editor.
 * Intercepts pointer and shortcut events only when enabled / active so player input stays untouched.
 */
export class ExteriorEditorInputHandler {
  private readonly canvas: HTMLCanvasElement;
  private readonly projector: IIsometricProjector;
  private readonly editor: ExteriorSceneEditorService;
  private isDraggingItem = false;

  constructor(
    canvas: HTMLCanvasElement,
    projector: IIsometricProjector,
    editor: ExteriorSceneEditorService,
  ) {
    this.canvas = canvas;
    this.projector = projector;
    this.editor = editor;
  }

  public get isActive(): boolean {
    return this.editor.isActive;
  }

  public handleKeyDown(event: KeyboardEvent): boolean {
    if (event.key === 'F2') {
      event.preventDefault();
      this.editor.toggleActive();
      return true;
    }

    if (!this.editor.isActive) return false;

    if ((event.ctrlKey || event.metaKey) && (event.key === 'z' || event.key === 'Z')) {
      event.preventDefault();
      this.editor.undo();
      return true;
    }

    if ((event.ctrlKey || event.metaKey) && (event.key === 'd' || event.key === 'D')) {
      event.preventDefault();
      this.editor.duplicateSelected();
      return true;
    }

    if (event.key === 'Escape') {
      if (this.editor.toolMode === 'place') {
        this.editor.setSelectMode();
      } else if (this.editor.selectedId) {
        this.editor.selectItem(null);
      } else {
        this.editor.setActive(false);
      }
      return true;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.editor.deleteSelected();
      return true;
    }

    if (event.key === 'r' || event.key === 'R') {
      this.editor.rotateOrFlipSelected();
      return true;
    }

    if (event.key === 'd' || event.key === 'D') {
      this.editor.duplicateSelected();
      return true;
    }

    return false;
  }

  public handlePointerDown(event: PointerEvent, screenX: number, screenY: number): boolean {
    if (!this.editor.isActive) return false;
    if (event.button !== 0 || this.editor.toolMode !== 'select') return false;

    const hit = this.editor.pickItemAtScreen(screenX, screenY, this.projector);
    if (!hit) return false;

    const fp = this.projector.screenToFloatGrid(screenX, screenY);
    if (this.editor.beginDragMove(hit.item.id, fp.col, fp.row)) {
      this.isDraggingItem = true;
      this.canvas.style.cursor = 'move';
      return true;
    }
    return false;
  }

  public handlePointerMove(event: PointerEvent, screenX: number, screenY: number): boolean {
    if (!this.editor.isActive) return false;

    const fp = this.projector.screenToFloatGrid(screenX, screenY);
    this.editor.setCursorGrid(fp, event.shiftKey);

    if (this.isDraggingItem) {
      this.editor.updateDragMove(fp.col, fp.row, event.shiftKey);
      this.canvas.style.cursor = 'move';
      return true;
    }

    const hit = this.editor.pickItemAtScreen(screenX, screenY, this.projector);
    this.editor.setHoveredId(hit?.item.id ?? null);
    if (this.editor.toolMode === 'place') {
      this.canvas.style.cursor = 'crosshair';
    } else {
      this.canvas.style.cursor = hit ? 'grab' : 'default';
    }
    return false;
  }

  public handlePointerUp(): boolean {
    if (!this.editor.isActive || !this.isDraggingItem) return false;
    this.isDraggingItem = false;
    this.editor.commitDragMove();
    this.canvas.style.cursor = 'grab';
    return true;
  }

  public handlePointerLeave(): void {
    if (!this.editor.isActive) return;
    this.editor.setCursorGrid(null);
    this.editor.setHoveredId(null);
  }

  public handleClick(event: MouseEvent, screenX: number, screenY: number): boolean {
    if (!this.editor.isActive) return false;

    if (this.editor.toolMode === 'place' && this.editor.activeBrush) {
      const fp = this.projector.screenToFloatGrid(screenX, screenY);
      this.editor.addItemFromBrush(this.editor.activeBrush, fp.col, fp.row, event.shiftKey);
      return true;
    }

    const hit = this.editor.pickItemAtScreen(screenX, screenY, this.projector);
    this.editor.selectItem(hit?.item.id ?? null);
    return true;
  }

  public handleContextMenu(): boolean {
    if (!this.editor.isActive) return false;
    if (this.editor.toolMode === 'place') {
      this.editor.setSelectMode();
    }
    return true;
  }
}
