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

const OUTLINE = '#4a2e1b';

/**
 * Shared articulated 2D character rig (~66px tall at scale=1) with moving legs,
 * shoes, layered outfits, swinging/tray-holding arms, and 4+ distinct front/back styles.
 */
export class CharacterRigRenderer {
  public static drawCharacter(
    ctx: CanvasRenderingContext2D,
    base: ScreenPoint,
    look: CharacterAppearance,
    anim: RigAnimationState,
  ): void {
    ctx.save();
    ctx.translate(base.x, base.y);

    if (anim.drawShadow) {
      ctx.fillStyle = 'rgba(42, 26, 14, 0.22)';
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

    // Rounded back torso
    ctx.fillStyle = look.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-10.5, -42, 21, 24, 8);
    ctx.fill();
    ctx.stroke();

    // Subtle collar / sweater ribbing at neck
    ctx.fillStyle = look.accentColor ?? '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-5, -43, 10, 4, 2);
    ctx.fill();

    // Outer shoulder arm on opposite side of table
    const outerArmX = -anim.peekDir * 10.5;
    ctx.fillStyle = look.shirtColor;
    ctx.beginPath();
    ctx.roundRect(outerArmX - 3.5, -39, 7, 15, 3.5);
    ctx.fill();
    ctx.stroke();

    // 3/4 Back Head (center y = -53)
    const hy = -53;
    ctx.fillStyle = look.skinColor;
    ctx.beginPath();
    ctx.arc(0, hy, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Back hair coverage
    ctx.fillStyle = look.hairColor;
    ctx.beginPath();
    ctx.arc(0, hy - 1, 12.4, 0, Math.PI * 2);
    ctx.fill();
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
    const stride = anim.isMoving ? Math.sin(anim.walkPhase) * 4.8 : 0;
    const leftLift = anim.isMoving ? Math.max(0, -Math.sin(anim.walkPhase)) * 3.2 : 0;
    const rightLift = anim.isMoving ? Math.max(0, Math.sin(anim.walkPhase)) * 3.2 : 0;
    const seatShiftY = anim.isSeated ? 2 : 0;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;

    const legs: ReadonlyArray<{ x: number; dx: number; lift: number }> = [
      { x: -4.8, dx: stride, lift: leftLift },
      { x: 4.8, dx: -stride, lift: rightLift },
    ];

    for (const leg of legs) {
      const footX = leg.x + leg.dx * 0.55;
      const footY = -1.5 - leg.lift + seatShiftY;

      // Leg column
      ctx.fillStyle = pantsColor;
      ctx.beginPath();
      ctx.roundRect(footX - 3.3, -19, 6.6, 17 - leg.lift * 0.5, 3);
      ctx.fill();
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
    ctx.lineWidth = 1.5;

    // Left arm (armIndex 0), Right arm (armIndex 1)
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
        const eatLift = anim.isEating ? Math.sin(anim.walkPhase * 1.4) * 2.5 : 0;
        handX = shoulderX + anim.peekDir * 3.5;
        handY = -24 + eatLift;
      }

      // Sleeve/upper-lower arm capsule
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 6.8;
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
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(handX, handY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private static drawCustomerTorso(ctx: CanvasRenderingContext2D, look: CharacterAppearance): void {
    const accent = look.accentColor ?? '#fef3c7';
    ctx.fillStyle = look.shirtColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10.5, -42, 21, 24, 8);
    ctx.fill();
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

    // Face circle
    ctx.fillStyle = look.skinColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, hy, 12.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheeks
    ctx.fillStyle = isFemale ? 'rgba(244, 114, 182, 0.4)' : 'rgba(244, 114, 182, 0.28)';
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
