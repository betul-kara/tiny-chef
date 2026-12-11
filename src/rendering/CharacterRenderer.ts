import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IAvatarService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CustomerState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { WaiterEntity } from '../entities/WaiterEntity';
import { DishIconRenderer } from './DishIconRenderer';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Renders expressive 2D cartoon characters: live-moving Tiny Chef avatar,
 * Sous-Chef helpers, Customers with name/happy smiles & vector order bubbles, and Waiters.
 */
export class CharacterRenderer {
  private readonly projector: IIsometricProjector;
  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly cooking: ICookingService;
  private readonly rushHour: IRushHourService;
  private readonly chefActor: IChefActorService;

  constructor(
    projector: IIsometricProjector,
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    cooking: ICookingService,
    rushHour: IRushHourService,
    chefActor: IChefActorService,
  ) {
    this.projector = projector;
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.cooking = cooking;
    this.rushHour = rushHour;
    this.chefActor = chefActor;
  }

  public renderChef(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const pos = this.projector.gridToScreen(
      this.chefActor.position.col + 0.5,
      this.chefActor.position.row + 0.5,
    );
    const scale = this.projector.tileWidth / 96;
    const isBusy = this.cooking.hasActiveCooking();
    const isMoving = this.chefActor.isMoving;
    const bobSpeed = isMoving ? 14 : this.rushHour.isActive ? 9 : isBusy ? 6.5 : 3.5;
    const bobAmp = isMoving ? -4 : this.rushHour.isActive ? 3.2 : isBusy ? 2.4 : 1.6;
    const bob = isMoving ? Math.abs(Math.sin(timeSec * bobSpeed)) * bobAmp : Math.sin(timeSec * bobSpeed) * bobAmp;
    const tilt = isBusy && !isMoving ? Math.sin(timeSec * 7) * 0.06 : 0;
    const loadout = this.avatarService.getLoadout();

    const hair = this.avatarRepo.getById(loadout.hairId);
    const hat = this.avatarRepo.getById(loadout.hatId);
    const apron = this.avatarRepo.getById(loadout.apronId);

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    this.drawCartoonBody(
      ctx,
      { x: 0, y: 0 },
      {
        skinColor: '#fbd8be',
        hairColor: hair?.color ?? '#5c3317',
        shirtColor: apron?.color ?? '#ffffff',
      },
      false,
    );

    // Chef double-breasted buttons
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-3, -12, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -12, 1.3, 0, Math.PI * 2);
    ctx.arc(-3, -7, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -7, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Red neckerchief
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(6, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();

    this.drawHat(ctx, hat?.style ?? 'toque', hat?.color ?? '#ffffff');

    if (this.chefActor.carriedItems.length > 0) {
      this.drawChefCarriedTray(ctx, this.chefActor.carriedItems);
    }

    if (this.chefActor.isCleaning) {
      this.drawCleaningIndicator(ctx, this.chefActor.cleaningProgress);
    }

    ctx.restore();
  }

  public renderCustomer(ctx: CanvasRenderingContext2D, customer: CustomerEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bob = customer.mover.isMoving ? Math.abs(Math.sin(timeSec * 12)) * -4 : 0;
    const isEating = customer.state === CustomerState.Eating;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    if (customer.isVip) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    this.drawCartoonBody(ctx, { x: 0, y: 0 }, customer.appearance, isEating);

    if (customer.isVip) {
      this.drawHat(ctx, 'crown', '#fbbf24');
    }

    if (customer.state === CustomerState.WaitingForFood) {
      this.drawOrderBubble(ctx, 0, customer.isVip ? -72 : -64, customer);
    } else if (isEating) {
      const heartBob = Math.sin(timeSec * 6) * 3;
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(customer.isVip ? '👑' : '💛', 0, -56 + heartBob);
    } else if (customer.state === CustomerState.Leaving && customer.leftAngry) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💢', 0, -56);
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

    this.drawCartoonBody(
      ctx,
      { x: 0, y: 0 },
      {
        skinColor: '#f3c1a0',
        hairColor: '#2b2d42',
        shirtColor: '#1d3557',
      },
      false,
    );

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -21, 3, 0, Math.PI * 2);
    ctx.fill();

    if (waiter.carrying) {
      this.drawCarriedTray(ctx, 14, -26, waiter.carrying.recipeId);
    }

    ctx.restore();
  }

  private drawChefCarriedTray(
    ctx: CanvasRenderingContext2D,
    items: ReadonlyArray<{ readonly recipeId: string }>,
  ): void {
    const trayWidth = items.length > 1 ? 15 : 11;
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(15, -26, trayWidth, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < items.length; i += 1) {
      const offsetX = (i - (items.length - 1) * 0.5) * 9;
      DishIconRenderer.drawDish(ctx, items[i].recipeId, 15 + offsetX, -32 - (i % 2) * 3, 0.65, false);
    }
  }

  private drawCleaningIndicator(ctx: CanvasRenderingContext2D, progress: number): void {
    const x = 0;
    const y = -64;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(x, y, 12, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧽', x, y + 1);
  }

  private drawCarriedTray(ctx: CanvasRenderingContext2D, x: number, y: number, recipeId: string): void {
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    DishIconRenderer.drawDish(ctx, recipeId, x, y - 6, 0.72);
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

    ctx.beginPath();
    ctx.arc(-6, -48, 7, 0, Math.PI * 2);
    ctx.arc(6, -48, 7, 0, Math.PI * 2);
    ctx.arc(0, -52, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-9, -46, 18, 9);
    ctx.strokeRect(-9, -46, 18, 9);
  }

  private drawCartoonBody(
    ctx: CanvasRenderingContext2D,
    base: ScreenPoint,
    look: CharacterAppearance,
    isHappyClosedEyes: boolean,
  ): void {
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

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.arc(base.x - 7, base.y - 29.5, 2.5, 0, Math.PI * 2);
    ctx.arc(base.x + 7, base.y - 29.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (isHappyClosedEyes) {
      ctx.strokeStyle = '#241914';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(base.x - 4, base.y - 31.5, 2.4, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(base.x + 4, base.y - 31.5, 2.4, Math.PI, 0);
      ctx.stroke();
    } else {
      // Glossy expressive cartoon eyes
      for (const eyeX of [base.x - 4, base.x + 4]) {
        ctx.fillStyle = '#241914';
        ctx.beginPath();
        ctx.arc(eyeX, base.y - 32.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX - 0.6, base.y - 33.2, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm friendly smile
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 29, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private drawOrderBubble(ctx: CanvasRenderingContext2D, x: number, y: number, customer: CustomerEntity): void {
    IsoDrawHelpers.drawRoundedPill(ctx, x, y, 46, 36, 13, '#ffffff', '#3a2a22');
    DishIconRenderer.drawDish(ctx, customer.desiredRecipeId, x, y - 4, 0.9);

    if (customer.isTutorialGuest) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💛', x, y + 11);
      return;
    }

    const barW = 28;
    const barX = x - barW * 0.5;
    const barY = y + 10;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(barX, barY, barW, 4);

    const ratio = customer.patienceRatio;
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * ratio, 4);
  }
}
