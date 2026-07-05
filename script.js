/**
 * Snake Game — Vanilla JavaScript
 * --------------------------------
 * Wrap-around walls, menu screen, countdown, and smooth game loop.
 * No external libraries required.
 */

// ============================================
// DOM references
// ============================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const finalScoreEl = document.getElementById("finalScore");
const gameOverHighScoreEl = document.getElementById("gameOverHighScore");
const newHighScoreMsg = document.getElementById("newHighScoreMsg");

const menuOverlay = document.getElementById("menuOverlay");
const startBtn = document.getElementById("startBtn");
const instructionsBtn = document.getElementById("instructionsBtn");

const instructionsOverlay = document.getElementById("instructionsOverlay");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");

const countdownOverlay = document.getElementById("countdownOverlay");
const countdownNumber = document.getElementById("countdownNumber");

const gameOverOverlay = document.getElementById("gameOverOverlay");
const playAgainBtn = document.getElementById("playAgainBtn");

// ============================================
// Game configuration
// ============================================
const GRID_SIZE = 20;
const TICK_RATE = 175;       // Balanced speed — between original (130) and slow (240)
const INITIAL_SNAKE_LENGTH = 3;
const COUNTDOWN_SECONDS = 3;

// Three clearly distinct food colors — red, blue, orange only
const FOOD_COLORS = [
  { name: "red",    fill: "#ff2d2d", glow: "rgba(255, 45, 45, 0.85)" },
  { name: "blue",   fill: "#2d7dff", glow: "rgba(45, 125, 255, 0.85)" },
  { name: "orange", fill: "#ff7a00", glow: "rgba(255, 122, 0, 0.85)" },
];

const HIGH_SCORE_KEY = "snakeHighScore";

const DEFAULT_SNAKE_COLOR = {
  fill: "#3dd68c",
  glow: "rgba(61, 214, 140, 0.6)",
};

// Direction vectors: [x, y] change per move
const DIRECTIONS = {
  ArrowUp:    { x: 0, y: -1 },
  ArrowDown:  { x: 0, y: 1 },
  ArrowLeft:  { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

// Game phases: menu → countdown → playing → game over
const STATE = {
  MENU: "menu",
  COUNTDOWN: "countdown",
  PLAYING: "playing",
  GAME_OVER: "gameOver",
};

// ============================================
// Game state
// ============================================
let snake = [];
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };
let food = { x: 0, y: 0, color: FOOD_COLORS[0] };
let snakeColor = { ...DEFAULT_SNAKE_COLOR };
let score = 0;
let highScore = 0;
let gameState = STATE.MENU;
let lastTickTime = 0;
let animationFrameId = null;
let cellSize = 0;

// ============================================
// Canvas setup
// ============================================
function resizeCanvas() {
  const displaySize = canvas.clientWidth;
  canvas.width = displaySize;
  canvas.height = displaySize;
  cellSize = canvas.width / GRID_SIZE;
}

// ============================================
// Reset board for a new round (does not start moving)
// ============================================
function resetBoard() {
  const startX = Math.floor(GRID_SIZE / 2);
  const startY = Math.floor(GRID_SIZE / 2);

  snake = [];
  for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
    snake.push({ x: startX - i, y: startY });
  }

  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };
  score = 0;
  snakeColor = { ...DEFAULT_SNAKE_COLOR };

  updateScoreDisplay();
  spawnFood();
}

// ============================================
// Overlay helpers
// ============================================
function showOverlay(el) {
  el.classList.remove("hidden");
}

function hideOverlay(el) {
  el.classList.add("hidden");
}

function showMenu() {
  gameState = STATE.MENU;
  hideOverlay(gameOverOverlay);
  hideOverlay(countdownOverlay);
  hideOverlay(instructionsOverlay);
  showOverlay(menuOverlay);
}

function showInstructions() {
  hideOverlay(menuOverlay);
  showOverlay(instructionsOverlay);
}

function hideInstructions() {
  hideOverlay(instructionsOverlay);
  if (gameState === STATE.MENU) {
    showOverlay(menuOverlay);
  }
}

// ============================================
// Start game with 3 → 2 → 1 countdown
// ============================================
function beginGameWithCountdown() {
  hideOverlay(menuOverlay);
  hideOverlay(gameOverOverlay);
  hideOverlay(instructionsOverlay);

  resetBoard();
  gameState = STATE.COUNTDOWN;
  lastTickTime = performance.now();

  let count = COUNTDOWN_SECONDS;
  countdownNumber.textContent = count;
  showOverlay(countdownOverlay);

  // Re-trigger pulse animation each second
  countdownNumber.style.animation = "none";
  void countdownNumber.offsetWidth;
  countdownNumber.style.animation = "";

  const countdownInterval = setInterval(() => {
    count -= 1;

    if (count > 0) {
      countdownNumber.textContent = count;
      countdownNumber.style.animation = "none";
      void countdownNumber.offsetWidth;
      countdownNumber.style.animation = "";
    } else {
      clearInterval(countdownInterval);
      hideOverlay(countdownOverlay);
      gameState = STATE.PLAYING;
      lastTickTime = performance.now();
    }
  }, 1000);
}

// ============================================
// Main game loop
// ============================================
function gameLoop(currentTime) {
  // Only move the snake while actively playing
  if (gameState === STATE.PLAYING && currentTime - lastTickTime >= TICK_RATE) {
    update();
    lastTickTime = currentTime;
  }

  draw();
  animationFrameId = requestAnimationFrame(gameLoop);
}

// ============================================
// Wrap position when snake hits a wall
// ============================================
function wrapPosition(x, y) {
  return {
    x: (x + GRID_SIZE) % GRID_SIZE,
    y: (y + GRID_SIZE) % GRID_SIZE,
  };
}

// ============================================
// Update — move snake, check collisions, eat food
// ============================================
function update() {
  direction = { ...nextDirection };

  const head = snake[0];
  const rawHead = {
    x: head.x + direction.x,
    y: head.y + direction.y,
  };

  // Wrap to opposite side instead of dying on walls
  const newHead = wrapPosition(rawHead.x, rawHead.y);

  const willEat = newHead.x === food.x && newHead.y === food.y;
  const bodyToCheck = willEat ? snake.length : snake.length - 1;

  // Self collision is the only way to lose
  for (let i = 0; i < bodyToCheck; i++) {
    if (snake[i].x === newHead.x && snake[i].y === newHead.y) {
      endGame();
      return;
    }
  }

  snake.unshift(newHead);

  if (willEat) {
    // Snake grows by 1 block (tail is not removed) and takes the food's color
    snakeColor = { ...food.color };
    score += 10;
    updateScoreDisplay(true);
    spawnFood();
  } else {
    snake.pop();
  }
}

// ============================================
// Draw — render grid, snake, and food
// ============================================
function draw() {
  ctx.fillStyle = "#1a2332";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawGrid();

  // Only show food once the game has started or finished a round
  if (gameState !== STATE.MENU) {
    drawFood();
  }

  drawSnake();
}

function drawGrid() {
  ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
  ctx.lineWidth = 1;

  for (let i = 0; i <= GRID_SIZE; i++) {
    const pos = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(canvas.width, pos);
    ctx.stroke();
  }
}

function drawSnake() {
  snake.forEach((segment, index) => {
    const padding = cellSize * 0.08;
    const x = segment.x * cellSize + padding;
    const y = segment.y * cellSize + padding;
    const size = cellSize - padding * 2;
    const radius = size * 0.25;

    if (index === 0) {
      ctx.fillStyle = snakeColor.fill;
      ctx.shadowColor = snakeColor.glow;
      ctx.shadowBlur = 8;
    } else {
      const fade = 1 - (index / snake.length) * 0.35;
      ctx.fillStyle = hexToRgba(snakeColor.fill, fade);
      ctx.shadowBlur = 0;
    }

    roundRect(ctx, x, y, size, size, radius);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

/** Convert hex color to rgba string for body fade effect */
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawFood() {
  const padding = cellSize * 0.15;
  const x = food.x * cellSize + padding;
  const y = food.y * cellSize + padding;
  const size = cellSize - padding * 2;
  const pulse = 0.5 + Math.sin(performance.now() / 200) * 0.5;

  ctx.fillStyle = food.color.fill;
  ctx.shadowColor = food.color.glow;
  ctx.shadowBlur = 6 + pulse * 6;

  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

// ============================================
// Food spawning — never the same color twice in a row
// ============================================
function pickFoodColor(excludeColor) {
  const options = excludeColor
    ? FOOD_COLORS.filter((c) => c.name !== excludeColor.name)
    : FOOD_COLORS;

  return { ...options[Math.floor(Math.random() * options.length)] };
}

function spawnFood() {
  let newFood;
  let onSnake;

  do {
    newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
      color: pickFoodColor(food.color),
    };
    onSnake = snake.some(
      (segment) => segment.x === newFood.x && segment.y === newFood.y
    );
  } while (onSnake);

  food = newFood;
}

// ============================================
// High score (saved in browser storage)
// ============================================
function loadHighScore() {
  const saved = localStorage.getItem(HIGH_SCORE_KEY);
  highScore = saved ? parseInt(saved, 10) : 0;
  if (Number.isNaN(highScore)) highScore = 0;
  updateHighScoreDisplay();
}

function updateHighScoreDisplay(animate = false) {
  highScoreEl.textContent = highScore;

  if (animate) {
    highScoreEl.classList.remove("score-value-highscore-pop");
    void highScoreEl.offsetWidth;
    highScoreEl.classList.add("score-value-highscore-pop");
  }
}

function maybeUpdateHighScore() {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
    updateHighScoreDisplay(true);
    return true;
  }
  return false;
}

// ============================================
// Score and game over
// ============================================
function updateScoreDisplay(animate = false) {
  scoreEl.textContent = score;

  if (animate) {
    scoreEl.classList.remove("score-pop");
    void scoreEl.offsetWidth;
    scoreEl.classList.add("score-pop");
  }
}

function endGame() {
  gameState = STATE.GAME_OVER;
  const isNewRecord = maybeUpdateHighScore();

  finalScoreEl.textContent = score;
  gameOverHighScoreEl.textContent = highScore;

  if (isNewRecord) {
    newHighScoreMsg.classList.remove("hidden");
  } else {
    newHighScoreMsg.classList.add("hidden");
  }

  showOverlay(gameOverOverlay);
}

// ============================================
// Input handling
// ============================================
function handleKeyDown(event) {
  const newDir = DIRECTIONS[event.key];
  if (!newDir) return;

  event.preventDefault();

  // Only accept movement during active gameplay
  if (gameState !== STATE.PLAYING) return;

  const isOpposite =
    newDir.x === -direction.x && newDir.y === -direction.y;

  if (!isOpposite) {
    nextDirection = { ...newDir };
  }
}

// ============================================
// Event listeners
// ============================================
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("resize", () => {
  resizeCanvas();
  draw();
});

startBtn.addEventListener("click", beginGameWithCountdown);
instructionsBtn.addEventListener("click", showInstructions);
closeInstructionsBtn.addEventListener("click", hideInstructions);
playAgainBtn.addEventListener("click", beginGameWithCountdown);

// ============================================
// Boot — show menu, draw idle board, no auto-start
// ============================================
resizeCanvas();
loadHighScore();
resetBoard();
showMenu();
animationFrameId = requestAnimationFrame(gameLoop);
