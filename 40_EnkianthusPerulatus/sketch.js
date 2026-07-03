const IMAGE_FILE = "EnkianthusPerulatus.png";
const SWEEP_SECONDS = 7;
const BAR_WIDTH = 0.018;

const hedgeProfile = [
  { x: 0.00, top: 0.330 },
  { x: 0.10, top: 0.332 },
  { x: 0.22, top: 0.333 },
  { x: 0.36, top: 0.328 },
  { x: 0.46, top: 0.292 },
  { x: 0.55, top: 0.210 },
  { x: 0.62, top: 0.125 },
  { x: 0.70, top: 0.088 },
  { x: 0.78, top: 0.126 },
  { x: 0.85, top: 0.225 },
  { x: 0.92, top: 0.286 },
  { x: 1.00, top: 0.284 }
];

const shootMap = [
  { x: 0.020, y: 0.368, len: 0.064, angle: 0.02, tone: 1.00 },
  { x: 0.058, y: 0.373, len: 0.058, angle: 0.10, tone: 1.08 },
  { x: 0.118, y: 0.360, len: 0.090, angle: -0.28, tone: 1.18 },
  { x: 0.206, y: 0.408, len: 0.052, angle: -0.12, tone: 1.24 },
  { x: 0.284, y: 0.440, len: 0.066, angle: -0.35, tone: 0.94 },
  { x: 0.374, y: 0.389, len: 0.055, angle: -0.10, tone: 1.31 },
  { x: 0.426, y: 0.474, len: 0.068, angle: -0.08, tone: 0.88 },
  { x: 0.459, y: 0.548, len: 0.076, angle: -0.18, tone: 1.12 },
  { x: 0.490, y: 0.525, len: 0.056, angle: 0.03, tone: 1.38 },
  { x: 0.518, y: 0.465, len: 0.071, angle: -0.02, tone: 1.04 },
  { x: 0.552, y: 0.337, len: 0.113, angle: -0.10, tone: 1.22 },
  { x: 0.582, y: 0.326, len: 0.086, angle: 0.02, tone: 1.34 },
  { x: 0.608, y: 0.298, len: 0.124, angle: -0.02, tone: 1.48 },
  { x: 0.632, y: 0.269, len: 0.142, angle: 0.00, tone: 1.10 },
  { x: 0.653, y: 0.278, len: 0.132, angle: -0.08, tone: 1.62 },
  { x: 0.673, y: 0.315, len: 0.096, angle: 0.06, tone: 1.28 },
  { x: 0.693, y: 0.335, len: 0.112, angle: -0.04, tone: 1.42 },
  { x: 0.723, y: 0.270, len: 0.118, angle: 0.01, tone: 1.70 },
  { x: 0.744, y: 0.334, len: 0.104, angle: 0.12, tone: 1.26 },
  { x: 0.770, y: 0.404, len: 0.119, angle: -0.08, tone: 1.52 },
  { x: 0.808, y: 0.407, len: 0.081, angle: 0.05, tone: 1.16 },
  { x: 0.848, y: 0.374, len: 0.112, angle: 0.02, tone: 1.40 },
  { x: 0.927, y: 0.439, len: 0.071, angle: -0.12, tone: 0.98 },
  { x: 0.954, y: 0.392, len: 0.058, angle: 0.04, tone: 1.20 },
  { x: 0.987, y: 0.370, len: 0.061, angle: 0.03, tone: 1.30 },
  { x: 0.231, y: 0.615, len: 0.073, angle: -0.25, tone: 0.82 },
  { x: 0.321, y: 0.662, len: 0.028, angle: 0.02, tone: 0.92 },
  { x: 0.356, y: 0.640, len: 0.058, angle: -0.22, tone: 1.06 },
  { x: 0.421, y: 0.628, len: 0.079, angle: -0.40, tone: 1.16 },
  { x: 0.513, y: 0.591, len: 0.085, angle: 0.10, tone: 1.02 },
  { x: 0.565, y: 0.610, len: 0.093, angle: 0.12, tone: 1.26 },
  { x: 0.641, y: 0.722, len: 0.177, angle: 0.08, tone: 1.54 },
  { x: 0.670, y: 0.700, len: 0.128, angle: -0.06, tone: 1.36 },
  { x: 0.784, y: 0.587, len: 0.059, angle: 0.10, tone: 1.18 },
  { x: 0.922, y: 0.590, len: 0.082, angle: -0.18, tone: 0.96 }
];

let hedgeImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let compressor;
let reverbDelay;
let reverbFeedback;
let reverbFilter;
let playing = false;
let startedAt = 0;
let lastSweepX = 0;
let sweepX = 0;
let shoots = [];
let sparkles = [];
let rings = [];
let windLines = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildShoots();
  loadHedgeImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawHedge();
  updateSweep();
  drawShootGlows();
  drawRings();
  drawSparkles();
  drawSweepBar();
}

function buildShoots() {
  shoots = shootMap.map((shoot, index) => ({
    ...shoot,
    index,
    played: false,
    activeUntil: 0,
    hitAt: -9999,
    swaySeed: random(1000)
  }));
}

function loadHedgeImage() {
  hedgeImg = new Image();
  hedgeImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    resetSweep();
  };
  hedgeImg.onerror = () => {
    imageLoadFailed = true;
  };
  hedgeImg.src = IMAGE_FILE;
}

function drawBackground() {
  background(17, 31, 26);

  noStroke();
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    fill(111, 161, 73, 18 * (1 - t));
    ellipse(width * 0.66, height * 0.42, width * (0.18 + t * 0.80), height * (0.15 + t * 0.58));
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(4, 12, 9, 34);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(230, 240, 207, 230);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawHedge() {
  drawingContext.drawImage(hedgeImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(7, 20, 11, 22);
  rect(0, 0, width, height);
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
  resetSweep();
  playing = true;
  startedAt = millis();
  sparkles = [];
  rings = [];
  windLines = [];
}

function resetSweep() {
  lastSweepX = 0;
  sweepX = 0;

  for (const shoot of shoots) {
    shoot.played = false;
    shoot.activeUntil = 0;
    shoot.hitAt = -9999;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.86;

    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    reverbDelay = audioContext.createDelay(1.4);
    reverbFeedback = audioContext.createGain();
    reverbFilter = audioContext.createBiquadFilter();
    reverbDelay.delayTime.value = 0.34;
    reverbFeedback.gain.value = 0.38;
    reverbFilter.type = "lowpass";
    reverbFilter.frequency.value = 6500;

    reverbDelay.connect(reverbFilter);
    reverbFilter.connect(reverbFeedback);
    reverbFeedback.connect(reverbDelay);
    reverbDelay.connect(masterGain);

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateSweep() {
  if (!playing) {
    return;
  }

  const progress = constrain((millis() - startedAt) / 1000 / SWEEP_SECONDS, 0, 1);
  lastSweepX = sweepX;
  sweepX = progress;

  if (frameCount % 3 === 0) {
    addWindLine();
  }

  for (const shoot of shoots) {
    if (!shoot.played && shoot.x >= lastSweepX && shoot.x <= sweepX + BAR_WIDTH * 0.45) {
      triggerShoot(shoot);
    }
  }

  if (progress >= 1) {
    playing = false;
  }
}

function triggerShoot(shoot) {
  shoot.played = true;
  shoot.activeUntil = millis() + 1250;
  shoot.hitAt = millis();

  const point = shootPoint(shoot.x, shoot.y);
  const intensity = hedgeIntensity(shoot.x);
  const count = floor(map(intensity, 0, 1, 2, 7));

  rings.push({
    x: point.x,
    y: point.y,
    bornAt: millis(),
    radius: imgBox.w * (0.018 + shoot.len * 0.60),
    intensity
  });

  for (let i = 0; i < 8 + count * 2; i++) {
    sparkles.push({
      x: point.x + random(-5, 5),
      y: point.y + random(-8, 8),
      vx: random(-0.32, 0.32),
      vy: random(-0.95, -0.10),
      size: random(1.2, 4.6),
      bornAt: millis(),
      hue: random() > 0.68 ? "red" : "gold"
    });
  }

  playTreeChime(shoot, intensity, count);
}

function playTreeChime(shoot, intensity, count) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const baseFreq = 1120 * shoot.tone + intensity * 680;
  const pan = map(shoot.x, 0, 1, -0.72, 0.72);
  const partialRatios = [1.00, 1.41, 1.88, 2.44, 3.08, 3.76, 4.52];
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const highpass = audioContext.createBiquadFilter();
  const strike = createNoiseSource(0.045);
  const strikeFilter = audioContext.createBiquadFilter();
  const strikeGain = audioContext.createGain();

  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(0.22 + intensity * 0.15, now + 0.006);
  output.gain.exponentialRampToValueAtTime(0.055 + intensity * 0.040, now + 0.55);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 2.35 + intensity * 0.85);
  panner.pan.setValueAtTime(pan, now);
  highpass.type = "highpass";
  highpass.frequency.setValueAtTime(900, now);

  strikeFilter.type = "bandpass";
  strikeFilter.frequency.setValueAtTime(6500 + intensity * 3200, now);
  strikeFilter.Q.setValueAtTime(4.8, now);
  strikeGain.gain.setValueAtTime(0.0001, now);
  strikeGain.gain.exponentialRampToValueAtTime(0.06 + intensity * 0.10, now + 0.002);
  strikeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

  const voices = min(count + 2, partialRatios.length);
  const oscillators = [];
  for (let i = 0; i < voices; i++) {
    const start = now + i * random(0.010, 0.055);
    const freq = baseFreq * partialRatios[i] * random(0.985, 1.018);
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const panDelay = audioContext.createDelay(0.12);
    const decay = random(1.15, 2.85) + intensity * 0.72;

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * random(0.996, 1.004), start + decay);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime((0.055 + intensity * 0.035) / (i * 0.42 + 1), start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    panDelay.delayTime.setValueAtTime(random(0.000, 0.045), start);

    osc.connect(gain);
    gain.connect(panDelay);
    panDelay.connect(highpass);
    osc.start(start);
    osc.stop(start + decay + 0.06);
    oscillators.push({ osc, gain, panDelay });
  }

  strike.connect(strikeFilter);
  strikeFilter.connect(strikeGain);
  strikeGain.connect(highpass);
  highpass.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  output.connect(reverbDelay);
  strike.start(now);
  strike.stop(now + 0.046);

  oscillators[0].osc.onended = () => {
    for (const voice of oscillators) {
      voice.osc.disconnect();
      voice.gain.disconnect();
      voice.panDelay.disconnect();
    }
    strike.disconnect();
    strikeFilter.disconnect();
    strikeGain.disconnect();
    highpass.disconnect();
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
    data[i] = random(-1, 1) * pow(1 - t, 2.5);
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  return source;
}

function drawShootGlows() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);

  for (const shoot of shoots) {
    const active = constrain((shoot.activeUntil - millis()) / 1250, 0, 1);
    const point = shootPoint(shoot.x, shoot.y);
    const length = imgBox.h * shoot.len;
    const sway = sin(frameCount * 0.025 + shoot.swaySeed) * imgBox.w * 0.0025;
    const dx = sin(shoot.angle) * length;
    const dy = -cos(shoot.angle) * length;

    if (!playing && active <= 0) {
      stroke(255, 76, 49, 28);
      strokeWeight(constrain(imgBox.w * 0.0035, 2.4, 5.5));
      line(point.x + sway, point.y, point.x + dx + sway, point.y + dy);
      continue;
    }

    if (active > 0) {
      const pulse = 0.55 + 0.45 * sin((millis() - shoot.hitAt) * 0.020);
      stroke(255, 215, 111, 155 * active);
      strokeWeight(constrain(imgBox.w * (0.004 + active * 0.005), 3, 11));
      line(point.x + sway, point.y, point.x + dx + sway, point.y + dy);
      stroke(255, 54, 45, 190 * active);
      strokeWeight(constrain(imgBox.w * (0.0024 + pulse * 0.002), 2, 7));
      line(point.x + sway, point.y, point.x + dx + sway, point.y + dy);
    }
  }

  drawingContext.restore();
}

function drawRings() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    const age = (millis() - ring.bornAt) / 1000;
    const life = 1 - age / 1.15;

    if (life <= 0) {
      rings.splice(i, 1);
      continue;
    }

    noFill();
    stroke(255, 235, 144, 120 * life);
    strokeWeight(1.2 + ring.intensity * 2.4);
    ellipse(ring.x, ring.y, ring.radius * (1 + age * 4.2), ring.radius * (0.38 + age * 1.6));
  }

  drawingContext.restore();
}

function drawSparkles() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = sparkles.length - 1; i >= 0; i--) {
    const mote = sparkles[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 1.35;

    if (life <= 0) {
      sparkles.splice(i, 1);
      continue;
    }

    const x = mote.x + mote.vx * age * 110 + sin(age * 7.0 + i) * 2.8;
    const y = mote.y + mote.vy * age * 110;
    fill(mote.hue === "red" ? color(255, 80, 52, 108 * life) : color(255, 236, 138, 94 * life));
    circle(x, y, mote.size * life);
  }

  for (let i = windLines.length - 1; i >= 0; i--) {
    const lineData = windLines[i];
    const age = (millis() - lineData.bornAt) / 1000;
    const life = 1 - age / 0.65;

    if (life <= 0) {
      windLines.splice(i, 1);
      continue;
    }

    stroke(231, 255, 173, 50 * life);
    strokeWeight(1);
    line(
      lineData.x + age * 34,
      lineData.y,
      lineData.x + lineData.len + age * 34,
      lineData.y + lineData.drift
    );
  }

  drawingContext.restore();
}

function addWindLine() {
  const x = imgBox.x + imgBox.w * sweepX + random(-imgBox.w * 0.015, imgBox.w * 0.018);
  const top = hedgeTopAt(sweepX);
  const intensity = hedgeIntensity(sweepX);
  windLines.push({
    x,
    y: imgBox.y + imgBox.h * random(top + 0.05, 0.83),
    len: random(18, 54) * (0.8 + intensity),
    drift: random(-6, 6),
    bornAt: millis()
  });
}

function drawSweepBar() {
  const x = imgBox.x + imgBox.w * (playing ? sweepX : 0);
  const top = imgBox.y + imgBox.h * 0.055;
  const bottom = imgBox.y + imgBox.h * 0.965;
  drawingContext.save();
  strokeCap(ROUND);

  stroke(242, 111, 82, 235);
  strokeWeight(constrain(imgBox.w * 0.0065, 4, 10));
  line(x, top, x, bottom);

  drawingContext.restore();
}

function shootPoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function hedgeTopAt(x) {
  if (x <= hedgeProfile[0].x) {
    return hedgeProfile[0].top;
  }

  for (let i = 0; i < hedgeProfile.length - 1; i++) {
    const a = hedgeProfile[i];
    const b = hedgeProfile[i + 1];
    if (x >= a.x && x <= b.x) {
      const amount = smoothstep((x - a.x) / (b.x - a.x));
      return lerp(a.top, b.top, amount);
    }
  }

  return hedgeProfile[hedgeProfile.length - 1].top;
}

function hedgeIntensity(x) {
  const top = hedgeTopAt(x);
  return constrain(map(top, 0.34, 0.08, 0.12, 1.0), 0, 1);
}

function layoutImage() {
  const imageWidth = hedgeImg.naturalWidth || hedgeImg.width;
  const imageHeight = hedgeImg.naturalHeight || hedgeImg.height;
  const margin = min(width, height) * 0.018;
  const scaleAmount = min((width - margin * 2) / imageWidth, (height - margin * 2) / imageHeight);
  const w = imageWidth * scaleAmount;
  const h = imageHeight * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w,
    h
  };
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  if (imageLoaded) {
    layoutImage();
  }
}
