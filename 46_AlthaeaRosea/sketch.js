const IMAGE_FILE = "AlthaeaRosea.png";
const DRY_BELL_FILE = "Sleigh_Bells01-11(Dry-Noise).mp3";
const GENTLE_BELL_FILE = "Sleigh_Bells01-01(Reverb-Shake-Gentle).mp3";
const CYCLE_SECONDS = 24;
const ROOT_ANCHOR = { x: 0.515, y: 0.955 };
const BASE_CRUMBLE_TOP = 0.180;
const BASE_CRUMBLE_BOTTOM = 0.965;
const FLOW_RIGHT_SWELL = 0.33;
const FLOW_RISE_HEIGHT = 0.77;

const CRUMBLE_SOURCES = [
  { x: 0.46, y: 0.835, r: 0.095, delay: 0.00 },
  { x: 0.55, y: 0.805, r: 0.080, delay: 0.07 },
  { x: 0.40, y: 0.745, r: 0.065, delay: 0.15 },
  { x: 0.61, y: 0.730, r: 0.060, delay: 0.22 },
  { x: 0.50, y: 0.910, r: 0.100, delay: 0.02 },
  { x: 0.36, y: 0.880, r: 0.060, delay: 0.20 },
  { x: 0.66, y: 0.875, r: 0.060, delay: 0.26 }
];

const BLOOM_SOURCES = [
  { x: 0.355, y: 0.112, r: 0.034 },
  { x: 0.535, y: 0.188, r: 0.032 },
  { x: 0.555, y: 0.275, r: 0.030 },
  { x: 0.635, y: 0.250, r: 0.028 },
  { x: 0.432, y: 0.332, r: 0.030 }
];

let plantImg;
let imgBox;
let startedAt = 0;
let paused = false;
let pauseStartedAt = 0;
let dust = [];
let bloomDust = [];
let dryBell;
let gentleBell;
let audioUnlocked = false;
let lastBellAt = 0;
let lastGentleBellAt = 0;

function preload() {
  plantImg = loadImage(IMAGE_FILE);
  dryBell = loadSound(DRY_BELL_FILE);
  gentleBell = loadSound(GENTLE_BELL_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  dryBell.playMode("sustain");
  gentleBell.playMode("sustain");
  restartCycle();
}

function draw() {
  const progress = cycleProgress();
  const eased = easeInOutCubic(progress);
  const crumble = constrain(map(progress, 0.06, 0.72, 0, 1), 0, 1);
  const bloom = constrain(map(progress, 0.38, 0.92, 0, 1), 0, 1);
  const pose = getPose(eased);

  drawBackground(progress);
  drawShadow(pose, crumble);
  drawPlant(pose);
  drawCrumbleMask(pose, crumble);
  drawFlowTrace(pose, crumble, bloom);
  updateDust(pose, crumble);
  updateBloomDust(pose, bloom);
  drawBloomGlow(pose, bloom);
  drawGuide(progress);
}

function drawBackground(progress) {
  background(18, 28, 25);

  noStroke();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    fill(132, 139, 92, 10 * (1 - t));
    ellipse(
      width * 0.51,
      height * (0.49 - progress * 0.035),
      width * (0.20 + t * 0.62),
      height * (0.26 + t * 0.62)
    );
  }

  stroke(96, 113, 74, 36);
  strokeWeight(max(1, min(width, height) * 0.001));
  for (let i = 0; i < 90; i++) {
    const x = width * ((i * 0.618033) % 1);
    const y = height * (0.70 + ((i * 0.097) % 0.28));
    const h = height * (0.018 + ((i * 0.071) % 0.070));
    line(x, y, x + sin(i * 1.31) * width * 0.010, y - h);
  }
}

function drawShadow(pose, crumble) {
  const root = transformedPoint(ROOT_ANCHOR.x, ROOT_ANCHOR.y, pose);
  noStroke();
  fill(0, 9, 6, 62 * (1 - crumble * 0.45));
  ellipse(root.x, root.y + imgBox.h * 0.018, imgBox.w * 0.45, imgBox.h * 0.030);
}

function drawPlant(pose) {
  const root = imagePoint(ROOT_ANCHOR.x, ROOT_ANCHOR.y);

  push();
  translate(root.x, root.y);
  rotate(pose.angle);
  translate(pose.shiftX, pose.shiftY);
  tint(230, 238, 190, 236);
  image(plantImg, imgBox.x - root.x, imgBox.y - root.y, imgBox.w, imgBox.h);
  noTint();
  pop();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(4, 18, 13, 36);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawCrumbleMask(pose, crumble) {
  if (crumble <= 0) {
    return;
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "source-over";
  noStroke();

  drawRisingErosion(pose, crumble);

  for (const source of CRUMBLE_SOURCES) {
    const local = constrain((crumble - source.delay) / (1 - source.delay), 0, 1);
    if (local <= 0) {
      continue;
    }

    const center = transformedPoint(source.x, source.y, pose);
    const radius = imgBox.w * source.r * (0.42 + local * 1.35);
    const vertical = radius * (1.15 + local * 1.80);

    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      fill(18, 28, 25, 11 + local * 18);
      ellipse(
        center.x + noise(source.x * 10, i) * radius * 0.62 - radius * 0.31,
        center.y + t * vertical * 0.48 - vertical * 0.14,
        radius * (1.15 - t * 0.34),
        vertical * (0.22 + t * 0.08)
      );
    }
  }

  const hazeTop = lerp(BASE_CRUMBLE_BOTTOM, BASE_CRUMBLE_TOP, pow(crumble, 1.18)) - 0.08;
  for (let i = 0; i < 24; i++) {
    const y = random(hazeTop, BASE_CRUMBLE_BOTTOM + 0.035);
    const t = constrain(map(y, hazeTop, BASE_CRUMBLE_BOTTOM + 0.035, 0, 1), 0, 1);
    const x = random(0.30, 0.70);
    const p = transformedPoint(x, y, pose);
    const w = imgBox.w * random(0.025, 0.095) * crumble;
    const h = imgBox.h * random(0.005, 0.020);
    fill(18, 28, 25, random(8, 28) * t * crumble);
    ellipse(p.x, p.y, w, h);
  }

  drawingContext.restore();
}

function drawRisingErosion(pose, crumble) {
  const wipeTop = lerp(BASE_CRUMBLE_BOTTOM, BASE_CRUMBLE_TOP, pow(crumble, 1.08));
  const fadeTop = max(0.025, wipeTop - 0.16);
  const bottom = BASE_CRUMBLE_BOTTOM + 0.055;
  const bands = 72;

  for (let i = 0; i < bands; i++) {
    const y0 = lerp(fadeTop, bottom, i / bands);
    const y1 = lerp(fadeTop, bottom, (i + 1) / bands);
    const t = constrain(map((y0 + y1) * 0.5, fadeTop, bottom, 0, 1), 0, 1);
    const alpha = 246 * pow(t, 0.78) * crumble;
    const leftTop = transformedPoint(0.08, y0, pose);
    const rightTop = transformedPoint(0.92, y0, pose);
    const rightBottom = transformedPoint(0.92, y1, pose);
    const leftBottom = transformedPoint(0.08, y1, pose);

    fill(18, 28, 25, alpha);
    quad(leftTop.x, leftTop.y, rightTop.x, rightTop.y, rightBottom.x, rightBottom.y, leftBottom.x, leftBottom.y);
  }

  for (let i = 0; i < 38; i++) {
    const y = random(fadeTop, bottom);
    const t = constrain(map(y, fadeTop, bottom, 0, 1), 0, 1);
    const x = random(0.19, 0.82);
    const p = transformedPoint(x, y, pose);
    fill(18, 28, 25, random(12, 42) * pow(t, 0.72) * crumble);
    ellipse(p.x, p.y, imgBox.w * random(0.012, 0.040), imgBox.w * random(0.006, 0.020));
  }
}

function updateDust(pose, crumble) {
  if (crumble > 0.02 && frameCount % 2 === 0) {
    const amount = floor(2 + crumble * 8);
    for (let i = 0; i < amount; i++) {
      const source = random(CRUMBLE_SOURCES);
      const local = constrain((crumble - source.delay) / (1 - source.delay), 0, 1);
      if (local <= random(0.02, 0.95)) {
        continue;
      }

      const angle = random(TWO_PI);
      const spread = random(source.r * 0.20, source.r * (0.65 + local * 0.95));
      const sx = source.x + cos(angle) * spread;
      const sy = source.y + sin(angle) * spread * 0.78;
      const p = transformedPoint(sx, sy, pose);
      const flower = random(BLOOM_SOURCES);
      const c = plantColorAt(sx, sy);

      dust.push({
        x: p.x,
        y: p.y,
        startX: p.x,
        startY: p.y,
        control1: flowControlPoint(sx, sy, 0.35, pose, random(-0.045, 0.030)),
        control2: flowControlPoint(flower.x, flower.y, 0.78, pose, random(-0.030, 0.055)),
        target: transformedPoint(
          flower.x + random(-flower.r * 0.55, flower.r * 0.55),
          flower.y + random(-flower.r * 0.55, flower.r * 0.55),
          pose
        ),
        size: random(1.0, 3.8) * (0.7 + local),
        spin: random(TWO_PI),
        life: random(2.8, 5.4),
        age: 0,
        delay: random(0, 0.18),
        gather: random(0.72, 1.0),
        color: c
      });

      if (i === 0 && random() < 0.72) {
        playSleighBell(local, sx);
      }
    }
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.age += deltaTime / 1000;

    const raw = constrain((p.age - p.delay) / p.life, 0, 1);
    const t = easeInOutCubic(raw);
    const lift = sin(t * PI) * imgBox.h * 0.030;
    const wander = sin(frameCount * 0.045 + p.spin + t * 10) * imgBox.w * 0.010 * (1 - abs(t - 0.5));
    p.x = bezierPoint(p.startX, p.control1.x, p.control2.x, p.target.x, t) + wander;
    p.y = bezierPoint(p.startY, p.control1.y, p.control2.y, p.target.y, t) - lift;

    const life = 1 - max(0, raw - p.gather) / (1 - p.gather);
    if (raw >= 1) {
      dust.splice(i, 1);
      continue;
    }

    const flowerTint = constrain(map(raw, 0.48, 1.0, 0, 1), 0, 1);
    const r = lerp(red(p.color), 246, flowerTint);
    const g = lerp(green(p.color), 230, flowerTint);
    const b = lerp(blue(p.color), 214, flowerTint);

    fill(r, g, b, 170 * life);
    circle(p.x, p.y, p.size * (0.64 + sin(raw * PI) * 0.72));
  }

  drawingContext.restore();
}

function drawFlowTrace(pose, crumble, bloom) {
  const visible = constrain(map(crumble, 0.12, 0.85, 0, 1), 0, 1) * (1 - bloom * 0.34);
  if (visible <= 0) {
    return;
  }

  const start = transformedPoint(0.54, 0.930, pose);
  const end = transformedPoint(0.55, 0.150, pose);
  const c1 = flowControlPoint(0.56, 0.92, 0.28, pose, 0.02);
  const c2 = flowControlPoint(0.55, 0.15, 0.86, pose, 0.00);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();
  strokeCap(ROUND);

  for (let lane = 0; lane < 3; lane++) {
    stroke(212, 214, 152, (14 - lane * 3) * visible);
    strokeWeight(max(1, imgBox.w * (0.0014 - lane * 0.0002)));
    beginShape();
    for (let i = 0; i <= 72; i++) {
      const t = i / 72;
      const wobble = sin(t * PI * 5 + frameCount * 0.026 + lane) * imgBox.w * 0.010 * sin(t * PI);
      const x = bezierPoint(start.x, c1.x, c2.x, end.x, t) + wobble + lane * imgBox.w * 0.010;
      const y = bezierPoint(start.y, c1.y, c2.y, end.y, t);
      vertex(x, y);
    }
    endShape();
  }

  drawingContext.restore();
}

function flowControlPoint(x, y, heightT, pose, offset) {
  const base = transformedPoint(x, y, pose);
  return {
    x: base.x + imgBox.w * (FLOW_RIGHT_SWELL + offset) * sin(heightT * PI),
    y: base.y - imgBox.h * FLOW_RISE_HEIGHT * heightT
  };
}

function updateBloomDust(pose, bloom) {
  if (bloom > 0.02 && frameCount % 5 === 0) {
    const source = random(BLOOM_SOURCES);
    const p = transformedPoint(
      source.x + random(-source.r, source.r),
      source.y + random(-source.r, source.r),
      pose
    );

    bloomDust.push({
      x: p.x,
      y: p.y,
      vx: random(-0.20, 0.20),
      vy: random(-0.65, -0.16),
      size: random(1.5, 4.8),
      age: 0,
      life: random(1.0, 2.4)
    });
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = bloomDust.length - 1; i >= 0; i--) {
    const p = bloomDust[i];
    p.age += deltaTime / 1000;
    p.x += p.vx + sin(frameCount * 0.018 + p.y * 0.01) * 0.08;
    p.y += p.vy;

    const life = 1 - p.age / p.life;
    if (life <= 0) {
      bloomDust.splice(i, 1);
      continue;
    }

    fill(242, 230, 218, 115 * life * bloom);
    circle(p.x, p.y, p.size * (0.6 + bloom));
  }

  drawingContext.restore();
}

function drawBloomGlow(pose, bloom) {
  if (bloom <= 0) {
    return;
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (const source of BLOOM_SOURCES) {
    const p = transformedPoint(source.x, source.y, pose);
    const pulse = 1 + sin(frameCount * 0.08 + source.x * 12) * 0.08;
    for (let i = 7; i >= 0; i--) {
      const t = i / 7;
      fill(248, 230, 215, 22 * bloom * (1 - t));
      ellipse(
        p.x,
        p.y,
        imgBox.w * source.r * (1.45 + t * 5.2) * pulse,
        imgBox.w * source.r * (1.10 + t * 3.7) * pulse
      );
    }

    fill(255, 246, 230, 58 * bloom);
    ellipse(p.x, p.y, imgBox.w * source.r * 1.25, imgBox.w * source.r * 0.92);
  }

  drawUpperStemAura(pose, bloom);

  drawingContext.restore();
}

function drawUpperStemAura(pose, bloom) {
  strokeCap(ROUND);
  noFill();

  const stems = [
    { x0: 0.355, y0: 0.420, x1: 0.350, y1: 0.075 },
    { x0: 0.540, y0: 0.455, x1: 0.535, y1: 0.115 },
    { x0: 0.635, y0: 0.430, x1: 0.635, y1: 0.220 },
    { x0: 0.430, y0: 0.505, x1: 0.425, y1: 0.300 }
  ];

  for (const stem of stems) {
    const top = transformedPoint(stem.x1, stem.y1, pose);
    const bottom = transformedPoint(stem.x0, stem.y0, pose);
    const shimmer = 0.78 + sin(frameCount * 0.07 + stem.x0 * 20) * 0.22;

    stroke(232, 238, 163, 42 * bloom * shimmer);
    strokeWeight(max(1, imgBox.w * 0.0032));
    line(bottom.x, bottom.y, top.x, top.y);

    stroke(255, 241, 211, 24 * bloom * shimmer);
    strokeWeight(max(1, imgBox.w * 0.0012));
    line(bottom.x, bottom.y, top.x, top.y);
  }
}

function getPose(eased) {
  return {
    angle: 0,
    shiftX: 0,
    shiftY: 0
  };
}

function cycleProgress() {
  if (paused) {
    return constrain((pauseStartedAt - startedAt) / (CYCLE_SECONDS * 1000), 0, 1);
  }

  const elapsed = (millis() - startedAt) / (CYCLE_SECONDS * 1000);
  return elapsed % 1;
}

function restartCycle() {
  startedAt = millis();
  paused = false;
  dust = [];
  bloomDust = [];
}

function mousePressed() {
  if (!audioUnlocked) {
    ensureAudio();
    return;
  }

  togglePause();
}

function touchStarted() {
  if (!audioUnlocked) {
    ensureAudio();
    return false;
  }

  togglePause();
  return false;
}

function keyPressed() {
  ensureAudio();

  if (key === " ") {
    togglePause();
    return false;
  }

  if (key === "r" || key === "R") {
    restartCycle();
  }
}

function togglePause() {
  if (paused) {
    const pausedDuration = millis() - pauseStartedAt;
    startedAt += pausedDuration;
    paused = false;
  } else {
    pauseStartedAt = millis();
    paused = true;
  }
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }

  if (dryBell && dryBell.isLoaded()) {
    dryBell.setVolume(0.55, 0.12);
  }

  if (gentleBell && gentleBell.isLoaded()) {
    gentleBell.setVolume(0.42, 0.12);
  }

  audioUnlocked = true;
}

function playSleighBell(intensity, panSource) {
  if (!audioUnlocked || !dryBell || !dryBell.isLoaded() || paused) {
    return;
  }

  const nowMs = millis();
  if (nowMs - lastBellAt < 78) {
    return;
  }
  lastBellAt = nowMs;

  const pan = constrain(map(panSource, 0.32, 0.68, -0.28, 0.28), -0.38, 0.38);
  const dryAmp = random(0.16, 0.30) + intensity * 0.22;
  dryBell.pan(pan + random(-0.10, 0.10));
  dryBell.rate(random(0.94, 1.08));
  dryBell.play(0, 1, dryAmp);

  if (
    gentleBell &&
    gentleBell.isLoaded() &&
    nowMs - lastGentleBellAt > 1200 &&
    random() < 0.12 + intensity * 0.10
  ) {
    lastGentleBellAt = nowMs;
    gentleBell.pan(pan * 0.55 + random(-0.08, 0.08));
    gentleBell.rate(random(0.96, 1.03));
    gentleBell.play(0, 1, random(0.24, 0.38));
  }
}

function plantColorAt(rx, ry) {
  const x = constrain(floor(rx * plantImg.width), 0, plantImg.width - 1);
  const y = constrain(floor(ry * plantImg.height), 0, plantImg.height - 1);
  const c = plantImg.get(x, y);
  const warmth = random(-18, 18);
  return color(
    constrain(c[0] + warmth + 12, 0, 255),
    constrain(c[1] + warmth * 0.4, 0, 255),
    constrain(c[2] - 8, 0, 255)
  );
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function transformedPoint(x, y, pose) {
  const root = imagePoint(ROOT_ANCHOR.x, ROOT_ANCHOR.y);
  const point = imagePoint(x, y);
  const dx = point.x - root.x;
  const dy = point.y - root.y;
  const c = cos(pose.angle);
  const s = sin(pose.angle);

  return {
    x: root.x + dx * c - dy * s + pose.shiftX,
    y: root.y + dx * s + dy * c + pose.shiftY
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
}

function drawGuide(progress) {
  noStroke();
  fill(235, 232, 198, 226);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 260, 28, 6);
  rectMode(CORNER);

  fill(21, 31, 27, 235);
  textAlign(CENTER, CENTER);
  textSize(13);
  const label = paused ? "space : resume    R : restart" : "click / tap : pause    R : restart";
  text(label, width * 0.5, height - 30);

  noFill();
  stroke(235, 232, 198, 170);
  strokeWeight(1);
  rect(width * 0.5 - 130, height - 49, 260 * progress, 3);
}

function layoutImage() {
  const margin = min(width, height) * 0.018;
  const scaleAmount = min((width - margin * 2) / plantImg.width, (height - margin * 2) / plantImg.height);
  const w = plantImg.width * scaleAmount;
  const h = plantImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
