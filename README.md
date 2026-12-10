# Tiny Chef 👨‍🍳

A modern 2D isometric cafe management game built with **TypeScript + Vite + HTML5 Canvas**, combining the cozy free-grid decorating spirit of **Goodgame Café** with fast, modern **CrazyGames** progression loops.

## Architecture (Strict OOP + SOLID + DI)
- **Single Responsibility (SRP):** Each engine module, entity, service, renderer, and UI presenter handles one clear job.
- **Dependency Inversion & Constructor Injection (DIP/DI):** Services depend on small, segregated interfaces (`IEventBus`, `IGridMap`, `IPathfinder`, `ICounterStorage`, `IEconomyService`, etc.). Concrete implementations are wired exclusively in `src/bootstrap/GameBootstrap.ts`.
- **Open/Closed & Data-Driven:** Recipes, furniture, and missions live in dedicated repository classes under `src/data/`.
- **DRY:** Shared grid movement is encapsulated in `PathFollower`; shared isometric primitives live in `IsoDrawHelpers`.

## Phase 1 Prototype Features
- 6x6 isometric cafe with cozy cutaway walls, windows, and painter's-algorithm depth sorting
- Fast multi-portion cooking (5–12s) with **Fresh & Hot (+25% tip)** bonus instead of harsh spoilage
- Click-to-cook, click-to-serve, click-to-clean loop + autonomous **Waiter** hiring & upgrades
- Full **Build & Decorate Mode** with A\* walkability validation (prevents blocking paths)
- Guided micro-missions, auto-save (`localStorage`), procedural Web Audio SFX, and **EN / TR** localization

## Getting Started
```bash
npm install
npm run dev
```

Build for production / CrazyGames upload:
```bash
npm run build
```
