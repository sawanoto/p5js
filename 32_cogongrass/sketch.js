let grassImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let started = false;
let seedPoints = [];
let chimes = [];

const BAR_TOP = 0.18;
const BAR_BOTTOM = 0.82;
const STEM_X = 0.586;
const STEM_ROOT_Y = 0.858;
const SEED_COUNT = 85;
const BELL_SCALE = [1174.66, 1318.51, 1396.91, 1567.98, 1760.00, 1975.53, 2093.00, 2349.32];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  loadGrassImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  updateChimes();
  drawSwayingGrass();
  drawCenterBar();
  drawChimeBursts();
  detectSeedTouches();
  drawGuide();
}

function loadGrassImage() {
  grassImg = new Image();
  grassImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    buildSeedPoints();
  };
  grassImg.onerror = () => {
    imageLoadFailed = true;
  };
  grassImg.src = "cogonglass.png";
}

function drawBackground() {
  background(250, 250, 247);
}

function drawLoading() {
  noStroke();
  fill(246, 242, 232, 225);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? "cogonglass.png could not be loaded" : "Loading cogonglass.png...", width * 0.5, height * 0.5);
}

function mousePressed() {
  started = true;
  ensureAudio();
}

function touchStarted() {
  started = true;
  ensureAudio();
  return false;
}

function keyPressed() {
  if (key === " ") {
    started = !started;
    if (started) {
      ensureAudio();
    }
    return false;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.78;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.38;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playBell(freq, pan, strength) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const partials = [
    { ratio: 1.00, level: 0.16, decay: 0.95 },
    { ratio: 2.01, level: 0.065, decay: 0.68 },
    { ratio: 2.74, level: 0.038, decay: 0.46 }
  ];

  for (const partial of partials) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const panner = audioContext.createStereoPanner();
    const peak = partial.level * strength;

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * partial.ratio * random(0.995, 1.006), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
    panner.pan.setValueAtTime(pan, now);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(masterGain);
    osc.start(now);
    osc.stop(now + partial.decay + 0.08);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
  }
}

function detectSeedTouches() {
  if (!started || !audioContext) {
    return;
  }

  const barX = width * 0.5;
  const now = millis();
  const touchThreshold = constrain(width * 0.018, 13, 24);
  const activeSeeds = [];

  for (const seed of seedPoints) {
    const point = seedScreenPoint(seed);
    const distance = abs(point.x - barX);
    const side = point.x < barX ? -1 : 1;
    const withinBar = point.y > height * BAR_TOP && point.y < height * BAR_BOTTOM;
    const moving = abs(point.velocity) > 0.006;
    const crossed = seed.lastSide !== 0 && side !== seed.lastSide;
    const brushing = withinBar && distance < touchThreshold && moving;
    const touching = brushing || (withinBar && crossed && distance < touchThreshold);

    if (touching && now - seed.lastHitAt > seed.cooldown) {
      activeSeeds.push({
        seed: seed,
        point: point,
        distance: distance,
        crossed: crossed
      });
    }

    seed.touching = touching;
    seed.lastSide = side;
  }

  activeSeeds.sort((a, b) => a.distance - b.distance);

  for (let i = 0; i < min(activeSeeds.length, 3); i++) {
    const hit = activeSeeds[i];
    const strikeChance = hit.crossed ? 1 : map(hit.distance, 0, touchThreshold, 0.92, 0.28);

    if (random() < strikeChance) {
      ringSeed(hit.seed, hit.point, barX, now);
    }
  }
}

function ringSeed(seed, point, barX, now) {
  const pan = map(point.x, 0, width, -0.55, 0.55);
  const closeness = constrain(1 - abs(point.x - barX) / constrain(width * 0.032, 22, 44), 0, 1);
  const strength = (0.22 + closeness * 0.62) * seed.level;

  playBell(seed.note, pan, strength);
  chimes.push({
    x: point.x,
    y: point.y,
    bornAt: now,
    freq: seed.note,
    side: point.velocity >= 0 ? 1 : -1
  });
  seed.lastHitAt = now;
}

function seedScreenPoint(seed) {
  const root = imagePoint(STEM_X, STEM_ROOT_Y);
  const restX = imgBox.x + imgBox.w * seed.x;
  const restY = imgBox.y + imgBox.h * seed.y;
  const t = constrain((root.y - restY) / (imgBox.h * 0.72), 0, 1);
  const angle = constrain(getWindBend(1) / (imgBox.h * 0.72), -0.16, 0.16) + sin(frameCount * 0.052) * 0.008;
  const nextAngle = constrain(getWindBendAtFrame(1, frameCount + 1) / (imgBox.h * 0.72), -0.16, 0.16) + sin((frameCount + 1) * 0.052) * 0.008;
  const flutter = sin(frameCount * seed.flutterSpeed + seed.phase) * imgBox.w * seed.flutterAmount * pow(t, 2.05);
  const current = rotateAround(restX + flutter, restY, root.x, root.y, angle);
  const nextFlutter = sin((frameCount + 1) * seed.flutterSpeed + seed.phase) * imgBox.w * seed.flutterAmount * pow(t, 2.05);
  const next = rotateAround(restX + nextFlutter, restY, root.x, root.y, nextAngle);
  const velocity = (next.x - current.x) / max(1, imgBox.w * 0.02);

  return { x: current.x, y: current.y, velocity: velocity };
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

function getWindBend(t) {
  return getWindBendAtFrame(t, frameCount);
}

function getWindBendAtFrame(t, frame) {
  const trunk = sin(frame * 0.018);
  const longGust = sin(frame * 0.006 + 1.4) * 0.42;
  const tipCatch = sin(frame * 0.033 + t * 1.2 + 0.8) * 0.16;
  const lift = pow(t, 2.18);
  const gust = 0.82 + noise(frame * 0.003) * 0.36;
  const amount = imgBox.w * 0.135;

  return (trunk + longGust + tipCatch * t) * amount * lift * gust;
}

function getWindVelocity(t) {
  const a = getWindBendAtFrame(t, frameCount);
  const b = getWindBendAtFrame(t, frameCount + 1);

  return (b - a) / max(1, imgBox.w * 0.02);
}

function drawSwayingGrass() {
  if (!grassImg) {
    return;
  }

  const root = imagePoint(STEM_X, STEM_ROOT_Y);
  const topT = 1;
  const bend = getWindBend(topT);
  const angle = constrain(bend / (imgBox.h * 0.72), -0.16, 0.16);
  const tipFlutter = sin(frameCount * 0.052) * 0.008;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "source-over";
  drawingContext.globalAlpha = 1.0;
  drawingContext.translate(root.x, root.y);
  drawingContext.rotate(angle + tipFlutter);
  drawingContext.drawImage(grassImg, imgBox.x - root.x, imgBox.y - root.y, imgBox.w, imgBox.h);
  drawingContext.restore();
}

function buildSeedPoints() {
  seedPoints = [];

  for (let i = 0; i < SEED_COUNT; i++) {
    const u = hash01(i * 12.9898 + 4.21);
    const v = hash01(i * 78.233 + 9.37);
    const w = hash01(i * 37.719 + 2.44);
    const y = lerp(0.145, 0.665, u);
    const plumeT = constrain((y - 0.145) / 0.52, 0, 1);
    const centerX = lerp(0.385, 0.555, plumeT) + sin(plumeT * PI * 2.1) * 0.026;
    const plumeWidth = sin(plumeT * PI) * 0.15 + 0.025;
    const side = w < 0.5 ? -1 : 1;
    const spread = pow(abs(v * 2 - 1), 0.58) * plumeWidth * side;
    const x = centerX + spread + sin(i * 1.71) * 0.011;
    const noteIndex = floor(hash01(i * 41.113 + 0.8) * BELL_SCALE.length);

    seedPoints.push({
      x: constrain(x, 0.29, 0.66),
      y: y,
      note: BELL_SCALE[noteIndex] * (hash01(i * 19.19) < 0.36 ? 0.5 : 1),
      phase: hash01(i * 93.17) * TWO_PI,
      flutterSpeed: lerp(0.024, 0.064, hash01(i * 53.01)),
      flutterAmount: lerp(0.0014, 0.0052, hash01(i * 67.91)),
      level: lerp(0.58, 1.0, hash01(i * 11.31)),
      cooldown: lerp(420, 980, hash01(i * 29.73)),
      lastHitAt: -9999,
      touching: false,
      lastSide: 0
    });
  }
}

function hash01(value) {
  return fract(sin(value) * 43758.5453123);
}

function fract(value) {
  return value - floor(value);
}

function drawCenterBar() {
  const x = width * 0.5;
  const top = height * BAR_TOP;
  const bottom = height * BAR_BOTTOM;
  const barWidth = constrain(width * 0.009, 6, 13);

  strokeCap(ROUND);

  stroke(150, 154, 148);
  strokeWeight(barWidth);
  line(x, top, x, bottom);

  stroke(105, 109, 104);
  strokeWeight(max(2, barWidth * 0.36));
  line(x + barWidth * 0.18, top + 8, x + barWidth * 0.18, bottom - 8);

  stroke(218, 221, 213, 170);
  strokeWeight(max(1, barWidth * 0.17));
  line(x - barWidth * 0.22, top + 12, x - barWidth * 0.22, bottom - 12);
}

function drawChimeBursts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (const chime of chimes) {
    const age = (millis() - chime.bornAt) / 1000;
    const life = constrain(1 - age / 0.85, 0, 1);
    const radius = map(age, 0, 0.85, 4, min(width, height) * 0.035);

    stroke(255, 232, 158, 150 * life);
    strokeWeight(0.8 + life * 1.1);
    ellipse(chime.x, chime.y, radius, radius);

    stroke(255, 255, 236, 70 * life);
    for (let i = 0; i < 4; i++) {
      const a = i * TWO_PI / 4 + frameCount * 0.018 * chime.side;
      const r1 = radius * 0.25;
      const r2 = radius * 0.46;
      line(chime.x + cos(a) * r1, chime.y + sin(a) * r1, chime.x + cos(a) * r2, chime.y + sin(a) * r2);
    }
  }

  drawingContext.restore();
}

function updateChimes() {
  for (let i = chimes.length - 1; i >= 0; i--) {
    if (millis() - chimes[i].bornAt > 900) {
      chimes.splice(i, 1);
    }
  }
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = grassImg.naturalWidth || grassImg.width;
  const imageHeight = grassImg.naturalHeight || grassImg.height;
  const margin = min(width, height) * 0.045;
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

function drawGuide() {
  noStroke();
  fill(248, 244, 232, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, started ? 218 : 260, 28, 6);
  rectMode(CORNER);

  fill(43, 43, 39, 235);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(started ? "space : pause wind" : "click / tap : start wind bells", width * 0.5, height - 30);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (imageLoaded) {
    layoutImage();
  }
}
