const IMAGE_FILE = "Rosemary.png";
const LEAF_COUNT = 460;

let rosemary;
let leaves = [];
let sphere = { x: 0, y: 0, r: 0 };
let turn = 0;
let bgDust = [];

function preload() {
  rosemary = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  angleMode(RADIANS);
  layout();

  for (let i = 0; i < LEAF_COUNT; i++) {
    leaves.push(makeLeaf(random(1)));
  }
  for (let i = 0; i < 280; i++) {
    bgDust.push({ x: random(1), y: random(1), s: random(1, 3), a: random(8, 32) });
  }
}

function draw() {
  drawBackground();

  const targetSpeed = mouseX === 0 ? 0.0022 : map(mouseX, 0, width, -0.004, 0.006);
  turn += targetSpeed;
  updateLeaves();

  const projected = leaves.map(projectLeaf).sort((a, b) => a.z - b.z);
  for (const p of projected) if (p.z < 0) drawLeaf(p);
  drawRosemaryCore();
  for (const p of projected) if (p.z >= 0) drawLeaf(p);

  drawTitle();
}

function makeLeaf(progress) {
  return {
    progress,
    longitude: random(TWO_PI),
    speed: random(0.00075, 0.00165),
    curl: random(0.8, 1.45),
    size: random(0.65, 1.25),
    tilt: random(-0.55, 0.55),
    seed: random(1000),
    pale: random() < 0.24
  };
}

function updateLeaves() {
  for (const leaf of leaves) {
    leaf.progress += leaf.speed;
    if (leaf.progress > 1.08) Object.assign(leaf, makeLeaf(random(-0.08, 0.015)));
  }
}

function projectLeaf(leaf) {
  const p = constrain(leaf.progress, 0, 1);
  const eased = 0.5 - 0.5 * cos(PI * p);
  const latitude = lerp(-HALF_PI * 0.92, HALF_PI * 0.96, eased);
  const longitude = leaf.longitude + turn + leaf.curl * p * PI * 1.55;
  const ring = cos(latitude);
  const x3 = ring * sin(longitude);
  const z3 = ring * cos(longitude);
  const y3 = -sin(latitude);

  const rim = sphere.r * (1.01 + 0.055 * sin(leaf.seed + p * TWO_PI));
  const perspective = map(z3, -1, 1, 0.82, 1.13);
  const topFade = 1 - smoothstep(0.82, 1.02, p);
  const bottomFade = smoothstep(-0.03, 0.08, p);

  return {
    ...leaf,
    x: sphere.x + x3 * rim,
    y: sphere.y + y3 * rim,
    z: z3,
    alpha: 255 * topFade * bottomFade * map(z3, -1, 1, 0.38, 1),
    scale: leaf.size * perspective * lerp(0.72, 1, ring),
    angle: atan2(-cos(latitude), cos(longitude) * ring) + leaf.tilt
  };
}

function drawLeaf(p) {
  if (p.alpha < 2) return;
  push();
  translate(p.x, p.y);
  rotate(p.angle);
  scale(p.scale);

  const len = sphere.r * 0.115;
  strokeWeight(max(0.7, sphere.r * 0.004));
  stroke(p.pale ? color(130, 181, 111, p.alpha) : color(45, 113, 61, p.alpha));
  line(-len * 0.55, 0, len * 0.55, 0);

  strokeWeight(max(0.65, sphere.r * 0.0032));
  for (let i = -4; i <= 4; i++) {
    const x = i * len * 0.105;
    const needle = len * (0.22 - abs(i) * 0.012);
    const sway = sin(p.seed * 8 + i * 1.7) * 0.09;
    stroke(p.pale ? color(158, 202, 132, p.alpha) : color(70, 143, 73, p.alpha));
    line(x, 0, x - needle * 0.38, -needle * (0.72 + sway));
    stroke(p.pale ? color(102, 159, 91, p.alpha) : color(30, 94, 51, p.alpha));
    line(x, 0, x - needle * 0.34, needle * (0.72 - sway));
  }
  pop();
}

function drawRosemaryCore() {
  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.arc(sphere.x, sphere.y, sphere.r * 0.93, 0, TWO_PI);
  drawingContext.clip();
  tint(210, 232);
  const cropW = rosemary.width;
  const cropH = rosemary.width;
  const sourceY = max(0, rosemary.height * 0.08);
  image(rosemary, sphere.x, sphere.y, sphere.r * 2.08, sphere.r * 2.08,
    0, sourceY, cropW, cropH);
  noStroke();
  fill(5, 24, 12, 26);
  circle(sphere.x, sphere.y, sphere.r * 1.86);
  drawingContext.restore();
  pop();

  noFill();
  stroke(161, 205, 130, 24);
  strokeWeight(1);
  circle(sphere.x, sphere.y, sphere.r * 2.05);
}

function drawBackground() {
  background(5, 18, 10);
  const ctx = drawingContext;
  const glow = ctx.createRadialGradient(sphere.x, sphere.y, 0, sphere.x, sphere.y, max(width, height) * 0.72);
  glow.addColorStop(0, "rgba(76,112,55,0.44)");
  glow.addColorStop(0.5, "rgba(19,48,27,0.28)");
  glow.addColorStop(1, "rgba(2,8,5,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  noStroke();
  for (const d of bgDust) {
    fill(170, 206, 139, d.a * (0.65 + 0.35 * sin(frameCount * 0.012 + d.x * 20)));
    circle(d.x * width, d.y * height, d.s);
  }
}

function drawTitle() {
  noStroke();
  fill(220, 235, 207, 150);
  textAlign(CENTER, CENTER);
  textSize(max(11, min(14, width * 0.018)));
  textFont("Georgia");
  text("ROSEMARY  ·  leaves rising around a sphere", width / 2, height - 25);
}

function smoothstep(a, b, x) {
  const t = constrain((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function mousePressed() {
  for (const leaf of leaves) leaf.speed *= 1.8;
}

function mouseReleased() {
  for (const leaf of leaves) leaf.speed /= 1.8;
}

function touchStarted() { mousePressed(); return false; }
function touchEnded() { mouseReleased(); return false; }

function layout() {
  sphere.r = min(width * 0.36, height * 0.405);
  sphere.x = width * 0.5;
  sphere.y = height * 0.485;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layout();
}
