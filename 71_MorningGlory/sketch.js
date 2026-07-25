let gobletSource;
let leafSource;
let gobletImage;
let leafImage;
let cheersSound;
let draggedCup = null;
let dragOffset = { x: 0, y: 0 };
let lastClink = -1000;
let sparkles = [];

const cups = [
  { x: 0, y: 0, homeX: 0, homeY: 0, angle: 0, scale: 1, vx: 0, vy: 0 },
  { x: 0, y: 0, homeX: 0, homeY: 0, angle: 0, scale: 1, vx: 0, vy: 0 }
];

function preload() {
  gobletSource = loadImage('MorningGloryGoblet-source.png');
  leafSource = loadImage('MorningGloryLeaf.png');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  gobletImage = removeYellowScreen(gobletSource);
  leafImage = isolateGreenLeaf(leafSource);
  cheersSound = new Audio('cheers.mp3');
  cheersSound.preload = 'auto';
  cheersSound.volume = .72;
  arrangeScene(true);
}

function removeYellowScreen(source) {
  source.loadPixels();
  const output = createImage(source.width, source.height);
  output.loadPixels();
  for (let i = 0; i < source.pixels.length; i += 4) {
    const r = source.pixels[i];
    const g = source.pixels[i + 1];
    const b = source.pixels[i + 2];
    // 黄色背景ほど透明にする。紫・緑・ガラスの輪郭は残す。
    const yellow = min(r, g) - b;
    const bright = (r + g) * .5;
    const alpha = 255 - constrain(map(yellow + bright * .22, 105, 235, 0, 255), 0, 255);
    output.pixels[i] = r;
    output.pixels[i + 1] = g;
    output.pixels[i + 2] = b;
    output.pixels[i + 3] = alpha;
  }
  output.updatePixels();
  return output;
}

function isolateGreenLeaf(source) {
  source.loadPixels();
  const output = createImage(source.width, source.height);
  output.loadPixels();
  for (let i = 0; i < source.pixels.length; i += 4) {
    const r = source.pixels[i];
    const g = source.pixels[i + 1];
    const b = source.pixels[i + 2];
    const green = g - (r + b) * .5;
    const alpha = constrain(map(green, 5, 36, 0, 255), 0, 255);
    output.pixels[i] = r;
    output.pixels[i + 1] = g;
    output.pixels[i + 2] = b;
    output.pixels[i + 3] = alpha;
  }
  output.updatePixels();
  return output;
}

function arrangeScene(firstTime = false) {
  const size = min(width, height);
  const spread = min(width * .25, size * .31);
  const baseY = height * .57;
  const s = constrain(size / 980, .48, .9);
  cups[0].homeX = width * .5 - spread;
  cups[1].homeX = width * .5 + spread;
  cups[0].homeY = cups[1].homeY = baseY;
  cups[0].scale = cups[1].scale = s;
  for (const cup of cups) {
    if (firstTime || draggedCup !== cup) {
      cup.x = cup.homeX;
      cup.y = cup.homeY;
    }
  }
}

function draw() {
  drawNightGarden();
  updateCups();
  drawCoaster(cups[0]);
  drawCoaster(cups[1]);
  drawGoblet(cups[0], 0);
  drawGoblet(cups[1], 1);
  drawSparkles();
  detectToast();
}

function drawNightGarden() {
  background('#101a25');
  const ctx = drawingContext;
  const glow = ctx.createRadialGradient(width * .5, height * .46, 20, width * .5, height * .48, max(width, height) * .72);
  glow.addColorStop(0, '#4a315f');
  glow.addColorStop(.42, '#233448');
  glow.addColorStop(1, '#0b121b');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  noStroke();
  randomSeed(71);
  for (let i = 0; i < 42; i++) {
    const x = random(width);
    const y = random(height * .76);
    const pulse = .45 + .55 * sin(frameCount * .012 + i * 1.7);
    fill(225, 208, 255, 8 + pulse * 16);
    circle(x, y, random(1, 3));
  }
}

function updateCups() {
  for (const cup of cups) {
    if (draggedCup !== cup) {
      cup.x = lerp(cup.x, cup.homeX, .055);
      cup.y = lerp(cup.y, cup.homeY, .055);
      cup.angle = lerp(cup.angle, 0, .08);
    }
  }
}

function drawCoaster(cup) {
  const w = 260 * cup.scale;
  const y = cup.homeY + 278 * cup.scale;
  push();
  translate(cup.homeX, y);
  rotate(-.08);
  drawingContext.shadowColor = 'rgba(0,0,0,.55)';
  drawingContext.shadowBlur = 26;
  image(leafImage, 0, 0, w, w);
  drawingContext.shadowBlur = 0;
  pop();
}

function drawGoblet(cup, index) {
  const h = 560 * cup.scale;
  const w = h * gobletImage.width / gobletImage.height;
  push();
  translate(cup.x, cup.y);
  rotate(cup.angle);
  drawingContext.shadowColor = draggedCup === cup
    ? 'rgba(220,126,255,.65)' : 'rgba(109,65,150,.45)';
  drawingContext.shadowBlur = draggedCup === cup ? 32 : 18;
  image(gobletImage, 0, 0, w, h);
  drawingContext.shadowBlur = 0;
  pop();
}

function cupRim(cup) {
  return {
    x: cup.x,
    y: cup.y - 225 * cup.scale,
    radius: 82 * cup.scale
  };
}

function detectToast() {
  const a = cupRim(cups[0]);
  const b = cupRim(cups[1]);
  const d = dist(a.x, a.y, b.x, b.y);
  const touching = d < a.radius + b.radius;
  if (draggedCup && touching && millis() - lastClink > 430) {
    lastClink = millis();
    playCheers();
    cups[0].angle = a.x < b.x ? .07 : -.07;
    cups[1].angle = a.x < b.x ? -.055 : .055;
    makeSparkles((a.x + b.x) * .5, (a.y + b.y) * .5);
    document.getElementById('guide').textContent = '乾杯！';
  }
}

function enableSound() {
  // ユーザー操作の中で読み込みを促し、ブラウザの自動再生制限を解除する。
  cheersSound.load();
  document.getElementById('guide').classList.add('started');
}

function playCheers() {
  if (!cheersSound) return;
  cheersSound.pause();
  cheersSound.currentTime = 0;
  cheersSound.play().catch(error => console.warn('cheers.mp3を再生できませんでした', error));
}

function makeSparkles(x, y) {
  for (let i = 0; i < 20; i++) {
    const angle = random(TWO_PI);
    sparkles.push({
      x, y,
      vx: cos(angle) * random(1.2, 4),
      vy: sin(angle) * random(1.2, 4) - 1,
      life: 1,
      size: random(2, 6)
    });
  }
}

function drawSparkles() {
  blendMode(ADD);
  noStroke();
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const s = sparkles[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vy += .025;
    s.life -= .025;
    fill(237, 197, 255, 230 * s.life);
    circle(s.x, s.y, s.size * s.life);
    if (s.life <= 0) sparkles.splice(i, 1);
  }
  blendMode(BLEND);
}

function startDrag(x, y) {
  enableSound();
  // 後から描画された右側を先に調べ、重なった場合も自然に選べるようにする。
  for (let i = cups.length - 1; i >= 0; i--) {
    const cup = cups[i];
    const hitW = 230 * cup.scale;
    const hitH = 570 * cup.scale;
    if (abs(x - cup.x) < hitW * .55 && abs(y - cup.y) < hitH * .55) {
      draggedCup = cup;
      dragOffset.x = cup.x - x;
      dragOffset.y = cup.y - y;
      document.body.style.cursor = 'grabbing';
      return;
    }
  }
}

function moveDrag(x, y) {
  if (!draggedCup) return;
  const cup = draggedCup;
  const oldX = cup.x;
  cup.x = constrain(x + dragOffset.x, 45, width - 45);
  cup.y = constrain(y + dragOffset.y, 80, height - 75);
  cup.angle = lerp(cup.angle, constrain((cup.x - oldX) * .012, -.12, .12), .22);
}

function endDrag() {
  draggedCup = null;
  document.body.style.cursor = 'default';
}

function mousePressed() { startDrag(mouseX, mouseY); }
function mouseDragged() { moveDrag(mouseX, mouseY); return false; }
function mouseReleased() { endDrag(); }
function touchStarted() { startDrag(mouseX, mouseY); return false; }
function touchMoved() { moveDrag(mouseX, mouseY); return false; }
function touchEnded() { endDrag(); return false; }

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  arrangeScene(false);
}
