const IMAGE_FILE = "PalmLeaf.png";
const ROTATION_SECONDS = 48.0;
const TOTAL_ROTATIONS = 10;
const ROOT = { x: 0.626, y: 0.302 };
const START_ANGLE = -0.58;

const tipMap = [
  { x: 0.817, y: 0.236, accent: 0.92 },
  { x: 0.793, y: 0.405, accent: 0.86 },
  { x: 0.863, y: 0.510, accent: 0.95 },
  { x: 0.888, y: 0.634, accent: 1.00 },
  { x: 0.864, y: 0.737, accent: 1.04 },
  { x: 0.839, y: 0.751, accent: 0.90 },
  { x: 0.790, y: 0.795, accent: 1.08 },
  { x: 0.735, y: 0.794, accent: 0.96 },
  { x: 0.696, y: 0.807, accent: 1.12 },
  { x: 0.653, y: 0.806, accent: 0.94 },
  { x: 0.614, y: 0.815, accent: 1.08 },
  { x: 0.575, y: 0.814, accent: 0.98 },
  { x: 0.534, y: 0.816, accent: 1.10 },
  { x: 0.488, y: 0.803, accent: 0.94 },
  { x: 0.430, y: 0.791, accent: 1.05 },
  { x: 0.386, y: 0.800, accent: 1.00 },
  { x: 0.344, y: 0.785, accent: 1.12 },
  { x: 0.288, y: 0.762, accent: 0.96 },
  { x: 0.231, y: 0.719, accent: 1.08 },
  { x: 0.173, y: 0.682, accent: 0.90 },
  { x: 0.094, y: 0.640, accent: 1.02 },
  { x: 0.044, y: 0.581, accent: 0.92 },
  { x: 0.009, y: 0.537, accent: 1.13 },
  { x: 0.036, y: 0.502, accent: 0.88 },
  { x: 0.056, y: 0.461, accent: 1.05 },
  { x: 0.005, y: 0.422, accent: 0.98 },
  { x: 0.255, y: 0.358, accent: 0.86 },
  { x: 0.299, y: 0.327, accent: 1.02 },
  { x: 0.322, y: 0.306, accent: 0.96 },
  { x: 0.350, y: 0.311, accent: 1.12 },
  { x: 0.375, y: 0.316, accent: 0.90 },
  { x: 0.485, y: 0.277, accent: 1.00 }
];

let leafImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let compressor;
let playing = false;
let startedAt = 0;
let barAngle = START_ANGLE;
let lastBarAngle = START_ANGLE;
let leafTips = [];
let bursts = [];
let dust = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildLeafTips();
  loadPalmLeafImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawPalmLeaf();
  updateRotation();
  drawTipGlow();
  drawBursts();
  drawRotatingBar();
  drawGuide();
}

function buildLeafTips() {
  leafTips = tipMap.map((tip, index) => {
    const rawAngle = atan2(tip.y - ROOT.y, tip.x - ROOT.x);
    const hitAngle = normalizeRotationAngle(rawAngle);
    const distance = dist(ROOT.x, ROOT.y, tip.x, tip.y);

    return {
      ...tip,
      index: index,
      rawAngle: rawAngle,
      hitAngle: hitAngle,
      distance: distance,
      playCount: 0,
      activeUntil: 0
    };
  }).sort((a, b) => a.hitAngle - b.hitAngle);
}

function loadPalmLeafImage() {
  leafImg = new Image();
  leafImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    resetRotation();
  };
  leafImg.onerror = () => {
    imageLoadFailed = true;
  };
  leafImg.src = IMAGE_FILE;
}

function drawBackground() {
  background(47, 64, 35);

  noStroke();
  for (let i = 14; i >= 0; i--) {
    const t = i / 14;
    fill(213, 224, 111, 12 * (1 - t));
    ellipse(width * 0.55, height * 0.53, width * (0.18 + t * 0.72), height * (0.20 + t * 0.78));
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(22, 32, 24, 46);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(238, 243, 210, 230);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawPalmLeaf() {
  drawingContext.drawImage(leafImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(10, 16, 8, 26);
  rect(0, 0, width, height);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  const root = leafPoint(ROOT.x, ROOT.y);
  noStroke();
  fill(239, 227, 132, 72);
  circle(root.x, root.y, imgBox.w * 0.030);
  fill(255, 246, 181, 105);
  circle(root.x, root.y, imgBox.w * 0.012);
  drawingContext.restore();
}

function mousePressed() {
  togglePlayback();
}

function touchStarted() {
  togglePlayback();
  return false;
}

function keyPressed() {
  if (key === " ") {
    togglePlayback();
    return false;
  }

  if (key === "r" || key === "R") {
    startPlayback();
  }
}

function togglePlayback() {
  if (playing) {
    playing = false;
    return;
  }

  startPlayback();
}

function startPlayback() {
  ensureAudio();
  resetRotation();
  playing = true;
  startedAt = millis();
  bursts = [];
  dust = [];
}

function resetRotation() {
  barAngle = START_ANGLE;
  lastBarAngle = START_ANGLE;

  for (const tip of leafTips) {
    tip.playCount = 0;
    tip.activeUntil = 0;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.78;

    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.14;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateRotation() {
  if (!playing) {
    return;
  }

  lastBarAngle = barAngle;
  const progress = constrain((millis() - startedAt) / 1000 / ROTATION_SECONDS, 0, 1);
  barAngle = START_ANGLE + TWO_PI * TOTAL_ROTATIONS * progress;

  if (frameCount % 5 === 0) {
    addBarDust();
  }

  for (const tip of leafTips) {
    for (let rotation = 0; rotation < TOTAL_ROTATIONS; rotation++) {
      const targetAngle = tip.hitAngle + TWO_PI * rotation;
      const crossed = tip.playCount === rotation && lastBarAngle <= targetAngle && barAngle >= targetAngle;

      if (crossed) {
        triggerTip(tip);
      }
    }
  }

  if (progress >= 1) {
    playing = false;
  }
}

function triggerTip(tip) {
  tip.playCount += 1;
  tip.activeUntil = millis() + 780;

  const root = leafPoint(ROOT.x, ROOT.y);
  const point = leafPoint(tip.x, tip.y);

  bursts.push({
    x: point.x,
    y: point.y,
    rootX: root.x,
    rootY: root.y,
    angle: tip.rawAngle,
    bornAt: millis(),
    index: tip.index,
    accent: tip.accent
  });

  playSnare(tip.accent, map(point.x, imgBox.x, imgBox.x + imgBox.w, -0.62, 0.62));
}

function playSnare(accent, pan) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const noise = createNoiseSource(0.22);
  const noiseGain = audioContext.createGain();
  const noiseFilter = audioContext.createBiquadFilter();
  const highNoise = createNoiseSource(0.08);
  const highGain = audioContext.createGain();
  const highFilter = audioContext.createBiquadFilter();
  const body = audioContext.createOscillator();
  const bodyGain = audioContext.createGain();

  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(1850 + accent * 520, now);
  noiseFilter.Q.setValueAtTime(1.7, now);
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.30 * accent, now + 0.006);
  noiseGain.gain.exponentialRampToValueAtTime(0.055 * accent, now + 0.052);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);

  highFilter.type = "highpass";
  highFilter.frequency.setValueAtTime(5200, now);
  highGain.gain.setValueAtTime(0.0001, now);
  highGain.gain.exponentialRampToValueAtTime(0.12 * accent, now + 0.004);
  highGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

  body.type = "triangle";
  body.frequency.setValueAtTime(185 * accent, now);
  body.frequency.exponentialRampToValueAtTime(118, now + 0.11);
  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.115 * accent, now + 0.009);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  output.gain.setValueAtTime(0.82, now);
  panner.pan.setValueAtTime(constrain(pan, -0.68, 0.68), now);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(output);
  highNoise.connect(highFilter);
  highFilter.connect(highGain);
  highGain.connect(output);
  body.connect(bodyGain);
  bodyGain.connect(output);
  output.connect(panner);
  panner.connect(masterGain);

  noise.start(now);
  highNoise.start(now);
  body.start(now);
  noise.stop(now + 0.23);
  highNoise.stop(now + 0.09);
  body.stop(now + 0.17);

  noise.onended = () => {
    noise.disconnect();
    noiseFilter.disconnect();
    noiseGain.disconnect();
    highNoise.disconnect();
    highFilter.disconnect();
    highGain.disconnect();
    body.disconnect();
    bodyGain.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function createNoiseSource(seconds) {
  const length = floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const t = i / length;
    data[i] = random(-1, 1) * pow(1 - t, 1.25);
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  return source;
}

function drawTipGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const tip of leafTips) {
    const active = constrain((tip.activeUntil - millis()) / 780, 0, 1);
    const point = leafPoint(tip.x, tip.y);

    if (active <= 0) {
      if (!playing) {
        noStroke();
        fill(238, 244, 140, 22);
        circle(point.x, point.y, constrain(imgBox.w * 0.010, 4, 9));
      }
      continue;
    }

    noFill();
    stroke(255, 246, 171, 190 * active);
    strokeWeight(1.5 + active * 3.2);
    circle(point.x, point.y, imgBox.w * (0.018 + active * 0.038));

    stroke(250, 85, 65, 145 * active);
    strokeWeight(1.0 + active * 2.0);
    circle(point.x, point.y, imgBox.w * (0.010 + active * 0.028));
  }

  drawingContext.restore();
}

function drawBursts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    const age = (millis() - burst.bornAt) / 1000;
    const life = 1 - age / 0.78;

    if (life <= 0) {
      bursts.splice(i, 1);
      continue;
    }

    const pulse = sin(age * 44) * 0.5 + 0.5;

    noFill();
    stroke(255, 243, 156, 170 * life);
    strokeWeight((1.0 + pulse * 2.6) * life);
    line(
      lerp(burst.rootX, burst.x, 0.72),
      lerp(burst.rootY, burst.y, 0.72),
      burst.x,
      burst.y
    );

    for (let j = 0; j < 5; j++) {
      const spread = map(j, 0, 4, -0.8, 0.8);
      const r = (18 + age * 100) * burst.accent;
      const a = burst.angle + spread * 0.42;
      stroke(255, 72, 58, 115 * life * (1 - abs(spread) * 0.28));
      strokeWeight(1.2 * life);
      line(burst.x, burst.y, burst.x + cos(a) * r, burst.y + sin(a) * r);
    }
  }

  for (let i = dust.length - 1; i >= 0; i--) {
    const mote = dust[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 0.9;

    if (life <= 0) {
      dust.splice(i, 1);
      continue;
    }

    noStroke();
    fill(255, 238, 145, 75 * life);
    circle(mote.x + mote.vx * age * 90, mote.y + mote.vy * age * 90, mote.size * life);
  }

  drawingContext.restore();
}

function addBarDust() {
  const root = leafPoint(ROOT.x, ROOT.y);
  const len = getBarRadius(barAngle) * 0.96;

  dust.push({
    x: root.x + cos(barAngle) * random(len * 0.22, len * 0.95),
    y: root.y + sin(barAngle) * random(len * 0.22, len * 0.95),
    vx: random(-0.28, 0.28),
    vy: random(-0.42, 0.20),
    bornAt: millis(),
    size: random(1.8, 4.2)
  });
}

function drawRotatingBar() {
  const root = leafPoint(ROOT.x, ROOT.y);
  const angle = playing ? barAngle : START_ANGLE;
  const leafRadius = getBarRadius(angle) * 1.01;
  const tipX = root.x + cos(angle) * leafRadius;
  const tipY = root.y + sin(angle) * leafRadius;
  const backX = root.x - cos(angle) * imgBox.w * 0.035;
  const backY = root.y - sin(angle) * imgBox.w * 0.035;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "source-over";
  strokeCap(ROUND);

  stroke(39, 24, 13, 135);
  strokeWeight(constrain(imgBox.w * 0.010, 6, 13));
  line(backX + 5, backY + 6, tipX + 5, tipY + 6);

  stroke(119, 73, 33, 245);
  strokeWeight(constrain(imgBox.w * 0.0068, 4, 9));
  line(backX, backY, tipX, tipY);

  stroke(231, 180, 103, 170);
  strokeWeight(constrain(imgBox.w * 0.0018, 1, 3));
  line(root.x + cos(angle) * 10, root.y + sin(angle) * 10, tipX, tipY);

  noStroke();
  fill(82, 48, 22, 245);
  circle(tipX, tipY, constrain(imgBox.w * 0.018, 11, 20));
  fill(174, 111, 54, 230);
  circle(tipX - cos(angle) * 2, tipY - sin(angle) * 2, constrain(imgBox.w * 0.009, 5, 10));

  fill(196, 132, 59, 235);
  circle(root.x, root.y, constrain(imgBox.w * 0.018, 12, 22));
  fill(73, 45, 23, 230);
  circle(root.x, root.y, constrain(imgBox.w * 0.010, 7, 12));
  drawingContext.restore();
}

function getBarRadius(angle) {
  if (leafTips.length === 0 || !imgBox) {
    return 0;
  }

  const root = leafPoint(ROOT.x, ROOT.y);
  const cycleAngle = normalizeRotationAngle(angle);
  const firstTip = leafTips[0];
  const firstRadius = tipRadius(firstTip, root);

  if (cycleAngle <= firstTip.hitAngle) {
    return firstRadius;
  }

  for (let i = 0; i < leafTips.length - 1; i++) {
    const current = leafTips[i];
    const next = leafTips[i + 1];

    if (cycleAngle >= current.hitAngle && cycleAngle <= next.hitAngle) {
      const amount = constrain((cycleAngle - current.hitAngle) / (next.hitAngle - current.hitAngle), 0, 1);
      return lerp(tipRadius(current, root), tipRadius(next, root), smoothstep(amount));
    }
  }

  return tipRadius(leafTips[leafTips.length - 1], root);
}

function tipRadius(tip, root) {
  const point = leafPoint(tip.x, tip.y);
  return dist(root.x, root.y, point.x, point.y);
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function drawGuide() {
  const remaining = leafTips.reduce((total, tip) => total + max(0, TOTAL_ROTATIONS - tip.playCount), 0);
  const message = playing
    ? `clockwise snare sweep : ${remaining} tips left`
    : "click / tap : rotate the bar clockwise";

  noStroke();
  fill(239, 244, 207, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, playing ? 270 : 282, 30, 7);
  rectMode(CORNER);

  fill(32, 42, 25, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function leafPoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function normalizeRotationAngle(angle) {
  let normalized = angle;

  while (normalized < START_ANGLE) {
    normalized += TWO_PI;
  }

  while (normalized >= START_ANGLE + TWO_PI) {
    normalized -= TWO_PI;
  }

  return normalized;
}

function layoutImage() {
  const imageWidth = leafImg.naturalWidth || leafImg.width;
  const imageHeight = leafImg.naturalHeight || leafImg.height;
  const margin = min(width, height) * 0.02;
  const scaleAmount = min((width - margin * 2) / imageWidth, (height - margin * 2) / imageHeight);
  const w = imageWidth * scaleAmount;
  const h = imageHeight * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w: w,
    h: h
  };
}

function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - pow(-2 * t + 2, 3) / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  if (imageLoaded) {
    layoutImage();
  }
}
