const IMAGE_FILE = "VirginiaPepperweed.png";
const SOUND_FILE = "VSQSE_0671_water_drop_05.mp3";
const WIND_ROOT_X = 0.505;
const WIND_ROOT_Y = 0.965;

const podMap = [
  { x: 0.463, y: 0.102, r: 0.030, group: 0, pan: -0.08 },
  { x: 0.413, y: 0.126, r: 0.029, group: 0, pan: -0.18 },
  { x: 0.512, y: 0.132, r: 0.033, group: 0, pan: 0.04 },
  { x: 0.565, y: 0.151, r: 0.034, group: 0, pan: 0.18 },
  { x: 0.405, y: 0.174, r: 0.030, group: 0, pan: -0.22 },
  { x: 0.474, y: 0.183, r: 0.031, group: 0, pan: -0.04 },
  { x: 0.550, y: 0.205, r: 0.039, group: 0, pan: 0.18 },
  { x: 0.385, y: 0.232, r: 0.031, group: 0, pan: -0.26 },
  { x: 0.457, y: 0.248, r: 0.032, group: 0, pan: -0.08 },
  { x: 0.602, y: 0.281, r: 0.037, group: 1, pan: 0.36 },
  { x: 0.365, y: 0.310, r: 0.030, group: 0, pan: -0.30 },
  { x: 0.455, y: 0.334, r: 0.034, group: 0, pan: -0.10 },
  { x: 0.578, y: 0.355, r: 0.036, group: 1, pan: 0.30 },
  { x: 0.646, y: 0.416, r: 0.036, group: 1, pan: 0.48 },
  { x: 0.518, y: 0.454, r: 0.035, group: 1, pan: 0.08 },
  { x: 0.602, y: 0.514, r: 0.035, group: 1, pan: 0.34 },
  { x: 0.710, y: 0.573, r: 0.034, group: 1, pan: 0.58 },
  { x: 0.549, y: 0.617, r: 0.031, group: 1, pan: 0.20 },
  { x: 0.628, y: 0.671, r: 0.030, group: 1, pan: 0.38 },
  { x: 0.701, y: 0.731, r: 0.030, group: 1, pan: 0.56 },

  { x: 0.246, y: 0.424, r: 0.027, group: 2, pan: -0.62 },
  { x: 0.305, y: 0.408, r: 0.028, group: 2, pan: -0.50 },
  { x: 0.348, y: 0.441, r: 0.027, group: 2, pan: -0.40 },
  { x: 0.225, y: 0.484, r: 0.028, group: 2, pan: -0.66 },
  { x: 0.285, y: 0.505, r: 0.029, group: 2, pan: -0.54 },
  { x: 0.352, y: 0.528, r: 0.031, group: 2, pan: -0.38 },
  { x: 0.412, y: 0.577, r: 0.032, group: 2, pan: -0.18 },

  { x: 0.402, y: 0.498, r: 0.030, group: 3, pan: -0.18 },
  { x: 0.473, y: 0.531, r: 0.029, group: 3, pan: 0.00 },
  { x: 0.366, y: 0.594, r: 0.030, group: 3, pan: -0.28 },
  { x: 0.449, y: 0.630, r: 0.029, group: 3, pan: -0.06 },
  { x: 0.523, y: 0.684, r: 0.029, group: 3, pan: 0.14 }
];

const branchPaths = [
  [
    { x: 0.500, y: 0.965 },
    { x: 0.505, y: 0.760 },
    { x: 0.510, y: 0.565 },
    { x: 0.505, y: 0.360 },
    { x: 0.488, y: 0.155 }
  ],
  [
    { x: 0.500, y: 0.680 },
    { x: 0.430, y: 0.585 },
    { x: 0.332, y: 0.498 },
    { x: 0.214, y: 0.410 }
  ],
  [
    { x: 0.505, y: 0.622 },
    { x: 0.454, y: 0.532 },
    { x: 0.405, y: 0.470 }
  ],
  [
    { x: 0.508, y: 0.602 },
    { x: 0.565, y: 0.480 },
    { x: 0.630, y: 0.330 }
  ]
];

let plantImg;
let imgBox;
let pods = [];
let ripples = [];
let motes = [];
let soundPool = [];
let audioReady = false;

function preload() {
  plantImg = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  layoutImage();
  buildPods();
  buildSoundPool();
}

function draw() {
  drawBackground();

  if (!imgBox) {
    return;
  }

  drawBaseImage();
  updatePods();
  drawMovingPods();
  drawContactMarks();
  drawRipples();
  drawMotes();
  drawVignette();
}

function buildPods() {
  pods = podMap.map((pod, index) => ({
    ...pod,
    index,
    seed: random(1000),
    phase: random(TWO_PI),
    speed: random(0.65, 1.32),
    drift: random(0.52, 1.16),
    offsetX: 0,
    offsetY: 0,
    prevX: 0,
    prevY: 0,
    activeUntil: 0,
    lastHitAt: -9999
  }));
}

function buildSoundPool() {
  soundPool = [];
  for (let i = 0; i < 10; i++) {
    const sound = new Audio(SOUND_FILE);
    sound.preload = "auto";
    sound.volume = 0.42;
    soundPool.push(sound);
  }
}

function drawBackground() {
  background(15, 27, 24);

  noStroke();
  for (let i = 14; i >= 0; i--) {
    const t = i / 14;
    fill(58, 102, 74, 10 * (1 - t));
    ellipse(width * 0.50, height * 0.40, width * (0.12 + t * 0.78), height * (0.10 + t * 0.72));
  }
}

function drawBaseImage() {
  tint(224, 245, 202, 214);
  drawPlantWithWind(0, 0);
  noTint();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(4, 20, 16, 72);
  rect(0, 0, width, height);
  drawingContext.restore();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  fill(70, 129, 78, 42);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function updatePods() {
  for (const pod of pods) {
    pod.prevX = pod.offsetX;
    pod.prevY = pod.offsetY;

    const t = millis() * 0.001;
    const heightT = constrain(1 - pod.y / WIND_ROOT_Y, 0, 1);
    const breath = sin(t * pod.speed + pod.phase);
    const jitter = noise(pod.seed, t * pod.drift) - 0.5;
    const groupPush = sin(t * (0.34 + pod.group * 0.06) + pod.group * 1.7) * 0.55;
    const amount = imgBox.w * (0.014 + pod.r * 0.055);
    const windFlutter = sin(frameCount * (0.030 + pod.speed * 0.010) + pod.phase) * imgBox.w * 0.010 * pow(heightT, 1.55);
    const sideways = pod.group % 2 === 0 ? -1 : 1;

    pod.offsetX = (breath * 0.62 + jitter * 1.15 + groupPush * 0.55) * amount * sideways + windFlutter;
    pod.offsetY = (cos(t * pod.speed * 1.24 + pod.phase) * 0.55 + jitter * 0.65) * amount * 0.78;
  }

  detectRubs();
}

function detectRubs() {
  const now = millis();

  for (let i = 0; i < pods.length; i++) {
    for (let j = i + 1; j < pods.length; j++) {
      const a = pods[i];
      const b = pods[j];
      if (a.group !== b.group) {
        continue;
      }

      const pa = podPoint(a);
      const pb = podPoint(b);
      const reach = rubReach(a.group);
      const minDistance = (pa.r + pb.r) * reach.min;
      const nearDistance = (pa.r + pb.r) * reach.near;
      const d = dist(pa.x, pa.y, pb.x, pb.y);

      if (d < nearDistance && abs(a.group - b.group) <= 1) {
        const rel = dist(a.offsetX - a.prevX, a.offsetY - a.prevY, b.offsetX - b.prevX, b.offsetY - b.prevY);
        if (d < minDistance || rel > imgBox.w * reach.motion) {
          const ready = now - a.lastHitAt > reach.cooldown && now - b.lastHitAt > reach.cooldown;
          if (ready) {
            const x = (pa.x + pb.x) * 0.5;
            const y = (pa.y + pb.y) * 0.5;
            a.lastHitAt = now;
            b.lastHitAt = now;
            a.activeUntil = now + 620;
            b.activeUntil = now + 620;
            if (makeRubMark(x, y, (pa.r + pb.r) * 0.55, a.group)) {
              playDropSound((a.pan + b.pan) * 0.5);
            }
          }
        }
      }
    }
  }
}

function drawMovingPods() {
  for (const pod of pods) {
    const p = podPoint(pod);
    const active = constrain((pod.activeUntil - millis()) / 620, 0, 1);
    const radiusX = p.r * (1.28 + active * 0.18);
    const radiusY = p.r * (0.96 + active * 0.12);

    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.ellipse(p.baseX, p.baseY, radiusX * 1.34, radiusY * 1.24, 0, 0, TWO_PI);
    drawingContext.clip();

    const shakeX = pod.offsetX + sin((millis() - pod.lastHitAt) * 0.045 + pod.seed) * active * imgBox.w * 0.004;
    const shakeY = pod.offsetY + cos((millis() - pod.lastHitAt) * 0.038 + pod.seed) * active * imgBox.h * 0.003;
    drawPlantWithWind(shakeX, shakeY);
    drawingContext.restore();
  }
}

function drawContactMarks() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const pod of pods) {
    const active = constrain((pod.activeUntil - millis()) / 620, 0, 1);
    if (active <= 0) {
      continue;
    }

    const p = podPoint(pod);
    noFill();
    stroke(210, 235, 155, 120 * active);
    strokeWeight(max(1, imgBox.w * 0.002));
    ellipse(p.x, p.y, p.r * (1.15 + active * 0.70), p.r * (0.78 + active * 0.44));
  }

  drawingContext.restore();
}

function makeRubMark(x, y, r, group) {
  const branch = nearestBranchPoint(x, y, group);
  const allowedDistance = imgBox.w * branchAllowance(group);

  if (!branch || branch.distance > allowedDistance) {
    return false;
  }

  const stickiness = branchStickiness(group);
  const markX = lerp(x, branch.x, stickiness);
  const markY = lerp(y, branch.y, stickiness);
  const localX = lerp((x - imgBox.x) / imgBox.w, branch.localX, stickiness);
  const localY = lerp((y - imgBox.y) / imgBox.h, branch.localY, stickiness);

  ripples.push({ localX, localY, r, bornAt: millis() });

  for (let i = 0; i < 7; i++) {
    motes.push({
      localX,
      localY,
      offsetX: random(-r * 0.2, r * 0.2),
      offsetY: random(-r * 0.2, r * 0.2),
      vx: random(-0.28, 0.28),
      vy: random(-0.52, 0.18),
      size: random(1.1, 3.4),
      bornAt: millis()
    });
  }

  return true;
}

function rubReach(group) {
  if (group === 0) {
    return { min: 0.86, near: 1.28, motion: 0.0012, cooldown: 260 };
  }

  if (group === 2) {
    return { min: 1.22, near: 1.72, motion: 0.00075, cooldown: 230 };
  }

  return { min: 1.12, near: 1.62, motion: 0.00085, cooldown: 235 };
}

function branchAllowance(group) {
  if (group === 0) {
    return 0.055;
  }

  if (group === 2) {
    return 0.105;
  }

  return 0.090;
}

function branchStickiness(group) {
  if (group === 2) {
    return 0.98;
  }

  if (group === 3) {
    return 0.94;
  }

  return 0.88;
}

function drawRipples() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i];
    const age = (millis() - ripple.bornAt) / 1000;
    const life = 1 - age / 1.10;

    if (life <= 0) {
      ripples.splice(i, 1);
      continue;
    }

    const anchor = windPoint(ripple.localX, ripple.localY);

    noFill();
    stroke(184, 235, 200, 112 * life);
    strokeWeight(max(1, imgBox.w * 0.0022 * life));
    ellipse(anchor.x, anchor.y, ripple.r * (1.0 + age * 2.6), ripple.r * (0.54 + age * 0.92));

    stroke(247, 244, 168, 78 * life);
    strokeWeight(max(1, imgBox.w * 0.0012));
    arc(anchor.x, anchor.y, ripple.r * (0.65 + age * 2.0), ripple.r * (0.34 + age * 0.64), -0.2, PI + 0.25);
  }

  drawingContext.restore();
}

function drawMotes() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 0.9;

    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    const anchor = windPoint(mote.localX, mote.localY);
    const x = anchor.x + mote.offsetX + mote.vx * age * 105 + sin(age * 8) * 2.5;
    const y = anchor.y + mote.offsetY + mote.vy * age * 105;
    fill(220, 246, 184, 105 * life);
    circle(x, y, mote.size * (0.6 + life));
  }

  drawingContext.restore();
}

function drawVignette() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(0, 18, 14, 34);
  rect(0, 0, width, height);
  for (let i = 0; i < 5; i++) {
    fill(0, 14, 12, 12);
    rect(i * 7, i * 7, width - i * 14, height - i * 14);
  }
  drawingContext.restore();
}

function podPoint(pod) {
  const base = windPoint(pod.x, pod.y);
  return {
    baseX: base.x,
    baseY: base.y,
    x: base.x + pod.offsetX,
    y: base.y + pod.offsetY,
    r: imgBox.w * pod.r
  };
}

function nearestBranchPoint(x, y, group) {
  const paths = group === 0 || group === 1 ? [branchPaths[0], branchPaths[3]] : [branchPaths[group - 1] || branchPaths[0]];
  let closest = null;

  for (const path of paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = branchPixel(path[i]);
      const b = branchPixel(path[i + 1]);
      const point = closestPointOnSegment(x, y, a.x, a.y, b.x, b.y);
      const distance = dist(x, y, point.x, point.y);

      if (!closest || distance < closest.distance) {
        closest = {
          ...point,
          localX: lerp(path[i].x, path[i + 1].x, point.t),
          localY: lerp(path[i].y, path[i + 1].y, point.t),
          distance
        };
      }
    }
  }

  return closest;
}

function branchPixel(point) {
  return windPoint(point.x, point.y);
}

function drawPlantWithWind(extraX, extraY) {
  const root = imagePoint(WIND_ROOT_X, WIND_ROOT_Y);
  const angle = getWindAngle();
  const lift = sin(frameCount * 0.014 + 0.8) * imgBox.h * 0.0015;

  push();
  translate(root.x, root.y);
  rotate(angle);
  image(plantImg, imgBox.x - root.x + extraX, imgBox.y - root.y + extraY + lift, imgBox.w, imgBox.h);
  pop();
}

function windPoint(x, y) {
  const root = imagePoint(WIND_ROOT_X, WIND_ROOT_Y);
  const point = imagePoint(x, y);
  return rotateAround(point.x, point.y, root.x, root.y, getWindAngle());
}

function getWindAngle() {
  const trunk = sin(frameCount * 0.016);
  const longGust = sin(frameCount * 0.005 + 1.4) * 0.45;
  const tipCatch = sin(frameCount * 0.030 + 0.8) * 0.16;
  const gust = 0.82 + noise(frameCount * 0.003) * 0.36;
  return (trunk + longGust + tipCatch) * 0.070 * gust;
}

function rotateAround(x, y, cx, cy, angle) {
  const dx = x - cx;
  const dy = y - cy;
  const c = cos(angle);
  const s = sin(angle);

  return {
    x: cx + dx * c - dy * s,
    y: cy + dx * s + dy * c
  };
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;

  if (lengthSq === 0) {
    return { x: ax, y: ay };
  }

  const t = constrain(((px - ax) * dx + (py - ay) * dy) / lengthSq, 0, 1);
  return {
    x: ax + dx * t,
    y: ay + dy * t,
    t
  };
}

function playDropSound(pan) {
  if (!audioReady || soundPool.length === 0) {
    return;
  }

  const sound = soundPool.find((item) => item.paused || item.ended) || soundPool[0];
  sound.pause();
  sound.currentTime = 0;
  sound.volume = constrain(0.28 + random(0.20), 0, 0.56);
  sound.playbackRate = constrain(0.88 + random(0.26) + abs(pan) * 0.04, 0.8, 1.25);
  sound.play().catch(() => {});
}

function mousePressed() {
  enableAudio();
}

function touchStarted() {
  enableAudio();
  return false;
}

function keyPressed() {
  if (key === " ") {
    enableAudio();
    return false;
  }
}

function enableAudio() {
  audioReady = true;
  for (const sound of soundPool) {
    sound.load();
  }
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
