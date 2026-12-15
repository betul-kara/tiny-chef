import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IAvatarService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CustomerState } from '../core/types/GameEnums';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { SousChefEntity } from '../entities/SousChefEntity';
import { WaiterEntity } from '../entities/WaiterEntity';
import { CharacterRigRenderer } from './CharacterRigRenderer';
import { ChefAvatarRenderer } from './ChefAvatarRenderer';
import { DishIconRenderer } from './DishIconRenderer';

/**
 * Renders proportioned articulated 2D storybook characters (~68px tall):
 * Tiny Chef avatar, Sous-Chef helpers, 4 distinct Male/Female Customers + VIP, and Waiters.
 */
export class CharacterRenderer {
  private readonly projector: IIsometricProjector;
  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly cooking: ICookingService;
  private readonly rushHour: IRushHourService;
  private readonly chefActor: IChefActorService;
  private readonly spriteLoader: ISpriteLoader;

  constructor(
    projector: IIsometricProjector,
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    cooking: ICookingService,
    rushHour: IRushHourService,
    chefActor: IChefActorService,
    spriteLoader: ISpriteLoader,
  ) {
    this.projector = projector;
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.cooking = cooking;
    this.rushHour = rushHour;
    this.chefActor = chefActor;
    this.spriteLoader = spriteLoader;
  }

  public renderChef(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const pos = this.projector.gridToScreen(
      this.chefActor.position.col + 0.5,
      this.chefActor.position.row + 0.5,
    );
    const scale = this.projector.tileWidth / 96;
    const isBusy = this.cooking.hasActiveCooking();
    const isMoving = this.chefActor.isMoving;
    const facing = this.chefActor.facing;
    const tilt = isBusy && !isMoving ? Math.sin(timeSec * 7) * 0.045 : 0;
    const walkFreq = this.rushHour.isActive ? 14 : 11;
    const loadout = this.avatarService.getLoadout();
    const carryingTray = this.chefActor.carriedItems.length > 0;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    if (carryingTray && facing.isBackView) {
      this.drawChefCarriedTray(ctx, this.chefActor.carriedItems, facing.screenX);
    }

    ChefAvatarRenderer.drawChef(ctx, 0, 0, 1, loadout, this.avatarRepo, true, {
      isMoving,
      carryingTray,
      walkPhase: timeSec * walkFreq,
      facing,
    });

    if (carryingTray && !facing.isBackView) {
      this.drawChefCarriedTray(ctx, this.chefActor.carriedItems, facing.screenX);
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
    overrideScreenPos?: { x: number; y: number },
    bubbleOffsetX = 0,
    seatFacing?: { isBackView: boolean; peekDir: 1 | -1 },
    drawStatusOverlay = true,
  ): void {
    const pos =
      overrideScreenPos ??
      this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isSeated = Boolean(overrideScreenPos && customer.isSeated);
    const isMoving = customer.mover.isMoving;
    const isEating = customer.state === CustomerState.Eating;
    const walkFacing = customer.mover.facing;
    const isBackView = isSeated ? Boolean(seatFacing?.isBackView) : walkFacing.isBackView;
    const peekDir = isSeated ? (seatFacing?.peekDir ?? 1) : walkFacing.screenX;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    if (customer.isVip && !isSeated) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    CharacterRigRenderer.drawCharacter(ctx, { x: 0, y: 0 }, customer.appearance, {
      isMoving,
      isSeated,
      isBackView,
      isEating,
      walkPhase: timeSec * 11 + customer.id.length * 0.7,
      peekDir,
      carryingTray: false,
      drawShadow: !isSeated,
    });

    if (customer.isVip && !this.spriteLoader.getCharacterSprite('char_vip')) {
      ctx.save();
      ctx.translate(0, -20);
      ChefAvatarRenderer.drawHat(ctx, 'crown', '#fbbf24');
      ctx.restore();
    }

    if (drawStatusOverlay) {
      this.drawCustomerOverlayAtOrigin(ctx, customer, timeSec, bubbleOffsetX, isBackView);
    }
    ctx.restore();
  }

  public renderCustomerStatusOverlay(
    ctx: CanvasRenderingContext2D,
    customer: CustomerEntity,
    timeSec: number,
    overrideScreenPos?: { x: number; y: number },
    bubbleOffsetX = 0,
    isBackView = customer.mover.facing.isBackView,
  ): void {
    const pos =
      overrideScreenPos ??
      this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);
    this.drawCustomerOverlayAtOrigin(ctx, customer, timeSec, bubbleOffsetX, isBackView);
    ctx.restore();
  }

  private drawCustomerOverlayAtOrigin(
    ctx: CanvasRenderingContext2D,
    customer: CustomerEntity,
    timeSec: number,
    bubbleOffsetX: number,
    isBackView: boolean,
  ): void {
    const isEating = customer.state === CustomerState.Eating;
    if (customer.state === CustomerState.WaitingForFood) {
      const baseBubbleY = customer.isVip ? -86 : isBackView ? -84 : -78;
      this.drawOrderBubble(ctx, bubbleOffsetX, baseBubbleY, customer);
    } else if (isEating) {
      const heartBob = Math.sin(timeSec * 6) * 3;
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(customer.isVip ? '👑' : '💛', bubbleOffsetX * 0.5, -70 + heartBob);
    } else if (customer.state === CustomerState.Leaving && customer.leftAngry) {
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💢', 0, -72);
    }
  }

  public renderWaiter(ctx: CanvasRenderingContext2D, waiter: WaiterEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(waiter.mover.position.col + 0.5, waiter.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isMoving = waiter.mover.isMoving;
    const facing = waiter.mover.facing;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    const waiterBaseId = waiter.carrying
      ? facing.isBackView
        ? 'char_waiter_carry_back'
        : 'char_waiter_carry'
      : facing.isBackView
        ? 'char_waiter_back'
        : 'char_waiter';
    const fallbackWaiterId = facing.isBackView ? 'char_waiter_back' : 'char_waiter';
    const waiterSprite =
      this.spriteLoader.getCharacterSprite(waiterBaseId) ??
      this.spriteLoader.getCharacterSprite(fallbackWaiterId) ??
      this.spriteLoader.getCharacterSprite('char_waiter');
    const resolvedWaiterId = this.spriteLoader.getCharacterSprite(waiterBaseId)
      ? waiterBaseId
      : this.spriteLoader.getCharacterSprite(fallbackWaiterId)
        ? fallbackWaiterId
        : 'char_waiter';
    const hasCarrySprite =
      resolvedWaiterId === 'char_waiter_carry' || resolvedWaiterId === 'char_waiter_carry_back';
    const walkPhase = timeSec * 11;
    const walkBobY = CharacterRigRenderer.computeWalkBobY(isMoving, walkPhase);

    if (waiter.carrying && facing.isBackView && (!waiterSprite || !hasCarrySprite)) {
      this.drawCarriedTray(ctx, 14 * facing.screenX, -36, waiter.carrying.recipeId);
    }

    if (waiterSprite) {
      CharacterRigRenderer.drawSpriteCharacter(ctx, waiterSprite, {
        spriteId: resolvedWaiterId,
        isMoving,
        walkPhase,
        flipX: CharacterRigRenderer.shouldFlipSprite(resolvedWaiterId, facing.screenX),
        drawShadow: true,
        targetHeight: 68,
      });
      if (waiter.carrying && hasCarrySprite) {
        const dishX = 9.5 * facing.screenX;
        const dishY = (facing.isBackView ? -44.5 : -47.0) + walkBobY;
        DishIconRenderer.drawDish(ctx, waiter.carrying.recipeId, dishX, dishY, 0.72, false);
      } else if (waiter.carrying && !facing.isBackView) {
        this.drawCarriedTray(ctx, 14 * facing.screenX, -36, waiter.carrying.recipeId);
      }
    } else {
      const look: CharacterAppearance = {
        gender: 'male',
        skinColor: '#f3c1a0',
        hairColor: '#2b2d42',
        shirtColor: '#1d3557',
        pantsColor: '#1e293b',
        shoeColor: '#0f172a',
        accentColor: '#ffffff',
      };
      CharacterRigRenderer.drawCharacter(ctx, { x: 0, y: 0 }, look, {
        isMoving,
        isSeated: false,
        isBackView: facing.isBackView,
        isEating: false,
        walkPhase,
        peekDir: facing.screenX,
        carryingTray: Boolean(waiter.carrying),
        drawShadow: true,
      });

      // Red bow tie on waiter collar
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -39, 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (waiter.carrying && !facing.isBackView) {
        this.drawCarriedTray(ctx, 14 * facing.screenX, -36, waiter.carrying.recipeId);
      }
    }

    ctx.restore();
  }

  public renderSousChef(ctx: CanvasRenderingContext2D, sousChef: SousChefEntity, timeSec: number): void {
    const pos = this.projector.gridToScreen(sousChef.mover.position.col + 0.5, sousChef.mover.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isMoving = sousChef.mover.isMoving;
    const facing = sousChef.mover.facing;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(scale, scale);

    if (sousChef.carryingBatch && facing.isBackView) {
      this.drawCarriedTray(ctx, 14 * facing.screenX, -36, sousChef.carryingBatch.recipeId);
    }

    const sousId = facing.isBackView ? 'char_sous_chef_back' : 'char_sous_chef';
    const sousSprite =
      this.spriteLoader.getCharacterSprite(sousId) ?? this.spriteLoader.getCharacterSprite('char_sous_chef');
    const resolvedSousId = this.spriteLoader.getCharacterSprite(sousId) ? sousId : 'char_sous_chef';
    if (sousSprite) {
      CharacterRigRenderer.drawSpriteCharacter(ctx, sousSprite, {
        isMoving,
        walkPhase: timeSec * 11,
        flipX: CharacterRigRenderer.shouldFlipSprite(resolvedSousId, facing.screenX),
        drawShadow: true,
        targetHeight: 72,
      });
    } else {
      const look: CharacterAppearance = {
        gender: 'male',
        skinColor: '#fbd8be',
        hairColor: '#9a3412',
        shirtColor: '#f8fafc',
        pantsColor: '#334155',
        shoeColor: '#451a03',
      };
      CharacterRigRenderer.drawCharacter(ctx, { x: 0, y: 0 }, look, {
        isMoving,
        isSeated: false,
        isBackView: facing.isBackView,
        isEating: false,
        walkPhase: timeSec * 11,
        peekDir: facing.screenX,
        carryingTray: Boolean(sousChef.carryingBatch),
        drawShadow: true,
      });

      // Amber Sous-Chef neckerchief & gold star pin
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-6, -40);
      ctx.lineTo(6, -40);
      ctx.lineTo(0, -32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(4.5, -31.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Tall classic Sous-Chef toque
      ctx.save();
      ctx.translate(0, -20);
      ChefAvatarRenderer.drawHat(ctx, 'toque', '#ffffff');
      ctx.restore();
    }

    if (sousChef.carryingBatch && !facing.isBackView) {
      this.drawCarriedTray(ctx, 14 * facing.screenX, -36, sousChef.carryingBatch.recipeId);
    }

    ctx.restore();
  }

  private drawChefCarriedTray(
    ctx: CanvasRenderingContext2D,
    items: ReadonlyArray<{ readonly recipeId: string }>,
    screenX: 1 | -1 = 1,
  ): void {
    const trayX = 15 * screenX;
    const trayWidth = items.length > 1 ? 16 : 12.5;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(trayX, -36, trayWidth, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < items.length; i += 1) {
      const offsetX = (i - (items.length - 1) * 0.5) * 9.5;
      DishIconRenderer.drawDish(ctx, items[i].recipeId, trayX + offsetX, -42.5 - (i % 2) * 3, 0.78, false);
    }
  }

  private drawCleaningIndicator(ctx: CanvasRenderingContext2D, progress: number): void {
    const x = 0;
    const y = -82;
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

  private drawOrderBubble(ctx: CanvasRenderingContext2D, x: number, y: number, customer: CustomerEntity): void {
    const hasMatchInHand = this.chefActor.hasCarriedRecipe(customer.desiredRecipeId);

    // Soft ambient shadow matching storybook props
    ctx.save();
    ctx.fillStyle = 'rgba(74, 46, 27, 0.16)';
    ctx.beginPath();
    ctx.roundRect(x - 23, y - 15.5, 46, 36, 13);
    ctx.fill();
    ctx.restore();

    if (hasMatchInHand) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - 25.5, y - 20.5, 51, 41, 15);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.42)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = hasMatchInHand ? '#f0fdf4' : '#fffaf0';
    ctx.strokeStyle = hasMatchInHand ? '#16a34a' : '#c49a6c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - 23, y - 18, 46, 36, 13);
    ctx.fill();
    ctx.stroke();

    // Subtle warm top inner gloss
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 21, y - 16.5, 42, 33, 11.5);
    ctx.stroke();
    ctx.restore();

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
    const barY = y + 9.5;
    ctx.fillStyle = '#ede0ce';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 4.2, 2.1);
    ctx.fill();

    const ratio = customer.patienceRatio;
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(3, barW * ratio), 4.2, 2.1);
    ctx.fill();
  }
}
