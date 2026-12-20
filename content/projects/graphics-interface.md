---
title: "C++ / SFML Graphics Interface & 2D Game Engine"
description: "A self-taught C++ and SFML 3 UI framework that evolved organically from a single button class into a scene-stack 2D game engine, powering a pixel-art Extreme Tic-Tac-Toe game."
tags: ["C++", "SFML 3", "OOP Architecture", "Game Engine", "UI Framework", "Pixel Art"]
date: "2026-06"
status: "Engine + Extreme Tic-Tac-Toe"
repo: "https://github.com/Rino6357/Graphics-Interface"
galleryTitle: "Interface & Gameplay Visuals"
gallery:
  - src: "/projects/graphics-interface/start-menu.png"
    caption: "Start Menu — Custom pixel-art title screen and textured TextBox buttons using VCR OSD Mono"
  - src: "/projects/graphics-interface/play-scene.png"
    caption: "Play Scene — Full 9x9 Extreme Tic-Tac-Toe board with proportional scaling and sub-grid hover highlighting"
  - src: "/projects/graphics-interface/small-grid-scene.png"
    caption: "Zoomed Sub-Grid Scene — Scene-stack modal zoom for placing marks that persist back to the main board"
---

## Overview

This project started with a straightforward goal: teach myself graphical application development in **C++ and SFML 3** completely from scratch. Years earlier, I had avoided graphics programming altogether and built a command-line version of **Extreme Tic-Tac-Toe** instead. Returning to C++ with no game-engine template or prior UI architecture background, I built the system from the ground up—letting real engineering friction drive each architectural refactor until a basic graphics interface grew into a reusable **2D game engine** powering a pixel-art Extreme Tic-Tac-Toe game (with custom sprites drawn by a friend).

```
  [ GAME LOOP (Game) ]  <-- Events, Resize, F11 Fullscreen, Mouse Coords
          |
          v  Scene Stack (pushScene / popScene / switchScene)
  +------------------+     +------------------+     +--------------------+
  |    StartMenu     | --> |    PlayScene     | --> |   SmallGridScene   |
  |  Title + Buttons |     | 9x9 BigGrid View |     | Zoomed 3x3 SubGrid |
  +------------------+     +------------------+     +--------------------+
          |                         |                         |
          +-------------------------+-------------------------+
                                    v
              Polymorphic UI Tree: std::vector<std::unique_ptr<Button>>
                  (Button, TextBox, Textured Sprites, Backgrounds)
```

## Architectural Evolution

Rather than copying an engine pattern up front, every abstraction emerged directly from hitting concrete limitations in the previous version:

- **From Monolithic `Button` to Scene-Stack Engine:** Early builds stuffed window state, hover checks, drag-and-drop handles, and click actions directly into a single `Button` class. As multi-screen flows became hard to manage, I extracted a central `Game` manager owning the SFML 3 event loop (`std::optional<sf::Event>`), viewport transforms, dynamic window resizing, `F11` fullscreen toggling, and a **scene stack** (`pushScene`, `popScene`, `switchScene`). Pushing a new scene automatically disables interactivity on underlying scenes while keeping them cleanly layered in memory.
- **Polymorphic Widget Ownership:** Adding centered typography over textured buttons (`TextBox`) revealed C++ object slicing when storing widgets by value in `std::vector<Button>`. Refactoring `Scene` to own `std::vector<std::unique_ptr<Button>>` with virtual `draw()` and `move()` hooks enabled clean runtime polymorphism across buttons, text labels, backgrounds, and interactive game tiles.
- **Hardware-Accelerated UI Feedback & Callbacks:** Interactive elements support `std::function<void()>` lambda callbacks, audio cues (`sf::Sound`), buffered click-inside hitboxes, and GPU-tinted hover/press shading (`sf::Sprite::setColor` at 80% and 50% brightness) instead of per-pixel CPU image loops.

## Extreme Tic-Tac-Toe Implementation

On the [`Extreme-Tic-Tac-Toe`](https://github.com/Rino6357/Graphics-Interface/tree/Extreme-Tic-Tac-Toe) branch, the engine powers a full nested 9x9 Ultimate/Extreme Tic-Tac-Toe interface:

- **Proportional Pixel-Art Layout:** All 9 sub-grids and 81 individual mark slots scale proportionally from a single base screen ratio (`bigGridSize / 83.f`), keeping custom pixel-art textures crisp and aligned across window resizes and fullscreen toggles.
- **State-Synced Zoom Navigation:** `BigGrid` owns nine `SmallGrid` state models (`Empty`, `Circle`, `Cross`). Hovering any inner 3x3 board highlights its boundary; clicking it pushes `SmallGridScene` onto the scene stack for full-screen mark placement, syncs updates back to the parent `BigGrid` overview, and returns cleanly on `Escape`.
