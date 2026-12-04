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

export class Game {
  constructor(canvas, input, statusElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.input = input;
    this.statusElement = statusElement;
    this.player = { x: WIDTH / 2, y: HEIGHT / 2, facing: 0, moving: false };
    this.playerSprite = new Image();
    this.playerSprite.addEventListener("error", () => {
      this.statusElement.textContent = "Player sprite failed to load.";
    }, { once: true });
    this.playerSprite.src = new URL("../assets/player-sprites.svg", import.meta.url).href;
    this.boomerang = null;
    this.attackCooldown = 0;
    this.lastTime = 0;
    this.animationFrame = 0;

    if (!this.context) {
      throw new Error("Boomerang Hero requires a browser with Canvas 2D support.");
    }

    this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
    this.resizeObserver.observe(canvas);
    this.resizeCanvas();
  }

  start() {
    this.animationFrame = requestAnimationFrame((time) => this.tick(time));
  }

  tick(time) {
    const deltaTime = this.lastTime === 0 ? 0 : Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;

    this.update(deltaTime);
    this.draw(time / 1000);
    this.animationFrame = requestAnimationFrame((nextTime) => this.tick(nextTime));
  }

  update(deltaTime) {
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
    }

    this.player.x = Math.max(PLAYER_RADIUS, Math.min(WIDTH - PLAYER_RADIUS, this.player.x));
    this.player.y = Math.max(46 + PLAYER_RADIUS, Math.min(HEIGHT - PLAYER_RADIUS, this.player.y));

    const throwRequest = this.input.consumeThrowRequest();
    if (throwRequest && !this.boomerang && this.attackCooldown === 0) {
      const angle = this.getThrowAngle(throwRequest);
      this.boomerang = {
        x: this.player.x,
        y: this.player.y,
        angle,
        phase: "outbound",
        age: 0,
      };
      this.player.facing = angle;
      this.attackCooldown = BOOMERANG_ATTACK_COOLDOWN;
      this.statusElement.textContent = "Boomerang away!";
    } else if (throwRequest && !this.boomerang) {
      this.statusElement.textContent = `Recovering: ${this.attackCooldown.toFixed(1)}s`;
    }

    if (!this.boomerang) {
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
        this.boomerang = null;
        this.attackCooldown = BOOMERANG_ATTACK_COOLDOWN;
        this.statusElement.textContent = "Boomerang caught! Recovering.";
        return;
      }

      const returnAngle = Math.atan2(offsetY, offsetX);
      const travelDistance = Math.min(BOOMERANG_RETURN_SPEED * deltaTime, distance);
      boomerang.angle = returnAngle;
      boomerang.x += Math.cos(returnAngle) * travelDistance;
      boomerang.y += Math.sin(returnAngle) * travelDistance;
    }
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
    this.drawAttackIndicator(context);
    this.drawPlayer(context, time);

    if (this.boomerang) {
      this.drawBoomerang(context, time);
    }
  }

  drawBackdrop(context, time) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#244950");
    sky.addColorStop(1, "#8ca66d");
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
    context.fillText("THE SUNNY OUTBACK", 24, 29);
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

  drawAttackIndicator(context) {
    const x = WIDTH - 194;
    const y = 56;
    const width = 170;
    const cooldownProgress = 1 - this.attackCooldown / BOOMERANG_ATTACK_COOLDOWN;
    const label = this.attackCooldown > 0
      ? `RECOVERING ${this.attackCooldown.toFixed(1)}s`
      : this.boomerang
        ? this.boomerang.phase === "outbound" ? "BOOMERANG AWAY" : "BOOMERANG RETURNING"
        : "BOOMERANG READY";

    context.fillStyle = "rgb(16 25 35 / 68%)";
    context.fillRect(x, y, width, 34);
    context.fillStyle = "#f3f5e9";
    context.font = "600 11px Segoe UI, sans-serif";
    context.fillText(label, x + 9, y + 14);
    context.fillStyle = "rgb(243 245 233 / 24%)";
    context.fillRect(x + 9, y + 21, width - 18, 5);
    context.fillStyle = this.attackCooldown > 0 ? "#e7c56e" : "#a7c7ae";
    context.fillRect(x + 9, y + 21, (width - 18) * cooldownProgress, 5);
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
    return entity.x < -24 || entity.x > WIDTH + 24 || entity.y < 46 || entity.y > HEIGHT + 24;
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
