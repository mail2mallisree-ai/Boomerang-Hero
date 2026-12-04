import { Game } from "./game.js";
import { Input } from "./input.js";

const canvas = document.querySelector("#game-canvas");
const hud = {
  level: document.querySelector("#hud-level"),
  score: document.querySelector("#hud-score"),
  time: document.querySelector("#hud-time"),
  resources: document.querySelector("#hud-resources"),
  objective: document.querySelector("#hud-objective"),
  status: document.querySelector("#game-status"),
  restart: document.querySelector("#restart-button"),
};

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !Object.values(hud).every((element) => element instanceof HTMLElement)
) {
  throw new Error("Boomerang Hero could not find its canvas or HUD elements.");
}

const input = new Input(canvas);
const game = new Game(canvas, input, hud);
game.start();
