import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { CustomerState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { WaiterEntity } from '../entities/WaiterEntity';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Renders expressive 2D cartoon characters (Tiny Chef avatar, Customers, and Waiters).
 */
export class CharacterRenderer {
  private readonly projector: IIsometricProjector;
  private readonly recipeRepo: IRecipeRepository;

  constructor(projector: IIsometricProjector, recipeRepo: IRecipeRepository) {
    this.projector = projector;
    this.recipeRepo = recipeRepo;
  }

  public renderChef(ctx: CanvasRenderingContext2D, col: number, row: number, timeSec: number): void {
    const pos = this.projector.gridToScreen(col + 0.5, row + 0.5);
    const bob = Math.sin(timeSec * 3.5) * 2;
    this.drawCartoonBody(ctx, { x: pos.x, y: pos.y + bob }, {
      skinColor: '#fbd8be',
      hairColor: '#5c3317',
      shirtColor: '#ffffff',
    });

    // Red neckerchief
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(pos.x - 6, pos.y - 22 + bob);
    ctx.lineTo(pos.x + 6, pos.y - 22 + bob);
    ctx.lineTo(pos.x, pos.y - 14 + bob);
    ctx.closePath();
    ctx.fill();

    // Tall puffy chef toque hat
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pos.x - 6, pos.y - 48 + bob, 7, 0, Math.PI * 2);
    ctx.arc(pos.x + 6, pos.y - 48 + bob, 7, 0, Math.PI * 2);
    ctx.arc(pos.x, pos.y - 52 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(pos.x - 9, pos.y - 46 + bob, 18, 9);
    ctx.strokeRect(pos.x - 9, pos.y - 46 + bob, 18, 9);
  }

  public renderCustomer(ctx: CanvasRenderingContext2D, customer: CustomerEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const bob = customer.mover.isMoving ? Math.abs(Math.sin(timeSec * 12)) * -4 : 0;

    this.drawCartoonBody(ctx, { x: pos.x, y: pos.y + bob }, customer.appearance);

    if (customer.state === CustomerState.WaitingForFood) {
      this.drawOrderBubble(ctx, pos.x, pos.y - 62, customer);
    } else if (customer.state === CustomerState.Eating) {
      const heartBob = Math.sin(timeSec * 6) * 3;
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😋', pos.x, pos.y - 54 + heartBob);
    }
  }

  public renderWaiter(ctx: CanvasRenderingContext2D, waiter: WaiterEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(waiter.mover.position.col + 0.5, waiter.mover.position.row + 0.5);
    const bob = waiter.mover.isMoving ? Math.abs(Math.sin(timeSec * 14)) * -4 : 0;

    this.drawCartoonBody(ctx, { x: pos.x, y: pos.y + bob }, {
      skinColor: '#f3c1a0',
      hairColor: '#2b2d42',
      shirtColor: '#1d3557',
    });

    // Bow tie
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 21 + bob, 3, 0, Math.PI * 2);
    ctx.fill();

    // Carrying tray with food icon
    if (waiter.carrying) {
      const recipe = this.recipeRepo.getById(waiter.carrying.recipeId);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(pos.x + 14, pos.y - 26 + bob, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recipe?.icon ?? '🍽️', pos.x + 14, pos.y - 34 + bob);
    }
  }

  private drawCartoonBody(ctx: CanvasRenderingContext2D, base: ScreenPoint, look: CharacterAppearance): void {
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 2, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso
    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(base.x - 10, base.y - 24, 20, 22, 8);
    ctx.fill();
    ctx.stroke();

    // Head (Goodgame Cafe big-head chibi proportions)
    ctx.fillStyle = look.skinColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 33, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 36, 12, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

    // Cute eyes
    ctx.fillStyle = '#241914';
    ctx.beginPath();
    ctx.arc(base.x - 4, base.y - 32, 1.7, 0, Math.PI * 2);
    ctx.arc(base.x + 4, base.y - 32, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawOrderBubble(ctx: CanvasRenderingContext2D, x: number, y: number, customer: CustomerEntity): void {
    const recipe = this.recipeRepo.getById(customer.desiredRecipeId);
    IsoDrawHelpers.drawRoundedPill(ctx, x, y, 42, 32, 12, '#ffffff', '#3a2a22');

    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recipe?.icon ?? '🍽️', x, y - 3);

    // Soft patience bar inside bubble bottom
    const barW = 28;
    const barX = x - barW * 0.5;
    const barY = y + 9;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(barX, barY, barW, 4);

    const ratio = customer.patienceRatio;
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * ratio, 4);
  }
}
