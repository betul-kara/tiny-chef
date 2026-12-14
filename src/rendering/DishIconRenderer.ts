import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';

/**
 * Renders hand-painted 2.5D isometric dish sprites (matching ref_style.png) across
 * plates, counters, order bubbles, stove rings, trays, and Menu/Recipe cards,
 * with graceful procedural vector fallback before assets finish preloading.
 */
export class DishIconRenderer {
  private static spriteLoader: ISpriteLoader | null = null;

  public static setSpriteLoader(loader: ISpriteLoader): void {
    this.spriteLoader = loader;
  }

  public static drawDish(
    ctx: CanvasRenderingContext2D,
    recipeId: string,
    x: number,
    y: number,
    scale = 1,
    includePlate = true,
  ): void {
    const sprite = this.spriteLoader?.getDishSprite(recipeId);
    if (sprite) {
      const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
      const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
      if (sw > 0 && sh > 0) {
        const targetMax = includePlate ? 31 : 25;
        const fit = targetMax / Math.max(sw, sh);
        const dw = sw * fit;
        const dh = sh * fit;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = 'rgba(58, 36, 18, 0.16)';
        ctx.beginPath();
        ctx.ellipse(0, 6.2, dw * 0.36, dw * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(sprite, -dw * 0.5, -dh * 0.54 + 1, dw, dh);
        ctx.restore();
        return;
      }
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (recipeId) {
      case 'espresso':
        this.drawEspresso(ctx, includePlate);
        break;
      case 'croissant':
        this.drawCroissant(ctx, includePlate);
        break;
      case 'burger':
        this.drawBurger(ctx, includePlate);
        break;
      case 'cupcake':
        this.drawCupcake(ctx);
        break;
      case 'pasta':
        this.drawPasta(ctx, includePlate);
        break;
      case 'pizza':
        this.drawPizza(ctx);
        break;
      case 'matcha':
        this.drawMatcha(ctx);
        break;
      case 'sushi':
        this.drawSushi(ctx, includePlate);
        break;
      case 'souffle':
        this.drawSouffle(ctx);
        break;
      case 'steak':
        this.drawSteak(ctx, includePlate);
        break;
      default:
        this.drawEspresso(ctx, includePlate);
    }

    ctx.restore();
  }

  private static drawPlateBase(ctx: CanvasRenderingContext2D, yOffset = 5.5): void {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, yOffset, 13.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, yOffset, 9.5, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  private static drawEspresso(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx);
    // Cup handle
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(8, 0, 3.6, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Porcelain mug
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-8, -6, 16, 12, [2, 2, 6, 6]);
    ctx.fill();
    ctx.stroke();
    // Espresso crema
    ctx.fillStyle = '#6f4222';
    ctx.beginPath();
    ctx.ellipse(0, -5.5, 6.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a066';
    ctx.beginPath();
    ctx.ellipse(-1.2, -5.5, 2.6, 1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Delicate rising steam wisps
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -9.5);
    ctx.quadraticCurveTo(-4, -12, -1.5, -14.5);
    ctx.moveTo(2.5, -9);
    ctx.quadraticCurveTo(4.5, -11.5, 2, -14);
    ctx.stroke();
  }

  private static drawCroissant(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx, 6.5);
    // Unmistakable curved crescent moon croissant silhouette
    ctx.fillStyle = '#e08d2e';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-11.5, 3.5);
    ctx.quadraticCurveTo(-9.5, -7.5, 0, -8.5);
    ctx.quadraticCurveTo(9.5, -7.5, 11.5, 3.5);
    ctx.quadraticCurveTo(6.5, 0.5, 0, 1.5);
    ctx.quadraticCurveTo(-6.5, 0.5, -11.5, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Puffy golden middle & overlapping pastry folds
    ctx.fillStyle = '#f6b856';
    ctx.beginPath();
    ctx.ellipse(0, -3.5, 4.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.5, -5);
    ctx.quadraticCurveTo(-4.5, -1, -6.5, 1.8);
    ctx.moveTo(5.5, -5);
    ctx.quadraticCurveTo(4.5, -1, 6.5, 1.8);
    ctx.stroke();

    // Warm butter sheen highlight
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(-1, -5.5, 2.2, 0.9, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawBurger(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx);
    ctx.fillStyle = '#e69d45';
    ctx.strokeStyle = '#6b3e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-9.5, 1, 19, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    // Seared patty & melted cheese triangle
    ctx.fillStyle = '#6f321c';
    ctx.fillRect(-10, -2.5, 20, 3.8);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-9, -2.5);
    ctx.lineTo(9, -2.5);
    ctx.lineTo(3, 1.5);
    ctx.lineTo(-4, -0.5);
    ctx.closePath();
    ctx.fill();
    // Tomato + wavy lettuce
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-8, -4.5, 16, 2);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-10, -6, 20, 2.2);
    // Tall sesame bun dome
    ctx.fillStyle = '#f4a949';
    ctx.beginPath();
    ctx.arc(0, -5.5, 9.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    for (const [sx, sy] of [
      [-4.5, -9],
      [0, -10.5],
      [4.5, -8.5],
    ]) {
      ctx.fillRect(sx, sy, 2, 1.2);
    }
  }

  private static drawCupcake(ctx: CanvasRenderingContext2D): void {
    // Fluted paper liner
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7.5, 0);
    ctx.lineTo(7.5, 0);
    ctx.lineTo(5.5, 8.5);
    ctx.lineTo(-5.5, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pleat lines
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, 0.5);
    ctx.lineTo(-2, 8);
    ctx.moveTo(3, 0.5);
    ctx.lineTo(2, 8);
    ctx.stroke();
    // Strawberry icing swirls
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -1.5, 8.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -6.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sprinkles + cherry
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-4, -5, 2.2, 1);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2.5, -4, 2.2, 1);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPasta(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx);
    ctx.fillStyle = '#fcd34d';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 5.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spaghetti swirl strands
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0.3, 2.8);
    ctx.stroke();
    // Rich marinara + 2 meatballs + basil
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -1.5, 6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(-2.5, -2, 2.2, 0, Math.PI * 2);
    ctx.arc(2.5, -1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, -4, 2.8, 1.3, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPizza(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9.5, -7);
    ctx.lineTo(9.5, -7);
    ctx.lineTo(0, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(-10, -9.5, 20, 3.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    for (const [px, py] of [
      [-3.5, -2.5],
      [3.5, -3],
      [0, 2.5],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-1, -4, 2, 1.5);
  }

  private static drawMatcha(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6.5, -7);
    ctx.lineTo(6.5, -7);
    ctx.lineTo(5, 8.5);
    ctx.lineTo(-5, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Milk swirl layer & ice cubes
    ctx.fillStyle = '#f0fdf4';
    ctx.fillRect(-6, -7.5, 12, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(-3.5, -3, 3, 3);
    ctx.fillRect(1, -1, 3, 3);
    // Angled straw
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(5.5, -13.5);
    ctx.stroke();
  }

  private static drawSushi(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx);
    // Two distinct salmon nigiri pieces side by side
    for (const offsetX of [-4.6, 4.6]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(offsetX - 4, -1.5, 8, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.roundRect(offsetX - 4.5, -4.8, 9, 4, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(offsetX - 1.2, -4.8, 2.4, 8);
    }
    // Tiny green wasabi dot
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(0, 5.2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawSouffle(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-8, -1, 16, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-4, 7.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 7.5);
    ctx.moveTo(4, 0);
    ctx.lineTo(4, 7.5);
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -2, 7.8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(-2, -6.5, 1.2, 0, Math.PI * 2);
    ctx.arc(1.5, -7.2, 1.4, 0, Math.PI * 2);
    ctx.arc(0, -5, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawSteak(ctx: CanvasRenderingContext2D, includePlate: boolean): void {
    if (includePlate) this.drawPlateBase(ctx);
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 10.5, 6.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sear grill marks + melting herb butter pat
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5.5, -3);
    ctx.lineTo(-2.5, 2.5);
    ctx.moveTo(2, -4);
    ctx.lineTo(5, 1.5);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2, -3.5, 4.2, 3);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(5.5, -3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
