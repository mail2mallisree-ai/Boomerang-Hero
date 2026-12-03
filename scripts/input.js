const MOVEMENT_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: 720, y: 270 };
    this.throwRequested = false;

    window.addEventListener("keydown", (event) => {
      if (MOVEMENT_KEYS.has(event.code) || event.code === "Space") {
        event.preventDefault();
      }

      this.keys.add(event.code);
      if (event.code === "Space" && !event.repeat) {
        this.throwRequested = true;
      }
    });

    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("pointermove", (event) => {
      this.updatePointer(event);
    });

    canvas.addEventListener("pointerdown", (event) => {
      this.updatePointer(event);
      this.throwRequested = true;
      canvas.focus();
    });
  }

  updatePointer(event) {
    const bounds = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - bounds.left) / bounds.width) * 960;
    this.pointer.y = ((event.clientY - bounds.top) / bounds.height) * 540;
  }

  consumeThrowRequest() {
    const requested = this.throwRequested;
    this.throwRequested = false;
    return requested;
  }
}
