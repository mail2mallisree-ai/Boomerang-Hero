const WIDTH = 960;
const HEIGHT = 540;
const PLAYER_SPEED = 230;
const PLAYER_RADIUS = 42;
const PLAYER_SPRITE_WIDTH = 48;
const PLAYER_SPRITE_HEIGHT = 64;
const PLAYER_ANIMATION_RATE = 12;
const BOOMERANG_OUTBOUND_SPEED = 520;
const BOOMERANG_RETURN_SPEED = 620;
const BOOMERANG_OUTBOUND_DURATION = 0.65;
const BOOMERANG_ATTACK_COOLDOWN = 0.45;
const BOOMERANG_CATCH_RADIUS = 22;
const BOOMERANG_HIT_RADIUS = 7;
const ENEMY_SPRITE_WIDTH = 48;
const ENEMY_SPRITE_HEIGHT = 48;
const HUD_BAR_TOP = 56;
const HUD_BAR_HEIGHT = 34;
const HUD_BOTTOM = HUD_BAR_TOP + HUD_BAR_HEIGHT;
const PLAYER_TOP_BOUNDARY = HUD_BOTTOM + PLAYER_SPRITE_HEIGHT / 2;
const ENEMY_TOP_BOUNDARY = HUD_BOTTOM + ENEMY_SPRITE_HEIGHT / 2;
const ENEMY_SPEED = 52;
const ENEMY_PLAYER_DISTANCE = 260;
const ENEMY_MIN_DISTANCE = 180;
const ENEMY_MAX_COUNT = 4;
const ENEMY_FIRST_SPAWN_DELAY = 0.8;
const ENEMY_SPAWN_INTERVAL = 4;
const ENEMY_ANIMATION_RATE = 9;
const LEVEL_COUNT = 2;
const LEVEL_DURATION_SECONDS = 150;
const ENEMIES_PER_LEVEL = 3;
const POINTS_PER_ENEMY = 500;
const TUTORIAL_MOVEMENT_DISTANCE = 90;
const LEVEL_NAMES = ["SUNNY OUTBACK", "RED ROCK PASS"];
const LEVEL_TWO_SWITCHES_REQUIRED = 2;
const LEVEL_TWO_BOOMERANG_CAPACITY = 6;
const LEVEL_TWO_ENEMY_SPAWN_INTERVAL = 2.8;
const LEVEL_TWO_ENEMY_SPEED = 68;
const SWITCH_INTERACTION_RADIUS = 62;
const EXIT_INTERACTION_RADIUS = 48;
const HAZARD_PERIOD = 7;
const HAZARD_WARNING_DURATION = 1.5;
const HAZARD_ACTIVE_DURATION = 2.5;
const HAZARD_TIME_PENALTY = 8;
const HAZARD_HIT_COOLDOWN = 1.5;

export class Game {
  constructor(canvas, input, hud) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.input = input;
    this.hud = hud;
    this.statusElement = hud.status;
    this.playerSprite = new Image();
    this.playerSprite.addEventListener("error", () => {
      this.statusElement.textContent = "Player sprite failed to load.";
    }, { once: true });
    this.playerSprite.src = new URL("../assets/player-sprites.svg", import.meta.url).href;
    this.enemySprite = new Image();
    this.enemySprite.addEventListener("error", () => {
      this.statusElement.textContent = "Enemy sprite failed to load.";
    }, { once: true });
    this.enemySprite.src = new URL("../assets/enemy-sprites.svg", import.meta.url).href;
    this.animationFrame = 0;

    if (!this.context) {
      throw new Error("Boomerang Hero requires a browser with Canvas 2D support.");
    }

    this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
    this.resizeObserver.observe(canvas);
    this.resizeCanvas();
    this.hud.restart.addEventListener("click", () => this.restart());
    this.resetRunState("Move with WASD or arrow keys to explore.");
  }

  start() {
    this.animationFrame = requestAnimationFrame((time) => this.tick(time));
  }

  resetRunState(status) {
    this.player = { x: WIDTH / 2, y: HEIGHT / 2, facing: 0, moving: false };
    this.enemies = [];
    this.enemySpawnTimer = ENEMY_FIRST_SPAWN_DELAY;
    this.enemySpawnCount = 0;
    this.defeatedEnemies = 0;
    this.levelNumber = 1;
    this.levelDefeats = 0;
    this.levelTimeRemaining = LEVEL_DURATION_SECONDS;
    this.tutorialStep = "move";
    this.tutorialMovementDistance = 0;
    this.switches = [];
    this.switchesActivated = 0;
    this.hazards = [];
    this.hazardCycleTime = 0;
    this.hazardHitCooldown = 0;
    this.exitUnlocked = false;
    this.exit = null;
    this.score = 0;
    this.boomerangCharges = LEVEL_TWO_BOOMERANG_CAPACITY;
    this.boomerangChargesUsed = 0;
    this.gameState = "playing";
    this.boomerang = null;
    this.attackCooldown = 0;
    this.lastTime = 0;
    this.input.reset();
    this.statusElement.textContent = status;
    this.updateHud();
  }

  restart() {
    this.resetRunState("Game restarted. Move with WASD or arrow keys to explore.");
    this.canvas.focus();
  }

  finishGame(state, status) {
    this.gameState = state;
    this.boomerang = null;
    this.input.reset();
    this.statusElement.textContent = status;
    this.updateHud();
  }

  tick(time) {
    const deltaTime = this.lastTime === 0 ? 0 : Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;

    this.update(deltaTime);
    this.draw(time / 1000);
    this.animationFrame = requestAnimationFrame((nextTime) => this.tick(nextTime));
  }

  update(deltaTime) {
    if (this.input.consumeRestartRequest()) {
      this.restart();
      return;
    }

    if (this.gameState !== "playing") {
      return;
    }

    const timerIsActive = this.levelNumber !== 1 || this.tutorialStep === "challenge";
    if (timerIsActive) {
      this.levelTimeRemaining = Math.max(0, this.levelTimeRemaining - deltaTime);
      if (this.levelTimeRemaining === 0) {
        this.finishGame("lost", `Defeat! Time expired in Level ${this.levelNumber}.`);
        return;
      }
    }

    const wasCoolingDown = this.attackCooldown > 0;
    this.attackCooldown = Math.max(0, this.attackCooldown - deltaTime);
    if (wasCoolingDown && this.attackCooldown === 0 && !this.boomerang) {
      this.statusElement.textContent = "Boomerang ready!";
    }

    const horizontal =
      Number(this.input.keys.has("ArrowRight") || this.input.keys.has("KeyD")) -
      Number(this.input.keys.has("ArrowLeft") || this.input.keys.has("KeyA"));
    const vertical =
      Number(this.input.keys.has("ArrowDown") || this.input.keys.has("KeyS")) -
      Number(this.input.keys.has("ArrowUp") || this.input.keys.has("KeyW"));
    const length = Math.hypot(horizontal, vertical);
    this.player.moving = length > 0;

    if (this.player.moving) {
      const moveX = horizontal / length;
      const moveY = vertical / length;
      this.player.x += moveX * PLAYER_SPEED * deltaTime;
      this.player.y += moveY * PLAYER_SPEED * deltaTime;
      this.player.facing = Math.atan2(moveY, moveX);

      if (this.tutorialStep === "move") {
        this.tutorialMovementDistance += PLAYER_SPEED * deltaTime;
        if (this.tutorialMovementDistance >= TUTORIAL_MOVEMENT_DISTANCE) {
          this.tutorialStep = "throw";
          this.statusElement.textContent = "Throw: Press Space in your facing direction, or click to aim.";
        }
      }
    }

    this.player.x = Math.max(PLAYER_RADIUS, Math.min(WIDTH - PLAYER_RADIUS, this.player.x));
    this.player.y = Math.max(PLAYER_TOP_BOUNDARY, Math.min(HEIGHT - PLAYER_RADIUS, this.player.y));
    this.updateHazards(deltaTime);

    if (this.input.consumeInteractRequest()) {
      this.interactWithSwitch();
    }

    this.resolveHazardCollision();
    if (this.gameState !== "playing") {
      this.updateHud();
      return;
    }

    this.checkLevelTwoExit();
    if (this.gameState !== "playing") {
      this.updateHud();
      return;
    }

    this.updateEnemies(deltaTime);

    const throwRequest = this.input.consumeThrowRequest();
    if (throwRequest && this.tutorialStep === "move") {
      this.statusElement.textContent = "Move first: use WASD or arrow keys.";
    } else if (
      throwRequest &&
      !this.boomerang &&
      this.levelNumber === 2 &&
      this.boomerangCharges === 0
    ) {
      const hasUnactivatedSwitch = this.switches.some((environmentSwitch) => !environmentSwitch.activated);
      this.statusElement.textContent = hasUnactivatedSwitch
        ? "No boomerang charges left. Activate an unused switch to restore one."
        : "No boomerang charges left. All switches are already used.";
    } else if (throwRequest && !this.boomerang && this.attackCooldown === 0) {
      const angle = this.getThrowAngle(throwRequest);
      this.boomerang = {
        x: this.player.x,
        y: this.player.y,
        angle,
        phase: "outbound",
        age: 0,
        defeatedCount: 0,
        level: this.levelNumber,
      };
      this.player.facing = angle;
      this.attackCooldown = BOOMERANG_ATTACK_COOLDOWN;
      if (this.levelNumber === 2) {
        this.boomerangCharges -= 1;
        this.boomerangChargesUsed += 1;
      }
      if (this.tutorialStep === "throw") {
        this.tutorialStep = "return";
        this.statusElement.textContent = "Return: Watch it come back and catch it to continue.";
      } else {
        this.statusElement.textContent = "Boomerang away!";
      }
    } else if (throwRequest && !this.boomerang) {
      this.statusElement.textContent = `Recovering: ${this.attackCooldown.toFixed(1)}s`;
    }

    if (!this.boomerang) {
      this.updateHud();
      return;
    }

    const boomerang = this.boomerang;
    boomerang.age += deltaTime;

    if (boomerang.phase === "outbound") {
      boomerang.x += Math.cos(boomerang.angle) * BOOMERANG_OUTBOUND_SPEED * deltaTime;
      boomerang.y += Math.sin(boomerang.angle) * BOOMERANG_OUTBOUND_SPEED * deltaTime;

      if (boomerang.age >= BOOMERANG_OUTBOUND_DURATION || this.isOutside(boomerang)) {
        boomerang.phase = "returning";
        this.statusElement.textContent = "Boomerang returning!";
      }
    } else {
      const offsetX = this.player.x - boomerang.x;
      const offsetY = this.player.y - boomerang.y;
      const distance = Math.hypot(offsetX, offsetY);

      if (distance <= BOOMERANG_CATCH_RADIUS) {
        this.catchBoomerang(boomerang);
        this.updateHud();
        return;
      }

      const returnAngle = Math.atan2(offsetY, offsetX);
      const travelDistance = Math.min(BOOMERANG_RETURN_SPEED * deltaTime, distance);
      const previousX = boomerang.x;
      const previousY = boomerang.y;
      boomerang.angle = returnAngle;
      boomerang.x += Math.cos(returnAngle) * travelDistance;
      boomerang.y += Math.sin(returnAngle) * travelDistance;
      this.defeatEnemiesOnReturn(boomerang, previousX, previousY, boomerang.x, boomerang.y);

      if (this.gameState !== "playing") {
        this.updateHud();
        return;
      }

      if (Math.hypot(this.player.x - boomerang.x, this.player.y - boomerang.y) <= BOOMERANG_CATCH_RADIUS) {
        this.catchBoomerang(boomerang);
      }
    }

    this.updateHud();
  }

  updateHazards(deltaTime) {
    this.hazardHitCooldown = Math.max(0, this.hazardHitCooldown - deltaTime);
    if (this.levelNumber !== 2) {
      return;
    }

    this.hazardCycleTime += deltaTime;
    for (const hazard of this.hazards) {
      if (hazard.disabled) {
        hazard.state = "disabled";
        continue;
      }

      const phase = (this.hazardCycleTime + hazard.phaseOffset) % HAZARD_PERIOD;
      hazard.state = phase < HAZARD_WARNING_DURATION
        ? "warning"
        : phase < HAZARD_WARNING_DURATION + HAZARD_ACTIVE_DURATION
          ? "active"
          : "cooldown";
    }
  }

  interactWithSwitch() {
    if (this.levelNumber !== 2) {
      return;
    }

    const nearbySwitch = this.switches.find((environmentSwitch) =>
      Math.hypot(this.player.x - environmentSwitch.x, this.player.y - environmentSwitch.y) <= SWITCH_INTERACTION_RADIUS,
    );

    if (!nearbySwitch) {
      this.statusElement.textContent = "Move close to a switch and press E to activate it.";
      return;
    }

    if (nearbySwitch.activated) {
      this.statusElement.textContent = "That switch is already active.";
      return;
    }

    nearbySwitch.activated = true;
    this.switchesActivated += 1;
    this.hazards[nearbySwitch.hazardIndex].disabled = true;
    const chargeRestored = this.boomerangCharges < LEVEL_TWO_BOOMERANG_CAPACITY;
    if (chargeRestored) {
      this.boomerangCharges += 1;
    }
    this.updateLevelTwoProgress();
    if (!this.exitUnlocked) {
      const chargeMessage = chargeRestored
        ? "1 boomerang charge restored."
        : "Charge reserve already full.";
      this.statusElement.textContent =
        `Switch ${this.switchesActivated}/${LEVEL_TWO_SWITCHES_REQUIRED} activated. Its hazard is disabled. ${chargeMessage}`;
    }
  }

  resolveHazardCollision() {
    if (this.levelNumber !== 2 || this.hazardHitCooldown > 0) {
      return;
    }

    const hazard = this.hazards.find((activeHazard) =>
      activeHazard.state === "active" &&
      !activeHazard.disabled &&
      Math.hypot(this.player.x - activeHazard.x, this.player.y - activeHazard.y) <
        activeHazard.radius + PLAYER_RADIUS * 0.6,
    );

    if (!hazard) {
      return;
    }

    const offsetX = this.player.x - hazard.x;
    const offsetY = this.player.y - hazard.y;
    const distance = Math.hypot(offsetX, offsetY);
    const angle = distance > 0 ? Math.atan2(offsetY, offsetX) : this.player.facing;
    const knockbackDistance = hazard.radius + PLAYER_RADIUS * 0.6;
    this.player.x = hazard.x + Math.cos(angle) * knockbackDistance;
    this.player.y = hazard.y + Math.sin(angle) * knockbackDistance;
    this.player.x = Math.max(PLAYER_RADIUS, Math.min(WIDTH - PLAYER_RADIUS, this.player.x));
    this.player.y = Math.max(PLAYER_TOP_BOUNDARY, Math.min(HEIGHT - PLAYER_RADIUS, this.player.y));
    this.levelTimeRemaining = Math.max(0, this.levelTimeRemaining - HAZARD_TIME_PENALTY);
    this.hazardHitCooldown = HAZARD_HIT_COOLDOWN;

    if (this.levelTimeRemaining === 0) {
      this.finishGame("lost", "Defeat! The hazards drained your time.");
    } else {
      this.statusElement.textContent = `Hazard hit! -${HAZARD_TIME_PENALTY} seconds. Watch for warning flashes.`;
    }
  }

  updateLevelTwoProgress() {
    const defeated = Math.min(this.levelDefeats, ENEMIES_PER_LEVEL);
    if (defeated >= ENEMIES_PER_LEVEL && this.switchesActivated >= LEVEL_TWO_SWITCHES_REQUIRED) {
      if (!this.exitUnlocked) {
        this.exitUnlocked = true;
        this.statusElement.textContent = "Exit open! Reach the gate to finish level 2.";
      }
      return;
    }

    this.statusElement.textContent =
      `Level 2: Enemies ${defeated}/${ENEMIES_PER_LEVEL}, switches ${this.switchesActivated}/${LEVEL_TWO_SWITCHES_REQUIRED}.`;
  }

  checkLevelTwoExit() {
    if (
      this.levelNumber === 2 &&
      this.exitUnlocked &&
      Math.hypot(this.player.x - this.exit.x, this.player.y - this.exit.y) <= EXIT_INTERACTION_RADIUS
    ) {
      this.finishGame("won", `Victory! Red Rock Pass cleared. Final score: ${this.score}.`);
    }
  }

  catchBoomerang(boomerang) {
    this.boomerang = null;
    this.attackCooldown = BOOMERANG_ATTACK_COOLDOWN;
    if (this.tutorialStep === "return") {
      this.tutorialStep = "challenge";
      this.enemySpawnTimer = ENEMY_FIRST_SPAWN_DELAY;
      this.enemySpawnCount = 0;
      this.statusElement.textContent = "Challenge: Hit 3 enemies with the returning boomerang.";
      return;
    }

    if (boomerang.level !== this.levelNumber) {
      this.statusElement.textContent =
        "Level 2: Defeat 3 enemies, activate 2 switches, then reach the exit.";
      return;
    }

    this.statusElement.textContent = boomerang.defeatedCount > 0
      ? `Caught! Defeated ${boomerang.defeatedCount} enemy${boomerang.defeatedCount === 1 ? "" : "ies"}.`
      : "Boomerang caught! Recovering.";
  }

  updateEnemies(deltaTime) {
    if (this.levelNumber === 1 && this.tutorialStep !== "challenge") {
      return;
    }

    this.enemySpawnTimer -= deltaTime;
    const enemyLimit = this.levelNumber === 1 ? 1 : ENEMY_MAX_COUNT;
    if (this.enemySpawnTimer <= 0) {
      if (this.enemies.length < enemyLimit) {
        this.spawnEnemy();
      }
      this.enemySpawnTimer = this.levelNumber === 2
        ? LEVEL_TWO_ENEMY_SPAWN_INTERVAL
        : ENEMY_SPAWN_INTERVAL;
    }

    for (const enemy of this.enemies) {
      const offsetX = this.player.x - enemy.x;
      const offsetY = this.player.y - enemy.y;
      const distance = Math.hypot(offsetX, offsetY);
      enemy.animationTime += deltaTime;

      if (distance > ENEMY_MIN_DISTANCE / 3) {
        const moveX = offsetX / distance;
        const moveY = offsetY / distance;
        const speed = this.levelNumber === 2 ? LEVEL_TWO_ENEMY_SPEED : ENEMY_SPEED;
        enemy.x += moveX * speed * deltaTime;
        enemy.y += moveY * speed * deltaTime;
        enemy.facingLeft = moveX < 0;
      }

      enemy.x = Math.max(ENEMY_SPRITE_WIDTH / 2, Math.min(WIDTH - ENEMY_SPRITE_WIDTH / 2, enemy.x));
      enemy.y = Math.max(ENEMY_TOP_BOUNDARY, Math.min(HEIGHT - ENEMY_SPRITE_HEIGHT / 2, enemy.y));
    }
  }

  spawnEnemy() {
    const side = this.enemySpawnCount % 2 === 0 ? 1 : -1;
    let x = this.player.x + side * ENEMY_PLAYER_DISTANCE;
    x = Math.max(ENEMY_SPRITE_WIDTH / 2, Math.min(WIDTH - ENEMY_SPRITE_WIDTH / 2, x));

    if (Math.abs(x - this.player.x) < ENEMY_MIN_DISTANCE) {
      x = this.player.x - side * ENEMY_PLAYER_DISTANCE;
      x = Math.max(ENEMY_SPRITE_WIDTH / 2, Math.min(WIDTH - ENEMY_SPRITE_WIDTH / 2, x));
    }

    const verticalOffsets = [0, -90, 90, -140];
    const y = Math.max(
      ENEMY_TOP_BOUNDARY,
      Math.min(HEIGHT - ENEMY_SPRITE_HEIGHT / 2, this.player.y + verticalOffsets[this.enemySpawnCount % verticalOffsets.length]),
    );

    this.enemies.push({
      x,
      y,
      animationTime: 0,
      facingLeft: x > this.player.x,
    });
    this.enemySpawnCount += 1;
  }

  defeatEnemiesOnReturn(boomerang, startX, startY, endX, endY) {
    if (boomerang.level !== this.levelNumber) {
      return;
    }

    let defeatedThisStep = 0;
    this.enemies = this.enemies.filter((enemy) => {
      if (!this.segmentHitsEnemySprite(startX, startY, endX, endY, enemy)) {
        return true;
      }

      defeatedThisStep += 1;
      return false;
    });

    if (defeatedThisStep > 0) {
      boomerang.defeatedCount += defeatedThisStep;
      this.defeatedEnemies += defeatedThisStep;
      this.levelDefeats += defeatedThisStep;
      this.score += defeatedThisStep * POINTS_PER_ENEMY;

      if (this.levelNumber === 1 && this.levelDefeats >= ENEMIES_PER_LEVEL) {
        this.completeLevel();
      } else if (this.levelNumber === 1) {
        const remaining = ENEMIES_PER_LEVEL - this.levelDefeats;
        this.statusElement.textContent = `${defeatedThisStep === 1 ? "Enemy" : "Enemies"} defeated! +${defeatedThisStep * POINTS_PER_ENEMY} points. ${remaining} to advance.`;
        this.enemySpawnTimer = ENEMY_FIRST_SPAWN_DELAY;
      } else {
        this.updateLevelTwoProgress();
      }
    }
  }

  completeLevel() {
    this.levelNumber += 1;
    this.levelDefeats = 0;
    this.levelTimeRemaining = LEVEL_DURATION_SECONDS;
    this.tutorialStep = null;
    this.enemySpawnTimer = ENEMY_FIRST_SPAWN_DELAY;
    this.enemySpawnCount = 0;
    this.enemies = [];
    this.switchesActivated = 0;
    this.hazardCycleTime = 0;
    this.hazardHitCooldown = 0;
    this.exitUnlocked = false;
    this.boomerangCharges = LEVEL_TWO_BOOMERANG_CAPACITY;
    this.boomerangChargesUsed = 0;
    this.switches = [
      { x: 180, y: 365, activated: false, hazardIndex: 0 },
      { x: 780, y: 175, activated: false, hazardIndex: 1 },
    ];
    this.hazards = [
      { x: 330, y: 260, radius: 54, phaseOffset: 0, state: "warning", disabled: false },
      { x: 680, y: 390, radius: 54, phaseOffset: 3.5, state: "active", disabled: false },
    ];
    this.exit = { x: WIDTH / 2, y: 112 };
    this.statusElement.textContent =
      "Level 2: 6 boomerang charges. Each throw costs 1; switches restore 1.";
    this.updateHud();
  }

  updateHud() {
    const totalSeconds = Math.ceil(this.levelTimeRemaining);
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");

    const levelText = `${this.levelNumber} / ${LEVEL_COUNT}`;
    const scoreText = this.score.toLocaleString();
    const timeText = `${minutes}:${seconds}`;
    const objectiveText = this.gameState === "won"
      ? "Victory"
      : this.gameState === "lost"
        ? "Defeat"
        : this.getObjectiveText();
    const resourceText = this.levelNumber === 2
      ? `${this.boomerangCharges}/${LEVEL_TWO_BOOMERANG_CAPACITY} (${this.boomerangChargesUsed} spent)`
      : "Unlimited";

    if (this.hud.level.textContent !== levelText) {
      this.hud.level.textContent = levelText;
    }
    if (this.hud.score.textContent !== scoreText) {
      this.hud.score.textContent = scoreText;
    }
    if (this.hud.time.textContent !== timeText) {
      this.hud.time.textContent = timeText;
    }
    if (this.hud.objective.textContent !== objectiveText) {
      this.hud.objective.textContent = objectiveText;
    }
    if (this.hud.resources.textContent !== resourceText) {
      this.hud.resources.textContent = resourceText;
    }
    this.hud.resources.classList.toggle("resource-empty", this.levelNumber === 2 && this.boomerangCharges === 0);
    this.hud.resources.classList.toggle("resource-low", this.levelNumber === 2 && this.boomerangCharges === 1);
    this.hud.time.classList.toggle("time-critical", this.levelTimeRemaining <= 30);
    this.hud.restart.hidden = this.gameState === "playing";
    this.hud.restart.textContent = this.gameState === "won" ? "Play again" : "Try again";
  }

  getObjectiveText() {
    if (this.levelNumber === 1) {
      if (this.tutorialStep === "move") return "Move to explore";
      if (this.tutorialStep === "throw") return "Throw the boomerang";
      if (this.tutorialStep === "return") return "Catch the returning boomerang";
      return `Defeat ${Math.min(this.levelDefeats, ENEMIES_PER_LEVEL)}/${ENEMIES_PER_LEVEL} enemies`;
    }

    if (this.exitUnlocked) {
      return "Reach the open exit";
    }

    return `Enemies ${Math.min(this.levelDefeats, ENEMIES_PER_LEVEL)}/${ENEMIES_PER_LEVEL} | Switches ${this.switchesActivated}/${LEVEL_TWO_SWITCHES_REQUIRED}`;
  }

  segmentHitsEnemySprite(startX, startY, endX, endY, enemy) {
    const halfWidth = ENEMY_SPRITE_WIDTH / 2 + BOOMERANG_HIT_RADIUS;
    const halfHeight = ENEMY_SPRITE_HEIGHT / 2 + BOOMERANG_HIT_RADIUS;
    const left = enemy.x - halfWidth;
    const right = enemy.x + halfWidth;
    const top = enemy.y - halfHeight;
    const bottom = enemy.y + halfHeight;
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    let entry = 0;
    let exit = 1;

    for (const [direction, distance] of [
      [-deltaX, startX - left],
      [deltaX, right - startX],
      [-deltaY, startY - top],
      [deltaY, bottom - startY],
    ]) {
      if (direction === 0) {
        if (distance < 0) {
          return false;
        }
        continue;
      }

      const intersection = distance / direction;
      if (direction < 0) {
        entry = Math.max(entry, intersection);
      } else {
        exit = Math.min(exit, intersection);
      }

      if (entry > exit) {
        return false;
      }
    }

    return true;
  }

  getThrowAngle(throwRequest) {
    if (throwRequest.type === "direction") {
      return this.player.facing;
    }

    return Math.atan2(throwRequest.y - this.player.y, throwRequest.x - this.player.x);
  }

  draw(time) {
    const context = this.context;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    this.drawBackdrop(context, time);
    this.drawScenery(context);
    this.drawLevelTwoFeatures(context, time);
    this.drawAttackIndicator(context);
    this.drawEnemyIndicator(context);
    this.drawEnemies(context);
    this.drawPlayer(context, time);

    if (this.boomerang) {
      this.drawBoomerang(context, time);
    }
  }

  drawBackdrop(context, time) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    if (this.levelNumber === 1) {
      sky.addColorStop(0, "#244950");
      sky.addColorStop(1, "#8ca66d");
    } else {
      sky.addColorStop(0, "#513c4a");
      sky.addColorStop(1, "#b87558");
    }
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    context.fillStyle = "rgb(238 204 112 / 82%)";
    context.beginPath();
    context.arc(780, 112, 42, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#527b68";
    context.beginPath();
    context.moveTo(0, 335);
    context.quadraticCurveTo(180, 230, 355, 336);
    context.quadraticCurveTo(550, 210, 760, 335);
    context.quadraticCurveTo(870, 275, WIDTH, 330);
    context.lineTo(WIDTH, HEIGHT);
    context.lineTo(0, HEIGHT);
    context.fill();

    context.fillStyle = "#9cae6c";
    context.fillRect(0, 380, WIDTH, HEIGHT - 380);

    context.fillStyle = "rgb(255 255 255 / 13%)";
    context.fillRect(0, 0, WIDTH, 46);
    context.fillStyle = "#f3f5e9";
    context.font = "600 16px Segoe UI, sans-serif";
    context.fillText(`LEVEL ${this.levelNumber} - ${LEVEL_NAMES[this.levelNumber - 1]}`, 24, 29);
    context.textAlign = "right";
    context.fillText(`WIND  ${(Math.sin(time * 0.7) * 0.4 + 0.6).toFixed(1)}`, WIDTH - 24, 29);
    context.textAlign = "left";
  }

  drawScenery(context) {
    context.fillStyle = "#345e51";
    this.drawTree(context, 130, 362, 0.82);
    this.drawTree(context, 842, 370, 1.05);
    this.drawTree(context, 720, 395, 0.62);

    context.fillStyle = "rgb(242 229 173 / 75%)";
    context.beginPath();
    context.ellipse(490, 465, 340, 38, 0, 0, Math.PI * 2);
    context.fill();

    for (let index = 0; index < 12; index += 1) {
      const x = 58 + index * 79;
      const y = 410 + ((index * 37) % 93);
      context.strokeStyle = "rgb(63 104 70 / 65%)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, y + 7);
      context.lineTo(x - 3, y - 2);
      context.moveTo(x, y + 7);
      context.lineTo(x + 4, y - 4);
      context.stroke();
    }
  }

  drawLevelTwoFeatures(context, time) {
    if (this.levelNumber !== 2) {
      return;
    }

    for (const hazard of this.hazards) {
      const active = hazard.state === "active";
      const warning = hazard.state === "warning";
      const color = hazard.disabled ? "#a7c7ae" : active ? "#ed684f" : warning ? "#e7c56e" : "#7c9384";
      const pulse = active ? 0.32 + Math.sin(time * 8) * 0.08 : warning ? 0.2 : 0.11;

      context.fillStyle = color;
      context.globalAlpha = pulse;
      context.beginPath();
      context.arc(hazard.x, hazard.y, hazard.radius, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      context.strokeStyle = color;
      context.lineWidth = active ? 4 : 2;
      context.setLineDash(warning ? [7, 5] : []);
      context.beginPath();
      context.arc(hazard.x, hazard.y, hazard.radius - 3, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);

      if (active) {
        context.fillStyle = color;
        context.beginPath();
        context.moveTo(hazard.x - 8, hazard.y + 12);
        context.lineTo(hazard.x, hazard.y - 17 - Math.sin(time * 10) * 5);
        context.lineTo(hazard.x + 8, hazard.y + 12);
        context.closePath();
        context.fill();
      }

      context.fillStyle = "#f3f5e9";
      context.font = "600 10px Segoe UI, sans-serif";
      context.textAlign = "center";
      context.fillText(hazard.disabled ? "SAFE" : active ? "DANGER" : warning ? "WARNING" : "COOL", hazard.x, hazard.y + hazard.radius + 15);
      context.textAlign = "left";
    }

    for (const environmentSwitch of this.switches) {
      const nearby = Math.hypot(
        this.player.x - environmentSwitch.x,
        this.player.y - environmentSwitch.y,
      ) <= SWITCH_INTERACTION_RADIUS;

      context.fillStyle = "#302e2a";
      context.fillRect(environmentSwitch.x - 15, environmentSwitch.y - 7, 30, 25);
      context.fillStyle = environmentSwitch.activated ? "#a7c7ae" : "#b95e3e";
      context.beginPath();
      context.arc(environmentSwitch.x, environmentSwitch.y - 5, 13, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#f3f5e9";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(environmentSwitch.x, environmentSwitch.y - 5);
      context.lineTo(
        environmentSwitch.x + (environmentSwitch.activated ? 6 : -5),
        environmentSwitch.y + (environmentSwitch.activated ? -13 : -9),
      );
      context.stroke();

      if (nearby && !environmentSwitch.activated) {
        context.fillStyle = "#f3f5e9";
        context.font = "700 12px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText("E - ACTIVATE", environmentSwitch.x, environmentSwitch.y + 36);
        context.textAlign = "left";
      }
    }

    context.save();
    context.translate(this.exit.x, this.exit.y);
    context.strokeStyle = this.exitUnlocked ? "#a7c7ae" : "#b95e3e";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-25, 29);
    context.lineTo(-25, 0);
    context.arc(0, 0, 25, Math.PI, 0);
    context.lineTo(25, 29);
    context.stroke();
    context.fillStyle = this.exitUnlocked ? "rgb(167 199 174 / 30%)" : "rgb(185 94 62 / 24%)";
    context.fillRect(-18, 8, 36, 21);
    context.fillStyle = "#f3f5e9";
    context.font = "700 10px Segoe UI, sans-serif";
    context.textAlign = "center";
    context.fillText(this.exitUnlocked ? "EXIT OPEN" : "LOCKED", 0, 43);
    context.restore();
  }

  drawAttackIndicator(context) {
    const x = WIDTH - 194;
    const y = HUD_BAR_TOP;
    const width = 170;
    const cooldownProgress = 1 - this.attackCooldown / BOOMERANG_ATTACK_COOLDOWN;
    const label = this.attackCooldown > 0
      ? `RECOVERING ${this.attackCooldown.toFixed(1)}s`
      : this.boomerang
        ? this.boomerang.phase === "outbound" ? "BOOMERANG AWAY" : "BOOMERANG RETURNING"
        : "BOOMERANG READY";

    context.fillStyle = "rgb(16 25 35 / 68%)";
    context.fillRect(x, y, width, HUD_BAR_HEIGHT);
    context.fillStyle = "#f3f5e9";
    context.font = "600 11px Segoe UI, sans-serif";
    context.fillText(label, x + 9, y + 14);
    context.fillStyle = "rgb(243 245 233 / 24%)";
    context.fillRect(x + 9, y + 21, width - 18, 5);
    context.fillStyle = this.attackCooldown > 0 ? "#e7c56e" : "#a7c7ae";
    context.fillRect(x + 9, y + 21, (width - 18) * cooldownProgress, 5);
  }

  drawEnemyIndicator(context) {
    context.fillStyle = "rgb(16 25 35 / 68%)";
    context.fillRect(24, HUD_BAR_TOP, 184, HUD_BAR_HEIGHT);
    context.fillStyle = "#f3f5e9";
    context.font = "600 11px Segoe UI, sans-serif";
    context.fillText(`ENEMIES ${this.enemies.length}   DEFEATED ${this.defeatedEnemies}`, 33, 77);
  }

  drawEnemies(context) {
    if (!this.enemySprite.complete || this.enemySprite.naturalWidth === 0) {
      return;
    }

    for (const enemy of this.enemies) {
      const frame = Math.floor(enemy.animationTime * ENEMY_ANIMATION_RATE) % 4;
      context.save();
      context.translate(enemy.x, enemy.y);
      if (enemy.facingLeft) {
        context.scale(-1, 1);
      }

      context.fillStyle = "rgb(21 34 39 / 25%)";
      context.beginPath();
      context.ellipse(0, ENEMY_SPRITE_HEIGHT / 2 - 4, 17, 6, 0, 0, Math.PI * 2);
      context.fill();
      context.drawImage(
        this.enemySprite,
        frame * ENEMY_SPRITE_WIDTH,
        0,
        ENEMY_SPRITE_WIDTH,
        ENEMY_SPRITE_HEIGHT,
        -ENEMY_SPRITE_WIDTH / 2,
        -ENEMY_SPRITE_HEIGHT / 2,
        ENEMY_SPRITE_WIDTH,
        ENEMY_SPRITE_HEIGHT,
      );
      context.restore();
    }
  }

  drawTree(context, x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "#7a5940";
    context.fillRect(-6, -45, 12, 48);
    context.fillStyle = "#31594b";
    context.beginPath();
    context.arc(0, -55, 27, 0, Math.PI * 2);
    context.arc(-18, -43, 19, 0, Math.PI * 2);
    context.arc(18, -43, 19, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawPlayer(context, time) {
    const player = this.player;
    const frame = player.moving ? 1 + Math.floor(time * PLAYER_ANIMATION_RATE) % 3 : 0;
    const facingX = Math.cos(player.facing);
    const facingY = Math.sin(player.facing);

    context.save();
    context.translate(player.x, player.y);

    context.fillStyle = "rgb(21 34 39 / 25%)";
    context.beginPath();
    context.ellipse(0, PLAYER_SPRITE_HEIGHT / 2 - 3, 21, 8, 0, 0, Math.PI * 2);
    context.fill();

    if (Math.abs(facingX) >= Math.abs(facingY)) {
      if (facingX < 0) {
        context.scale(-1, 1);
      }
    } else {
      context.rotate(facingY > 0 ? Math.PI / 2 : -Math.PI / 2);
    }

    if (this.playerSprite.complete && this.playerSprite.naturalWidth > 0) {
      context.drawImage(
        this.playerSprite,
        frame * PLAYER_SPRITE_WIDTH,
        0,
        PLAYER_SPRITE_WIDTH,
        PLAYER_SPRITE_HEIGHT,
        -PLAYER_SPRITE_WIDTH / 2,
        -PLAYER_SPRITE_HEIGHT / 2,
        PLAYER_SPRITE_WIDTH,
        PLAYER_SPRITE_HEIGHT,
      );
    }

    context.restore();
  }

  drawBoomerang(context, time) {
    const boomerang = this.boomerang;
    context.save();
    context.translate(boomerang.x, boomerang.y);
    context.rotate(time * 18);
    context.lineCap = "round";
    context.lineWidth = 10;
    context.strokeStyle = "#b95e3e";
    context.beginPath();
    context.moveTo(-11, -9);
    context.lineTo(0, 0);
    context.lineTo(-11, 9);
    context.stroke();
    context.lineWidth = 3;
    context.strokeStyle = "#f1d38a";
    context.beginPath();
    context.moveTo(-10, -8);
    context.lineTo(-1, 0);
    context.lineTo(-10, 8);
    context.stroke();
    context.restore();
  }

  isOutside(entity) {
    return entity.x < -24 || entity.x > WIDTH + 24 || entity.y < HUD_BOTTOM || entity.y > HEIGHT + 24;
  }

  resizeCanvas() {
    const bounds = this.canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(bounds.width * pixelRatio);
    this.canvas.height = Math.round(bounds.height * pixelRatio);
    this.context.setTransform(
      this.canvas.width / WIDTH,
      0,
      0,
      this.canvas.height / HEIGHT,
      0,
      0,
    );
  }
}
