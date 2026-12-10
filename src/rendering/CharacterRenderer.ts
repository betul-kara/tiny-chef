import { IAvatarService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository, IRecipeRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CustomerState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { WaiterEntity } from '../entities/WaiterEntity';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Renders expressive 2D cartoon characters: customizable Tiny Chef avatar,
 * Sous-Chef & Busboy helpers, Customers, and Waiters.
 */
export class CharacterRenderer {
  private readonly projector: IIsometricProjector;
  private readonly recipeRepo: IRecipeRepository;
  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly cooking: ICookingService;
  private readonly rushHour: IRushHourService;

  constructor(
    projector: IIsometricProjector,
    recipeRepo: IRecipeRepository,
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    cooking: ICookingService,
    rushHour: IRushHourService,
  ) {
    this.projector = projector;
    this.recipeRepo = recipeRepo;
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.cooking = cooking;
    this.rushHour = rushHour;
  }

  public renderChef(ctx: CanvasRenderingContext2D, col: number, row: number, timeSec: number): void {
    const pos = this.projector.gridToScreen(col + 0.5, row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isBusy = this.cooking.hasActiveCooking();
    const isRush = this.rushHour.isActive;
    const bobSpeed = isRush ? 9 : isBusy ? 6.5 : 3.5;
    const bobAmp = isRush ? 3.5 : isBusy ? 2.6 : 1.8;
    const bob = Math.sin(timeSec * bobSpeed) * bobAmp;
    const tilt = isBusy ? Math.sin(timeSec * 7) * 0.06 : 0;
    const loadout = this.avatarService.getLoadout();

    const hair = this.avatarRepo.getById(loadout.hairId);
    const hat = this.avatarRepo.getById(loadout.hatId);
    const apron = this.avatarRepo.getById(loadout.apronId);

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    this.drawCartoonBody(ctx, { x: 0, y: 0 }, {
      skinColor: '#fbd8be',
      hairColor: hair?.color ?? '#5c3317',
      shirtColor: apron?.color ?? '#ffffff',
    });

    // Red neckerchief
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(6, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();

    this.drawHat(ctx, hat?.style ?? 'toque', hat?.color ?? '#ffffff');
    ctx.restore();
  }

  public renderHelperNpc(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    role: 'sousChef' | 'busboy',
  ): void {
    const pos = this.projector.gridToScreen(col + 0.5, row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bob = Math.sin(timeSec * 4.5 + col) * 2;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    this.drawCartoonBody(ctx, { x: 0, y: 0 }, {
      skinColor: role === 'sousChef' ? '#f3c1a0' : '#e9b38c',
      hairColor: role === 'sousChef' ? '#3b2416' : '#1f2937',
      shirtColor: role === 'sousChef' ? '#f97316' : '#10b981',
    });

    if (role === 'sousChef') {
      this.drawHat(ctx, 'toque', '#fff7ed');
    } else {
      this.drawHat(ctx, 'cap', '#059669');
    }

    ctx.restore();
  }

  public renderCustomer(ctx: CanvasRenderingContext2D, customer: CustomerEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bob = customer.mover.isMoving ? Math.abs(Math.sin(timeSec * 12)) * -4 : 0;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    this.drawCartoonBody(ctx, { x: 0, y: 0 }, customer.appearance);

    if (customer.state === CustomerState.WaitingForFood) {
      this.drawOrderBubble(ctx, 0, -62, customer);
    } else if (customer.state === CustomerState.Eating) {
      const heartBob = Math.sin(timeSec * 6) * 3;
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😋', 0, -54 + heartBob);
    }
    ctx.restore();
  }

  public renderWaiter(ctx: CanvasRenderingContext2D, waiter: WaiterEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(waiter.mover.position.col + 0.5, waiter.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bob = waiter.mover.isMoving ? Math.abs(Math.sin(timeSec * 14)) * -4 : 0;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    this.drawCartoonBody(ctx, { x: 0, y: 0 }, {
      skinColor: '#f3c1a0',
      hairColor: '#2b2d42',
      shirtColor: '#1d3557',
    });

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -21, 3, 0, Math.PI * 2);
    ctx.fill();

    if (waiter.carrying) {
      const recipe = this.recipeRepo.getById(waiter.carrying.recipeId);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(14, -26, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recipe?.icon ?? '🍽️', 14, -34);
    }

    ctx.restore();
  }

  private drawHat(ctx: CanvasRenderingContext2D, style: string, color: string): void {
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = color;

    if (style === 'beret') {
      ctx.beginPath();
      ctx.ellipse(2, -45, 13, 6, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'cap') {
      ctx.beginPath();
      ctx.arc(0, -41, 12, Math.PI, 0);
      ctx.lineTo(17, -41);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'cat') {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 4, -43);
        ctx.lineTo(side * 11, -55);
        ctx.lineTo(side * 12, -41);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    if (style === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-10, -42);
      ctx.lineTo(-10, -53);
      ctx.lineTo(-4, -47);
      ctx.lineTo(0, -55);
      ctx.lineTo(4, -47);
      ctx.lineTo(10, -53);
      ctx.lineTo(10, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    // Classic Chef Toque
    ctx.beginPath();
    ctx.arc(-6, -48, 7, 0, Math.PI * 2);
    ctx.arc(6, -48, 7, 0, Math.PI * 2);
    ctx.arc(0, -52, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-9, -46, 18, 9);
    ctx.strokeRect(-9, -46, 18, 9);
  }

  private drawCartoonBody(ctx: CanvasRenderingContext2D, base: ScreenPoint, look: CharacterAppearance): void {
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 2, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(base.x - 10, base.y - 24, 20, 22, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = look.skinColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 33, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 36, 12, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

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
