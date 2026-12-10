import { GridPoint } from '../core/types/GridPoint';
import { FurnitureRepository } from '../data/FurnitureRepository';
import { MissionRepository } from '../data/MissionRepository';
import { RecipeRepository } from '../data/RecipeRepository';
import { AStarPathfinder } from '../engine/AStarPathfinder';
import { EventBus } from '../engine/EventBus';
import { GameLoop } from '../engine/GameLoop';
import { GridMap } from '../engine/GridMap';
import { InputController } from '../engine/InputController';
import { IsometricProjector } from '../engine/IsometricProjector';
import enLocale from '../locales/en.json';
import trLocale from '../locales/tr.json';
import { CafeSceneRenderer } from '../rendering/CafeSceneRenderer';
import { CharacterRenderer } from '../rendering/CharacterRenderer';
import { FurnitureRenderer } from '../rendering/FurnitureRenderer';
import { IsoTileRenderer } from '../rendering/IsoTileRenderer';
import { ParticleSystem } from '../rendering/ParticleSystem';
import { BuildService } from '../services/BuildService';
import { CookingService } from '../services/CookingService';
import { CustomerService } from '../services/CustomerService';
import { EconomyService } from '../services/EconomyService';
import { GameStateCoordinator } from '../services/GameStateCoordinator';
import { LocalSaveService } from '../services/LocalSaveService';
import { LocalizationService } from '../services/LocalizationService';
import { MissionService } from '../services/MissionService';
import { StaffService } from '../services/StaffService';
import { WebAudioService } from '../services/WebAudioService';
import { BuildBarPresenter } from '../ui/BuildBarPresenter';
import { HudPresenter } from '../ui/HudPresenter';
import { RecipeModalPresenter } from '../ui/RecipeModalPresenter';
import { ToastPresenter } from '../ui/ToastPresenter';

const INITIAL_GRID_SIZE = 6;
const ENTRANCE_TILE = new GridPoint(2, 5);

/**
 * Composition Root (Dependency Injection Container).
 * The single place where concrete implementations are wired to abstractions.
 */
export class GameBootstrap {
  public static start(canvas: HTMLCanvasElement): GameLoop {
    // 1. Core infrastructure & repositories
    const eventBus = new EventBus();
    const audio = new WebAudioService();
    const saveService = new LocalSaveService();
    const i18n = new LocalizationService({ en: enLocale, tr: trLocale }, eventBus, 'en');

    const recipeRepo = new RecipeRepository();
    const furnitureRepo = new FurnitureRepository();
    const missionRepo = new MissionRepository();

    // 2. Spatial grid & pathfinding
    const gridMap = new GridMap(INITIAL_GRID_SIZE, INITIAL_GRID_SIZE, ENTRANCE_TILE, furnitureRepo);
    const pathfinder = new AStarPathfinder(gridMap);
    const projector = new IsometricProjector(96, 48);

    // 3. Domain services (constructor-injected interfaces)
    const economy = new EconomyService(eventBus);
    const missions = new MissionService(missionRepo, economy, eventBus, audio, i18n);
    const cooking = new CookingService(gridMap, recipeRepo, economy, eventBus, audio, i18n);
    const customers = new CustomerService(
      gridMap,
      pathfinder,
      cooking,
      recipeRepo,
      economy,
      eventBus,
      audio,
      i18n,
    );
    const staff = new StaffService(
      gridMap,
      pathfinder,
      cooking,
      customers,
      economy,
      eventBus,
      audio,
      i18n,
    );
    const buildService = new BuildService(
      gridMap,
      pathfinder,
      furnitureRepo,
      economy,
      cooking,
      customers,
      eventBus,
      audio,
      i18n,
    );

    // 4. Persistence & starter world seeding
    const stateCoordinator = new GameStateCoordinator(
      gridMap,
      economy,
      missions,
      cooking,
      customers,
      staff,
      saveService,
      eventBus,
    );
    stateCoordinator.initializeWorld();

    // 5. Rendering pipeline
    const particles = new ParticleSystem(projector, eventBus);
    const tileRenderer = new IsoTileRenderer(gridMap, projector, buildService);
    const furnitureRenderer = new FurnitureRenderer(projector, cooking, customers, recipeRepo);
    const characterRenderer = new CharacterRenderer(projector, recipeRepo);
    const sceneRenderer = new CafeSceneRenderer(
      canvas,
      gridMap,
      projector,
      furnitureRepo,
      buildService,
      customers,
      staff,
      tileRenderer,
      furnitureRenderer,
      characterRenderer,
      particles,
    );

    // 6. Input & UI Presenters
    const input = new InputController(
      canvas,
      projector,
      gridMap,
      buildService,
      cooking,
      customers,
      sceneRenderer,
    );
    input.attach();

    const hud = new HudPresenter(
      economy,
      missions,
      staff,
      cooking,
      customers,
      buildService,
      audio,
      i18n,
      eventBus,
      () => stateCoordinator.resetProgress(),
    );
    hud.init();

    const recipeModal = new RecipeModalPresenter(recipeRepo, cooking, economy, i18n, eventBus);
    recipeModal.init();

    const buildBar = new BuildBarPresenter(buildService, furnitureRepo, economy, i18n, eventBus);
    buildBar.init();

    const toasts = new ToastPresenter(eventBus);
    toasts.init();

    // 7. Start simulation loop
    const loop = new GameLoop([cooking, customers, staff, particles, hud], () => sceneRenderer.render());
    loop.start();
    return loop;
  }
}
