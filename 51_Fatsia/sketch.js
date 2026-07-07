const IMAGE_FILE = "Fatsia.png";
const SOUND_FILE = "slippers.mp3";
const ROOT = { x: 0.50, y: 0.83 };
const RUB_THRESHOLD = 0.15;
const MASTER_SOUND_VOLUME = 0.78;

const LEAVES = [
  { cx: 0.20, cy: 0.36, w: 0.36, h: 0.24, angle: -0.28, pivot: { x: 0.18, y: 0.42 }, phase: 0.0, amp: 0.30, slap: 0.18 },
  { cx: 0.33, cy: 0.42, w: 0.34, h: 0.25, angle: -0.05, pivot: { x: 0.31, y: 0.50 }, phase: 0.9, amp: 0.25, slap: 0.12 },
  { cx: 0.54, cy: 0.35, w: 0.40, h: 0.24, angle: 0.12, pivot: { x: 0.55, y: 0.43 }, phase: 1.6, amp: 0.26, slap: -0.08 },
  { cx: 0.77, cy: 0.39, w: 0.32, h: 0.22, angle: 0.10, pivot: { x: 0.82, y: 0.45 }, phase: 2.4, amp: 0.23, slap: -0.16 },
  { cx: 0.23, cy: 0.55, w: 0.38, h: 0.31, angle: -0.08, pivot: { x: 0.23, y: 0.62 }, phase: 3.2, amp: 0.20, slap: 0.10 },
  { cx: 0.59, cy: 0.55, w: 0.39, h: 0.28, angle: 0.03, pivot: { x: 0.62, y: 0.62 }, phase: 4.0, amp: 0.27, slap: -0.10 },
  { cx: 0.72, cy: 0.66, w: 0.40, h: 0.30, angle: 0.08, pivot: { x: 0.65, y: 0.70 }, phase: 4.7, amp: 0.24, slap: -0.06 },
  { cx: 0.55, cy: 0.18, w: 0.34, h: 0.18, angle: 0.02, pivot: { x: 0.54, y: 0.25 }, phase: 5.4, amp: 0.22, slap: 0.14 },
  { cx: 0.88, cy: 0.24, w: 0.30, h: 0.16, angle: -0.08, pivot: { x: 0.82, y: 0.30 }, phase: 6.1, amp: 0.20, slap: -0.18 }
];

let fatsiaImg;
let slipperSound;
let imgBox;
let ready = false;
let failed = false;
let soundReady = false;
let audioReady = false;
let running = false;
let hitBursts = [];
let lastSoundAt = 0;
let lastLeafSoundAt = [];

function preload() {
  fatsiaImg = loadImage(
    IMAGE_FILE,
    () => {
      ready = true;
      failed = false;
    },
    () => {
      failed = true;
    }
  );

  slipperSound = loadSound(
    SOUND_FILE,
    () => {
      soundReady = true;
    },
    () => {
      soundReady = false;
    }
  );
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  lastLeafSoundAt = LEAVES.map(() => 0);
  if (slipperSound && soundReady) {
    slipperSound.playMode("restart");
    slipperSound.setVolume(0);
  }
}

function draw() {
  drawBackground();

  if (!ready) {
    drawLoading();
    return;
  }

  const t = running ? millis() / 1000 : 0;
  const motion = plantMotion(t);

  drawPlantShadow(motion);
  drawBasePlant(motion);
  drawLeafPatches(t, motion);
  drawContactBursts();
  drawGuide();
}

function plantMotion(t) {
  const headShake = sin(t * 1.65) * 0.72 + sin(t * 3.30 + 0.6) * 0.28;
  const twist = headShake * 0.105;
  const lean = sin(t * 0.82 + 0.4) * 0.035;
  const stretch = 1 + abs(headShake) * 0.018;

  return {
    twist,
    lean,
    headShake,
    x: sin(t * 1.15) * imgBox.w * 0.010,
    y: sin(t * 1.80 + 1.0) * imgBox.h * 0.006,
    scaleX: 1 + twist * 0.10,
    scaleY: stretch
  };
}

function drawBackground() {
  background(20, 32, 23);

  noStroke();
  for (let i = 18; i >= 0; i--) {
    const p = i / 18;
    fill(107, 153, 82, 10 * (1 - p));
    ellipse(width * 0.54, height * 0.38, width * (0.22 + p * 0.85), height * (0.18 + p * 0.72));
  }

  fill(8, 16, 11, 125);
  rect(0, height * 0.76, width, height * 0.24);
}

function drawPlantShadow(motion) {
  const root = imagePoint(ROOT.x, ROOT.y);

  push();
  translate(root.x + motion.x * 0.35, root.y + imgBox.h * 0.018);
  rotate(motion.twist * 0.45 + motion.lean);
  scale(1.03, 1.01);
  translate(-root.x, -root.y);
  tint(0, 32, 16, 72);
  image(fatsiaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  pop();
}

function drawBasePlant(motion) {
  const root = imagePoint(ROOT.x, ROOT.y);

  push();
  translate(root.x + motion.x, root.y + motion.y);
  rotate(motion.twist * 0.55 + motion.lean);
  scale(motion.scaleX, motion.scaleY);
  translate(-root.x, -root.y);
  tint(218, 237, 205, 205);
  image(fatsiaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  pop();
}

function drawLeafPatches(t, motion) {
  const speedPulse = pow(abs(motion.headShake), 1.35);
  const now = millis();

  for (let i = 0; i < LEAVES.length; i++) {
    const leaf = LEAVES[i];
    const flap = sin(t * 8.2 + leaf.phase) * leaf.amp * speedPulse;
    const rebound = sin(t * 16.4 + leaf.phase * 1.7) * 0.045 * speedPulse;
    const swing = motion.twist * (1.4 + leaf.slap) + flap + rebound;
    const squash = 1 - abs(flap) * 0.12;
    const lift = -abs(flap) * imgBox.h * 0.012;
    const flapSpeed = abs(cos(t * 8.2 + leaf.phase) * leaf.amp * speedPulse);
    const rubAmount = abs(flap) * 0.62 + flapSpeed * 0.82 + abs(rebound) * 1.9 + abs(motion.twist) * 0.55;

    drawLeafClip(leaf, swing, squash, lift, i);

    if (running && rubAmount > RUB_THRESHOLD && now - lastLeafSoundAt[i] > leafCooldown(rubAmount)) {
      const p = plantPoint(leaf.pivot, motion);
      const intensity = constrain(map(rubAmount, RUB_THRESHOLD, 0.36, 0.28, 1), 0.28, 1);
      hitBursts.push({ x: p.x, y: p.y, born: millis(), size: imgBox.w * random(0.035, 0.062) });
      playSlipper(intensity, map(p.x, imgBox.x, imgBox.x + imgBox.w, -0.55, 0.55, true));
      lastLeafSoundAt[i] = now;
    }
  }
}

function leafCooldown(rubAmount) {
  return map(constrain(rubAmount, RUB_THRESHOLD, 0.38), RUB_THRESHOLD, 0.38, 170, 58);
}

function playSlipper(intensity, pan) {
  if (!audioReady || !soundReady || !slipperSound) {
    return;
  }

  const now = millis();
  if (now - lastSoundAt < 38) {
    return;
  }

  lastSoundAt = now;
  slipperSound.rate(random(0.88, 1.16));
  slipperSound.pan(pan);
  slipperSound.setVolume(map(intensity, 0.28, 1, 0.22, MASTER_SOUND_VOLUME, true));
  slipperSound.play();
}

function drawLeafClip(leaf, swing, squash, lift, index) {
  const center = imagePoint(leaf.cx, leaf.cy);
  const pivot = imagePoint(leaf.pivot.x, leaf.pivot.y);
  const clipW = imgBox.w * leaf.w;
  const clipH = imgBox.h * leaf.h;

  drawingContext.save();
  beginLeafClip(center, clipW, clipH, leaf.angle);

  push();
  translate(pivot.x, pivot.y);
  rotate(swing);
  scale(1 + abs(swing) * 0.09, squash);
  translate(-pivot.x, -pivot.y + lift);
  tint(242, 255, 225, 226);
  image(fatsiaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  pop();

  drawingContext.restore();

  drawLeafEdgeFlash(center, clipW, clipH, leaf.angle, swing, index);
}

function beginLeafClip(center, w, h, angle) {
  drawingContext.beginPath();

  const steps = 44;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TWO_PI;
    const wobble = 1 + sin(a * 5) * 0.055;
    const localX = cos(a) * w * 0.5 * wobble;
    const localY = sin(a) * h * 0.5 * (1 + cos(a * 4) * 0.035);
    const x = center.x + localX * cos(angle) - localY * sin(angle);
    const y = center.y + localX * sin(angle) + localY * cos(angle);

    if (i === 0) {
      drawingContext.moveTo(x, y);
    } else {
      drawingContext.lineTo(x, y);
    }
  }

  drawingContext.closePath();
  drawingContext.clip();
}

function drawLeafEdgeFlash(center, w, h, angle, swing, index) {
  if (abs(swing) < 0.15) {
    return;
  }

  const alpha = map(abs(swing), 0.15, 0.42, 0, 58, true);
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  push();
  translate(center.x, center.y);
  rotate(angle + swing * 0.22);
  noFill();
  stroke(218, 244, 140, alpha);
  strokeWeight(max(1, min(width, height) * 0.002));
  arc(0, 0, w * 0.90, h * 0.86, PI * (0.08 + index * 0.02), PI * 0.86);
  pop();

  drawingContext.restore();
}

function drawContactBursts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (let i = hitBursts.length - 1; i >= 0; i--) {
    const burst = hitBursts[i];
    const age = (millis() - burst.born) / 360;
    if (age >= 1) {
      hitBursts.splice(i, 1);
      continue;
    }

    const alpha = (1 - age) * 95;
    stroke(225, 244, 148, alpha);
    strokeWeight(max(1, burst.size * 0.035));
    circle(burst.x, burst.y, burst.size * (0.5 + age * 1.8));
  }

  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(235, 242, 220, 228);
  rectMode(CENTER);
  rect(width * 0.5, height * 0.5, 300, 42, 6);
  rectMode(CORNER);

  fill(20, 32, 23);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(failed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawGuide() {
  noStroke();
  fill(232, 241, 216, 218);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 250, 28, 6);
  rectMode(CORNER);

  fill(18, 31, 21, 236);
  textAlign(CENTER, CENTER);
  textSize(13);
  const label = running
    ? "click / tap : pause"
    : audioReady
      ? "click / tap : sway"
      : "click / tap : sway with slippers";
  text(label, width * 0.5, height - 30);
}

function mousePressed() {
  ensureAudio();
  running = !running;
}

function touchStarted() {
  ensureAudio();
  running = !running;
  return false;
}

function keyPressed() {
  if (key === " ") {
    ensureAudio();
    running = !running;
    return false;
  }
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }
  audioReady = true;
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function plantPoint(point, motion) {
  const root = imagePoint(ROOT.x, ROOT.y);
  const p = imagePoint(point.x, point.y);
  const dx = p.x - root.x;
  const dy = p.y - root.y;
  const a = motion.twist * 0.55 + motion.lean;
  const c = cos(a);
  const s = sin(a);

  return {
    x: root.x + dx * c - dy * s + motion.x,
    y: root.y + dx * s + dy * c + motion.y
  };
}

function layoutImage() {
  if (!fatsiaImg) {
    return;
  }

  const margin = min(width, height) * 0.025;
  const scaleAmount = min((width - margin * 2) / fatsiaImg.width, (height - margin * 2) / fatsiaImg.height) * 0.98;
  const w = fatsiaImg.width * scaleAmount;
  const h = fatsiaImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: height - h - margin,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
