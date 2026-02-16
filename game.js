const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const statusEl = document.getElementById("status");

const colors = [
  null,
  "#53c9ff", // I
  "#4f6cff", // J
  "#ff9f44", // L
  "#ffe45c", // O
  "#58e07d", // S
  "#c16cff", // T
  "#ff5f84"  // Z
];

const shapes = {
  I: [[1, 1, 1, 1]],
  J: [[2, 0, 0], [2, 2, 2]],
  L: [[0, 0, 3], [3, 3, 3]],
  O: [[4, 4], [4, 4]],
  S: [[0, 5, 5], [5, 5, 0]],
  T: [[0, 6, 0], [6, 6, 6]],
  Z: [[7, 7, 0], [0, 7, 7]]
};

const pieceKeys = Object.keys(shapes);

function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

let board = emptyBoard();
let score = 0;
let lines = 0;
let level = 1;
let dropInterval = 900;
let lastTime = 0;
let dropCounter = 0;
let running = true;
let started = false;

let current = null;
let nextPiece = createPiece();

function createPiece() {
  const key = pieceKeys[(Math.random() * pieceKeys.length) | 0];
  return {
    shape: shapes[key].map((r) => [...r]),
    x: 0,
    y: 0
  };
}

function spawnPiece() {
  current = nextPiece;
  nextPiece = createPiece();
  current.y = 0;
  current.x = ((COLS - current.shape[0].length) / 2) | 0;

  if (collides(current.shape, current.x, current.y)) {
    running = false;
    statusEl.textContent = "Game over. Press R to restart.";
  }
}

function collides(shape, offsetX, offsetY) {
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (!shape[y][x]) continue;
      const bx = offsetX + x;
      const by = offsetY + y;
      if (bx < 0 || bx >= COLS || by >= ROWS) return true;
      if (by >= 0 && board[by][bx]) return true;
    }
  }
  return false;
}

function mergePiece() {
  for (let y = 0; y < current.shape.length; y++) {
    for (let x = 0; x < current.shape[y].length; x++) {
      const value = current.shape[y][x];
      if (!value) continue;
      const by = current.y + y;
      if (by >= 0) board[by][current.x + x] = value;
    }
  }
}

function rotate(shape) {
  const h = shape.length;
  const w = shape[0].length;
  const out = Array.from({ length: w }, () => Array(h).fill(0));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[x][h - 1 - y] = shape[y][x];
    }
  }
  return out;
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every((v) => v !== 0)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      cleared++;
      y++;
    }
  }

  if (cleared > 0) {
    const points = [0, 100, 300, 500, 800];
    score += points[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(120, 900 - (level - 1) * 70);
    updateHud();
  }
}

function move(dir) {
  if (!running) return;
  if (!started) startGame();
  const nx = current.x + dir;
  if (!collides(current.shape, nx, current.y)) {
    current.x = nx;
  }
}

function softDrop() {
  if (!running) return;
  if (!started) startGame();
  const ny = current.y + 1;
  if (!collides(current.shape, current.x, ny)) {
    current.y = ny;
    score += 1;
    updateHud();
  } else {
    lockPiece();
  }
  dropCounter = 0;
}

function hardDrop() {
  if (!running) return;
  if (!started) startGame();
  let distance = 0;
  while (!collides(current.shape, current.x, current.y + 1)) {
    current.y++;
    distance++;
  }
  score += distance * 2;
  lockPiece();
  updateHud();
}

function lockPiece() {
  mergePiece();
  clearLines();
  spawnPiece();
}

function rotateCurrent() {
  if (!running) return;
  if (!started) startGame();
  const rotated = rotate(current.shape);
  let kick = 0;

  while (collides(rotated, current.x + kick, current.y)) {
    kick = kick > 0 ? -(kick + 1) : -(kick - 1);
    if (Math.abs(kick) > rotated[0].length) {
      return;
    }
  }
  current.x += kick;
  current.shape = rotated;
}

function drawCell(ctx, x, y, value, size) {
  ctx.fillStyle = colors[value];
  ctx.fillRect(x * size, y * size, size, size);
  ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
  ctx.fillRect(x * size + 2, y * size + 2, size - 4, 6);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const value = board[y][x];
      if (value) drawCell(boardCtx, x, y, value, BLOCK);
    }
  }

  if (current) {
    for (let y = 0; y < current.shape.length; y++) {
      for (let x = 0; x < current.shape[y].length; x++) {
        const value = current.shape[y][x];
        if (value) drawCell(boardCtx, current.x + x, current.y + y, value, BLOCK);
      }
    }
  }

  boardCtx.strokeStyle = "rgba(255,255,255,0.08)";
  for (let x = 1; x < COLS; x++) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * BLOCK, 0);
    boardCtx.lineTo(x * BLOCK, ROWS * BLOCK);
    boardCtx.stroke();
  }
  for (let y = 1; y < ROWS; y++) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * BLOCK);
    boardCtx.lineTo(COLS * BLOCK, y * BLOCK);
    boardCtx.stroke();
  }
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = nextPiece.shape;
  const size = 24;
  const offsetX = ((nextCanvas.width / size - shape[0].length) / 2) | 0;
  const offsetY = ((nextCanvas.height / size - shape.length) / 2) | 0;

  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (shape[y][x]) {
        drawCell(nextCtx, offsetX + x, offsetY + y, shape[y][x], size);
      }
    }
  }
}

function updateHud() {
  scoreEl.textContent = String(score);
  linesEl.textContent = String(lines);
  levelEl.textContent = String(level);
}

function resetGame() {
  board = emptyBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 900;
  dropCounter = 0;
  lastTime = 0;
  running = true;
  started = false;
  nextPiece = createPiece();
  spawnPiece();
  updateHud();
  statusEl.textContent = "Press any arrow key or Space to start.";
}

function startGame() {
  started = true;
  statusEl.textContent = "Running";
}

function togglePause() {
  if (!running) return;
  started = !started;
  statusEl.textContent = started ? "Running" : "Paused";
}

function gameLoop(time = 0) {
  const delta = time - lastTime;
  lastTime = time;

  if (running && started) {
    dropCounter += delta;
    if (dropCounter >= dropInterval) {
      if (!collides(current.shape, current.x, current.y + 1)) {
        current.y++;
      } else {
        lockPiece();
      }
      dropCounter = 0;
    }
  }

  drawBoard();
  drawNext();
  requestAnimationFrame(gameLoop);
}

document.addEventListener("keydown", (e) => {
  switch (e.code) {
    case "ArrowLeft":
      e.preventDefault();
      move(-1);
      break;
    case "ArrowRight":
      e.preventDefault();
      move(1);
      break;
    case "ArrowDown":
      e.preventDefault();
      softDrop();
      break;
    case "ArrowUp":
      e.preventDefault();
      rotateCurrent();
      break;
    case "Space":
      e.preventDefault();
      hardDrop();
      break;
    case "KeyP":
      togglePause();
      break;
    case "KeyR":
      resetGame();
      break;
    default:
      break;
  }
});

document.querySelectorAll(".touch button").forEach((btn) => {
  const action = btn.dataset.action;
  btn.addEventListener("click", () => {
    if (action === "left") move(-1);
    if (action === "right") move(1);
    if (action === "down") softDrop();
    if (action === "rotate") rotateCurrent();
    if (action === "drop") hardDrop();
  });
});

resetGame();
gameLoop();
