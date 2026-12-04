# Boomerang Hero

Boomerang Hero is a small, single-screen browser game built with HTML, CSS, JavaScript, and the HTML5 Canvas API. Guide the player through a short tutorial, defeat enemies with a returning boomerang, then complete a hazard-and-switch challenge in Level 2.

## Run the game

There is no build step or package installation. From the project root, start a local static web server:

```powershell
py -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a modern browser. Stop the server with `Ctrl+C`. Python's built-in server can also be started with `python -m http.server 8000` where `py` is not available.

The game uses JavaScript modules, Canvas 2D, and `ResizeObserver`; serving the files over HTTP is the most reliable way to run it.

## Controls

| Input | Action |
| --- | --- |
| `W` / `A` / `S` / `D` or arrow keys | Move |
| `Space` | Throw in the direction the player is facing |
| Click the game canvas | Aim at the pointer and throw |
| `E` | Activate a nearby Level 2 switch |
| `R` | Restart the full run at any time |

The boomerang travels outward, then homes back to the moving player. Enemies are defeated when the returning boomerang crosses them. A 0.45-second recovery delay applies between throws.

## HUD and scoring

- **Level** shows current progress through the two stages.
- **Score** increases by 500 for each enemy defeated and carries into Level 2.
- **Time** starts at 2:30 for each level. The Level 1 tutorial does not consume time.
- **Boomerangs** are unlimited in Level 1. Level 2 starts with 6 charges; each accepted throw costs 1. Catching the boomerang does not refund a charge. Each activated switch restores 1 charge, up to the 6-charge cap. Throws are unavailable at zero charges.
- **Objective** and **Status** show tutorial steps, level goals, hazards, and terminal results. The retry button appears after victory or defeat.

## Levels and progression

### Level 1: Sunny Outback

This guided stage introduces the basic controls:

1. Move at least 90 pixels to begin the tutorial.
2. Throw a boomerang and catch it on its automatic return.
3. Defeat 3 enemies. Level 1 spawns one enemy at a time.

The level timer and enemy spawning stay paused until the tutorial is complete. Defeating the third enemy advances to Level 2.

### Level 2: Red Rock Pass

Defeat 3 enemies, activate both switches, then touch the exit gate near the top-center of the canvas. Level 2 enemies pursue faster, spawn every 2.8 seconds, and can have up to 4 enemies on screen.

Two hazard zones cycle through a 1.5-second warning, a 2.5-second active phase, and cooldown within a 7-second cycle. Contact knocks the player away and costs 8 seconds. Each switch permanently disables its linked hazard and can restore 1 boomerang charge, up to the 6-charge cap, so switch visits are important for both safety and ammunition.

The run ends in victory when the unlocked exit is reached. The run ends in defeat when the level timer reaches zero, including when hazard penalties drain it. Press `R` or use the terminal retry button to reset the entire run, including score, level, timers, enemies, switches, hazards, charges, and tutorial progress.

## Project structure

```text
index.html                 Page markup, canvas, HUD, and controls
styles/main.css            Page layout, HUD, and responsive styling
scripts/main.js            DOM validation and game startup
scripts/input.js           Keyboard and pointer input requests
scripts/game.js            Game loop, state, combat, levels, HUD, and rendering
assets/player-sprites.svg  Player sprite sheet
assets/enemy-sprites.svg   Enemy sprite sheet
```

The canvas uses a 960 × 540 logical coordinate space and scales to fit the page. Its top status strip is reserved from player and enemy movement so the in-canvas counters stay readable. `main.js` validates the page elements, creates the `Input` and `Game` instances, and starts the animation loop. `input.js` converts keyboard and pointer events into consumable game actions. `game.js` owns the run state (`playing`, `won`, or `lost`), level progression, timers, enemy and boomerang simulation, hazards, switches, HUD updates, and Canvas drawing.

## Manual gameplay checklist

There is no separate build or test runner. For a browser smoke test:

1. Move to the screen edges and confirm the player stays in bounds and clear of the top status strip.
2. Complete the Level 1 move/throw/catch tutorial and verify the timer stays paused until the enemy challenge.
3. Defeat enemies and confirm the score increases by 500 each and Level 2 starts with a fresh timer.
4. In Level 2, spend charges by throwing; verify throws stop at zero and switches restore charges up to the cap.
5. Enter a warning/active hazard and confirm the warning, knockback, and 8-second penalty; activate its switch and confirm the hazard remains disabled.
6. Let the timer expire and confirm the defeat status and retry button appear.
7. Confirm the exit stays locked until 3 enemies are defeated and both switches are active, then reach it to win.
8. Restart with `R` and with the terminal retry button. Confirm the level, score, timer, resources, objectives, and tutorial all reset.
9. Repeat at a narrow viewport and confirm the HUD and controls do not cause horizontal scrolling.
