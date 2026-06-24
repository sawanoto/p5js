let palmImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let delayNode;
let feedbackGain;
let playing = false;
let startedAt = 0;
let scanY = 1;
let lastScanY = 1;
let palmLeaves = [];
let bursts = [];
let motes = [];

const IMAGE_FILE = "Palm.png";
const SCAN_SECONDS = 8.5;
const SCAN_TOP = 0.10;
const SCAN_BOTTOM = 0.80;

const leafMap = [
  { x: 0.53, y: 0.15, len: 0.20, wide: 0.035, angle: -2.02, pitch: 659.25 },
  { x: 0.31, y: 0.29, len: 0.22, wide: 0.040, angle: -2.52, pitch: 554.37 },
  { x: 0.45, y: 0.30, len: 0.16, wide: 0.035, angle: -2.28, pitch: 493.88 },
  { x: 0.59, y: 0.32, len: 0.15, wide: 0.034, angle: -1.58, pitch: 440.00 },
  { x: 0.73, y: 0.30, len: 0.18, wide: 0.038, angle: -0.86, pitch: 392.00 },
  { x: 0.70, y: 0.40, len: 0.19, wide: 0.038, angle: -0.38, pitch: 369.99 },
  { x: 0.36, y: 0.43, len: 0.24, wide: 0.042, angle: -2.45, pitch: 329.63 },
  { x: 0.55, y: 0.46, len: 0.19, wide: 0.037, angle: -1.88, pitch: 293.66 },
  { x: 0.25, y: 0.52, len: 0.18, wide: 0.038, angle: 3.13, pitch: 261.63 },
  { x: 0.76, y: 0.49, len: 0.18, wide: 0.036, angle: 0.05, pitch: 246.94 },
  { x: 0.25, y: 0.65, len: 0.22, wide: 0.044, angle: 2.66, pitch: 220.00 },
  { x: 0.40, y: 0.61, len: 0.21, wide: 0.042, angle: 2.26, pitch: 196.00 },
  { x: 0.56, y: 0.66, len: 0.17, wide: 0.037, angle: 1.57, pitch: 174.61 },
  { x: 0.67, y: 0.63, len: 0.21, wide: 0.040, angle: 0.98, pitch: 164.81 },
  { x: 0.84, y: 0.58, len: 0.20, wide: 0.039, angle: 0.36, pitch: 146.83 },
  { x: 0.82, y: 0.66, len: 0.18, wide: 0.037, angle: 0.38, pitch: 138.59 },
  { x: 0.32, y: 0.79, len: 0.17, wide: 0.035, angle: 2.25, pitch: 130.81 },
  { x: 0.42, y: 0.80, len: 0.19, wide: 0.036, angle: 2.08, pitch: 123.47 },
  { x: 0.66, y: 0.80, len: 0.18, wide: 0.036, angle: 1.28, pitch: 116.54 }
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildLeaves();
  loadPalmImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawPalm();
  updateScan();
  drawLeafGlow();
  drawBursts();
  drawScanner();
  drawGuide();
}

function buildLeaves() {
  palmLeaves = leafMap.map((leaf, index) => ({
    ...leaf,
    played: false,
    activeUntil: 0,
    index: index,
    touchY: constrain(leaf.y + abs(sin(leaf.angle)) * leaf.len * 0.5, SCAN_TOP, SCAN_BOTTOM)
  }));
}

function loadPalmImage() {
  palmImg = new Image();
  palmImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    resetScan();
  };
  palmImg.onerror = () => {
    imageLoadFailed = true;
  };
  palmImg.src = IMAGE_FILE;
}

function drawBackground() {
  background(37, 51, 33);

  noStroke();
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(172, 190, 103, 10 * (1 - t));
    ellipse(width * 0.52, height * 0.46, width * (0.20 + t * 0.70), height * (0.18 + t * 0.76));
  }
}

function drawLoading() {
  noStroke();
  fill(238, 244, 210, 225);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawPalm() {
  drawingContext.drawImage(palmImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(7, 15, 9, 36);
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
  resetScan();
  playing = true;
  startedAt = millis();
  bursts = [];
  motes = [];
}

function resetScan() {
  scanY = SCAN_BOTTOM;
  lastScanY = scanY;

  for (const leaf of palmLeaves) {
    leaf.played = false;
    leaf.activeUntil = 0;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.74;

    delayNode = audioContext.createDelay(1.2);
    feedbackGain = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();

    delayNode.delayTime.value = 0.155;
    feedbackGain.gain.value = 0.24;
    compressor.threshold.value = -19;
    compressor.knee.value = 16;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    delayNode.connect(feedbackGain);
    feedbackGain.connect(delayNode);
    delayNode.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateScan() {
  if (!playing) {
    return;
  }

  lastScanY = scanY;
  const progress = constrain((millis() - startedAt) / 1000 / SCAN_SECONDS, 0, 1);
  scanY = lerp(SCAN_BOTTOM, SCAN_TOP, progress);

  if (frameCount % 4 === 0) {
    addScanMote();
  }

  for (const leaf of palmLeaves) {
    const crossed = !leaf.played && lastScanY >= leaf.touchY && scanY <= leaf.touchY;

    if (crossed) {
      triggerLeaf(leaf);
    }
  }

  if (progress >= 1) {
    playing = false;
  }
}

function triggerLeaf(leaf) {
  leaf.played = true;
  leaf.activeUntil = millis() + 1450;

  const point = palmPoint(leaf.x, leaf.y);
  bursts.push({
    x: point.x,
    y: point.y,
    angle: leaf.angle,
    len: leaf.len,
    wide: leaf.wide,
    index: leaf.index,
    bornAt: millis(),
    hue: leaf.index
  });

  playBeamTone(leaf.pitch, map(leaf.x, 0.20, 0.82, -0.55, 0.55), leaf.index);
}

function playBeamTone(freq, pan, index) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const filter = audioContext.createBiquadFilter();
  const saw = audioContext.createOscillator();
  const sine = audioContext.createOscillator();
  const lfo = audioContext.createOscillator();
  const lfoGain = audioContext.createGain();
  const noise = createNoiseSource(0.34);
  const noiseGain = audioContext.createGain();
  const noiseFilter = audioContext.createBiquadFilter();
  const bend = random(0.86, 1.18);

  saw.type = "sawtooth";
  sine.type = "sine";
  lfo.type = "sine";
  filter.type = "lowpass";
  noiseFilter.type = "bandpass";

  saw.frequency.setValueAtTime(freq * 0.52 * bend, now);
  saw.frequency.exponentialRampToValueAtTime(freq * 0.72 * bend, now + 0.16);
  saw.frequency.exponentialRampToValueAtTime(freq * 0.48 * bend, now + 0.58);
  sine.frequency.setValueAtTime(freq * 1.01, now);
  sine.frequency.exponentialRampToValueAtTime(freq * 0.93, now + 0.52);

  lfo.frequency.setValueAtTime(5.8 + index * 0.23, now);
  lfoGain.gain.setValueAtTime(freq * 0.010, now);
  filter.frequency.setValueAtTime(freq * 7.8, now);
  filter.frequency.exponentialRampToValueAtTime(freq * 2.3, now + 0.62);
  filter.Q.setValueAtTime(8.5, now);
  noiseFilter.frequency.setValueAtTime(freq * 4.6, now);
  noiseFilter.Q.setValueAtTime(5.5, now);

  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(0.105, now + 0.035);
  output.gain.setTargetAtTime(0.042, now + 0.10, 0.11);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.030, now + 0.018);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
  panner.pan.setValueAtTime(constrain(pan, -0.72, 0.72), now);

  lfo.connect(lfoGain);
  lfoGain.connect(saw.frequency);
  saw.connect(filter);
  sine.connect(filter);
  filter.connect(output);
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  panner.connect(delayNode);

  saw.start(now);
  sine.start(now);
  lfo.start(now);
  noise.start(now);
  saw.stop(now + 0.96);
  sine.stop(now + 0.96);
  lfo.stop(now + 0.96);
  noise.stop(now + 0.34);

  saw.onended = () => {
    saw.disconnect();
    sine.disconnect();
    lfo.disconnect();
    lfoGain.disconnect();
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
    noise.disconnect();
    noiseFilter.disconnect();
    noiseGain.disconnect();
  };
}

function createNoiseSource(seconds) {
  const length = floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const t = i / length;
    data[i] = random(-1, 1) * pow(1 - t, 1.7);
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  return source;
}

function addScanMote() {
  const p = palmPoint(random(0.18, 0.82), scanY);

  motes.push({
    x: p.x,
    y: p.y,
    vx: random(-0.22, 0.22),
    vy: random(-0.9, -0.25),
    bornAt: millis(),
    size: random(1.4, 3.8)
  });
}

function drawLeafGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const leaf of palmLeaves) {
    const active = constrain((leaf.activeUntil - millis()) / 1450, 0, 1);
    const point = palmPoint(leaf.x, leaf.y);
    const leafLen = imgBox.h * leaf.len;
    const leafWide = imgBox.w * leaf.wide;

    if (active <= 0) {
      continue;
    }

    drawLeafBodyRadiation(point.x, point.y, leaf.angle, leafLen, leafWide, active, leaf.index);
  }

  drawingContext.restore();
}

function drawLeafBodyRadiation(cx, cy, angle, leafLen, leafWide, active, index) {
  const rays = 17;
  const shimmer = frameCount * 0.055 + index * 0.7;

  push();
  translate(cx, cy);
  rotate(angle);

  noFill();
  strokeCap(ROUND);

  for (let i = 0; i < rays; i++) {
    const t = map(i, 0, rays - 1, -1, 1);
    const side = abs(t);
    const baseY = t * leafWide * 0.52;
    const tipY = t * leafWide * (0.10 + side * 0.30);
    const startX = -leafLen * (0.42 - side * 0.10);
    const endX = leafLen * (0.44 + active * 0.24 - side * 0.14);
    const wave = sin(shimmer + i * 0.72) * leafWide * 0.045 * active;
    const bleed = leafLen * (0.08 + active * 0.20) * (1 - side * 0.55);

    stroke(183, 255, 118, (82 + active * 90) * active * (1 - side * 0.28));
    strokeWeight((0.8 + active * 2.2) * (1 - side * 0.36));
    beginShape();
    vertex(startX, baseY);
    bezierVertex(
      -leafLen * 0.12,
      baseY * 0.54 + wave,
      leafLen * 0.18,
      tipY - wave,
      endX,
      tipY
    );
    endShape();

    stroke(100, 255, 218, 46 * active * (1 - side * 0.35));
    strokeWeight(0.8 + active * 1.1);
    line(endX - leafLen * 0.05, tipY, endX + bleed, tipY + wave * 0.35);
  }

  stroke(246, 255, 190, 155 * active);
  strokeWeight(1.2 + active * 2.0);
  line(-leafLen * 0.48, 0, leafLen * (0.52 + active * 0.12), 0);

  noStroke();
  fill(170, 255, 101, 35 * active);
  ellipse(0, 0, leafLen * (1.0 + active * 0.16), leafWide * (0.9 + active * 0.35));

  pop();
}

function drawBursts() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    const age = (millis() - burst.bornAt) / 1000;
    const life = 1 - age / 1.35;

    if (life <= 0) {
      bursts.splice(i, 1);
      continue;
    }

    const leafLen = imgBox.h * burst.len;
    const leafWide = imgBox.w * burst.wide;
    const pulse = sin(age * 18) * 0.5 + 0.5;

    push();
    translate(burst.x, burst.y);
    rotate(burst.angle);
    noFill();

    for (let j = 0; j < 8; j++) {
      const spread = map(j, 0, 7, -0.85, 0.85);
      const y = spread * leafWide * (0.22 + age * 0.55);
      const x1 = leafLen * (0.18 + age * 0.18);
      const x2 = leafLen * (0.54 + age * 0.46);
      const wobble = sin(frameCount * 0.08 + j + burst.index) * leafWide * 0.06;

      stroke(94, 255, 221, 120 * life * (1 - abs(spread) * 0.35));
      strokeWeight((0.8 + pulse * 1.8) * life);
      beginShape();
      vertex(x1, y * 0.45);
      bezierVertex(x1 + leafLen * 0.16, y + wobble, x2 - leafLen * 0.14, y - wobble, x2, y);
      endShape();
    }

    stroke(244, 255, 161, 170 * life);
    strokeWeight(1.1 + pulse * 2.0);
    line(-leafLen * 0.04, 0, leafLen * (0.35 + age * 0.46), 0);
    pop();
  }

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 1.0;

    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    noStroke();
    fill(201, 255, 133, 80 * life);
    circle(mote.x + mote.vx * age * 120, mote.y + mote.vy * age * 80, mote.size * life);
  }

  drawingContext.restore();
}

function drawScanner() {
  const y = palmPoint(0.5, playing ? scanY : SCAN_BOTTOM).y;
  const left = imgBox.x + imgBox.w * 0.12;
  const right = imgBox.x + imgBox.w * 0.88;
  const alpha = playing ? 210 : 70;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  noStroke();
  fill(114, 255, 205, alpha * 0.18);
  rect(left, y - 14, right - left, 28, 16);

  stroke(198, 255, 156, alpha);
  strokeWeight(2.0);
  line(left, y, right, y);

  stroke(255, 255, 224, alpha * 0.72);
  strokeWeight(0.9);
  line(left, y - 5, right, y - 5);
  line(left, y + 5, right, y + 5);

  drawingContext.restore();
}

function drawGuide() {
  const remaining = palmLeaves.filter((leaf) => !leaf.played).length;
  const message = playing
    ? `scan upward : ${remaining} leaves left`
    : "click / tap : scan palm leaves upward";

  noStroke();
  fill(238, 244, 210, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, playing ? 225 : 260, 30, 7);
  rectMode(CORNER);

  fill(29, 42, 26, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function palmPoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = palmImg.naturalWidth || palmImg.width;
  const imageHeight = palmImg.naturalHeight || palmImg.height;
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
