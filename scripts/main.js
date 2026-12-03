import { Game } from "./game.js";
import { Input } from "./input.js";

const canvas = document.querySelector("#game-canvas");
const status = document.querySelector("#game-status");

if (!(canvas instanceof HTMLCanvasElement) || !(status instanceof HTMLElement)) {
  throw new Error("Boomerang Hero could not find its canvas or status element.");
}

const input = new Input(canvas);
const game = new Game(canvas, input, status);
game.start();
