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
    this.throwRequest = null;
    this.interactRequested = false;
    this.restartRequested = false;

    window.addEventListener("keydown", (event) => {
      if (MOVEMENT_KEYS.has(event.code) || event.code === "Space" || event.code === "KeyR") {
        event.preventDefault();
      }

      this.keys.add(event.code);
      if (event.code === "Space" && !event.repeat) {
        this.throwRequest = { type: "direction" };
      }
      if (event.code === "KeyE" && !event.repeat) {
        this.interactRequested = true;
      }
      if (event.code === "KeyR" && !event.repeat) {
        this.restartRequested = true;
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
      this.throwRequest = {
        type: "pointer",
        x: this.pointer.x,
        y: this.pointer.y,
      };
      canvas.focus();
    });
  }

  updatePointer(event) {
    const bounds = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - bounds.left) / bounds.width) * 960;
    this.pointer.y = ((event.clientY - bounds.top) / bounds.height) * 540;
  }

  consumeThrowRequest() {
    const request = this.throwRequest;
    this.throwRequest = null;
    return request;
  }

  consumeInteractRequest() {
    const requested = this.interactRequested;
    this.interactRequested = false;
    return requested;
  }

  consumeRestartRequest() {
    const requested = this.restartRequested;
    this.restartRequested = false;
    return requested;
  }

  reset() {
    this.keys.clear();
    this.throwRequest = null;
    this.interactRequested = false;
    this.restartRequested = false;
  }
}
