ne const IMAGE_FILE = "SetariaViridis.png";
const HEAD_TOP = { x: 0.502, y: 0.205 };
const HEAD_BOTTOM = { x: 0.505, y: 0.535 };
const STEM_ROOT = { x: 0.482, y: 0.965 };
const CRACKLE_SECONDS = 18;
const SHELL_CENTER_RATIO = 0.20;
const SHELL_LIFT_RATIO = 0.16;

let plantImg;
let imgBox;
let playing = false;
let startedAt = 0;
let waves = [];
let sparks = [];
let audioContext;
let masterGain;
let crackleTimer = null;
let droneNodes = [];

function preload() {
  plantImg = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
}

function draw() {
  drawBackground();

  if (!imgBox) {
    return;
  }

  const breath = getBreath();
  drawPlant(breath);
  drawHeadHaze(breath);
  updateCrackle();
  drawHeadShimmer(breath);
  drawRadiation();
  drawSparks();
  drawGuide();
}

function drawBackground() {
  background(23, 32, 24);

  noStroke();
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    fill(170, 178, 124, 7 * (1 - t));
    ellipse(width * 0.50, height * 0.30, width * (0.10 + t * 0.70), height * (0.08 + t * 0.58));
  }

  stroke(117, 135, 83, 32);
  strokeWeight(max(1, min(width, height) * 0.0012));
  for (let i = 0; i < 70; i++) {
    const x = width * ((i * 0.618) % 1);
    const y = height * (0.56 + ((i * 0.071) % 0.40));
    const blade = height * (0.035 + ((i * 0.043) % 0.12));
    line(x, y, x + sin(i * 1.9) * width * 0.012, y - blade);
  }
}

function drawPlant(breath) {
  const root = imagePoint(STEM_ROOT.x, STEM_ROOT.y);

  push();
  translate(root.x, root.y);
  rotate(breath.angle);
  tint(228, 244, 198, 232);
  image(plantImg, imgBox.x - root.x, imgBox.y - root.y + breath.lift, imgBox.w, imgBox.h);
  noTint();
  pop();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(0, 17, 11, 44);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawHeadHaze(breath) {
  const shellCenterY = lerp(HEAD_TOP.y, HEAD_BOTTOM.y, SHELL_CENTER_RATIO) - (HEAD_BOTTOM.y - HEAD_TOP.y) * SHELL_LIFT_RATIO;
  const center = windPoint(headAxisX(shellCenterY), shellCenterY, breath);
  const headSize = headMetrics();
  const pulse = playing ? 1 + sin(frameCount * 0.28) * 0.018 : 1;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  for (let i = 5; i >= 0; i--) {
    const t = i / 5;
    fill(201, 214, 132, (playing ? 7 : 5) * (1 - t));
    ellipse(
      center.x,
      center.y,
      headSize.w * (1.05 + t * 0.95) * pulse,
      headSize.h * (0.82 + t * 0.46) * pulse
    );
  }
  drawingContext.restore();
}

function updateCrackle() {
  if (!playing) {
    return;
  }

  const elapsed = (millis() - startedAt) / 1000;
  if (elapsed > CRACKLE_SECONDS) {
    stopCrackle();
    return;
  }

  if (frameCount % 15 === 0) {
    const origin = randomHeadPoint(0.34);
    waves.push({
      bornAt: millis(),
      angle: random(TWO_PI),
      localX: origin.x,
      localY: origin.y,
      seed: random(1000),
      reach: random(0.88, 1.20),
      tone: random([0, 1, 2])
    });
  }

  if (frameCount % 4 === 0) {
    const local = randomHeadPoint(1.0);
    sparks.push({
      bornAt: millis(),
      localX: local.x,
      localY: local.y,
      angle: random(TWO_PI),
      speed: random(0.45, 1.15),
      size: random(1.2, 3.0)
    });
  }
}

function drawHeadShimmer(breath) {
  if (!playing) {
    return;
  }

  const tick = frameCount * 0.28;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);

  for (let i = 0; i < 54; i++) {
    const y = lerp(HEAD_TOP.y + 0.018, HEAD_BOTTOM.y - 0.012, i / 53);
    const axisX = headAxisX(y);
    const t = map(y, HEAD_TOP.y, HEAD_BOTTOM.y, -1, 1);
    const fuzz = (0.018 + 0.067 * sqrt(max(0, 1 - t * t))) * (i % 2 === 0 ? -1 : 1);
    const base = windPoint(axisX + fuzz * 0.72, y, breath);
    const out = windPoint(axisX + fuzz * (1.18 + noise(i, tick) * 0.28), y + sin(i * 2.1 + tick) * 0.0028, breath);
    const flash = 0.34 + noise(i * 0.17, frameCount * 0.10) * 0.66;

    stroke(232, 236, 178, 44 * flash);
    strokeWeight(max(1, imgBox.w * 0.0011));
    line(base.x, base.y, out.x, out.y);
  }

  drawingContext.restore();
}

function drawRadiation() {
  const breath = getBreath();
  const headSize = headMetrics();
  const top = windPoint(HEAD_TOP.x, HEAD_TOP.y, breath);
  const bottom = windPoint(HEAD_BOTTOM.x, HEAD_BOTTOM.y, breath);
  const center = headCenter(breath);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (let i = waves.length - 1; i >= 0; i--) {
    const wave = waves[i];
    const age = (millis() - wave.bornAt) / 1000;
    const life = 1 - age / 2.35;

    if (life <= 0) {
      waves.splice(i, 1);
      continue;
    }

    drawFoxtailSoundShell(wave, age, life, center, top, bottom, headSize);
  }

  drawingContext.restore();
}

function drawFoxtailSoundShell(wave, age, life, center, top, bottom, headSize) {
  const headLength = bottom.y - top.y;
  const fade = pow(life, 1.35);
  const horizontalRadius = headSize.w * (0.74 + age * 0.92) * wave.reach;
  const verticalRadius = headLength * (0.48 + age * 0.075) + headSize.h * 0.10;
  const depthRadius = horizontalRadius * 0.54;
  const alpha = (wave.tone === 2 ? 34 : 52) * fade;
  const wobble = 0.036 + age * 0.014;
  const rotations = [
    wave.angle,
    wave.angle + PI / 5,
    wave.angle + TWO_PI / 5,
    wave.angle + PI * 0.70,
    wave.angle + PI * 0.92
  ];

  for (let i = 0; i < rotations.length; i++) {
    drawFoxtailMeridian(
      center.x,
      center.y,
      horizontalRadius * (0.90 + i * 0.028),
      verticalRadius,
      depthRadius,
      rotations[i] + frameCount * 0.004,
      alpha,
      life,
      wobble,
      wave.seed + i * 19
    );
  }

  for (let i = 0; i < 3; i++) {
    const v = map(i, 0, 2, -0.48, 0.48);
    const ringY = center.y + verticalRadius * v;
    const ringLife = alpha * map(abs(v), 0, 0.48, 0.42, 0.18);
    const ringRadius = horizontalRadius * sqrt(max(0, 1 - v * v)) * (1 + sin(frameCount * 0.022 + wave.seed + i) * 0.04);

    drawFoxtailDepthRing(center.x, ringY, ringRadius, depthRadius * sqrt(max(0, 1 - v * v)), wave.angle + i * 0.68, ringLife, life);
  }
}

function drawFoxtailMeridian(cx, cy, rx, ry, rz, rotation, alpha, life, wobble, seed) {
  const front = map(sin(rotation), -1, 1, 0.32, 1.0);
  const redShift = map(front, 0.32, 1.0, 18, 54);

  stroke(194 + redShift, 230, 154, alpha * front);
  strokeWeight(max(1, imgBox.w * 0.0011) * (0.7 + life * 1.7) * front);
  beginShape();

  for (let t = -HALF_PI; t <= PI + HALF_PI + 0.05; t += 0.075) {
    const shell = pow(abs(cos(t)), 0.70);
    const foxtailPinch = 1 - 0.14 * pow(max(0, -sin(t)), 2.0);
    const tremble = sin(t * 8 + frameCount * 0.065 + seed) * wobble;
    const localR = rx * shell * foxtailPinch * (1 + tremble);
    const z = rz * shell * sin(rotation);
    const x = cx + localR * cos(rotation) + z * 0.32;
    const y = cy + sin(t) * ry - z * 0.13;

    vertex(x, y);
  }

  endShape();
}

function drawFoxtailDepthRing(cx, cy, rx, rz, spin, alpha, life) {
  stroke(218, 230, 152, alpha * 0.24);
  strokeWeight(max(1, imgBox.w * 0.00075));
  beginShape();

  for (let t = 0; t <= TWO_PI + 0.04; t += 0.08) {
    const z = sin(t + spin) * rz;
    const x = cx + cos(t) * rx + z * 0.32;
    const y = cy - z * 0.13;
    vertex(x, y);
  }

  endShape(CLOSE);

  stroke(231, 233, 170, alpha * 0.74);
  strokeWeight(max(1, imgBox.w * 0.0010) * (0.7 + life));
  beginShape();

  for (let t = 0; t <= PI + 0.04; t += 0.08) {
    const angle = t - spin;
    const z = sin(angle + spin) * rz;
    const x = cx + cos(angle) * rx + z * 0.32;
    const y = cy - z * 0.13;
    vertex(x, y);
  }

  endShape();
}

function drawSparks() {
  const breath = getBreath();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    const age = (millis() - spark.bornAt) / 1000;
    const life = 1 - age / 0.75;

    if (life <= 0) {
      sparks.splice(i, 1);
      continue;
    }

    const anchor = windPoint(spark.localX, spark.localY, breath);
    const drift = imgBox.w * 0.038 * age * spark.speed;
    const x = anchor.x + cos(spark.angle) * drift + sin(age * 18 + spark.angle) * 2.2;
    const y = anchor.y + sin(spark.angle) * drift * 0.58 - age * imgBox.h * 0.018;

    fill(241, 229, 139, 132 * life);
    circle(x, y, spark.size * (0.8 + life));
  }

  drawingContext.restore();
}

function mousePressed() {
  toggleCrackle();
}

function touchStarted() {
  toggleCrackle();
  return false;
}

function keyPressed() {
  if (key === " ") {
    toggleCrackle();
    return false;
  }

  if (key === "r" || key === "R") {
    restartCrackle();
  }
}

function toggleCrackle() {
  ensureAudio();

  if (playing) {
    stopCrackle();
    return;
  }

  restartCrackle();
}

function restartCrackle() {
  ensureAudio();
  playing = true;
  startedAt = millis();
  waves = [];
  sparks = [];
  startSoftCrackle();
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();

    masterGain.gain.value = 0.0;
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.22;
    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function startSoftCrackle() {
  if (!audioContext || !masterGain) {
    return;
  }

  stopAudioNodesOnly();

  const now = audioContext.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(0.62, now + 0.12);
  masterGain.gain.setTargetAtTime(0.42, now + 0.7, 1.4);

  startGentleDrone(196, -0.14, 0.012);
  startGentleDrone(294, 0.14, 0.008);
  scheduleCrackleTicks();
}

function startGentleDrone(freq, pan, level) {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(level, now);
  panner.pan.setValueAtTime(pan, now);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(620, now);
  filter.Q.setValueAtTime(0.5, now);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(masterGain);
  osc.start(now);
  droneNodes.push({ osc, gain, panner, filter });
}

function scheduleCrackleTicks() {
  clearInterval(crackleTimer);
  crackleTimer = setInterval(() => {
    if (!playing || !audioContext || audioContext.state !== "running") {
      return;
    }

    const count = random() < 0.22 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      playMetalCoolingClick(random(-0.34, 0.34), i * random(0.025, 0.070));
    }
  }, 160);
}

function playMetalCoolingClick(pan, delay) {
  const now = audioContext.currentTime + delay;
  const base = random([880, 1040, 1240, 1480, 1760]) * random(0.96, 1.04);
  const clickGain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  const nodes = [];

  filter.type = "highpass";
  filter.frequency.setValueAtTime(540, now);
  filter.Q.setValueAtTime(0.42, now);
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(random(0.105, 0.180), now + 0.003);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + random(0.18, 0.34));
  panner.pan.setValueAtTime(pan, now);

  for (let i = 0; i < 3; i++) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const partial = [1, 1.47, 2.18][i];
    const start = now + i * random(0.000, 0.008);

    osc.type = i === 0 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(base * partial, start);
    osc.frequency.exponentialRampToValueAtTime(base * partial * random(0.985, 0.996), start + 0.18);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime((0.34 - i * 0.08), start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + random(0.13, 0.30));
    osc.connect(gain);
    gain.connect(filter);
    osc.start(start);
    osc.stop(start + 0.36);
    nodes.push({ osc, gain });
  }

  filter.connect(clickGain);
  clickGain.connect(panner);
  panner.connect(masterGain);

  nodes[0].osc.onended = () => {
    for (const node of nodes) {
      node.osc.disconnect();
      node.gain.disconnect();
    }
    filter.disconnect();
    clickGain.disconnect();
    panner.disconnect();
  };
}

function makeNoiseBuffer(seconds) {
  const length = floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const t = i / length;
    data[i] = random(-1, 1) * pow(1 - t, 2.4);
  }

  return buffer;
}

function stopCrackle() {
  playing = false;
  stopAudioNodesOnly();
}

function stopAudioNodesOnly() {
  clearInterval(crackleTimer);
  crackleTimer = null;

  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setTargetAtTime(0.0001, now, 0.16);

  for (const node of droneNodes) {
    node.osc.stop(now + 0.45);
    node.osc.onended = () => {
      node.osc.disconnect();
      node.gain.disconnect();
      node.panner.disconnect();
      node.filter.disconnect();
    };
  }

  droneNodes = [];
}

function getBreath() {
  const amount = playing ? 1.0 : 0.42;
  const trunk = sin(frameCount * 0.014 + 0.6) * 0.020;
  const small = sin(frameCount * 0.051) * 0.006;

  return {
    angle: (trunk + small) * amount,
    lift: sin(frameCount * 0.018) * imgBox.h * 0.0018
  };
}

function headCenter(breath) {
  const top = windPoint(HEAD_TOP.x, HEAD_TOP.y, breath);
  const bottom = windPoint(HEAD_BOTTOM.x, HEAD_BOTTOM.y, breath);

  return {
    x: (top.x + bottom.x) * 0.5,
    y: (top.y + bottom.y) * 0.5
  };
}

function headMetrics() {
  return {
    w: imgBox.w * 0.145,
    h: imgBox.h * (HEAD_BOTTOM.y - HEAD_TOP.y)
  };
}

function randomHeadPoint(spread) {
  const y = random(HEAD_TOP.y + 0.02, HEAD_BOTTOM.y - 0.02);
  const t = map(y, HEAD_TOP.y, HEAD_BOTTOM.y, -1, 1);
  const widthAtY = (0.050 * sqrt(max(0, 1 - t * t)) + 0.006) * spread;

  return {
    x: random(headAxisX(y) - widthAtY, headAxisX(y) + widthAtY),
    y
  };
}

function headAxisX(y) {
  const t = map(y, HEAD_TOP.y, HEAD_BOTTOM.y, 0, 1);
  return 0.502 + sin(t * PI) * 0.012 + t * 0.004;
}


function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function windPoint(x, y, breath) {
  const root = imagePoint(STEM_ROOT.x, STEM_ROOT.y);
  const point = imagePoint(x, y);
  const dx = point.x - root.x;
  const dy = point.y - root.y + breath.lift;
  const c = cos(breath.angle);
  const s = sin(breath.angle);

  return {
    x: root.x + dx * c - dy * s,
    y: root.y + dx * s + dy * c
  };
}

function drawGuide() {
  noStroke();
  fill(242, 239, 202, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 245, 28, 6);
  rectMode(CORNER);

  fill(28, 39, 27, 232);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(playing ? "space : pause    R : restart" : "click / tap : gentle crackle", width * 0.5, height - 30);
}

function layoutImage() {
  const margin = min(width, height) * 0.016;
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
