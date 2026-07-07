const PLANT_FILE = "FishMintLeaf.png";
const FLOWER_FILE = "OneFishMint.png";
const BEE_FILE = "bee.mp3";
const CYCLE_SECONDS = 10;
const PLANT_ROOT = { x: 0.52, y: 0.92 };
const FLOWER_CROP = { x: 0.285, y: 0.060, w: 0.430, h: 0.875 };
const PLANT_SCALE = 0.76;
const BEE_SWARM = [
  { delay: 0.00, home: { x: 0.318, y: 0.625 }, ox: -0.16, oy: 0.04, size: 0.82, seed: 11 },
  { delay: 0.04, home: { x: 0.258, y: 0.302 }, ox: -0.06, oy: -0.05, size: 0.76, seed: 23 },
  { delay: 0.08, home: { x: 0.360, y: 0.333 }, ox: 0.04, oy: -0.10, size: 0.80, seed: 37 },
  { delay: 0.12, home: { x: 0.492, y: 0.368 }, ox: 0.17, oy: -0.04, size: 0.74, seed: 41 },
  { delay: 0.16, home: { x: 0.720, y: 0.332 }, ox: 0.06, oy: -0.20, size: 0.86, seed: 59 },
  { delay: 0.20, home: { x: 0.804, y: 0.410 }, ox: 0.23, oy: 0.02, size: 0.72, seed: 67 },
  { delay: 0.24, home: { x: 0.590, y: 0.260 }, ox: -0.01, oy: -0.26, size: 0.90, seed: 83 }
];

let plantImg;
let flowerImg;
let beeSound;
let imgBox;
let playing = false;
let startedAt = 0;
let pausedProgress = 0;
let progress = 0;
let audioReady = false;
let motes = [];
let trail = [];

function preload() {
  plantImg = loadImage(PLANT_FILE);
  flowerImg = loadImage(FLOWER_FILE);
  beeSound = loadSound(BEE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  rectMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  if (beeSound && beeSound.isLoaded()) {
    beeSound.setLoop(true);
    beeSound.setVolume(0);
  }
}

function draw() {
  updateProgress();
  drawBackground();
  const sway = getPlantSway();
  drawPlant(sway);
  drawHomeGlow(sway);
  drawMotes();
  drawFlight(sway);
  drawGuide();
}

function updateProgress() {
  if (!playing) {
    return;
  }

  progress = constrain((millis() - startedAt) / (CYCLE_SECONDS * 1000), 0, 1);
  if (progress >= 1) {
    finishFlight();
  }
}

function drawBackground() {
  background(18, 35, 26);

  noStroke();
  for (let i = 20; i >= 0; i--) {
    const t = i / 20;
    fill(151, 184, 112, 7 * (1 - t));
    ellipse(width * 0.50, height * 0.42, width * (0.18 + t * 0.90), height * (0.22 + t * 0.72));
  }

  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(236, 235, 180, 7 * (1 - t));
    ellipse(width * 0.56, height * 0.17, width * (0.08 + t * 0.42), height * (0.05 + t * 0.28));
  }

  for (let i = 0; i < 80; i++) {
    const x = width * ((i * 0.618033) % 1);
    const y = height * (0.56 + ((i * 0.091) % 0.40));
    const blade = height * (0.035 + noise(i * 0.21) * 0.10);
    stroke(86, 119, 63, 24);
    strokeWeight(max(1, min(width, height) * 0.0010));
    line(x, y, x + sin(i * 2.3) * width * 0.012, y - blade);
  }
}

function drawPlant(sway) {
  const root = imagePoint(PLANT_ROOT.x, PLANT_ROOT.y);

  push();
  translate(root.x, root.y);
  rotate(sway.angle);
  translate(sway.x, sway.y);
  tint(226, 241, 205, 238);
  image(plantImg, imgBox.x - root.x, imgBox.y - root.y, imgBox.w, imgBox.h);
  noTint();
  pop();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(0, 24, 16, 34);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawHomeGlow(sway) {
  const pulse = playing ? 1 + sin(frameCount * 0.22) * 0.08 : 0.72;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  for (let h = 0; h < BEE_SWARM.length; h++) {
    const home = plantPoint(BEE_SWARM[h].home, sway);
    for (let i = 4; i >= 0; i--) {
      const t = i / 4;
      fill(237, 235, 154, (playing ? 8 : 4) * (1 - t));
      ellipse(home.x, home.y, imgBox.w * (0.018 + t * 0.090) * pulse, imgBox.h * (0.010 + t * 0.055) * pulse);
    }
  }
  drawingContext.restore();
}

function drawFlight(sway) {
  if (playing || progress > 0) {
    addTrailPoint(sway);
  }

  drawTrail();

  if (progress <= 0 && !playing) {
    return;
  }

  for (let i = 0; i < BEE_SWARM.length; i++) {
    const bee = flightState(progress, sway, i);
    if (bee.opacity <= 0) {
      continue;
    }
    drawWingFlicker(bee);
    drawFlyingFlower(bee);
    spawnFlightMotes(bee);
  }
}

function flightState(t, sway, index) {
  const beeData = BEE_SWARM[index];
  const localT = constrain(map(t, beeData.delay, 1.0, 0, 1), 0, 1);
  const home = plantPoint(beeData.home, sway);
  const leave = easeInOutCubic(constrain(map(localT, 0.00, 0.20, 0, 1), 0, 1));
  const returnAmount = easeInOutCubic(constrain(map(localT, 0.76, 1.00, 0, 1), 0, 1));
  const roam = constrain(map(localT, 0.16, 0.82, 0, 1), 0, 1);
  const topY = min(imgBox.y - height * 0.30, height * 0.12);
  const baseX = width * (0.50 + beeData.ox);
  const baseY = constrain(topY + height * (0.18 + beeData.oy), height * 0.06, imgBox.y - height * 0.08);
  const seed = beeData.seed;

  const routeX = baseX + width * (0.055 * sin(roam * TWO_PI * 1.4 + seed) + 0.035 * sin(roam * TWO_PI * 3.1 + seed * 0.3));
  const routeY = baseY + height * (0.060 * sin(roam * TWO_PI * 1.8 + seed * 0.2) + 0.025 * cos(roam * TWO_PI * 4.2 + seed));
  const liftTarget = {
    x: lerp(home.x, baseX, leave),
    y: lerp(home.y, baseY + height * 0.05, leave)
  };
  const free = {
    x: lerp(liftTarget.x, routeX, smoothstep(constrain(map(localT, 0.18, 0.35, 0, 1), 0, 1))),
    y: lerp(liftTarget.y, routeY, smoothstep(constrain(map(localT, 0.18, 0.35, 0, 1), 0, 1)))
  };
  const returnStart = {
    x: lerp(free.x, routeX, 0.55),
    y: lerp(free.y, routeY, 0.55)
  };

  let x = localT < 0.76 ? free.x : lerp(returnStart.x, home.x, returnAmount);
  let y = localT < 0.76 ? free.y : lerp(returnStart.y, home.y, returnAmount);

  const buzz = 1 - returnAmount * 0.55;
  x += (sin(frameCount * 0.68 + seed) * 7 + sin(frameCount * 1.42 + seed * 0.2) * 3) * buzz;
  y += (cos(frameCount * 0.88 + seed) * 5 + sin(frameCount * 1.77 + seed * 0.4) * 2) * buzz;

  const scale = imgBox.w * lerp(0.066, 0.094, sin(localT * PI)) * beeData.size;
  const angle = sin(frameCount * 0.33 + seed) * 0.12 + sin(localT * TWO_PI * 2.4 + seed) * 0.18;
  const opacity = constrain(map(t, beeData.delay, beeData.delay + 0.08, 0, 1), 0, 1) * constrain(map(localT, 1.00, 0.91, 0, 1), 0, 1);

  return { x, y, scale, angle, opacity, home, returnAmount };
}

function drawFlyingFlower(bee) {
  const crop = cropPixels();
  const w = bee.scale;
  const h = bee.scale * crop.h / crop.w;

  push();
  translate(bee.x, bee.y);
  rotate(bee.angle);
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  for (let i = 5; i >= 0; i--) {
    const t = i / 5;
    fill(242, 238, 166, 18 * bee.opacity * (1 - t));
    ellipse(0, -h * 0.16, w * (0.58 + t * 1.45), h * (0.38 + t * 1.0));
  }
  drawingContext.restore();

  tint(255, 255 * bee.opacity);
  image(flowerImg, -w * 0.5, -h * 0.58, w, h, crop.x, crop.y, crop.w, crop.h);
  noTint();
  pop();
}

function drawWingFlicker(bee) {
  const wing = bee.scale * (0.42 + sin(frameCount * 1.8) * 0.05);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  fill(246, 252, 230, 40 * bee.opacity);
  push();
  translate(bee.x, bee.y - bee.scale * 0.08);
  rotate(bee.angle + sin(frameCount * 0.7) * 0.12);
  ellipse(-bee.scale * 0.23, 0, wing * 0.92, wing * 0.28);
  ellipse(bee.scale * 0.23, 0, wing * 0.92, wing * 0.28);
  pop();
  drawingContext.restore();
}

function addTrailPoint(sway) {
  if (!playing || frameCount % 3 !== 0) {
    return;
  }

  for (let i = 0; i < BEE_SWARM.length; i++) {
    const bee = flightState(progress, sway, i);
    if (bee.opacity <= 0.05 || random() > 0.82) {
      continue;
    }
    trail.push({
      x: bee.x,
      y: bee.y,
      size: bee.scale * random(0.08, 0.15),
      bornAt: millis(),
      life: random(0.60, 1.05)
    });
  }
}

function drawTrail() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = trail.length - 1; i >= 0; i--) {
    const dot = trail[i];
    const age = (millis() - dot.bornAt) / 1000;
    const life = 1 - age / dot.life;
    if (life <= 0) {
      trail.splice(i, 1);
      continue;
    }
    fill(235, 232, 148, 62 * life);
    circle(dot.x, dot.y, dot.size * (0.7 + life));
  }

  drawingContext.restore();
}

function spawnFlightMotes(bee) {
  if (!playing || frameCount % 4 !== 0 || random() > 0.70) {
    return;
  }

  motes.push({
    x: bee.x + random(-bee.scale * 0.26, bee.scale * 0.26),
    y: bee.y + random(-bee.scale * 0.24, bee.scale * 0.10),
    vx: random(-0.35, 0.35),
    vy: random(0.25, 0.85),
    size: random(1.1, 2.8),
    bornAt: millis(),
    life: random(0.7, 1.5)
  });
}

function drawMotes() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / mote.life;
    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    fill(242, 232, 145, 110 * life);
    circle(mote.x + mote.vx * age * 26, mote.y + mote.vy * age * 18, mote.size * (0.8 + life));
  }

  drawingContext.restore();
}

function mousePressed() {
  toggleFlight();
}

function touchStarted() {
  toggleFlight();
  return false;
}

function keyPressed() {
  if (key === " ") {
    toggleFlight();
    return false;
  }

  if (key === "r" || key === "R") {
    restartFlight();
  }
}

function toggleFlight() {
  ensureAudio();

  if (playing) {
    pausedProgress = progress;
    playing = false;
    fadeBee(0, 0.35);
    return;
  }

  if (progress >= 1) {
    restartFlight();
    return;
  }

  startedAt = millis() - pausedProgress * CYCLE_SECONDS * 1000;
  playing = true;
  startBeeLoop();
}

function restartFlight() {
  ensureAudio();
  progress = 0;
  pausedProgress = 0;
  startedAt = millis();
  trail = [];
  motes = [];
  playing = true;
  startBeeLoop();
}

function finishFlight() {
  playing = false;
  progress = 1;
  pausedProgress = 0;
  fadeBee(0, 0.7);
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }
  audioReady = true;
}

function startBeeLoop() {
  if (!audioReady || !beeSound || !beeSound.isLoaded()) {
    return;
  }

  if (!beeSound.isPlaying()) {
    beeSound.loop();
  }
  beeSound.rate(random(0.92, 1.08));
  fadeBee(0.52, 0.18);
}

function fadeBee(volume, seconds) {
  if (!beeSound || !beeSound.isLoaded()) {
    return;
  }
  beeSound.setVolume(volume, seconds);
}

function cropPixels() {
  return {
    x: floor(flowerImg.width * FLOWER_CROP.x),
    y: floor(flowerImg.height * FLOWER_CROP.y),
    w: floor(flowerImg.width * FLOWER_CROP.w),
    h: floor(flowerImg.height * FLOWER_CROP.h)
  };
}

function getPlantSway() {
  const active = playing ? 1 : 0.42;
  return {
    angle: sin(frameCount * 0.011) * 0.0045 * active,
    x: sin(frameCount * 0.017 + 1.4) * imgBox.w * 0.0022 * active,
    y: sin(frameCount * 0.015) * imgBox.h * 0.0012 * active
  };
}

function plantPoint(point, sway) {
  const root = imagePoint(PLANT_ROOT.x, PLANT_ROOT.y);
  const p = imagePoint(point.x, point.y);
  const dx = p.x - root.x;
  const dy = p.y - root.y;
  const c = cos(sway.angle);
  const s = sin(sway.angle);

  return {
    x: root.x + dx * c - dy * s + sway.x,
    y: root.y + dx * s + dy * c + sway.y
  };
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function drawGuide() {
  const label = playing
    ? "space : pause    R : restart"
    : progress >= 1
      ? "click / tap : fly again"
      : "click / tap : fish mint bee flight";

  noStroke();
  fill(238, 236, 205, 226);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 306, 28, 6);
  rectMode(CORNER);

  fill(18, 35, 26, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(label, width * 0.5, height - 30);

  fill(235, 228, 117, 152);
  rect(width * 0.5 - 153, height - 49, 306 * progress, 3);
}

function layoutImage() {
  const margin = min(width, height) * 0.012;
  const scaleAmount = min((width - margin * 2) / plantImg.width, (height - margin * 2) / plantImg.height) * PLANT_SCALE;
  const w = plantImg.width * scaleAmount;
  const h = plantImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: height - h - margin * 1.45,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
