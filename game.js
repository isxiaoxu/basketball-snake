/*
 * 篮球贪吃蛇 —— 网页版
 *
 * 代码分成几块，从上往下读即可：
 * 1. 常量与页面元素
 * 2. 游戏状态与数据
 * 3. 开始 / 暂停 / 结束
 * 4. 输入（键盘、方向键、滑动）
 * 5. 游戏主循环
 * 6. Canvas 绘制
 */

(() => {
  "use strict";

  // ========================================================
  // 1. 常量与页面元素
  // ========================================================
  const COLS = 24;
  const ROWS = 20;
  const CELL = 26;
  const BOARD_WIDTH = COLS * CELL;
  const BOARD_HEIGHT = ROWS * CELL;

  const START_DELAY = 140; // 初始每走一格需要的毫秒数
  const MIN_DELAY = 65;    // 速度上限
  const BEST_SCORE_KEY = "basketballSnakeBest";
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const DEFAULT_DIRECTION = Object.freeze({ x: 1, y: 0 });
  const DIRECTION_MAP = Object.freeze({
    up: Object.freeze({ x: 0, y: -1 }),
    down: Object.freeze({ x: 0, y: 1 }),
    left: Object.freeze({ x: -1, y: 0 }),
    right: Object.freeze({ x: 1, y: 0 }),
  });
  const KEY_DIRECTIONS = Object.freeze({
    arrowup: DIRECTION_MAP.up,
    w: DIRECTION_MAP.up,
    arrowdown: DIRECTION_MAP.down,
    s: DIRECTION_MAP.down,
    arrowleft: DIRECTION_MAP.left,
    a: DIRECTION_MAP.left,
    arrowright: DIRECTION_MAP.right,
    d: DIRECTION_MAP.right,
  });

  const BODY_START = [104, 224, 143];
  const BODY_END = [31, 117, 91];

  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d");

  const gameCard = document.querySelector("#gameCard");
  const scoreElement = document.querySelector("#score");
  const bestElement = document.querySelector("#best");
  const statusText = document.querySelector("#statusText");
  const pauseButton = document.querySelector("#pauseButton");
  const restartButton = document.querySelector("#restartButton");
  const overlay = document.querySelector("#overlay");
  const overlayCard = document.querySelector("#overlayCard");
  const overlayKicker = document.querySelector("#overlayKicker");
  const overlayTitle = document.querySelector("#overlayTitle");
  const overlayText = document.querySelector("#overlayText");
  const overlayButton = document.querySelector("#overlayButton");
  const overlayHint = document.querySelector("#overlayHint");

  // ========================================================
  // 2. 游戏状态与数据
  // ========================================================
  let state = "ready";
  let snake = [];
  let food = null;
  let direction = { ...DEFAULT_DIRECTION };
  let inputQueue = [];
  let score = 0;
  let best = loadBestScore();
  let recordThisRun = false;
  let stepDelay = START_DELAY;
  let accumulator = 0;
  let lastFrameTime = 0;
  let particles = [];
  let swipeStart = null;

  init();

  function init() {
    resizeCanvas();
    prepareRound(DEFAULT_DIRECTION);
    setState("ready");
    bindEvents();
    requestAnimationFrame(frame);
  }

  function prepareRound(startDirection) {
    direction = { x: startDirection.x, y: startDirection.y };
    snake = createSnake(direction);
    inputQueue = [];
    score = 0;
    recordThisRun = false;
    stepDelay = START_DELAY;
    accumulator = 0;
    particles = [];
    spawnFood();
    updateScoreboard();
  }

  function createSnake(startDirection) {
    const head = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
    const body = [head];

    for (let i = 1; i < 3; i += 1) {
      body.push({
        x: head.x - startDirection.x * i,
        y: head.y - startDirection.y * i,
      });
    }
    return body;
  }

  function loadBestScore() {
    try {
      const saved = Number.parseInt(localStorage.getItem(BEST_SCORE_KEY), 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore() {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(best));
    } catch {
      // 浏览器禁用本地存储时，最高分只保留在本次页面中。
    }
  }

  // ========================================================
  // 3. 开始 / 暂停 / 结束
  // ========================================================
  function startGame(startDirection = DEFAULT_DIRECTION) {
    prepareRound(startDirection);
    setState("running");
    overlayButton.blur();
  }

  function setState(nextState) {
    state = nextState;
    accumulator = 0;
    renderInterface();
  }

  function endGame(won = false) {
    setState(won ? "won" : "over");
  }

  function renderInterface() {
    gameCard.dataset.state = state;

    const statusLabels = {
      ready: "等待开始",
      running: "进行中",
      paused: "已暂停",
      over: "游戏结束",
      won: "全部吃掉",
    };
    statusText.textContent = statusLabels[state];

    const canPause = state === "running" || state === "paused";
    pauseButton.disabled = !canPause;
    pauseButton.textContent = state === "paused" ? "继续" : "暂停";

    const hidden = state === "running";
    overlay.classList.toggle("is-hidden", hidden);
    overlay.setAttribute("aria-hidden", String(hidden));

    const content = getOverlayContent();
    overlayCard.dataset.tone = content.tone;
    overlayKicker.textContent = content.kicker;
    overlayTitle.textContent = content.title;
    overlayText.textContent = content.text;
    overlayButton.textContent = content.button;
    overlayHint.textContent = content.hint;
  }

  function getOverlayContent() {
    if (state === "paused") {
      return {
        tone: "paused",
        kicker: "游戏暂停",
        title: "休息一下",
        text: "时间停住了，准备好后继续。",
        button: "继续游戏",
        hint: "按空格或点击按钮继续",
      };
    }

    if (state === "over") {
      return {
        tone: "over",
        kicker: recordThisRun ? "NEW BEST" : "GAME OVER",
        title: recordThisRun ? "新纪录！" : "游戏结束",
        text: `本局得分 ${score} 分，最高分 ${best} 分。`,
        button: "再来一局",
        hint: "按 R / 空格快速重开",
      };
    }

    if (state === "won") {
      return {
        tone: "won",
        kicker: "PERFECT",
        title: "全部吃掉啦！",
        text: `最终得分 ${score} 分，你已经填满整个球场。`,
        button: "再来一局",
        hint: "按 R / 空格重新开始",
      };
    }

    return {
      tone: "ready",
      kicker: "准备开始",
      title: "准备好了吗？",
      text: "控制小蛇吃掉篮球，撞墙或咬到自己就结束。",
      button: "开始游戏",
      hint: "也可以按方向键 / WASD 开始",
    };
  }

  // ========================================================
  // 4. 输入（键盘、方向键、滑动）
  // ========================================================
  function bindEvents() {
    document.addEventListener("keydown", handleKeyDown);

    overlayButton.addEventListener("click", () => {
      if (state === "paused") {
        setState("running");
      } else {
        startGame(DEFAULT_DIRECTION);
      }
      overlayButton.blur();
    });

    pauseButton.addEventListener("click", () => {
      if (state === "running") {
        setState("paused");
      } else if (state === "paused") {
        setState("running");
      }
      pauseButton.blur();
    });

    restartButton.addEventListener("click", () => {
      startGame(DEFAULT_DIRECTION);
      restartButton.blur();
    });

    document.querySelectorAll("[data-dir]").forEach((button) => {
      button.addEventListener("click", () => {
        const directionFromButton = DIRECTION_MAP[button.dataset.dir];
        if (directionFromButton) {
          handleDirection(directionFromButton);
        }
        button.blur();
      });
    });

    canvas.addEventListener("pointerdown", handleSwipeStart);
    canvas.addEventListener("pointerup", handleSwipeEnd);
    canvas.addEventListener("pointercancel", () => {
      swipeStart = null;
    });

    window.addEventListener("resize", resizeCanvas, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state === "running") {
        setState("paused");
      }
    });
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    const isSpace = event.code === "Space" || key === " ";
    const targetIsButton =
      event.target instanceof HTMLElement && Boolean(event.target.closest("button"));

    // 按钮自己处理空格和回车，避免和全局快捷键重复触发。
    if ((isSpace || key === "enter") && targetIsButton) {
      return;
    }

    const requestedDirection = KEY_DIRECTIONS[key];
    if (requestedDirection) {
      event.preventDefault();
      if (!event.repeat) {
        handleDirection(requestedDirection);
      }
      return;
    }

    if (isSpace) {
      event.preventDefault();
      if (!event.repeat) {
        togglePauseOrStart();
      }
      return;
    }

    if (key === "r") {
      event.preventDefault();
      if (!event.repeat) {
        startGame(DEFAULT_DIRECTION);
      }
      return;
    }

    if (key === "escape" || key === "p") {
      event.preventDefault();
      if (!event.repeat) {
        if (state === "running") {
          setState("paused");
        } else if (state === "paused") {
          setState("running");
        }
      }
    }
  }

  function handleDirection(requestedDirection) {
    if (state === "ready") {
      startGame(requestedDirection);
      return;
    }

    if (state === "paused") {
      setState("running");
      queueDirection(requestedDirection);
      return;
    }

    if (state === "running") {
      queueDirection(requestedDirection);
    }
  }

  function queueDirection(requestedDirection) {
    const reference = inputQueue.length > 0
      ? inputQueue[inputQueue.length - 1]
      : direction;

    const isSame =
      requestedDirection.x === reference.x && requestedDirection.y === reference.y;
    const isOpposite =
      requestedDirection.x === -reference.x && requestedDirection.y === -reference.y;

    if (!isSame && !isOpposite && inputQueue.length < 2) {
      inputQueue.push({ x: requestedDirection.x, y: requestedDirection.y });
    }
  }

  function togglePauseOrStart() {
    if (state === "running") {
      setState("paused");
    } else if (state === "paused") {
      setState("running");
    } else {
      startGame(DEFAULT_DIRECTION);
    }
  }

  function handleSwipeStart(event) {
    if (state !== "running" || !event.isPrimary) {
      return;
    }
    swipeStart = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    canvas.setPointerCapture?.(event.pointerId);
  }

  function handleSwipeEnd(event) {
    if (!swipeStart || swipeStart.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) {
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      handleDirection(dx > 0 ? DIRECTION_MAP.right : DIRECTION_MAP.left);
    } else {
      handleDirection(dy > 0 ? DIRECTION_MAP.down : DIRECTION_MAP.up);
    }
  }

  // ========================================================
  // 5. 游戏主循环
  // ========================================================
  function frame(now) {
    if (lastFrameTime === 0) {
      lastFrameTime = now;
    }

    // 限制单帧时间，避免切换标签页回来后蛇瞬移。
    const delta = Math.min(now - lastFrameTime, 80);
    lastFrameTime = now;

    if (state === "running") {
      accumulator += delta;
      let steps = 0;

      while (accumulator >= stepDelay && state === "running" && steps < 5) {
        accumulator -= stepDelay;
        stepGame(now);
        steps += 1;
      }
    }

    draw(now);
    requestAnimationFrame(frame);
  }

  function stepGame(now) {
    if (inputQueue.length > 0) {
      direction = inputQueue.shift();
    }

    const head = snake[0];
    const nextHead = {
      x: head.x + direction.x,
      y: head.y + direction.y,
    };

    const hitWall =
      nextHead.x < 0 ||
      nextHead.x >= COLS ||
      nextHead.y < 0 ||
      nextHead.y >= ROWS;

    if (hitWall) {
      endGame(false);
      return;
    }

    const willEat = food !== null && sameCell(nextHead, food);
    // 不吃篮球时，尾巴也会向前移动，所以尾格不算碰撞。
    const bodyToCheck = willEat ? snake : snake.slice(0, -1);

    if (bodyToCheck.some((segment) => sameCell(segment, nextHead))) {
      endGame(false);
      return;
    }

    snake.unshift(nextHead);

    if (!willEat) {
      snake.pop();
      return;
    }

    const eatenFood = { x: food.x, y: food.y };
    const previousBest = best;

    food = null;
    score += 1;
    stepDelay = Math.max(MIN_DELAY, START_DELAY - score * 4);

    if (score > best) {
      best = score;
      recordThisRun = true;
      saveBestScore();
    }

    updateScoreboard(true, score > previousBest);
    addBurst(eatenFood, now);

    if (!spawnFood()) {
      endGame(true);
    }
  }

  function spawnFood() {
    const occupied = new Set(snake.map((segment) => `${segment.x},${segment.y}`));
    const freeCells = [];

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!occupied.has(`${x},${y}`)) {
          freeCells.push({ x, y });
        }
      }
    }

    if (freeCells.length === 0) {
      food = null;
      return false;
    }

    food = freeCells[Math.floor(Math.random() * freeCells.length)];
    return true;
  }

  function updateScoreboard(bump = false, newRecord = false) {
    scoreElement.textContent = String(score);
    bestElement.textContent = String(best);

    if (bump) {
      bumpElement(scoreElement);
      if (newRecord) {
        bumpElement(bestElement);
      }
    }
  }

  function bumpElement(element) {
    element.classList.remove("is-bumping");
    void element.offsetWidth; // 强制浏览器重排，让动画可以重新播放
    element.classList.add("is-bumping");
    element.addEventListener(
      "animationend",
      () => element.classList.remove("is-bumping"),
      { once: true },
    );
  }

  function sameCell(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  // ========================================================
  // 6. Canvas 绘制
  // ========================================================
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(BOARD_WIDTH * dpr);
    canvas.height = Math.round(BOARD_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
  }

  function draw(now) {
    drawBoard();
    drawFood(now);
    drawSnake();
    drawParticles(now);
  }

  function drawBoard() {
    const background = ctx.createLinearGradient(0, 0, 0, BOARD_HEIGHT);
    background.addColorStop(0, "#12232d");
    background.addColorStop(0.55, "#0f1c25");
    background.addColorStop(1, "#0c171e");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    const glow = ctx.createRadialGradient(
      BOARD_WIDTH * 0.5, BOARD_HEIGHT * 0.44, 10,
      BOARD_WIDTH * 0.5, BOARD_HEIGHT * 0.44, BOARD_WIDTH * 0.62,
    );
    glow.addColorStop(0, "rgba(255, 159, 28, 0.035)");
    glow.addColorStop(1, "rgba(255, 159, 28, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    ctx.save();
    ctx.strokeStyle = "rgba(126, 154, 168, 0.075)";
    ctx.lineWidth = 1;

    for (let x = CELL; x < BOARD_WIDTH; x += CELL) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, BOARD_HEIGHT);
      ctx.stroke();
    }

    for (let y = CELL; y < BOARD_HEIGHT; y += CELL) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(BOARD_WIDTH, y + 0.5);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(BOARD_WIDTH / 2, BOARD_HEIGHT / 2, 74, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(126, 154, 168, 0.055)";
    ctx.stroke();
    ctx.restore();
  }

  function drawFood(now) {
    if (!food) {
      return;
    }

    const x = (food.x + 0.5) * CELL;
    const y = (food.y + 0.5) * CELL;
    const pulse = REDUCED_MOTION ? 1 : 1 + Math.sin(now / 260) * 0.065;
    const glowRadius = 22 * pulse;

    const glow = ctx.createRadialGradient(x, y, 2, x, y, glowRadius);
    glow.addColorStop(0, "rgba(255, 159, 28, 0.34)");
    glow.addColorStop(0.55, "rgba(255, 159, 28, 0.12)");
    glow.addColorStop(1, "rgba(255, 159, 28, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '21px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText("🏀", 0, 1);
    ctx.restore();
  }

  function drawSnake() {
    if (snake.length === 0) {
      return;
    }

    const centers = snake.map((segment) => ({
      x: (segment.x + 0.5) * CELL,
      y: (segment.y + 0.5) * CELL,
    }));

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // 先画整条蛇的深色描边
    ctx.beginPath();
    ctx.moveTo(centers[0].x, centers[0].y);
    for (let i = 1; i < centers.length; i += 1) {
      ctx.lineTo(centers[i].x, centers[i].y);
    }
    ctx.strokeStyle = "#082e23";
    ctx.lineWidth = CELL - 1;
    ctx.stroke();

    // 再从尾巴到头画渐变色的身体，圆角连接让转弯处更自然。
    const lastIndex = centers.length - 1;
    for (let i = lastIndex; i > 0; i -= 1) {
      const t = i / Math.max(1, lastIndex);
      ctx.beginPath();
      ctx.moveTo(centers[i].x, centers[i].y);
      ctx.lineTo(centers[i - 1].x, centers[i - 1].y);
      ctx.strokeStyle = mixColor(BODY_START, BODY_END, t);
      ctx.lineWidth = Math.max(14, CELL - 4 - 7 * t);
      ctx.stroke();
    }

    drawHead(centers[0]);
    ctx.restore();
  }

  function drawHead(center) {
    const size = CELL - 2;
    const x = center.x - size / 2;
    const y = center.y - size / 2;

    const headGradient = ctx.createLinearGradient(x, y, x, y + size);
    headGradient.addColorStop(0, "#d7ffa5");
    headGradient.addColorStop(1, "#aef17b");

    roundRectPath(ctx, x, y, size, size, 8);
    ctx.fillStyle = headGradient;
    ctx.fill();
    ctx.strokeStyle = "rgba(63, 124, 45, 0.95)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const perpendicularX = -direction.y;
    const perpendicularY = direction.x;
    const eyeForward = 4.2;
    const eyeSide = 5.2;

    for (const side of [-1, 1]) {
      const eyeX =
        center.x + direction.x * eyeForward + perpendicularX * eyeSide * side;
      const eyeY =
        center.y + direction.y * eyeForward + perpendicularY * eyeSide * side;

      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(
        eyeX + direction.x * 0.9,
        eyeY + direction.y * 0.9,
        1.2,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "#14301c";
      ctx.fill();
    }
  }

  function roundRectPath(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function addBurst(cell, now) {
    if (REDUCED_MOTION) {
      return;
    }

    const centerX = (cell.x + 0.5) * CELL;
    const centerY = (cell.y + 0.5) * CELL;

    for (let i = 0; i < 12; i += 1) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.35;
      const speed = 35 + Math.random() * 75;
      particles.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        created: now,
        life: 380 + Math.random() * 240,
        size: 1.4 + Math.random() * 2.2,
      });
    }
  }

  function drawParticles(now) {
    if (particles.length === 0) {
      return;
    }

    ctx.save();
    for (const particle of particles) {
      const progress = (now - particle.created) / particle.life;
      if (progress < 0 || progress >= 1) {
        continue;
      }

      const seconds = (now - particle.created) / 1000;
      const x = particle.x + particle.vx * seconds;
      const y = particle.y + particle.vy * seconds + 0.5 * 180 * seconds * seconds;

      ctx.globalAlpha = (1 - progress) * 0.9;
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.arc(x, y, particle.size * (1 - progress * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    particles = particles.filter(
      (particle) => now - particle.created < particle.life,
    );
  }

  function mixColor(start, end, t) {
    const red = Math.round(start[0] + (end[0] - start[0]) * t);
    const green = Math.round(start[1] + (end[1] - start[1]) * t);
    const blue = Math.round(start[2] + (end[2] - start[2]) * t);
    return `rgb(${red}, ${green}, ${blue})`;
  }
})();
