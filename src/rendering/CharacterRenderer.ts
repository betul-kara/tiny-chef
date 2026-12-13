import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IAvatarService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CustomerState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { SousChefEntity } from '../entities/SousChefEntity';
import { WaiterEntity } from '../entities/WaiterEntity';
import { ChefAvatarRenderer } from './ChefAvatarRenderer';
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

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    ChefAvatarRenderer.drawChef(ctx, 0, 0, 1, loadout, this.avatarRepo, true);

    if (this.chefActor.carriedItems.length > 0) {
      this.drawChefCarriedTray(ctx, this.chefActor.carriedItems);
    }

    if (this.chefActor.isCleaning) {
      this.drawCleaningIndicator(ctx, this.chefActor.cleaningProgress);
    }

    ctx.restore();
  }

  public renderCustomer(
    ctx: CanvasRenderingContext2D,
    customer: CustomerEntity,
    timeSec: number,
    overrideScreenPos?: ScreenPoint,
    bubbleOffsetX = 0,
    seatFacing?: { seatIndex: 0 | 1; flipX: 1 | -1 },
  ): void {
    const pos =
      overrideScreenPos ??
      this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isSeated = Boolean(overrideScreenPos && customer.isSeated);
    const bob = customer.mover.isMoving ? Math.abs(Math.sin(timeSec * 12)) * -4 : 0;
    const isEating = customer.state === CustomerState.Eating;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    if (customer.isVip && !isSeated) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isSeated && seatFacing?.seatIndex === 1) {
      this.drawSeatedBackBody(ctx, { x: 0, y: 0 }, customer.appearance, seatFacing.flipX);
    } else {
      const gazeShiftX = isSeated && seatFacing ? seatFacing.flipX * 2.2 : 0;
      this.drawCartoonBody(ctx, { x: 0, y: 0 }, customer.appearance, isEating, !isSeated, gazeShiftX);
    }

    if (customer.isVip) {
      ChefAvatarRenderer.drawHat(ctx, 'crown', '#fbbf24');
    }

    if (customer.state === CustomerState.WaitingForFood) {
      this.drawOrderBubble(ctx, bubbleOffsetX, customer.isVip ? -72 : -64, customer);
    } else if (isEating) {
      const heartBob = Math.sin(timeSec * 6) * 3;
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(customer.isVip ? '👑' : '💛', bubbleOffsetX * 0.5, -56 + heartBob);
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

  public renderSousChef(ctx: CanvasRenderingContext2D, sousChef: SousChefEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(sousChef.mover.position.col + 0.5, sousChef.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bob = sousChef.mover.isMoving ? Math.abs(Math.sin(timeSec * 13)) * -3.5 : Math.sin(timeSec * 3.5) * 1.2;

    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.scale(scale, scale);

    this.drawCartoonBody(
      ctx,
      { x: 0, y: 0 },
      {
        skinColor: '#fbd8be',
        hairColor: '#9a3412',
        shirtColor: '#f8fafc',
      },
      false,
    );

    // Amber Sous-Chef neckerchief & gold star pin
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(6, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(4.5, -13.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Tall classic Sous-Chef toque
    ChefAvatarRenderer.drawHat(ctx, 'toque', '#ffffff');

    if (sousChef.carryingBatch) {
      this.drawCarriedTray(ctx, 14, -26, sousChef.carryingBatch.recipeId);
    }

    ctx.restore();
  }

  private drawChefCarriedTray(
    ctx: CanvasRenderingContext2D,
    items: ReadonlyArray<{ readonly recipeId: string }>,
  ): void {
    const trayWidth = items.length > 1 ? 16 : 12.5;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(15, -26, trayWidth, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < items.length; i += 1) {
      const offsetX = (i - (items.length - 1) * 0.5) * 9.5;
      DishIconRenderer.drawDish(ctx, items[i].recipeId, 15 + offsetX, -32.5 - (i % 2) * 3, 0.78, false);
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

  private drawSeatedBackBody(
    ctx: CanvasRenderingContext2D,
    base: ScreenPoint,
    look: CharacterAppearance,
    tableFlipX: 1 | -1,
  ): void {
    // Compact seated shirt back
    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(base.x - 10, base.y - 22, 20, 17, 8);
    ctx.fill();
    ctx.stroke();

    // Subtle neck collar
    ctx.fillStyle = look.skinColor;
    ctx.fillRect(base.x - 3, base.y - 24, 6, 4);

    // 3/4 back head: slight cheek profile toward the table (-tableFlipX), full rounded back hair toward camera
    const peekDir = -tableFlipX;
    ctx.fillStyle = look.skinColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 33, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Full hair cap covering back of head cleanly
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(base.x, base.y - 34, 12.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small profile cheek + ear facing the partner & table on peekDir side
    ctx.fillStyle = look.skinColor;
    ctx.beginPath();
    ctx.arc(base.x + peekDir * 8.2, base.y - 31.2, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Tiny profile eye dot peeking toward partner across tabletop
    ctx.fillStyle = '#241914';
    ctx.beginPath();
    ctx.arc(base.x + peekDir * 9.8, base.y - 32.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCartoonBody(
    ctx: CanvasRenderingContext2D,
    base: ScreenPoint,
    look: CharacterAppearance,
    isHappyClosedEyes: boolean,
    drawShadow = true,
    gazeShiftX = 0,
  ): void {
    if (drawShadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + 2, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const torsoHeight = drawShadow ? 22 : 17;
    const torsoTop = drawShadow ? base.y - 24 : base.y - 22;
    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(base.x - 10, torsoTop, 20, torsoHeight, 8);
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
    ctx.arc(base.x - 7 + gazeShiftX * 0.5, base.y - 29.5, 2.5, 0, Math.PI * 2);
    ctx.arc(base.x + 7 + gazeShiftX * 0.5, base.y - 29.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (isHappyClosedEyes) {
      ctx.strokeStyle = '#241914';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(base.x - 4 + gazeShiftX, base.y - 31.5, 2.4, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(base.x + 4 + gazeShiftX, base.y - 31.5, 2.4, Math.PI, 0);
      ctx.stroke();
    } else {
      // Glossy expressive cartoon eyes shifted softly toward partner when seated
      for (const eyeX of [base.x - 4 + gazeShiftX, base.x + 4 + gazeShiftX]) {
        ctx.fillStyle = '#241914';
        ctx.beginPath();
        ctx.arc(eyeX, base.y - 32.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX - 0.6 + gazeShiftX * 0.15, base.y - 33.2, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm friendly smile
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(base.x + gazeShiftX * 0.7, base.y - 29, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private drawOrderBubble(ctx: CanvasRenderingContext2D, x: number, y: number, customer: CustomerEntity): void {
    const hasMatchInHand = this.chefActor.hasCarriedRecipe(customer.desiredRecipeId);
    if (hasMatchInHand) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - 25, y - 20, 50, 40, 15);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.38)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    IsoDrawHelpers.drawRoundedPill(
      ctx,
      x,
      y,
      46,
      36,
      13,
      hasMatchInHand ? '#f0fdf4' : '#ffffff',
      hasMatchInHand ? '#16a34a' : '#3a2a22',
    );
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
