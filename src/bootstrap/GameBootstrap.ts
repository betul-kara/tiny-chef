import { GridPoint } from '../core/types/GridPoint';
import { AchievementRepository } from '../data/AchievementRepository';
import { AvatarRepository } from '../data/AvatarRepository';
import { BranchRepository } from '../data/BranchRepository';
import { ExpansionRepository } from '../data/ExpansionRepository';
import { FurnitureRepository } from '../data/FurnitureRepository';
import { MissionRepository } from '../data/MissionRepository';
import { RecipeRepository } from '../data/RecipeRepository';
import { ThemeRepository } from '../data/ThemeRepository';
import { WallDecorRepository } from '../data/WallDecorRepository';
import { AStarPathfinder } from '../engine/AStarPathfinder';
import { DEV_SCENE_EDITOR_ENABLED } from '../dev/DevFlags';
import { ExteriorEditorInputHandler } from '../dev/ExteriorEditorInputHandler';
import { ExteriorEditorOverlayRenderer } from '../dev/ExteriorEditorOverlayRenderer';
import { ExteriorSceneEditorPresenter } from '../dev/ExteriorSceneEditorPresenter';
import { ExteriorSceneEditorService } from '../dev/ExteriorSceneEditorService';
import { EventBus } from '../engine/EventBus';
import { GameLoop } from '../engine/GameLoop';
import { GridMap } from '../engine/GridMap';
import { InputController } from '../engine/InputController';
import { IsometricProjector } from '../engine/IsometricProjector';
import enLocale from '../locales/en.json';
import trLocale from '../locales/tr.json';
import { CafeSceneRenderer } from '../rendering/CafeSceneRenderer';
import { CameraController } from '../rendering/CameraController';
import { CharacterRenderer } from '../rendering/CharacterRenderer';
import { CharacterRigRenderer } from '../rendering/CharacterRigRenderer';
import { ChefAvatarRenderer } from '../rendering/ChefAvatarRenderer';
import { DishIconRenderer } from '../rendering/DishIconRenderer';
import { ExteriorRenderer } from '../rendering/ExteriorRenderer';
import { FurnitureRenderer } from '../rendering/FurnitureRenderer';
import { IsometricHitTester } from '../rendering/IsometricHitTester';
import { IsoTileRenderer } from '../rendering/IsoTileRenderer';
import { ParticleSystem } from '../rendering/ParticleSystem';
import { SpriteAssetLoader } from '../rendering/SpriteAssetLoader';
import { AchievementService } from '../services/AchievementService';
import { AvatarService } from '../services/AvatarService';
import { BoosterService } from '../services/BoosterService';
import { BranchService } from '../services/BranchService';
import { BuildService } from '../services/BuildService';
import { CafeMusicService } from '../services/CafeMusicService';
import { CafeReputationService } from '../services/CafeReputationService';
import { CafeStatusService } from '../services/CafeStatusService';
import { ChefActorService } from '../services/ChefActorService';
import { CookingService } from '../services/CookingService';
import { CrazyGamesPlatformService } from '../services/CrazyGamesPlatformService';
import { CustomerService } from '../services/CustomerService';
import { EconomyService } from '../services/EconomyService';
import { ExpansionService } from '../services/ExpansionService';
import { FeatureUnlockService } from '../services/FeatureUnlockService';
import { GameStateCoordinator } from '../services/GameStateCoordinator';
import { LocalSaveService } from '../services/LocalSaveService';
import { LocalizationService } from '../services/LocalizationService';
import { MissionService } from '../services/MissionService';
import { RecipeMasteryService } from '../services/RecipeMasteryService';
import { RetentionService } from '../services/RetentionService';
import { RushHourService } from '../services/RushHourService';
import { StaffService } from '../services/StaffService';
import { ThemeService } from '../services/ThemeService';
import { TipCoachService } from '../services/TipCoachService';
import { WallDecorService } from '../services/WallDecorService';
import { WebAudioService } from '../services/WebAudioService';
import { AchievementsModalPresenter } from '../ui/AchievementsModalPresenter';
import { AvatarModalPresenter } from '../ui/AvatarModalPresenter';
import { BuildBarPresenter } from '../ui/BuildBarPresenter';
import { CafeNameModalPresenter } from '../ui/CafeNameModalPresenter';
import { CounterModalPresenter } from '../ui/CounterModalPresenter';
import { DialogHelpers } from '../ui/DialogHelpers';
import { GuideModalPresenter } from '../ui/GuideModalPresenter';
import { HudPresenter } from '../ui/HudPresenter';
import { LevelUpModalPresenter } from '../ui/LevelUpModalPresenter';
import { MenuModalPresenter } from '../ui/MenuModalPresenter';
import { RecipeModalPresenter } from '../ui/RecipeModalPresenter';
import { RetentionModalPresenter } from '../ui/RetentionModalPresenter';
import { SettingsModalPresenter } from '../ui/SettingsModalPresenter';
import { StaffModalPresenter } from '../ui/StaffModalPresenter';
import { TipCoachPresenter } from '../ui/TipCoachPresenter';
import { ToastPresenter } from '../ui/ToastPresenter';
import { WelcomeModalPresenter } from '../ui/WelcomeModalPresenter';

const INITIAL_GRID_SIZE = 6;
const ENTRANCE_TILE = new GridPoint(0, 3);

/**
 * Composition Root (Dependency Injection Container).
 * The single place where concrete implementations are wired to abstractions.
 */
export class GameBootstrap {
  public static start(canvas: HTMLCanvasElement): GameLoop {
    // 1. Core infrastructure & platform adapter (CrazyGames SDK v3 + local fallback)
    const eventBus = new EventBus();
    const audio = new WebAudioService();
    const music = new CafeMusicService();
    const platform = new CrazyGamesPlatformService(audio, music);
    let platformReady = false;
    let sdkGameplayActive = false;
    let syncPlatformGameplayState = (): void => {};
    void platform.init().then(() => {
      platformReady = true;
      syncPlatformGameplayState();
    });

    const saveService = new LocalSaveService(platform);
    const i18n = new LocalizationService(
      { en: enLocale, tr: trLocale },
      eventBus,
      LocalizationService.readSavedLocale('en'),
    );

    // 2. Data-driven repositories
    const recipeRepo = new RecipeRepository();
    const furnitureRepo = new FurnitureRepository();
    const missionRepo = new MissionRepository();
    const achievementRepo = new AchievementRepository();
    const avatarRepo = new AvatarRepository();
    const expansionRepo = new ExpansionRepository();
    const themeRepo = new ThemeRepository();
    const wallDecorRepo = new WallDecorRepository();
    const branchRepo = new BranchRepository();

    // 3. Spatial grid & pathfinding
    const gridMap = new GridMap(INITIAL_GRID_SIZE, INITIAL_GRID_SIZE, ENTRANCE_TILE, furnitureRepo);
    const pathfinder = new AStarPathfinder(gridMap);
    const projector = new IsometricProjector(96, 48);

    // 4. Domain services (constructor-injected interfaces)
    const economy = new EconomyService(eventBus);
    const cafeStatus = new CafeStatusService(eventBus, audio, i18n);
    const featureUnlocks = new FeatureUnlockService(economy, cafeStatus, eventBus, audio, i18n);
    const mastery = new RecipeMasteryService(recipeRepo, eventBus, i18n);
    const rushHour = new RushHourService(featureUnlocks, eventBus, audio, i18n, platform);
    const boosters = new BoosterService(platform, eventBus, audio, i18n);
    const avatar = new AvatarService(avatarRepo, economy, eventBus, audio, i18n);
    const theme = new ThemeService(themeRepo, economy, eventBus, audio, i18n);
    const wallDecor = new WallDecorService(wallDecorRepo, economy, eventBus, audio, i18n);
    const expansion = new ExpansionService(
      gridMap,
      expansionRepo,
      economy,
      eventBus,
      audio,
      i18n,
      platform,
    );

    const cooking = new CookingService(
      gridMap,
      recipeRepo,
      economy,
      mastery,
      boosters,
      eventBus,
      audio,
      i18n,
    );
    const reputation = new CafeReputationService(gridMap, furnitureRepo, cooking, wallDecor, eventBus);
    const missions = new MissionService(missionRepo, economy, cooking, reputation, expansion, eventBus, audio, i18n);
    const customers = new CustomerService(
      gridMap,
      pathfinder,
      cooking,
      recipeRepo,
      economy,
      mastery,
      rushHour,
      boosters,
      cafeStatus,
      reputation,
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
      boosters,
      recipeRepo,
      branchRepo,
      eventBus,
      audio,
      i18n,
    );
    const chefActor = new ChefActorService(
      gridMap,
      pathfinder,
      cooking,
      customers,
      staff,
      recipeRepo,
      economy,
      audio,
      i18n,
      eventBus,
    );
    const retention = new RetentionService(economy, staff, platform, eventBus, audio, i18n);
    const achievements = new AchievementService(
      achievementRepo,
      economy,
      cooking,
      eventBus,
      audio,
      i18n,
      platform,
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
    const tipCoach = new TipCoachService(eventBus);
    const branchService = new BranchService(
      branchRepo,
      gridMap,
      economy,
      cooking,
      customers,
      staff,
      chefActor,
      expansion,
      theme,
      wallDecor,
      cafeStatus,
      reputation,
      buildService,
      eventBus,
      audio,
      i18n,
    );

    // 5. Persistence & starter world seeding
    const stateCoordinator = new GameStateCoordinator(
      gridMap,
      economy,
      missions,
      cooking,
      customers,
      staff,
      mastery,
      expansion,
      avatar,
      theme,
      wallDecor,
      cafeStatus,
      reputation,
      featureUnlocks,
      retention,
      buildService,
      achievements,
      tipCoach,
      branchService,
      saveService,
      eventBus,
    );
    stateCoordinator.initializeWorld();

    // 6. Rendering pipeline (bright daylight + camera zoom/pan + 3D hit-testing)
    const camera = new CameraController();
    const sceneEditor = DEV_SCENE_EDITOR_ENABLED
      ? new ExteriorSceneEditorService(gridMap, buildService, camera)
      : undefined;
    const devOverlay = sceneEditor
      ? new ExteriorEditorOverlayRenderer(gridMap, projector, sceneEditor)
      : undefined;
    const devInput = sceneEditor
      ? new ExteriorEditorInputHandler(canvas, projector, sceneEditor)
      : undefined;

    const hitTester = new IsometricHitTester(gridMap, projector, furnitureRepo, cooking, customers);
    const particles = new ParticleSystem(projector, eventBus);
    const spriteLoader = new SpriteAssetLoader(eventBus);
    DishIconRenderer.setSpriteLoader(spriteLoader);
    CharacterRigRenderer.setSpriteLoader(spriteLoader);
    ChefAvatarRenderer.setSpriteLoader(spriteLoader);
    const exteriorRenderer = new ExteriorRenderer(gridMap, projector, branchService, spriteLoader, sceneEditor);
    const tileRenderer = new IsoTileRenderer(
      gridMap,
      projector,
      buildService,
      rushHour,
      theme,
      wallDecor,
      cafeStatus,
      spriteLoader,
      i18n,
    );
    const furnitureRenderer = new FurnitureRenderer(
      projector,
      gridMap,
      furnitureRepo,
      cooking,
      customers,
      spriteLoader,
      i18n,
      eventBus,
    );
    const characterRenderer = new CharacterRenderer(projector, avatar, avatarRepo, cooking, rushHour, chefActor, spriteLoader);
    const sceneRenderer = new CafeSceneRenderer(
      canvas,
      gridMap,
      projector,
      furnitureRepo,
      buildService,
      cooking,
      customers,
      staff,
      chefActor,
      cafeStatus,
      expansion,
      featureUnlocks,
      camera,
      i18n,
      exteriorRenderer,
      tileRenderer,
      furnitureRenderer,
      characterRenderer,
      particles,
      devOverlay,
    );

    // 7. Input & UI Presenters
    const input = new InputController(
      canvas,
      projector,
      gridMap,
      buildService,
      cooking,
      chefActor,
      wallDecor,
      expansion,
      sceneRenderer,
      tileRenderer,
      camera,
      hitTester,
      devInput,
    );
    input.attach();

    const hud = new HudPresenter(
      economy,
      missions,
      staff,
      cooking,
      customers,
      chefActor,
      buildService,
      camera,
      expansion,
      rushHour,
      boosters,
      cafeStatus,
      reputation,
      featureUnlocks,
      platform,
      audio,
      music,
      i18n,
      eventBus,
    );
    hud.init();

    new CafeNameModalPresenter(cafeStatus, platform, i18n, eventBus).init();
    new RecipeModalPresenter(
      recipeRepo,
      furnitureRepo,
      cooking,
      buildService,
      chefActor,
      branchService,
      mastery,
      reputation,
      economy,
      platform,
      i18n,
      eventBus,
    ).init();
    new CounterModalPresenter(recipeRepo, cooking, branchService, economy, platform, i18n, eventBus).init();
    new StaffModalPresenter(staff, economy, platform, i18n, eventBus).init();
    const avatarModal = new AvatarModalPresenter(avatar, avatarRepo, economy, platform, i18n, eventBus);
    avatarModal.init();
    new RetentionModalPresenter(retention, platform, i18n, eventBus).init();
    new AchievementsModalPresenter(achievements, platform, i18n, eventBus).init();
    new GuideModalPresenter(platform, i18n, eventBus).init();
    new SettingsModalPresenter(audio, music, i18n, platform, eventBus, () => stateCoordinator.resetProgress()).init();
    new BuildBarPresenter(
      buildService,
      expansion,
      furnitureRepo,
      furnitureRenderer,
      themeRepo,
      theme,
      wallDecorRepo,
      wallDecor,
      spriteLoader,
      reputation,
      economy,
      i18n,
      eventBus,
    ).init();
    new MenuModalPresenter(
      recipeRepo,
      furnitureRepo,
      cooking,
      branchService,
      mastery,
      reputation,
      economy,
      chefActor,
      buildService,
      platform,
      i18n,
      eventBus,
    ).init();
    new TipCoachPresenter(tipCoach, audio, i18n, eventBus).init();
    const levelUpModal = new LevelUpModalPresenter(
      recipeRepo,
      cooking,
      expansion,
      audio,
      platform,
      i18n,
      eventBus,
    );
    levelUpModal.init();
    new ToastPresenter(eventBus).init();
    new WelcomeModalPresenter(avatar, avatarRepo, cafeStatus, platform, i18n, eventBus).init();
    if (sceneEditor) {
      new ExteriorSceneEditorPresenter(sceneEditor, platform, eventBus).init();
    }

    // 8. Synchronize CrazyGames SDK state & simulation loop across build mode, scene editor, and all modals
    syncPlatformGameplayState = (): void => {
      if (!platformReady) return;
      const shouldBeActive =
        !buildService.isBuildMode && !DialogHelpers.hasOpenModal() && !sceneEditor?.isActive;
      if (shouldBeActive === sdkGameplayActive) return;
      sdkGameplayActive = shouldBeActive;
      if (shouldBeActive) {
        platform.gameplayStart();
      } else {
        platform.gameplayStop();
      }
    };
    DialogHelpers.onModalStateChange(syncPlatformGameplayState);
    eventBus.on('build:modeChanged', syncPlatformGameplayState);
    sceneEditor?.onChange(syncPlatformGameplayState);
    syncPlatformGameplayState();

    const loop = new GameLoop(
      [cooking, customers, staff, chefActor, rushHour, boosters, reputation, branchService],
      [particles, hud],
      () => sceneRenderer.render(),
      () => buildService.isBuildMode || DialogHelpers.hasOpenModal() || Boolean(sceneEditor?.isActive),
    );
    loop.start();
    return loop;
  }
}
