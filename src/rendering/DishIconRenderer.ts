/**
 * Renders crisp hand-crafted 2D cartoon vector dishes (no raw OS emojis)
 * for plates, counters, order bubbles, stove rings, and Chef carrying trays.
 */
export class DishIconRenderer {
  public static drawDish(
    ctx: CanvasRenderingContext2D,
    recipeId: string,
    x: number,
    y: number,
    scale = 1,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (recipeId) {
      case 'espresso':
        this.drawEspresso(ctx);
        break;
      case 'croissant':
        this.drawCroissant(ctx);
        break;
      case 'burger':
        this.drawBurger(ctx);
        break;
      case 'cupcake':
        this.drawCupcake(ctx);
        break;
      case 'pasta':
        this.drawPasta(ctx);
        break;
      case 'pizza':
        this.drawPizza(ctx);
        break;
      case 'matcha':
        this.drawMatcha(ctx);
        break;
      case 'sushi':
        this.drawSushi(ctx);
        break;
      case 'souffle':
        this.drawSouffle(ctx);
        break;
      case 'steak':
        this.drawSteak(ctx);
        break;
      default:
        this.drawEspresso(ctx);
    }

    ctx.restore();
  }

  private static drawPlateBase(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 5, 13, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private static drawEspresso(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    // Cup handle
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(8, -1, 3.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // Ceramic mug
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-8, -7, 16, 12, [2, 2, 6, 6]);
    ctx.fill();
    ctx.stroke();
    // Crema top
    ctx.fillStyle = '#6f4222';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 6.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a066';
    ctx.beginPath();
    ctx.ellipse(-1.5, -6.5, 2.5, 1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawCroissant(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    ctx.fillStyle = '#e09132';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 5.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Golden center puff + butter shine
    ctx.fillStyle = '#f6b85c';
    ctx.beginPath();
    ctx.ellipse(0, -1, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private static drawBurger(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    // Bottom bun
    ctx.fillStyle = '#e69d45';
    ctx.strokeStyle = '#6b3e1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-9, 1, 18, 4.5, 2);
    ctx.fill();
    ctx.stroke();
    // Patty & melted cheese
    ctx.fillStyle = '#6f321c';
    ctx.fillRect(-9.5, -2.5, 19, 3.8);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-9, -2.5);
    ctx.lineTo(9, -2.5);
    ctx.lineTo(3, 1);
    ctx.lineTo(-4, -0.5);
    ctx.closePath();
    ctx.fill();
    // Lettuce wave
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-9.5, -4.5, 19, 2.2);
    // Top sesame bun
    ctx.fillStyle = '#f4a949';
    ctx.beginPath();
    ctx.arc(0, -4, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    for (const [sx, sy] of [[-4, -7], [0, -8.5], [4, -6.5]]) {
      ctx.fillRect(sx, sy, 1.8, 1.1);
    }
  }

  private static drawCupcake(ctx: CanvasRenderingContext2D): void {
    // Wrapper cup
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Strawberry frosting swirl
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#9d174d';
    ctx.beginPath();
    ctx.arc(0, -2, 8.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -6.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cherry on top
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -11.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPasta(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    ctx.fillStyle = '#fcd34d';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Marinara sauce + basil leaf
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -1, 5.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(1, -2.5, 2.8, 1.4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPizza(ctx: CanvasRenderingContext2D): void {
    // Crust + melted cheese slice
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -7);
    ctx.lineTo(9, -7);
    ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crust edge
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(-9.5, -9, 19, 3.5, 2);
    ctx.fill();
    ctx.stroke();
    // Pepperoni dots
    ctx.fillStyle = '#dc2626';
    for (const [px, py] of [[-3, -2], [3, -2.5], [0, 2.5]]) {
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private static drawMatcha(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#84cc16';
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6.5, -7);
    ctx.lineTo(6.5, -7);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Creamy milk foam cap + straw
    ctx.fillStyle = '#f0fdf4';
    ctx.fillRect(-6, -8, 12, 3);
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(5, -13);
    ctx.stroke();
  }

  private static drawSushi(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    // Rice block
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-8, -2, 16, 6.5, 3);
    ctx.fill();
    ctx.stroke();
    // Salmon nigiri slice
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.roundRect(-9, -6, 18, 5, 3);
    ctx.fill();
    ctx.stroke();
    // Nori band
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2, -6, 4, 10);
  }

  private static drawSouffle(ctx: CanvasRenderingContext2D): void {
    // Ramekin bowl
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-8, -1, 16, 9, 2);
    ctx.fill();
    ctx.stroke();
    // Puffed chocolate dome + powdered sugar dust
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -2, 7.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(0, -7, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawSteak(ctx: CanvasRenderingContext2D): void {
    this.drawPlateBase(ctx);
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 6, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Grill marks + herb butter pat
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5, -3);
    ctx.lineTo(-2, 2);
    ctx.moveTo(2, -4);
    ctx.lineTo(5, 1);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2, -3.5, 4, 3);
  }
}
