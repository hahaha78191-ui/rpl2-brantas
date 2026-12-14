# Components Reorganization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganize `src/components/` into `sections/`, `intros/`, `ui/`, and `3d/` subdirectories, remove unused Vue starter template files, and update all component imports so the app builds cleanly.

**Architecture:** Group components by role without changing component logic, templates, or styling. Update relative/alias imports in `src/App.vue`, `src/components/sections/MembersSection.vue`, and `src/components/sections/RandomizerSection.vue` after moving files, then verify with TypeScript type-checking and Vite production build.

**Tech Stack:** Vue 3, TypeScript, Vite, `vue-tsc`

**Spec:** `docs/superpowers/specs/2026-12-14-components-reorg-design.md`

## Global Constraints
- Do not change component logic, styling, or contents other than import paths.
- Do not move `src/assets/`, `src/composables/`, `src/data/`, or `src/utils/`.
- Preserve `NrgModel.vue` inside `src/components/3d/`.
- Final verification must pass `npm run build` (`vue-tsc --build` and `vite build`).

## Review Focus
- Broken dynamic `defineAsyncComponent(() => import(...))` paths in `App.vue` and `RandomizerSection.vue` (TypeScript or Vite build fails on missing module).
- Relative asset or composable imports inside moved `.vue` files (all use `@/` alias, verified earlier, but must still pass `vue-tsc`).
- Leftover empty `src/components/icons/` directory or unused starter template files (`HelloWorld.vue`, `TheWelcome.vue`, `WelcomeItem.vue`).
- Git rename tracking (`git mv` or equivalent) so history is clean.

---

### Task 1: Move Components into Role-Based Subdirectories & Remove Starter Template Files

**Files:**
- Move to `src/components/sections/`: `AboutSection.vue`, `FooterSection.vue`, `GallerySection.vue`, `GroupRandomizerSection.vue`, `HeroSection.vue`, `HomeroomTimelineSection.vue`, `HudaSquadSection.vue`, `MembersSection.vue`, `NavbarSection.vue`, `RandomizerSection.vue`
- Move to `src/components/intros/`: `AfaMailboxIntro.vue`, `AhmadLineFollowerIntro.vue`, `AnanditaMathIntro.vue`, `ArkanaBinocularIntro.vue`, `ArlanNavalIntro.vue`, `ChoerulNukeIntro.vue`, `DesiEclipseIntro.vue`, `FadhilSpiderverseIntro.vue`, `FhirlySkincareIntro.vue`, `HabibBlackholeIntro.vue`, `HannaMoneyIntro.vue`, `IndiShutdownIntro.vue`, `JennyBotanicalIntro.vue`, `LukluulRoseIntro.vue`, `MubarokMasterballIntro.vue`, `NaznaSunflowerIntro.vue`, `NikkoNahidaIntro.vue`, `RaihaanIsekaiIntro.vue`, `WibianLightningIntro.vue`
- Move to `src/components/ui/`: `MemberThumbStrip.vue`, `MusicBeatBars.vue`
- Move to `src/components/3d/`: `SchoolIntro3D.vue`, `NrgModel.vue`
- Delete: `src/components/HelloWorld.vue`, `src/components/TheWelcome.vue`, `src/components/WelcomeItem.vue`, `src/components/icons/`

- [ ] **Step 1: Create subdirectories and move component files**
  Create `sections`, `intros`, `ui`, `3d` under `src/components/` and move each group of `.vue` files into its target folder.

- [ ] **Step 2: Delete unused Vue starter template files**
  Remove `src/components/HelloWorld.vue`, `src/components/TheWelcome.vue`, `src/components/WelcomeItem.vue`, and `src/components/icons/`.

- [ ] **Step 3: Verify directory contents**
  Run `Get-ChildItem -Path src\components -Recurse -File` and confirm 0 `.vue` files remain directly in `src/components/` root, 10 in `sections/`, 19 in `intros/`, 2 in `ui/`, and 2 in `3d/`.

---

### Task 2: Update Component Import Paths & Verify Build

**Files:**
- Modify: `src/App.vue:9-20`
- Modify: `src/components/sections/MembersSection.vue:6`
- Modify: `src/components/sections/RandomizerSection.vue:6-7,30-48`

**Interfaces:**
- Consumes: Directory layout created in Task 1 (`sections/`, `intros/`, `ui/`, `3d/`).

- [ ] **Step 1: Update imports in `src/App.vue`**
  Update `./components/NavbarSection.vue`, `./components/HeroSection.vue`, `./components/AboutSection.vue`, `./components/HomeroomTimelineSection.vue`, `./components/MembersSection.vue`, `./components/HudaSquadSection.vue`, `./components/GallerySection.vue`, `./components/RandomizerSection.vue`, `./components/FooterSection.vue` to `./components/sections/...`, and `./components/SchoolIntro3D.vue` to `./components/3d/SchoolIntro3D.vue`.

- [ ] **Step 2: Update imports in `src/components/sections/MembersSection.vue`**
  Update `./MemberThumbStrip.vue` to `../ui/MemberThumbStrip.vue` (`./RandomizerSection.vue` stays `./RandomizerSection.vue` since both are in `sections/`).

- [ ] **Step 3: Update imports in `src/components/sections/RandomizerSection.vue`**
  Update `./MusicBeatBars.vue` to `../ui/MusicBeatBars.vue`, and all 19 `./*Intro.vue` dynamic imports to `../intros/*Intro.vue` (`./GroupRandomizerSection.vue` stays `./GroupRandomizerSection.vue`).

- [ ] **Step 4: Run type-check and production build**
  Run: `npm run build`
  Expected: Exits with code 0 (`vue-tsc --build` and `vite build` succeed with no missing module or type errors).

- [ ] **Step 5: Commit**
  Stage all changes and commit with `refactor: organize src/components into role-based folders`.
