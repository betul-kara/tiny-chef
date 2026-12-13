import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { AvatarItemDefinition, AvatarLoadout, ChefGender } from '../core/types/DomainModels';

/**
 * Shared 2D vector renderer for Tiny Chef (in-world, Welcome selection, Live Wardrobe preview)
 * AND zoomed explanatory Wardrobe item illustrations (so Beret, Cap, Bun, Bistro Apron, etc.
 * are immediately recognizable at a glance).
 */
export class ChefAvatarRenderer {
  public static drawChef(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    loadout: AvatarLoadout,
    repo: IAvatarRepository,
    showShadow = true,
  ): void {
    const skin = repo.getById(loadout.skinId)?.color ?? '#fbd8be';
    const hair = repo.getById(loadout.hairId);
    const hat = repo.getById(loadout.hatId);
    const apron = repo.getById(loadout.apronId);
    const effectiveHairColor = loadout.hairColor ?? hair?.color ?? '#5c3317';
    const effectiveHatColor = loadout.hatColor ?? hat?.color ?? '#ffffff';
    const effectiveApronColor = loadout.apronColor ?? apron?.color ?? '#ffffff';

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (showShadow) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back hair / feminine locks behind face
    if (loadout.gender === 'female') {
      this.drawFemaleBackHair(ctx, effectiveHairColor, hair?.style ?? 'classic');
    }

    this.drawOutfitBody(ctx, effectiveApronColor, apron?.style ?? 'classic');
    this.drawHeadAndFace(ctx, skin, loadout.gender);
    this.drawFrontHair(ctx, effectiveHairColor, hair?.style ?? 'classic', loadout.gender);
    this.drawHat(ctx, hat?.style ?? 'toque', effectiveHatColor);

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
      ctx.translate(cx, cssH * 0.62);
      ctx.scale(1.45, 1.45);
      ctx.translate(0, 31);
      ctx.fillStyle = '#fde2cf';
      ctx.strokeStyle = '#3a2a22';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -33, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawFrontHair(ctx, color, item.style, 'female');
      ctx.restore();
      return;
    }

    if (item.slot === 'apron') {
      ctx.translate(cx, cssH * 0.78);
      ctx.scale(1.55, 1.55);
      this.drawOutfitBody(ctx, color, item.style);
      ctx.restore();
      return;
    }

    // Skin tone swatch portrait
    ctx.translate(cx, cssH * 0.54);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#3a2a22';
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
    ctx.fillStyle = color;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10, -24, 20, 22, 8);
    ctx.fill();
    ctx.stroke();

    if (style === 'bistro') {
      // Crisp French vertical stripes + white apron pocket
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -21, 3, 17);
      ctx.fillRect(3, -21, 3, 17);
    } else if (style === 'barista') {
      // Cream shirt collar + tan leather apron straps
      ctx.fillStyle = '#f5ebe0';
      ctx.fillRect(-5, -24, 10, 5);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-6, -19, 2.5, 15);
      ctx.fillRect(3.5, -19, 2.5, 15);
    } else if (style === 'royal') {
      // Gold epaulettes & ornate belt sash
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-10, -10, 20, 3);
    }

    // Chef double-breasted buttons
    ctx.fillStyle = style === 'royal' ? '#fef08a' : '#64748b';
    ctx.beginPath();
    ctx.arc(-3, -12, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -12, 1.3, 0, Math.PI * 2);
    ctx.arc(-3, -7, 1.3, 0, Math.PI * 2);
    ctx.arc(3, -7, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Neckerchief (scarlet for classic/barista, gold for royal)
    ctx.fillStyle = style === 'bistro' ? '#1d4ed8' : style === 'royal' ? '#dc2626' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.lineTo(6, -22);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
  }

  private static drawHeadAndFace(ctx: CanvasRenderingContext2D, skinColor: string, gender: ChefGender): void {
    ctx.fillStyle = skinColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -33, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheeks
    ctx.fillStyle = gender === 'female' ? 'rgba(244, 114, 182, 0.42)' : 'rgba(244, 114, 182, 0.28)';
    ctx.beginPath();
    ctx.arc(-7, -29.5, 2.6, 0, Math.PI * 2);
    ctx.arc(7, -29.5, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Glossy eyes
    for (const side of [-1, 1]) {
      const eyeX = side * 4;
      ctx.fillStyle = '#241914';
      ctx.beginPath();
      ctx.arc(eyeX, -32.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX - 0.6, -33.2, 0.75, 0, Math.PI * 2);
      ctx.fill();

      if (gender === 'female') {
        // Subtle sweet eyelashes on outer corner
        ctx.strokeStyle = '#241914';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(eyeX + side * 1.5, -34);
        ctx.lineTo(eyeX + side * 3.5, -35.2);
        ctx.stroke();
      } else {
        // Neat brow
        ctx.strokeStyle = '#3a2a22';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(eyeX - 2.2, -36);
        ctx.lineTo(eyeX + 2.2, -36);
        ctx.stroke();
      }
    }

    // Warm friendly smile
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -29, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  private static drawFemaleBackHair(ctx: CanvasRenderingContext2D, hairColor: string, style: string): void {
    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.6;
    if (style === 'bun') {
      // Cute side hair & back high bun
      ctx.beginPath();
      ctx.arc(-11, -33, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-13, -36, 26, 17, 7);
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
    ctx.fillStyle = hairColor;
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.4;

    if (style === 'spiky') {
      ctx.beginPath();
      ctx.moveTo(-11.5, -35);
      ctx.lineTo(-7, -45);
      ctx.lineTo(-2, -39);
      ctx.lineTo(1, -46);
      ctx.lineTo(5, -39);
      ctx.lineTo(9, -45);
      ctx.lineTo(11.5, -35);
      ctx.arc(0, -35, 11.5, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (style === 'curly' || style === 'wavy') {
      for (const [cx, cy, r] of [
        [-9, -37, 4.5],
        [-4, -40, 5],
        [4, -40, 5],
        [9, -37, 4.5],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Classic smooth bangs (side-swept for female)
    ctx.beginPath();
    ctx.arc(0, -36, 12, Math.PI * 1.05, Math.PI * 1.95);
    if (gender === 'female') {
      ctx.quadraticCurveTo(3, -34, -5, -38);
    }
    ctx.closePath();
    ctx.fill();
  }

  public static drawHat(ctx: CanvasRenderingContext2D, style: string, color: string): void {
    if (style === 'none') return;

    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.6;
    ctx.fillStyle = color;

    if (style === 'beret') {
      // Fitted dark band + slanted asymmetric French wool crown + signature top stem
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

      // Beret top stem
      ctx.strokeStyle = '#3a2a22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1, -51);
      ctx.lineTo(3, -55);
      ctx.stroke();
      return;
    }

    if (style === 'cap') {
      // Baseball / Bistro cap with dome, panel stitch & curved visor brim
      ctx.beginPath();
      ctx.arc(-1, -41, 11.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Contrasting front visor
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, -41);
      ctx.quadraticCurveTo(15, -43, 18, -38);
      ctx.quadraticCurveTo(9, -37, -1, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top button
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
      ctx.strokeStyle = '#3a2a22';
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

    // Classic Chef Toque with clean outer silhouette (fill interiors cleanly after outer stroke)
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 3.2;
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

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-6, -49, 6.8, 0, Math.PI * 2);
    ctx.arc(6, -49, 6.8, 0, Math.PI * 2);
    ctx.arc(0, -53, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-9, -46, 18, 9);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-3.5, -45);
    ctx.lineTo(-3.5, -38.5);
    ctx.moveTo(3.5, -45);
    ctx.lineTo(3.5, -38.5);
    ctx.stroke();
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9, -37);
    ctx.lineTo(9, -37);
    ctx.stroke();
  }
}
