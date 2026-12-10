import { IEventBus } from '../core/interfaces/IEventBus';
import { IRecipeMasteryService } from '../core/interfaces/IFeatureServices';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { ILocalizationService } from '../core/interfaces/IServices';

const STAR_TWO_BATCHES = 3;
const STAR_THREE_BATCHES = 7;

export class RecipeMasteryService implements IRecipeMasteryService {
  private readonly counts = new Map<string, number>();
  private readonly recipeRepo: IRecipeRepository;
  private readonly eventBus: IEventBus;
  private readonly i18n: ILocalizationService;

  constructor(recipeRepo: IRecipeRepository, eventBus: IEventBus, i18n: ILocalizationService) {
    this.recipeRepo = recipeRepo;
    this.eventBus = eventBus;
    this.i18n = i18n;
  }

  public getCookCount(recipeId: string): number {
    return this.counts.get(recipeId) ?? 0;
  }

  public getStars(recipeId: string): number {
    const count = this.getCookCount(recipeId);
    if (count >= STAR_THREE_BATCHES) return 3;
    if (count >= STAR_TWO_BATCHES) return 2;
    return 1;
  }

  public getNextStarTarget(recipeId: string): number | null {
    const count = this.getCookCount(recipeId);
    if (count < STAR_TWO_BATCHES) return STAR_TWO_BATCHES;
    if (count < STAR_THREE_BATCHES) return STAR_THREE_BATCHES;
    return null;
  }

  public getCookTimeMultiplier(recipeId: string): number {
    const stars = this.getStars(recipeId);
    if (stars === 3) return 0.75;
    if (stars === 2) return 0.85;
    return 1;
  }

  public getSellPriceMultiplier(recipeId: string): number {
    const stars = this.getStars(recipeId);
    if (stars === 3) return 1.4;
    if (stars === 2) return 1.2;
    return 1;
  }

  public recordBatchCooked(recipeId: string): void {
    const prevStars = this.getStars(recipeId);
    this.counts.set(recipeId, this.getCookCount(recipeId) + 1);
    const nextStars = this.getStars(recipeId);

    if (nextStars > prevStars) {
      const recipe = this.recipeRepo.getById(recipeId);
      const name = recipe ? this.i18n.t(recipe.nameKey) : recipeId;
      this.eventBus.emit('mastery:upgraded', { recipeId, stars: nextStars });
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.masteryUp', { recipe: name, stars: nextStars }),
        tone: 'success',
      });
    }
  }

  public serialize(): Record<string, number> {
    return Object.fromEntries(this.counts.entries());
  }

  public hydrate(data: Record<string, number>): void {
    this.counts.clear();
    for (const [id, value] of Object.entries(data)) {
      this.counts.set(id, value);
    }
  }
}
