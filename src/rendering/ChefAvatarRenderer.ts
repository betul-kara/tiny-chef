import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';
import { AvatarItemDefinition, AvatarLoadout, ChefGender } from '../core/types/DomainModels';
import { CharacterRigRenderer, RigAnimationState } from './CharacterRigRenderer';

export interface ChefAnimOptions {
  readonly isMoving?: boolean;
  readonly carryingTray?: boolean;
  readonly walkPhase?: number;
  readonly facing?: { readonly screenX: 1 | -1; readonly isBackView: boolean };
}

const HEAD_SHIFT_Y = -20;

/**
 * Shared renderer for Tiny Chef (~68px tall): renders hand-painted Nano Banana base
 * (char_chef_female / char_chef_male) with live apron/hat overlays, Welcome selection,
 * Wardrobe studio preview, and painterly item thumbnails.
 */
export class ChefAvatarRenderer {
  private static spriteLoader: ISpriteLoader | null = null;

  public static setSpriteLoader(loader: ISpriteLoader): void {
    this.spriteLoader = loader;
  }

  public static drawChef(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    loadout: AvatarLoadout,
    repo: IAvatarRepository,
    showShadow = true,
    anim?: ChefAnimOptions,
  ): void {
    const skin = repo.getById(loadout.skinId)?.color ?? '#fbd8be';
    const hair = repo.getById(loadout.hairId);
    const hat = repo.getById(loadout.hatId);
    const apron = repo.getById(loadout.apronId);
    const effectiveHairColor = loadout.hairColor ?? hair?.color ?? '#5c3317';
    const effectiveHatColor = loadout.hatColor ?? hat?.color ?? '#ffffff';
    const effectiveApronColor = loadout.apronColor ?? apron?.color ?? '#ffffff';

    const isBack = Boolean(anim?.facing?.isBackView);
    const desiredScreenX: 1 | -1 = anim?.facing?.screenX ?? -1;
    const baseId =
      loadout.gender === 'female'
        ? isBack
          ? 'char_chef_female_back'
          : 'char_chef_female'
        : isBack
          ? 'char_chef_male_back'
          : 'char_chef_male';
    const baseSprite =
      this.spriteLoader?.getCharacterSprite(baseId) ??
      this.spriteLoader?.getCharacterSprite(loadout.gender === 'female' ? 'char_chef_female' : 'char_chef_male');
    if (baseSprite) {
      const resolvedId = this.spriteLoader?.getCharacterSprite(baseId)
        ? baseId
        : loadout.gender === 'female'
          ? 'char_chef_female'
          : 'char_chef_male';
      const flipX = CharacterRigRenderer.shouldFlipSprite(resolvedId, desiredScreenX);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      CharacterRigRenderer.drawSpriteCharacter(ctx, baseSprite, {
        isMoving: anim?.isMoving ?? false,
        walkPhase: anim?.walkPhase ?? 0,
        flipX,
        drawShadow: showShadow,
        targetHeight: 68,
      });

      // Apply subtle apron color glaze over jacket torso if non-white outfit selected
      if (
        effectiveApronColor.toLowerCase() !== '#ffffff' &&
        effectiveApronColor.toLowerCase() !== '#fffaf0'
      ) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = effectiveApronColor;
        ctx.beginPath();
        ctx.roundRect(-10, -40, 20, 21, 7);
        ctx.fill();
        ctx.restore();
      }

      // Draw chosen Wardrobe hat cleanly on bare-headed hand-painted Chef crown (mirrored with chef facing!)
      ctx.save();
      ctx.translate(0, -17.5);
      ctx.scale(desiredScreenX === 1 ? -0.82 : 0.82, 0.82);
      this.drawHat(ctx, hat?.style ?? 'toque', effectiveHatColor);
      ctx.restore();

      ctx.restore();
      return;
    }

    const sprite = this.spriteLoader?.getCharacterSprite(
      loadout.gender === 'female' ? 'char_chef_female' : 'char_chef_male',
    );
    void sprite;
    const rigAnim: RigAnimationState = {
      isMoving: anim?.isMoving ?? false,
      isSeated: false,
      isBackView: false,
      isEating: false,
      walkPhase: anim?.walkPhase ?? 0,
      peekDir: 1,
      carryingTray: anim?.carryingTray ?? false,
      drawShadow: false,
    };

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (showShadow) {
      ctx.fillStyle = 'rgba(42, 26, 14, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 13.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (loadout.gender === 'female') {
      this.drawFemaleBackHair(ctx, effectiveHairColor, hair?.style ?? 'classic');
    }

    CharacterRigRenderer.drawOutfitParts(
      ctx,
      {
        skinColor: skin,
        hairColor: effectiveHairColor,
        shirtColor: effectiveApronColor,
        pantsColor: '#334155',
        shoeColor: '#451a03',
        gender: loadout.gender,
      },
      rigAnim,
      () => this.drawOutfitBody(ctx, effectiveApronColor, apron?.style ?? 'classic'),
    );

    this.drawHeadAndFace(ctx, skin, loadout.gender);
    this.drawFrontHair(ctx, effectiveHairColor, hair?.style ?? 'classic', loadout.gender);

    ctx.save();
    ctx.translate(0, HEAD_SHIFT_Y);
    this.drawHat(ctx, hat?.style ?? 'toque', effectiveHatColor);
    ctx.restore();

    ctx.restore();
  }

  public static drawWardrobeItemPreview(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    item: AvatarItemDefinition,
    overrideColor?: string,
  ): void {
    const color = overrideColor ?? item.color;
    ctx.save();
    const cx = cssW * 0.5;
    if (item.slot === 'hat') {
      ctx.translate(cx, cssH * 0.65);
      ctx.scale(1.55, 1.55);
      if (item.style === 'none') {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -14, 9, 0, Math.PI * 2);
        ctx.moveTo(-6, -8);
        ctx.lineTo(6, -20);
        ctx.stroke();
      } else {
        ctx.translate(0, 32);
        this.drawHat(ctx, item.style, color);
      }
      ctx.restore();
      return;
    }

    if (item.slot === 'hair') {
      ctx.translate(cx, cssH * 0.64);
      ctx.scale(1.45, 1.45);
      ctx.translate(0, 51);
      ctx.fillStyle = '#fde2cf';
      ctx.strokeStyle = '#4a2e1b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -53, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawFrontHair(ctx, color, item.style, 'female');
      ctx.restore();
      return;
    }

    if (item.slot === 'apron') {
      ctx.translate(cx, cssH * 0.78);
      ctx.scale(1.45, 1.45);
      ctx.translate(0, 18);
      this.drawOutfitBody(ctx, color, item.style);
      ctx.restore();
      return;
    }

    ctx.translate(cx, cssH * 0.54);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
    ctx.beginPath();
    ctx.arc(-8, 3, 3, 0, Math.PI * 2);
    ctx.arc(8, 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private static drawOutfitBody(ctx: CanvasRenderingContext2D, color: string, style: string): void {
    const drawTorso = (): void => {
      ctx.beginPath();
      ctx.roundRect(-10.5, -42, 21, 24, 8);
    };
    ctx.fillStyle = color;
    drawTorso();
    ctx.fill();
    ctx.save();
    drawTorso();
    ctx.clip();
    const g = ctx.createLinearGradient(-11, -42, 11, -18);
    g.addColorStop(0, 'rgba(255, 252, 240, 0.26)');
    g.addColorStop(0.55, 'rgba(255, 252, 240, 0)');
    g.addColorStop(1, 'rgba(74, 46, 27, 0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(-12, -43, 24, 26);
    ctx.restore();
    ctx.strokeStyle = '#5a3b26';
    ctx.lineWidth = 1.35;
    drawTorso();
    ctx.stroke();

    if (style === 'bistro') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -39, 3, 19);
      ctx.fillRect(3, -39, 3, 19);
    } else if (style === 'barista') {
      ctx.fillStyle = '#f5ebe0';
      ctx.fillRect(-5, -42, 10, 5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-6, -37, 2.5, 16);
      ctx.fillRect(3.5, -37, 2.5, 16);
    } else if (style === 'royal') {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-10.5, -27, 21, 3.2);
    }

    ctx.fillStyle = style === 'royal' ? '#fef08a' : '#64748b';
    ctx.beginPath();
    ctx.arc(-3, -30, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -30, 1.3, 0, Math.PI * 2);
    ctx.arc(-3, -24, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -24, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = style === 'bistro' ? '#1d4ed8' : style === 'royal' ? '#dc2626' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -40);
    ctx.lineTo(6, -40);
    ctx.lineTo(0, -32);
    ctx.closePath();
    ctx.fill();
  }

  private static drawHeadAndFace(ctx: CanvasRenderingContext2D, skinColor: string, gender: ChefGender): void {
    const hy = -53;
    const drawFace = (): void => {
      ctx.beginPath();
      ctx.arc(0, hy, 12.2, 0, Math.PI * 2);
    };
    ctx.fillStyle = skinColor;
    drawFace();
    ctx.fill();
    ctx.save();
    drawFace();
    ctx.clip();
    const faceShade = ctx.createLinearGradient(-12, hy - 12, 12, hy + 12);
    faceShade.addColorStop(0, 'rgba(255, 252, 240, 0.24)');
    faceShade.addColorStop(0.55, 'rgba(255, 252, 240, 0)');
    faceShade.addColorStop(1, 'rgba(74, 46, 27, 0.14)');
    ctx.fillStyle = faceShade;
    ctx.fillRect(-13, hy - 13, 26, 26);
    ctx.restore();
    ctx.strokeStyle = '#5a3b26';
    ctx.lineWidth = 1.35;
    drawFace();
    ctx.stroke();

    ctx.fillStyle = gender === 'female' ? 'rgba(244, 114, 182, 0.42)' : 'rgba(244, 114, 182, 0.28)';
    ctx.beginPath();
    ctx.arc(-7, hy + 3.5, 2.6, 0, Math.PI * 2);
    ctx.arc(7, hy + 3.5, 2.6, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      const eyeX = side * 4;
      ctx.fillStyle = '#241914';
      ctx.beginPath();
      ctx.arc(eyeX, hy + 0.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX - 0.6, hy - 0.2, 0.75, 0, Math.PI * 2);
      ctx.fill();

      if (gender === 'female') {
        ctx.strokeStyle = '#241914';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(eyeX + side * 1.5, hy - 1);
        ctx.lineTo(eyeX + side * 3.5, hy - 2.2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#4a2e1b';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(eyeX - 2.2, hy - 3);
        ctx.lineTo(eyeX + 2.2, hy - 3);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, hy + 4, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private static drawFemaleBackHair(ctx: CanvasRenderingContext2D, hairColor: string, style: string): void {
    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.6;
    if (style === 'bun') {
      ctx.beginPath();
      ctx.arc(-11, -53, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-13.5, -56, 27, 20, 7);
      ctx.fill();
      ctx.stroke();
    }
  }

  private static drawFrontHair(
    ctx: CanvasRenderingContext2D,
    hairColor: string,
    style: string,
    gender: ChefGender,
  ): void {
    const hy = -53;
    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.4;

    if (style === 'spiky') {
      ctx.beginPath();
      ctx.moveTo(-11.5, hy - 2);
      ctx.lineTo(-7, hy - 12);
      ctx.lineTo(-2, hy - 6);
      ctx.lineTo(1, hy - 13);
      ctx.lineTo(5, hy - 6);
      ctx.lineTo(9, hy - 12);
      ctx.lineTo(11.5, hy - 2);
      ctx.arc(0, hy - 2, 11.5, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'curly' || style === 'wavy') {
      for (const [cx, cy, r] of [
        [-9, hy - 4, 4.5],
        [-4, hy - 7, 5],
        [4, hy - 7, 5],
        [9, hy - 4, 4.5],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    ctx.beginPath();
    ctx.arc(0, hy - 3, 12.2, Math.PI * 1.05, Math.PI * 1.95);
    if (gender === 'female') {
      ctx.quadraticCurveTo(3, hy - 1, -5, hy - 5);
    }
    ctx.closePath();
    ctx.fill();
  }

  public static drawHat(ctx: CanvasRenderingContext2D, style: string, color: string): void {
    if (style === 'none') return;

    ctx.strokeStyle = '#5a3b26';
    ctx.lineWidth = 1.35;
    ctx.fillStyle = color;

    if (style === 'beret') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-10, -43, 20, 4, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-11, -42);
      ctx.quadraticCurveTo(-15, -51, -2, -52);
      ctx.quadraticCurveTo(15, -52, 13, -44);
      ctx.quadraticCurveTo(11, -40, -11, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#4a2e1b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1, -51);
      ctx.lineTo(3, -55);
      ctx.stroke();
      return;
    }

    if (style === 'cap') {
      ctx.beginPath();
      ctx.arc(-1, -41, 11.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, -41);
      ctx.quadraticCurveTo(15, -43, 18, -38);
      ctx.quadraticCurveTo(9, -37, -1, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-1, -53, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'headband') {
      ctx.beginPath();
      ctx.arc(0, -36, 12.2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#4a2e1b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-7, -45, 4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(-4, -47, 4, 2.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'cat') {
      for (const side of [-1, 1]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(side * 4, -43);
        ctx.lineTo(side * 11, -55);
        ctx.lineTo(side * 12, -41);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.moveTo(side * 6, -43);
        ctx.lineTo(side * 10, -51);
        ctx.lineTo(side * 10.5, -42);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (style === 'laurel') {
      ctx.fillStyle = color;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.ellipse(side * (9 - i * 2), -42 - i * 4, 3.8, 2.2, side * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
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
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -46, 1.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.strokeStyle = '#5a3b26';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-6, -49, 6.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, -49, 6.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -53, 7.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(-9, -46, 18, 9);

    ctx.fillStyle = color === '#ffffff' ? '#fffaf0' : color;
    ctx.beginPath();
    ctx.arc(-6, -49, 6.8, 0, Math.PI * 2);
    ctx.arc(6, -49, 6.8, 0, Math.PI * 2);
    ctx.arc(0, -53, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-9, -46, 18, 9);

    // Subtle warm toque shadow fold along headband base
    ctx.fillStyle = 'rgba(139, 94, 60, 0.14)';
    ctx.fillRect(-9, -41, 18, 4);

    ctx.strokeStyle = '#d6c3ab';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-3.5, -45);
    ctx.lineTo(-3.5, -38.5);
    ctx.moveTo(3.5, -45);
    ctx.lineTo(3.5, -38.5);
    ctx.stroke();
    ctx.strokeStyle = '#5a3b26';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-9, -37);
    ctx.lineTo(9, -37);
    ctx.stroke();
  }
}
