const IMAGE_FILE = "Butterbur.png";
const SWEEP_SECONDS = 5.2;

// order: front leaf to back leaf, based on the red handwritten numbers in the reference.
const leafMap = [
  { label: 1, x: 0.563, y: 0.468, w: 0.270, h: 0.315, rot: -0.10, depth: 0.035, note: 116.5, pan: 0.18, gain: 1.38 },
  { label: 2, x: 0.421, y: 0.314, w: 0.315, h: 0.290, rot: -0.03, depth: 0.15, note: 98.0, pan: -0.10 },
  { label: 3, x: 0.318, y: 0.578, w: 0.250, h: 0.335, rot: -0.25, depth: 0.30, note: 130.8, pan: -0.44 },
  { label: 4, x: 0.495, y: 0.705, w: 0.250, h: 0.245, rot: 0.09, depth: 0.45, note: 87.3, pan: 0.02 },
  { label: 5, x: 0.722, y: 0.545, w: 0.185, h: 0.300, rot: 0.08, depth: 0.60, note: 146.8, pan: 0.53 },
  { label: 6, x: 0.445, y: 0.525, w: 0.190, h: 0.245, rot: -0.16, depth: 0.72, note: 110.0, pan: -0.07 },
  { label: 7, x: 0.603, y: 0.355, w: 0.230, h: 0.245, rot: -0.14, depth: 0.84, note: 164.8, pan: 0.32 },
  { label: 8, x: 0.270, y: 0.447, w: 0.185, h: 0.245, rot: -0.22, depth: 1.00, note: 73.4, pan: -0.58 }
];

let butterburImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let compressor;
let playing = false;
let startedAt = 0;
let leaves = [];
let motes = [];
let wavefronts = [];
let lastHitIndex = -1;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildLeaves();
  loadButterburImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawButterbur();
  updateDepthSweep();
  drawDepthWash();
  drawLeafGlows();
  drawWavefronts();
  drawGuide();
}

function buildLeaves() {
  leaves = leafMap.map((leaf, index) => ({
    ...leaf,
    index: index,
    activeUntil: 0,
    hitAt: -9999,
    played: false,
    contour: buildContour(leaf, index)
  }));
}

function buildContour(leaf, seed) {
  const points = [];
  const total = 72;

  for (let i = 0; i < total; i++) {
    const a = (i / total) * TWO_PI;
    const lobe = 1 + 0.085 * sin(a * 5 + seed * 0.74) + 0.045 * sin(a * 9 - seed * 0.31);
    const petioleDip = 1 - 0.13 * max(0, cos(a - HALF_PI));
    points.push({
      x: cos(a) * leaf.w * 0.5 * lobe,
      y: sin(a) * leaf.h * 0.5 * lobe * petioleDip
    });
  }

  return points;
}

function loadButterburImage() {
  butterburImg = new Image();
  butterburImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    resetSweep();
  };
  butterburImg.onerror = () => {
    imageLoadFailed = true;
  };
  butterburImg.src = IMAGE_FILE;
}

function drawBackground() {
  background(23, 36, 31);

  noStroke();
  for (let i = 16; i >= 0; i--) {
    const t = i / 16;
    fill(151, 193, 95, 18 * (1 - t));
    ellipse(width * 0.49, height * 0.52, width * (0.20 + t * 0.58), height * (0.18 + t * 0.66));
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(8, 18, 15, 42);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(231, 241, 207, 230);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawButterbur() {
  drawingContext.drawImage(butterburImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(7, 19, 13, 22);
  rect(0, 0, width, height);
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
  resetSweep();
  playing = true;
  startedAt = millis();
  motes = [];
  wavefronts = [];
}

function resetSweep() {
  lastHitIndex = -1;

  for (const leaf of leaves) {
    leaf.activeUntil = 0;
    leaf.hitAt = -9999;
    leaf.played = false;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 1.18;

    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 18;
    compressor.ratio.value = 9;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateDepthSweep() {
  if (!playing) {
    return;
  }

  const elapsed = (millis() - startedAt) / 1000;
  const progress = constrain(elapsed / SWEEP_SECONDS, 0, 1);
  const targetDepth = progress;

  for (const leaf of leaves) {
    if (!leaf.played && targetDepth >= leaf.depth) {
      triggerLeaf(leaf);
    }
  }

  if (frameCount % 4 === 0) {
    addMote(targetDepth);
  }

  if (progress >= 1) {
    playing = false;
  }
}

function triggerLeaf(leaf) {
  leaf.played = true;
  leaf.activeUntil = millis() + 1050;
  leaf.hitAt = millis();
  lastHitIndex = leaf.index;

  const center = leafPoint(leaf.x, leaf.y);
  wavefronts.push({
    x: center.x,
    y: center.y,
    depth: leaf.depth,
    bornAt: millis(),
    radius: imgBox.w * max(leaf.w, leaf.h) * 0.35
  });

  for (let i = 0; i < 9; i++) {
    motes.push({
      x: center.x + random(-10, 10),
      y: center.y + random(-8, 8),
      vx: random(-0.45, 0.45),
      vy: random(-0.70, 0.20) - leaf.depth * 0.18,
      size: random(1.5, 4.8),
      bornAt: millis()
    });
  }

  playJawHarp(leaf);
}

function playJawHarp(leaf) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const accent = map(leaf.depth, 0, 1, 1.16, 0.82) * (leaf.gain || 1);
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const low = audioContext.createOscillator();
  const reed = audioContext.createOscillator();
  const formantA = audioContext.createBiquadFilter();
  const formantB = audioContext.createBiquadFilter();
  const bodyGain = audioContext.createGain();
  const click = createNoiseSource(0.035);
  const clickFilter = audioContext.createBiquadFilter();
  const clickGain = audioContext.createGain();
  const delay = audioContext.createDelay(0.15);
  const feedback = audioContext.createGain();

  low.type = "sawtooth";
  reed.type = "triangle";
  low.frequency.setValueAtTime(leaf.note * 1.85, now);
  low.frequency.exponentialRampToValueAtTime(leaf.note * 0.92, now + 0.16);
  reed.frequency.setValueAtTime(leaf.note * 2.75, now);
  reed.frequency.exponentialRampToValueAtTime(leaf.note * 1.18, now + 0.24);

  formantA.type = "bandpass";
  formantB.type = "bandpass";
  formantA.frequency.setValueAtTime(620 + leaf.depth * 360, now);
  formantA.frequency.exponentialRampToValueAtTime(360 + leaf.depth * 280, now + 0.38);
  formantA.Q.setValueAtTime(7.5, now);
  formantB.frequency.setValueAtTime(1450 - leaf.depth * 260, now);
  formantB.Q.setValueAtTime(10.5, now);

  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.31 * accent, now + 0.012);
  bodyGain.gain.exponentialRampToValueAtTime(0.078 * accent, now + 0.18);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

  clickFilter.type = "bandpass";
  clickFilter.frequency.setValueAtTime(2100 + leaf.depth * 900, now);
  clickFilter.Q.setValueAtTime(9, now);
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(0.27 * accent, now + 0.004);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.040);

  delay.delayTime.setValueAtTime(0.036 + leaf.depth * 0.018, now);
  feedback.gain.setValueAtTime(0.23, now);
  output.gain.setValueAtTime(1.08, now);
  panner.pan.setValueAtTime(leaf.pan, now);

  low.connect(formantA);
  reed.connect(formantA);
  formantA.connect(formantB);
  formantB.connect(bodyGain);
  bodyGain.connect(output);
  bodyGain.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(output);
  click.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(output);
  output.connect(panner);
  panner.connect(masterGain);

  low.start(now);
  reed.start(now);
  click.start(now);
  low.stop(now + 0.75);
  reed.stop(now + 0.75);
  click.stop(now + 0.05);

  low.onended = () => {
    low.disconnect();
    reed.disconnect();
    formantA.disconnect();
    formantB.disconnect();
    bodyGain.disconnect();
    click.disconnect();
    clickFilter.disconnect();
    clickGain.disconnect();
    delay.disconnect();
    feedback.disconnect();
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
    data[i] = random(-1, 1) * pow(1 - t, 2.8);
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  return source;
}

function drawDepthWash() {
  if (!playing) {
    return;
  }

  const progress = constrain((millis() - startedAt) / 1000 / SWEEP_SECONDS, 0, 1);
  const depth = easeInOutCubic(progress);
  const y = imgBox.y + imgBox.h * lerp(0.62, 0.32, depth);
  const radius = imgBox.w * lerp(0.10, 0.48, depth);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  for (let i = 8; i >= 0; i--) {
    const t = i / 8;
    fill(216, 247, 134, 16 * (1 - t));
    ellipse(width * 0.49, y, radius * (0.8 + t * 2.7), radius * (0.22 + t * 0.88));
  }
  drawingContext.restore();
}

function drawLeafGlows() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const leaf of leaves) {
    const active = constrain((leaf.activeUntil - millis()) / 1050, 0, 1);
    const center = leafPoint(leaf.x, leaf.y);

    if (active <= 0) {
      continue;
    }

    const pulse = 0.5 + 0.5 * sin((millis() - leaf.hitAt) * 0.017);
    const spread = 1 + (1 - active) * 0.10;

    drawLeafContour(leaf, center, spread, color(245, 255, 176, 205 * active), 1.6 + pulse * 3.2);
    drawLeafContour(leaf, center, spread * 1.045, color(116, 244, 110, 95 * active), 5.0 + active * 9.0);
    drawLeafVeins(leaf, center, active);
  }

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 1.1;

    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    noStroke();
    fill(236, 255, 160, 85 * life);
    circle(mote.x + mote.vx * age * 110, mote.y + mote.vy * age * 110, mote.size * life);
  }

  drawingContext.restore();
}

function drawLeafContour(leaf, center, spread, strokeColor, weight) {
  push();
  translate(center.x, center.y);
  rotate(leaf.rot);
  noFill();
  stroke(strokeColor);
  strokeWeight(weight);
  strokeJoin(ROUND);
  beginShape();

  for (const point of leaf.contour) {
    curveVertex(point.x * imgBox.w * spread, point.y * imgBox.h * spread);
  }

  for (let i = 0; i < 3; i++) {
    const point = leaf.contour[i];
    curveVertex(point.x * imgBox.w * spread, point.y * imgBox.h * spread);
  }

  endShape(CLOSE);
  pop();
}

function drawLeafVeins(leaf, center, active) {
  push();
  translate(center.x, center.y);
  rotate(leaf.rot);
  stroke(249, 255, 183, 105 * active);
  strokeWeight(1.0 + active * 1.3);

  for (let i = 0; i < 9; i++) {
    const a = -PI * 0.82 + i * PI * 0.205;
    const len = imgBox.w * leaf.w * randomSeededLength(leaf.index, i);
    line(0, 0, cos(a) * len, sin(a) * len * 0.72);
  }

  pop();
}

function randomSeededLength(seed, index) {
  return 0.28 + 0.10 * sin(seed * 1.83 + index * 2.17);
}

function drawWavefronts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = wavefronts.length - 1; i >= 0; i--) {
    const wave = wavefronts[i];
    const age = (millis() - wave.bornAt) / 1000;
    const life = 1 - age / 1.3;

    if (life <= 0) {
      wavefronts.splice(i, 1);
      continue;
    }

    noFill();
    stroke(221, 255, 154, 95 * life);
    strokeWeight(1.0 + 2.0 * life);
    ellipse(wave.x, wave.y - wave.depth * imgBox.h * 0.05, wave.radius * (1 + age * 1.7), wave.radius * (0.45 + age * 0.8));
  }

  drawingContext.restore();
}

function addMote(depth) {
  const x = imgBox.x + imgBox.w * random(0.34, 0.69);
  const y = imgBox.y + imgBox.h * lerp(random(0.62, 0.78), random(0.32, 0.42), depth);

  motes.push({
    x: x,
    y: y,
    vx: random(-0.22, 0.22),
    vy: random(-0.36, 0.10),
    size: random(1.2, 3.4),
    bornAt: millis()
  });
}

function drawGuide() {
  const next = leaves.find((leaf) => !leaf.played);
  const message = playing
    ? `depth jaw harp : ${next ? `leaf ${next.label}` : "last glow"}`
    : "click / tap : play leaves from front to back";

  noStroke();
  fill(231, 241, 207, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, playing ? 230 : 300, 30, 7);
  rectMode(CORNER);

  fill(24, 36, 30, 238);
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

function layoutImage() {
  const imageWidth = butterburImg.naturalWidth || butterburImg.width;
  const imageHeight = butterburImg.naturalHeight || butterburImg.height;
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
