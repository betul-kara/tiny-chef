import { ISpriteLoader, SpriteAsset } from '../core/interfaces/ISpriteLoader';
import { CharacterAppearance } from '../entities/CustomerEntity';
import { ScreenPoint } from '../core/types/GridPoint';

export interface RigAnimationState {
  readonly isMoving: boolean;
  readonly isSeated: boolean;
  readonly isBackView: boolean;
  readonly isEating: boolean;
  readonly walkPhase: number;
  readonly peekDir: 1 | -1;
  readonly carryingTray: boolean;
  readonly drawShadow: boolean;
}

const OUTLINE = '#5a3b26';
const SPRITE_TARGET_HEIGHT = 68;
const SEATED_SPRITE_HEIGHT = 60;

/**
 * Natural horizontal facing (+1 = angled right, -1 = angled left) verified directly
 * on each hand-painted character WebP so directional flips are always accurate.
 */
const SPRITE_NATURAL_DIR: Readonly<Record<string, 1 | -1>> = {
  // Standing & walk staff & guests (front)
  char_chef_female: -1,
  char_chef_female_walk_a: -1,
  char_chef_female_walk_b: -1,
  char_chef_male: -1,
  char_chef_male_walk_a: -1,
  char_chef_male_walk_b: -1,
  char_waiter: -1,
  char_waiter_walk_a: -1,
  char_waiter_walk_b: -1,
  char_waiter_carry: -1,
  char_waiter_carry_walk_a: -1,
  char_waiter_carry_walk_b: -1,
  char_sous_chef: -1,
  char_guest_maya: 1,
  char_guest_maya_walk_a: 1,
  char_guest_maya_walk_b: 1,
  char_guest_chloe: -1,
  char_guest_chloe_walk_a: -1,
  char_guest_chloe_walk_b: -1,
  char_guest_leo: 1,
  char_guest_leo_walk_a: 1,
  char_guest_leo_walk_b: 1,
  char_guest_mert: -1,
  char_guest_mert_walk_a: -1,
  char_guest_mert_walk_b: -1,
  char_vip: -1,
  char_vip_walk_a: -1,
  char_vip_walk_b: -1,
  // Standing & walk back views
  char_chef_female_back: 1,
  char_chef_female_back_walk_a: 1,
  char_chef_female_back_walk_b: 1,
  char_chef_male_back: 1,
  char_chef_male_back_walk_a: 1,
  char_chef_male_back_walk_b: 1,
  char_waiter_back: 1,
  char_waiter_back_walk_a: 1,
  char_waiter_back_walk_b: 1,
  char_waiter_carry_back: 1,
  char_waiter_carry_back_walk_a: 1,
  char_waiter_carry_back_walk_b: 1,
  char_sous_chef_back: 1,
  char_guest_maya_back: 1,
  char_guest_chloe_back: 1,
  char_guest_male_back: 1,
  // Seated front-3/4 views
  char_guest_maya_sit_front: 1,
  char_guest_chloe_sit_front: 1,
  char_guest_leo_sit_front: 1,
  char_guest_mert_sit_front: 1,
  char_vip_sit_front: 1,
  // Seated back-3/4 views
  char_guest_maya_sit_back: 1,
  char_guest_chloe_sit_back: 1,
  char_guest_leo_sit_back: 1,
  char_guest_mert_sit_back: 1,
  char_vip_sit_back: 1,
};

const WALK_FRAME_SETS: Readonly<Record<string, readonly [string, string]>> = {
  char_chef_female: ['char_chef_female_walk_a', 'char_chef_female_walk_b'],
  char_chef_female_back: ['char_chef_female_back_walk_a', 'char_chef_female_back_walk_b'],
  char_chef_male: ['char_chef_male_walk_a', 'char_chef_male_walk_b'],
  char_chef_male_back: ['char_chef_male_back_walk_a', 'char_chef_male_back_walk_b'],
  char_waiter: ['char_waiter_walk_a', 'char_waiter_walk_b'],
  char_waiter_back: ['char_waiter_back_walk_a', 'char_waiter_back_walk_b'],
  char_waiter_carry: ['char_waiter_carry_walk_a', 'char_waiter_carry_walk_b'],
  char_waiter_carry_back: ['char_waiter_carry_back_walk_a', 'char_waiter_carry_back_walk_b'],
  char_guest_maya: ['char_guest_maya_walk_a', 'char_guest_maya_walk_b'],
  char_guest_chloe: ['char_guest_chloe_walk_a', 'char_guest_chloe_walk_b'],
  char_guest_leo: ['char_guest_leo_walk_a', 'char_guest_leo_walk_b'],
  char_guest_mert: ['char_guest_mert_walk_a', 'char_guest_mert_walk_b'],
  char_vip: ['char_vip_walk_a', 'char_vip_walk_b'],
};

function resolveGuestSpriteId(presetId: string | undefined, isBackView: boolean, isSeated = false): string {
  if (isSeated) {
    if (presetId === 'vip') return isBackView ? 'char_vip_sit_back' : 'char_vip_sit_front';
    const guestKey =
      presetId === 'chloe'
        ? 'chloe'
        : presetId === 'leo'
          ? 'leo'
          : presetId === 'mert'
            ? 'mert'
            : 'maya';
    return isBackView ? `char_guest_${guestKey}_sit_back` : `char_guest_${guestKey}_sit_front`;
  }

  if (presetId === 'vip') return 'char_vip';
  if (isBackView) {
    if (presetId === 'maya') return 'char_guest_maya_back';
    if (presetId === 'chloe') return 'char_guest_chloe_back';
    return 'char_guest_male_back';
  }
  if (presetId === 'chloe') return 'char_guest_chloe';
  if (presetId === 'leo') return 'char_guest_leo';
  if (presetId === 'mert') return 'char_guest_mert';
  return 'char_guest_maya';
}

function shadeVertical(
  ctx: CanvasRenderingContext2D,
  yTop: number,
  yBot: number,
  baseColor: string,
  highlightAlpha = 0.22,
  shadowAlpha = 0.18,
): CanvasGradient {
  const g = ctx.createLinearGradient(-10, yTop, 10, yBot);
  g.addColorStop(0, baseColor);
  g.addColorStop(0.55, baseColor);
  g.addColorStop(1, baseColor);
  void highlightAlpha;
  void shadowAlpha;
  return g;
}

function drawPainterlyHighlight(ctx: CanvasRenderingContext2D, drawShape: () => void): void {
  ctx.save();
  drawShape();
  ctx.clip();
  const g = ctx.createLinearGradient(-12, -62, 12, -10);
  g.addColorStop(0, 'rgba(255, 250, 235, 0.28)');
  g.addColorStop(0.45, 'rgba(255, 250, 235, 0.0)');
  g.addColorStop(1, 'rgba(58, 32, 16, 0.20)');
  ctx.fillStyle = g;
  ctx.fillRect(-30, -90, 60, 100);
  ctx.restore();
}

/**
 * Shared articulated 2D character rig (~68px tall at scale=1) combining hand-painted
 * 2.5D storybook sprites (matching ref_style.png) with lively walk/seat/eat motion
 * and graceful procedural fallback.
 */
export class CharacterRigRenderer {
  private static spriteLoader: ISpriteLoader | null = null;

  public static setSpriteLoader(loader: ISpriteLoader): void {
    this.spriteLoader = loader;
  }

  public static shouldFlipSprite(spriteId: string, desiredScreenX: 1 | -1): boolean {
    const naturalDir = SPRITE_NATURAL_DIR[spriteId] ?? 1;
    return naturalDir !== desiredScreenX;
  }

  public static computeWalkBobY(isMoving: boolean, walkPhase: number): number {
    if (!isMoving) return 0;
    return -Math.abs(Math.sin(walkPhase)) * 1.6;
  }

  public static drawSpriteCharacter(
    ctx: CanvasRenderingContext2D,
    sprite: SpriteAsset,
    options: {
      isMoving: boolean;
      isSeated?: boolean;
      isEating?: boolean;
      walkPhase: number;
      flipX?: boolean;
      drawShadow?: boolean;
      targetHeight?: number;
      spriteId?: string;
    },
  ): void {
    let activeSprite: SpriteAsset = sprite;
    let usedWalkFrames = false;

    if (options.isMoving && !options.isSeated && options.spriteId) {
      const pair = WALK_FRAME_SETS[options.spriteId];
      if (pair) {
        const frameA = this.spriteLoader?.getCharacterSprite(pair[0]);
        const frameB = this.spriteLoader?.getCharacterSprite(pair[1]);
        if (frameA && frameB) {
          const stepIndex = ((Math.floor(options.walkPhase / (Math.PI * 0.5)) % 4) + 4) % 4;
          if (stepIndex === 0) activeSprite = frameA;
          else if (stepIndex === 2) activeSprite = frameB;
          usedWalkFrames = true;
        }
      }
    }

    const sw = activeSprite instanceof HTMLImageElement ? activeSprite.naturalWidth : activeSprite.width;
    const sh = activeSprite instanceof HTMLImageElement ? activeSprite.naturalHeight : activeSprite.height;
    if (sw <= 0 || sh <= 0) return;

    const targetH = options.targetHeight ?? (options.isSeated ? SEATED_SPRITE_HEIGHT : SPRITE_TARGET_HEIGHT);
    const dw = targetH * (sw / sh);
    const dh = targetH;

    // Ground contact shadow responds gently to stride lift
    if (options.drawShadow) {
      const stridePulse = options.isMoving ? Math.abs(Math.sin(options.walkPhase)) : 0;
      const rx = 13.5 - stridePulse * 1.4;
      const ry = 6.2 - stridePulse * 0.6;
      ctx.fillStyle = `rgba(58, 36, 18, ${(0.24 - stridePulse * 0.04).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    if (options.isSeated) {
      const breathY = Math.sin(options.walkPhase * 0.28) * 0.55;
      ctx.translate(0, breathY);
      if (options.isEating) {
        ctx.rotate(Math.sin(options.walkPhase * 1.1) * 0.04);
      }
      if (options.flipX) {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(activeSprite, -dw * 0.5, -dh + 2, dw, dh);
      ctx.restore();
      return;
    }

    if (options.flipX) {
      ctx.scale(-1, 1);
    }

    if (options.isMoving) {
      const bobY = this.computeWalkBobY(true, options.walkPhase);
      if (usedWalkFrames) {
        const weightSway = Math.sin(options.walkPhase) * 0.018;
        ctx.translate(0, bobY);
        ctx.rotate(weightSway);
        ctx.drawImage(activeSprite, -dw * 0.5, -dh + 2, dw, dh);
      } else {
        // Gentle whole-sprite stride fallback without sliced legs
        const bounce = Math.sin(options.walkPhase * 2);
        const sx = 1 + bounce * 0.018;
        const sy = 1 - bounce * 0.018;
        const lean = Math.sin(options.walkPhase) * 0.036;
        ctx.translate(0, bobY);
        ctx.rotate(lean);
        ctx.scale(sx, sy);
        ctx.drawImage(activeSprite, -dw * 0.5, -dh + 2, dw, dh);
      }
      ctx.restore();
      return;
    }

    // Idle gentle breathing
    const idleScaleY = 1 + Math.sin(options.walkPhase * 0.3) * 0.012;
    ctx.scale(1, idleScaleY);
    ctx.drawImage(activeSprite, -dw * 0.5, -dh + 2, dw, dh);
    ctx.restore();
  }

  public static drawCharacter(
    ctx: CanvasRenderingContext2D,
    base: ScreenPoint,
    look: CharacterAppearance,
    anim: RigAnimationState,
  ): void {
    const spriteId = resolveGuestSpriteId(look.presetId, anim.isBackView, anim.isSeated);
    let sprite = this.spriteLoader?.getCharacterSprite(spriteId);
    let resolvedId = spriteId;
    if (!sprite && anim.isSeated) {
      resolvedId = resolveGuestSpriteId(look.presetId, anim.isBackView, false);
      sprite = this.spriteLoader?.getCharacterSprite(resolvedId);
    }
    if (sprite) {
      ctx.save();
      ctx.translate(base.x, base.y);
      this.drawSpriteCharacter(ctx, sprite, {
        isMoving: anim.isMoving,
        isSeated: anim.isSeated,
        isEating: anim.isEating,
        walkPhase: anim.walkPhase,
        flipX: this.shouldFlipSprite(resolvedId, anim.peekDir),
        drawShadow: anim.drawShadow,
        spriteId: resolvedId,
      });
      ctx.restore();
      return;
    }

    const breathY = anim.isSeated ? 4.2 + Math.sin(anim.walkPhase * 0.24) * 0.55 : 0;
    ctx.save();
    ctx.translate(base.x, base.y + breathY);

    if (anim.drawShadow) {
      ctx.fillStyle = 'rgba(58, 36, 18, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 13.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (anim.isSeated && anim.isBackView) {
      this.drawBackPose(ctx, look, anim);
    } else {
      this.drawFrontPose(ctx, look, anim);
    }
    ctx.restore();
  }

  public static drawOutfitParts(
    ctx: CanvasRenderingContext2D,
    look: CharacterAppearance,
    anim: RigAnimationState,
    customCoatDraw?: () => void,
  ): void {
    const pants = look.pantsColor ?? '#334155';
    const shoes = look.shoeColor ?? '#451a03';

    // Back-layer long hair behind shoulders for female wave style
    if (!anim.isBackView && look.gender === 'female' && look.hairStyle === 'waves') {
      ctx.fillStyle = look.hairColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13.5, -56, 27, 22, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Articulated legs + cute shoes
    this.drawLegs(ctx, pants, shoes, anim, look.gender === 'female' && look.hairStyle === 'waves');

    // Back arm (when carrying tray or seated slightly angled)
    this.drawArms(ctx, look.shirtColor, look.skinColor, anim, false);

    // Torso
    if (customCoatDraw) {
      customCoatDraw();
    } else {
      this.drawCustomerTorso(ctx, look);
    }

    // Front arm (tray-supporting or swinging cleanly alongside torso)
    this.drawArms(ctx, look.shirtColor, look.skinColor, anim, true);
  }

  private static drawFrontPose(
    ctx: CanvasRenderingContext2D,
    look: CharacterAppearance,
    anim: RigAnimationState,
  ): void {
    this.drawOutfitParts(ctx, look, anim);
    const gazeShiftX = anim.isSeated ? anim.peekDir * 2.1 : 0;
    this.drawFrontHead(ctx, look, anim.isEating, gazeShiftX);
  }

  private static drawBackPose(
    ctx: CanvasRenderingContext2D,
    look: CharacterAppearance,
    anim: RigAnimationState,
  ): void {
    const pants = look.pantsColor ?? '#334155';
    const shoes = look.shoeColor ?? '#451a03';
    this.drawLegs(ctx, pants, shoes, anim, false);

    // Arms reaching forward toward the table behind torso
    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    const reachX = anim.peekDir * 10;
    ctx.beginPath();
    ctx.roundRect(Math.min(0, reachX) - 3, -38, 9, 13, 4);
    ctx.fill();
    ctx.stroke();

    // Rounded back torso with painterly gradient lighting
    ctx.fillStyle = shadeVertical(ctx, -42, -18, look.shirtColor);
    const drawTorsoPath = (): void => {
      ctx.beginPath();
      ctx.roundRect(-10.5, -42, 21, 24, 8);
    };
    drawTorsoPath();
    ctx.fill();
    drawPainterlyHighlight(ctx, drawTorsoPath);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = OUTLINE;
    drawTorsoPath();
    ctx.stroke();

    // Subtle collar / sweater ribbing at neck
    ctx.fillStyle = look.accentColor ?? '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-5, -43, 10, 4, 2);
    ctx.fill();

    // Outer shoulder arm on opposite side of table (raises smoothly when eating)
    const eatLift = anim.isEating ? -Math.abs(Math.sin(anim.walkPhase * 0.9)) * 4.5 : 0;
    const outerArmX = -anim.peekDir * 10.5;
    ctx.fillStyle = look.shirtColor;
    ctx.beginPath();
    ctx.roundRect(outerArmX - 3.5, -39 + eatLift * 0.3, 7, 14, 3.5);
    ctx.fill();
    ctx.stroke();

    // 3/4 Back Head (center y = -53)
    const hy = -53 + (anim.isEating ? Math.sin(anim.walkPhase * 0.9) * 1.1 : 0);
    ctx.fillStyle = look.skinColor;
    ctx.beginPath();
    ctx.arc(0, hy, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Back hair coverage with painterly gradient gloss
    ctx.fillStyle = look.hairColor;
    const drawBackHair = (): void => {
      ctx.beginPath();
      ctx.arc(0, hy - 1, 12.4, 0, Math.PI * 2);
    };
    drawBackHair();
    ctx.fill();
    drawPainterlyHighlight(ctx, drawBackHair);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = OUTLINE;
    drawBackHair();
    ctx.stroke();

    if (look.hairStyle === 'waves') {
      ctx.fillStyle = look.hairColor;
      ctx.beginPath();
      ctx.roundRect(-12, hy + 1, 24, 15, 6);
      ctx.fill();
      ctx.stroke();
      // Sunny headband over top
      ctx.strokeStyle = look.accentColor ?? '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, hy - 1, 12.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (look.hairStyle === 'ponytail') {
      ctx.fillStyle = look.hairColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-anim.peekDir * 8, hy + 2, 5.5, 9, anim.peekDir * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = look.accentColor ?? '#f472b6';
      ctx.beginPath();
      ctx.arc(-anim.peekDir * 6.5, hy - 5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (look.hairStyle === 'beanie') {
      ctx.fillStyle = look.accentColor ?? '#f59e0b';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, hy - 4, 12.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-12.5, hy - 7, 25, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, hy - 17.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Small profile cheek + peeking eye facing partner & table
    ctx.fillStyle = look.skinColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(anim.peekDir * 8.4, hy + 1.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#241914';
    ctx.beginPath();
    ctx.arc(anim.peekDir * 10, hy + 0.3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawLegs(
    ctx: CanvasRenderingContext2D,
    pantsColor: string,
    shoeColor: string,
    anim: RigAnimationState,
    drawSkirtHem: boolean,
  ): void {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;

    if (anim.isSeated) {
      const kneeDir = anim.peekDir * 3.8;
      // Foreshortened seated thighs angled slightly toward the table, with bent calves/shoes resting cleanly
      const seats = anim.isBackView ? [-4.4, 4.4] : [-4.8, 4.8];
      for (const sx of seats) {
        ctx.fillStyle = pantsColor;
        const drawThigh = (): void => {
          ctx.beginPath();
          ctx.roundRect(sx - 3.4 + kneeDir * 0.35, -20.5, 6.8, 9, 3);
        };
        drawThigh();
        ctx.fill();
        drawPainterlyHighlight(ctx, drawThigh);
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.25;
        drawThigh();
        ctx.stroke();

        // Lower bent calf + tucked shoe
        ctx.fillStyle = pantsColor;
        ctx.beginPath();
        ctx.roundRect(sx - 3.1 + kneeDir * 0.75, -13.5, 6.2, 10, 2.8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = shoeColor;
        ctx.beginPath();
        ctx.ellipse(sx + kneeDir * 0.85, -3.0, 4.3, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (drawSkirtHem) {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(-10.5, -20);
        ctx.lineTo(10.5, -20);
        ctx.lineTo(12.2 + kneeDir * 0.3, -13);
        ctx.lineTo(-12.2 + kneeDir * 0.3, -13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    const stride = anim.isMoving ? Math.sin(anim.walkPhase) * 4.8 : 0;
    const leftLift = anim.isMoving ? Math.max(0, -Math.sin(anim.walkPhase)) * 3.2 : 0;
    const rightLift = anim.isMoving ? Math.max(0, Math.sin(anim.walkPhase)) * 3.2 : 0;

    const legs: ReadonlyArray<{ x: number; dx: number; lift: number }> = [
      { x: -4.8, dx: stride, lift: leftLift },
      { x: 4.8, dx: -stride, lift: rightLift },
    ];

    for (const leg of legs) {
      const footX = leg.x + leg.dx * 0.55;
      const footY = -1.5 - leg.lift;

      // Leg column with subtle volume gradient
      ctx.fillStyle = pantsColor;
      const drawCol = (): void => {
        ctx.beginPath();
        ctx.roundRect(footX - 3.3, -19, 6.6, 17 - leg.lift * 0.5, 3);
      };
      drawCol();
      ctx.fill();
      drawPainterlyHighlight(ctx, drawCol);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      drawCol();
      ctx.stroke();

      // Shoe
      ctx.fillStyle = shoeColor;
      ctx.beginPath();
      ctx.ellipse(footX + leg.dx * 0.12, footY, 4.2, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (drawSkirtHem) {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-10, -19);
      ctx.lineTo(10, -19);
      ctx.lineTo(11.5, -11);
      ctx.lineTo(-11.5, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  private static drawArms(
    ctx: CanvasRenderingContext2D,
    sleeveColor: string,
    skinColor: string,
    anim: RigAnimationState,
    frontOnly: boolean,
  ): void {
    const swing = anim.isMoving ? Math.sin(anim.walkPhase) * 5.2 : 0;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.25;

    // Left arm (armIndex -1), Right arm (armIndex 1)
    const sides: readonly (-1 | 1)[] = frontOnly ? [1] : [-1];
    for (const side of sides) {
      const shoulderX = side * 11.2;
      const shoulderY = -39;

      let handX = shoulderX + side * 1.4 - side * swing * 0.55;
      let handY = -22 - Math.abs(swing) * 0.35;

      if (anim.carryingTray && side === 1) {
        handX = 13;
        handY = -33;
      } else if (anim.isSeated) {
        if (anim.isEating && side === 1) {
          const eatCycle = (Math.sin(anim.walkPhase * 0.9) + 1) * 0.5;
          handX = shoulderX + anim.peekDir * (4.2 - eatCycle * 3.8);
          handY = -26 - eatCycle * 15;
        } else {
          handX = shoulderX + anim.peekDir * 3.8;
          handY = -24;
        }
      }

      // Sleeve/upper-lower arm capsule with soft umber edge
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 6.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.strokeStyle = sleeveColor;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Hand
      ctx.fillStyle = skinColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(handX, handY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private static drawCustomerTorso(ctx: CanvasRenderingContext2D, look: CharacterAppearance): void {
    const accent = look.accentColor ?? '#fef3c7';
    ctx.fillStyle = look.shirtColor;
    const drawTorso = (): void => {
      ctx.beginPath();
      ctx.roundRect(-10.5, -42, 21, 24, 8);
    };
    drawTorso();
    ctx.fill();
    drawPainterlyHighlight(ctx, drawTorso);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.35;
    drawTorso();
    ctx.stroke();

    if (look.presetId === 'chloe') {
      // Sage dress collar & sweet pocket detail
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-6, -42);
      ctx.lineTo(0, -35);
      ctx.lineTo(6, -42);
      ctx.closePath();
      ctx.fill();
    } else if (look.presetId === 'leo') {
      // Crisp vertical inner striped tee
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5, -41, 7, 21);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-3.5, -36, 7, 2.2);
      ctx.fillRect(-3.5, -30, 7, 2.2);
    } else if (look.presetId === 'vip') {
      // Royal gold vest sash
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-10, -25, 20, 3);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(-5, -42);
      ctx.lineTo(5, -42);
      ctx.lineTo(0, -33);
      ctx.closePath();
      ctx.fill();
    } else {
      // Cardigan / sweater ribbed cream neckline
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, -41, 5.2, 0, Math.PI);
      ctx.fill();
    }
  }

  private static drawFrontHead(
    ctx: CanvasRenderingContext2D,
    look: CharacterAppearance,
    isEating: boolean,
    gazeShiftX: number,
  ): void {
    const hy = -53;
    const isFemale = look.gender === 'female';

    // High side ponytail tie drawn behind face circle if chloe
    if (look.hairStyle === 'ponytail') {
      ctx.fillStyle = look.hairColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-11.5, hy + 1, 4.8, 8.5, 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = look.accentColor ?? '#f472b6';
      ctx.beginPath();
      ctx.arc(-9.5, hy - 5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Face circle with warm storybook radial highlight
    const drawFace = (): void => {
      ctx.beginPath();
      ctx.arc(0, hy, 12.2, 0, Math.PI * 2);
    };
    ctx.fillStyle = look.skinColor;
    drawFace();
    ctx.fill();
    drawPainterlyHighlight(ctx, drawFace);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.35;
    drawFace();
    ctx.stroke();

    // Subtle specular hair sheen on crown after drawing hair
    ctx.fillStyle = isFemale ? 'rgba(244, 114, 182, 0.36)' : 'rgba(244, 114, 182, 0.25)';
    ctx.beginPath();
    ctx.arc(-7 + gazeShiftX * 0.5, hy + 3.4, 2.5, 0, Math.PI * 2);
    ctx.arc(7 + gazeShiftX * 0.5, hy + 3.4, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & lashes/brows
    if (isEating) {
      ctx.strokeStyle = '#241914';
      ctx.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 4 + gazeShiftX, hy + 1.5, 2.4, Math.PI, 0);
        ctx.stroke();
      }
    } else {
      for (const side of [-1, 1]) {
        const eyeX = side * 4 + gazeShiftX;
        ctx.fillStyle = '#241914';
        ctx.beginPath();
        ctx.arc(eyeX, hy + 0.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX - 0.6 + gazeShiftX * 0.12, hy - 0.2, 0.75, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.2;
        if (isFemale) {
          ctx.beginPath();
          ctx.moveTo(eyeX + side * 1.6, hy - 1);
          ctx.lineTo(eyeX + side * 3.5, hy - 2.3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(eyeX - 2.1, hy - 3);
          ctx.lineTo(eyeX + 2.1, hy - 3);
          ctx.stroke();
        }
      }
    }

    // Stylish round glasses for Leo
    if (look.hairStyle === 'glasses') {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 4.2 + gazeShiftX, hy + 0.5, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-0.6 + gazeShiftX, hy + 0.5);
      ctx.lineTo(0.6 + gazeShiftX, hy + 0.5);
      ctx.stroke();
    }

    // Friendly smile
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(gazeShiftX * 0.7, hy + 4, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Front hair crown
    ctx.fillStyle = look.hairColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, hy - 3, 12.2, Math.PI * 1.04, Math.PI * 1.96);
    if (isFemale) {
      ctx.quadraticCurveTo(3, hy - 1, -5.5, hy - 5);
    }
    ctx.closePath();
    ctx.fill();

    if (look.hairStyle === 'waves') {
      ctx.strokeStyle = look.accentColor ?? '#fbbf24';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, hy - 1.5, 12.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (look.hairStyle === 'beanie') {
      ctx.fillStyle = look.accentColor ?? '#f59e0b';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, hy - 4, 12.4, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-12.4, hy - 7, 24.8, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, hy - 17.2, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
