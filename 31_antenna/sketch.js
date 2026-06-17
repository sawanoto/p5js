let antennaImg;
let antennaVibrationLayer;
let vibrationCrop;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let playing = false;
let startedAt = 0;
let waves = [];
let forks = [];

const TIP_X = 0.498;
const TIP_Y = 0.127;
const FORK_SECONDS = 11.5;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  loadAntennaImage();
}

function draw() {
  background(208, 207, 199);

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawImageScene();
  updatePlayback();
  drawAntennaVibration();
  drawRedRadiation();
  drawGuide();
}

function loadAntennaImage() {
  antennaImg = new Image();
  antennaImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    buildAntennaVibrationLayer();
  };
  antennaImg.onerror = () => {
    imageLoadFailed = true;
  };
  antennaImg.src = "antenna.jpg";
}

function drawLoading() {
  noStroke();
  fill(45, 45, 42, 220);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? "antenna.jpg could not be loaded" : "Loading antenna.jpg...", width * 0.5, height * 0.5);
}

function drawImageScene() {
  drawingContext.drawImage(antennaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(28, 31, 31, 45);
  rect(0, 0, width, height);
}

function mousePressed() {
  togglePlayback();
}

function keyPressed() {
  if (key === " ") {
    togglePlayback();
    return false;
  }

  if (key === "r" || key === "R") {
    restartPlayback();
  }
}

function togglePlayback() {
  ensureAudio();

  if (playing) {
    playing = false;
    fadeOut();
    return;
  }

  restartPlayback();
}

function restartPlayback() {
  ensureAudio();
  playing = true;
  startedAt = millis();
  waves = [];
  forks = [];
  startTuningForkTone();
}

function updatePlayback() {
  if (!playing) {
    return;
  }

  const elapsed = (millis() - startedAt) / 1000;

  if (frameCount % 15 === 0) {
    waves.push({
      bornAt: millis(),
      spin: random(TWO_PI),
      wobble: random(0.8, 1.2),
      strength: random(0.78, 1.0)
    });
  }

  if (frameCount % 22 === 0) {
    playPingTone(440 * random([1, 1.5, 2]), random(-0.16, 0.16));
  }

  if (elapsed >= FORK_SECONDS) {
    playing = false;
    fadeOut();
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.0;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 14;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.26;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function startTuningForkTone() {
  if (!audioContext || !masterGain) {
    return;
  }

  fadeOut();

  const now = audioContext.currentTime + 0.02;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(0.28, now + 0.18);
  masterGain.gain.setTargetAtTime(0.13, now + 0.8, 2.8);

  createContinuousTone(440, -0.1, 0.30);
  createContinuousTone(442.5, 0.1, 0.24);
  createContinuousTone(880, 0.0, 0.06);
}

function createContinuousTone(freq, pan, level) {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const vibrato = audioContext.createOscillator();
  const vibratoGain = audioContext.createGain();
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();

  osc.type = "sine";
  vibrato.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  vibrato.frequency.setValueAtTime(5.7, now);
  vibratoGain.gain.setValueAtTime(freq * 0.0018, now);
  gain.gain.setValueAtTime(level, now);
  panner.pan.setValueAtTime(pan, now);

  vibrato.connect(vibratoGain);
  vibratoGain.connect(osc.frequency);
  osc.connect(gain);
  gain.connect(panner);
  panner.connect(masterGain);

  osc.start(now);
  vibrato.start(now);

  forks.push({ osc: osc, vibrato: vibrato, gain: gain, panner: panner, vibratoGain: vibratoGain });
}

function playPingTone(freq, pan) {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.035, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
  panner.pan.setValueAtTime(pan, now);

  osc.connect(gain);
  gain.connect(panner);
  panner.connect(masterGain);
  osc.start(now);
  osc.stop(now + 1.2);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    panner.disconnect();
  };
}

function fadeOut() {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setTargetAtTime(0.0001, now, 0.18);

  for (const fork of forks) {
    fork.osc.stop(now + 0.8);
    fork.vibrato.stop(now + 0.8);
    fork.osc.onended = () => {
      fork.osc.disconnect();
      fork.vibrato.disconnect();
      fork.gain.disconnect();
      fork.panner.disconnect();
      fork.vibratoGain.disconnect();
    };
  }

  forks = [];
}

function drawRedRadiation() {
  const tip = antennaPoint(TIP_X, TIP_Y);
  const baseRadius = min(width, height) * 0.04;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = waves.length - 1; i >= 0; i--) {
    const wave = waves[i];
    const age = (millis() - wave.bornAt) / 1000;
    const life = constrain(1 - age / 3.4, 0, 1);
    const radius = baseRadius + age * min(width, height) * 0.18 * wave.wobble;

    drawSpatialRadiation(wave, radius, life);

    if (life <= 0) {
      waves.splice(i, 1);
    }
  }

  drawingContext.restore();
}

function drawSpatialRadiation(wave, radius, life) {
  const top = antennaPoint(0.501, 0.12);
  const bottom = antennaPoint(0.505, 0.57);
  const axisLength = bottom.y - top.y;
  const centerY = lerp(top.y, bottom.y, 0.43);
  const centerX = lerp(top.x, bottom.x, 0.43);
  const verticalRadius = radius * 1.12 + axisLength * 0.16;
  const horizontalRadius = radius * 0.80;
  const depthRadius = radius * 0.58;
  const alpha = 118 * life * wave.strength;
  const wobble = 0.08 + (1 - life) * 0.08;
  const rotations = [0, PI / 5, TWO_PI / 5, PI * 0.64, PI * 0.88];

  noFill();

  for (const rotation of rotations) {
    const angle = rotation + wave.spin + frameCount * 0.003;
    drawAppleMeridian(centerX, centerY, horizontalRadius, verticalRadius, depthRadius, angle, alpha, life, wobble);
  }

  for (let i = 0; i < 4; i++) {
    const v = map(i, 0, 3, -0.62, 0.62);
    const y = centerY + verticalRadius * v * 0.78;
    const ringRadius = horizontalRadius * sqrt(max(0, 1 - v * v)) * (1.0 + sin(frameCount * 0.04 + wave.spin + i) * 0.05);
    const ringAlpha = alpha * map(abs(v), 0, 0.62, 0.46, 0.22);
    drawDepthRing(centerX, y, ringRadius, depthRadius * sqrt(max(0, 1 - v * v)), wave.spin + i * 0.7, ringAlpha, life);
  }
}

function drawAppleMeridian(cx, cy, rx, ry, rz, rotation, alpha, life, wobble) {
  const front = map(sin(rotation), -1, 1, 0.35, 1.0);

  stroke(255, 41, 34, alpha * front);
  strokeWeight((1.1 + life * 2.2) * front);
  beginShape();

  for (let t = -HALF_PI; t <= PI + HALF_PI + 0.04; t += 0.08) {
    const shell = pow(abs(cos(t)), 0.72);
    const applePinch = 1 - 0.24 * pow(max(0, -sin(t)), 2.0);
    const localR = rx * shell * applePinch * (1 + sin(t * 7 + rotation + frameCount * 0.045) * wobble);
    const z = rz * shell * sin(rotation);
    const x = cx + localR * cos(rotation) + z * 0.34;
    const y = cy + sin(t) * ry - z * 0.16;

    vertex(x, y);
  }

  endShape();
}

function drawDepthRing(cx, cy, rx, rz, spin, alpha, life) {
  stroke(255, 83, 62, alpha * 0.24);
  strokeWeight(0.7 + life * 0.8);
  beginShape();

  for (let t = 0; t <= TWO_PI + 0.04; t += 0.08) {
    const z = sin(t + spin) * rz;
    const x = cx + cos(t) * rx + z * 0.34;
    const y = cy - z * 0.16;
    vertex(x, y);
  }

  endShape(CLOSE);

  stroke(255, 83, 62, alpha);
  strokeWeight(0.9 + life * 1.9);
  beginShape();

  for (let t = 0; t <= PI + 0.04; t += 0.08) {
    const angle = t - spin;
    const z = sin(angle + spin) * rz;
    const x = cx + cos(angle) * rx + z * 0.34;
    const y = cy - z * 0.16;
    vertex(x, y);
  }

  endShape();
}

function drawAntennaVibration() {
  if (!playing || !antennaVibrationLayer || !vibrationCrop) {
    return;
  }

  const dx = imgBox.x + imgBox.w * vibrationCrop.x;
  const dy = imgBox.y + imgBox.h * vibrationCrop.y;
  const dw = imgBox.w * vibrationCrop.w;
  const dh = imgBox.h * vibrationCrop.h;
  const shake = sin(frameCount * 1.65) * constrain(imgBox.w * 0.0062, 2.2, 7.2);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "source-over";
  drawingContext.globalAlpha = 0.70;
  drawingContext.drawImage(antennaVibrationLayer, dx + shake, dy, dw, dh);
  drawingContext.globalAlpha = 0.42;
  drawingContext.drawImage(antennaVibrationLayer, dx - shake * 0.85, dy, dw, dh);
  drawingContext.restore();

  const tip = antennaPoint(TIP_X, TIP_Y);
  const mid = antennaPoint(0.503, 0.36);

  noFill();
  stroke(255, 54, 38, 90);
  strokeWeight(1.1);
  line(tip.x + shake * 1.25, tip.y, mid.x + shake * 0.5, mid.y);
  line(tip.x - shake * 1.25, tip.y, mid.x - shake * 0.5, mid.y);
}

function buildAntennaVibrationLayer() {
  const sourceWidth = antennaImg.naturalWidth || antennaImg.width;
  const sourceHeight = antennaImg.naturalHeight || antennaImg.height;
  vibrationCrop = { x: 0.425, y: 0.105, w: 0.16, h: 0.89 };

  const sx = floor(sourceWidth * vibrationCrop.x);
  const sy = floor(sourceHeight * vibrationCrop.y);
  const sw = floor(sourceWidth * vibrationCrop.w);
  const sh = floor(sourceHeight * vibrationCrop.h);
  const layer = document.createElement("canvas");
  const layerContext = layer.getContext("2d");

  layer.width = sw;
  layer.height = sh;
  layerContext.drawImage(antennaImg, sx, sy, sw, sh, 0, 0, sw, sh);

  const imageData = layerContext.getImageData(0, 0, sw, sh);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    const darkness = constrain((178 - brightness) / 92, 0, 1);
    const alpha = pow(darkness, 1.45) * 230;

    data[i + 3] = alpha;
  }

  layerContext.putImageData(imageData, 0, 0);
  antennaVibrationLayer = layer;
}

function drawRipple(cx, cy, radius, spin, wobble) {
  beginShape();
  for (let a = 0; a <= TWO_PI + 0.04; a += 0.13) {
    const r = radius * (1 + sin(a * 7 + frameCount * 0.08 + spin) * wobble);
    vertex(cx + cos(a) * r, cy + sin(a) * r);
  }
  endShape(CLOSE);
}

function drawTuningFork() {
  const centerTop = antennaPoint(0.501, 0.125);
  const forkBottom = antennaPoint(0.503, 0.398);
  const handleBottom = antennaPoint(0.506, 0.565);
  const forkLength = forkBottom.y - centerTop.y;
  const forkWidth = constrain(imgBox.w * 0.062, 20, 54);
  const vibration = playing ? sin(frameCount * 1.15) * 2.6 : sin(frameCount * 0.05) * 0.3;
  const leftX = centerTop.x - forkWidth * 0.5;
  const rightX = centerTop.x + forkWidth * 0.5;

  strokeCap(ROUND);
  strokeJoin(ROUND);

  noStroke();
  fill(14, 18, 19, 80);
  ellipse(centerTop.x + 4, centerTop.y + forkLength * 0.54, forkWidth * 1.55, forkLength * 1.08);

  stroke(47, 56, 58);
  strokeWeight(constrain(imgBox.w * 0.012, 6, 12));
  line(leftX - vibration, centerTop.y + 2, leftX + vibration * 0.45, forkBottom.y);
  line(rightX + vibration, centerTop.y + 2, rightX - vibration * 0.45, forkBottom.y);
  arc(centerTop.x, forkBottom.y, forkWidth, forkWidth * 0.82, 0, PI);

  stroke(235, 240, 236, 190);
  strokeWeight(1.7);
  line(leftX - vibration - 2, centerTop.y + 10, leftX + vibration * 0.45 - 2, forkBottom.y - 10);
  line(rightX + vibration - 2, centerTop.y + 10, rightX - vibration * 0.45 - 2, forkBottom.y - 10);

  stroke(35, 41, 43);
  strokeWeight(constrain(imgBox.w * 0.008, 3.5, 7.5));
  line(centerTop.x, forkBottom.y + forkWidth * 0.38, handleBottom.x, handleBottom.y);

  stroke(219, 224, 220);
  strokeWeight(constrain(imgBox.w * 0.003, 1.2, 3.0));
  line(centerTop.x - 2, forkBottom.y + forkWidth * 0.48, handleBottom.x - 2, handleBottom.y - 8);

  if (playing) {
    noFill();
    stroke(255, 78, 54, 160);
    strokeWeight(1.4);
    arc(leftX - forkWidth * 0.18, centerTop.y + forkLength * 0.35, forkWidth * 0.72, forkWidth * 1.8, HALF_PI, PI + HALF_PI);
    arc(rightX + forkWidth * 0.18, centerTop.y + forkLength * 0.35, forkWidth * 0.72, forkWidth * 1.8, -HALF_PI, HALF_PI);
  }
}

function drawGuide() {
  noStroke();
  fill(250, 246, 236, 225);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 235, 28, 6);
  rectMode(CORNER);

  fill(32, 34, 34, 230);
  textAlign(CENTER, CENTER);
  textSize(13);

  const message = playing
    ? "space : pause    R : restart"
    : "click / tap : play tuning fork";

  text(message, width * 0.5, height - 30);
}

function antennaPoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = antennaImg.naturalWidth || antennaImg.width;
  const imageHeight = antennaImg.naturalHeight || antennaImg.height;
  const margin = min(width, height) * 0.025;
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

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (imageLoaded) {
    layoutImage();
  }
}
