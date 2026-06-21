let bambooImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let playing = false;
let startedAt = 0;
let scrapeY = 0;
let lastScrapeY = 0;
let direction = 1;
let noiseNode;
let noiseGain;
let noiseFilter;
let activeResonators = [];
let ridges = [];
let sparks = [];
let dust = [];

const IMAGE_FILE = "Bamboo.png";
const SCRAPE_SECONDS = 8.5;
const BAMBOO_X = 0.507;
const BAMBOO_TOP = 0.083;
const BAMBOO_BOTTOM = 0.925;
const BAMBOO_WIDTH = 0.055;
const SCRAPER_Y_OFFSET = -0.035;

const ridgeYs = [
  0.152, 0.197, 0.252, 0.338, 0.425, 0.512,
  0.611, 0.702, 0.790, 0.878
];

const guiroScale = [
  196.00, 220.00, 246.94, 261.63, 293.66,
  329.63, 392.00, 440.00, 493.88, 587.33
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildRidges();
  loadBambooImage();
}

function draw() {
  drawBackground();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawBamboo();
  updateScrape();
  drawRidgeGlow();
  drawSparks();
  drawScraper();
  drawGuide();
}

function buildRidges() {
  ridges = ridgeYs.map((y, index) => ({
    y: y,
    played: false,
    activeUntil: 0,
    freq: guiroScale[index % guiroScale.length],
    accent: index >= 6 ? 1.08 : 0.92 + index * 0.025
  }));
}

function loadBambooImage() {
  bambooImg = new Image();
  bambooImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
    resetScrape(1);
  };
  bambooImg.onerror = () => {
    imageLoadFailed = true;
  };
  bambooImg.src = IMAGE_FILE;
}

function drawBackground() {
  background(95, 97, 93);

  const glowX = width * 0.55;
  const glowY = height * 0.50;
  noStroke();
  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(224, 139, 71, 12 * (1 - t));
    ellipse(glowX, glowY, width * (0.16 + t * 0.58), height * (0.22 + t * 0.72));
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  for (let i = 0; i < 9; i++) {
    fill(42, 43, 41, 14 + i * 4);
    rect(0, height * (0.58 + i * 0.052), width, height * 0.06);
  }
  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(245, 238, 224, 225);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawBamboo() {
  drawingContext.drawImage(bambooImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(20, 21, 20, 34);
  rect(0, 0, width, height);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  const top = bambooPoint(BAMBOO_X, BAMBOO_TOP);
  const bottom = bambooPoint(BAMBOO_X, BAMBOO_BOTTOM);
  stroke(255, 201, 119, 42);
  strokeWeight(constrain(imgBox.w * 0.010, 2, 7));
  line(top.x + imgBox.w * 0.012, top.y, bottom.x + imgBox.w * 0.010, bottom.y);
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
    stopScrapeNoise();
    return;
  }

  startPlayback();
}

function startPlayback() {
  ensureAudio();
  stopScrapeNoise();
  direction = -1;
  resetScrape(direction);
  playing = true;
  startedAt = millis();
  sparks = [];
  dust = [];
  startScrapeNoise();
}

function resetScrape(nextDirection) {
  direction = nextDirection;
  const startY = direction > 0 ? BAMBOO_TOP : BAMBOO_BOTTOM;
  scrapeY = startY;
  lastScrapeY = startY;

  for (const ridge of ridges) {
    ridge.played = false;
    ridge.activeUntil = 0;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.80;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 15;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.19;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function updateScrape() {
  if (!playing) {
    return;
  }

  lastScrapeY = scrapeY;
  const progress = constrain((millis() - startedAt) / 1000 / SCRAPE_SECONDS, 0, 1);
  const eased = easeInOutCubic(progress);
  scrapeY = direction > 0
    ? lerp(BAMBOO_TOP, BAMBOO_BOTTOM, eased)
    : lerp(BAMBOO_BOTTOM, BAMBOO_TOP, eased);

  updateScrapeNoise(progress);
  maybeAddDust();

  for (const ridge of ridges) {
    const crossed = direction > 0
      ? lastScrapeY <= ridge.y && scrapeY >= ridge.y
      : lastScrapeY >= ridge.y && scrapeY <= ridge.y;

    if (!ridge.played && crossed) {
      triggerRidge(ridge);
    }
  }

  if (progress >= 1) {
    playing = false;
    stopScrapeNoise();
  }
}

function startScrapeNoise() {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const bufferSize = audioContext.sampleRate * 1.4;
  const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = random(-1, 1) * (random() > 0.83 ? 1 : 0.42);
  }

  noiseNode = audioContext.createBufferSource();
  noiseGain = audioContext.createGain();
  noiseFilter = audioContext.createBiquadFilter();

  noiseNode.buffer = buffer;
  noiseNode.loop = true;
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(1650, now);
  noiseFilter.Q.setValueAtTime(3.2, now);
  noiseGain.gain.setValueAtTime(0.0001, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.055, now + 0.12);

  noiseNode.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);
  noiseNode.start(now);
}

function updateScrapeNoise(progress) {
  if (!audioContext || !noiseGain || !noiseFilter) {
    return;
  }

  const now = audioContext.currentTime;
  const speed = sin(progress * PI);
  noiseGain.gain.setTargetAtTime(0.018 + speed * 0.055, now, 0.035);
  noiseFilter.frequency.setTargetAtTime(950 + speed * 2250 + noise(frameCount * 0.08) * 500, now, 0.045);
  noiseFilter.Q.setTargetAtTime(2.2 + speed * 5.5, now, 0.05);
}

function stopScrapeNoise() {
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;

  if (noiseGain) {
    noiseGain.gain.cancelScheduledValues(now);
    noiseGain.gain.setTargetAtTime(0.0001, now, 0.08);
  }

  if (noiseNode) {
    try {
      noiseNode.stop(now + 0.24);
    } catch (error) {
      // The source may already be stopped by a previous gesture.
    }

    noiseNode.onended = () => {
      noiseNode.disconnect();
      noiseFilter.disconnect();
      noiseGain.disconnect();
    };
  }

  noiseNode = null;
  noiseFilter = null;
  noiseGain = null;
}

function triggerRidge(ridge) {
  ridge.played = true;
  ridge.activeUntil = millis() + 620;

  const point = bambooPoint(BAMBOO_X, ridge.y);
  sparks.push({
    x: point.x,
    y: point.y,
    bornAt: millis(),
    side: direction
  });

  playRidgeClick(ridge.freq, map(ridge.y, BAMBOO_TOP, BAMBOO_BOTTOM, -0.18, 0.18), ridge.accent);
}

function playRidgeClick(freq, pan, accent) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const clickGain = audioContext.createGain();
  const clickFilter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  const clickBuffer = audioContext.createBuffer(1, floor(audioContext.sampleRate * 0.075), audioContext.sampleRate);
  const clickData = clickBuffer.getChannelData(0);
  const noiseSource = audioContext.createBufferSource();

  for (let i = 0; i < clickData.length; i++) {
    const t = i / clickData.length;
    clickData[i] = random(-1, 1) * pow(1 - t, 3.1);
  }

  noiseSource.buffer = clickBuffer;
  clickFilter.type = "bandpass";
  clickFilter.frequency.setValueAtTime(2300 + accent * 470, now);
  clickFilter.Q.setValueAtTime(7.5, now);
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(0.14 * accent, now + 0.006);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  panner.pan.setValueAtTime(constrain(pan, -0.55, 0.55), now);

  noiseSource.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(panner);
  panner.connect(masterGain);
  noiseSource.start(now);
  noiseSource.stop(now + 0.09);
  noiseSource.onended = () => {
    noiseSource.disconnect();
    clickFilter.disconnect();
    clickGain.disconnect();
    panner.disconnect();
  };

  playWoodResonance(freq, now, pan, accent);
  playWoodResonance(freq * 1.52, now + 0.012, pan * 0.7, accent * 0.45);
}

function playWoodResonance(freq, startTime, pan, level) {
  const output = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  const body = audioContext.createOscillator();
  const partial = audioContext.createOscillator();

  body.type = "triangle";
  partial.type = "sine";
  body.frequency.setValueAtTime(freq, startTime);
  partial.frequency.setValueAtTime(freq * 2.02, startTime);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq * 5.8, startTime);
  output.gain.setValueAtTime(0.0001, startTime);
  output.gain.exponentialRampToValueAtTime(0.050 * level, startTime + 0.018);
  output.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.55);
  panner.pan.setValueAtTime(pan, startTime);

  body.connect(filter);
  partial.connect(filter);
  filter.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  body.start(startTime);
  partial.start(startTime);
  body.stop(startTime + 0.58);
  partial.stop(startTime + 0.28);
  activeResonators.push({ oscillators: [body, partial], gain: output });

  body.onended = () => {
    body.disconnect();
    partial.disconnect();
    filter.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function maybeAddDust() {
  if (frameCount % 3 !== 0) {
    return;
  }

  const point = bambooPoint(BAMBOO_X, scrapeY);
  const side = direction > 0 ? 1 : -1;

  dust.push({
    x: point.x + random(-5, 5),
    y: point.y,
    vx: random(0.4, 1.7) * side,
    vy: random(-0.7, 0.7),
    bornAt: millis(),
    size: random(2, 5)
  });
}

function drawRidgeGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const ridge of ridges) {
    const active = constrain((ridge.activeUntil - millis()) / 620, 0, 1);
    if (active <= 0) {
      continue;
    }

    const point = bambooPoint(BAMBOO_X, ridge.y);
    const w = imgBox.w * BAMBOO_WIDTH * (1.3 + active * 1.5);
    const h = constrain(imgBox.h * 0.014, 7, 18);

    noFill();
    stroke(255, 224, 137, 170 * active);
    strokeWeight(1.4 + active * 4);
    ellipse(point.x, point.y, w, h);
    stroke(255, 91, 43, 95 * active);
    ellipse(point.x, point.y, w * 1.6, h * 2.2);
  }

  drawingContext.restore();
}

function drawSparks() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    const age = (millis() - spark.bornAt) / 1000;
    const life = 1 - age / 0.7;

    if (life <= 0) {
      sparks.splice(i, 1);
      continue;
    }

    noFill();
    stroke(255, 208, 92, 180 * life);
    strokeWeight(1.0 + life * 2.2);
    arc(spark.x + spark.side * age * 95, spark.y, 26 + age * 100, 14 + age * 36, -HALF_PI, HALF_PI);
    stroke(255, 255, 230, 150 * life);
    point(spark.x + spark.side * age * 65, spark.y - age * 22);
  }

  for (let i = dust.length - 1; i >= 0; i--) {
    const mote = dust[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 1.0;

    if (life <= 0) {
      dust.splice(i, 1);
      continue;
    }

    noStroke();
    fill(255, 208, 132, 85 * life);
    circle(mote.x + mote.vx * age * 70, mote.y + mote.vy * age * 55, mote.size * life);
  }

  drawingContext.restore();
}

function drawScraper() {
  const y = playing ? scrapeY : (BAMBOO_TOP + BAMBOO_BOTTOM) * 0.5;
  const point = bambooPoint(BAMBOO_X, y + SCRAPER_Y_OFFSET);
  const bambooWidth = imgBox.w * BAMBOO_WIDTH;
  const stickLength = constrain(imgBox.w * 0.16, 58, 145);
  const tilt = playing ? direction * 0.10 : -0.05;
  const shake = 0;

  push();
  translate(point.x + bambooWidth * 0.65 + shake, point.y);
  rotate(tilt);
  strokeCap(ROUND);
  strokeJoin(ROUND);

  stroke(37, 25, 17, 115);
  strokeWeight(10);
  line(5, 8, stickLength + 8, 22);

  stroke(220, 181, 111);
  strokeWeight(7);
  line(0, 0, stickLength, 14);

  stroke(255, 231, 170, 170);
  strokeWeight(2);
  line(5, -2, stickLength - 8, 11);

  noStroke();
  fill(72, 45, 25, 230);
  ellipse(-3, 0, 12, 8);
  pop();

  if (playing) {
    drawingContext.save();
    drawingContext.globalCompositeOperation = "screen";
    stroke(255, 244, 185, 120);
    strokeWeight(1.2);
    line(point.x + bambooWidth * 0.42, point.y, point.x + stickLength * 0.42, point.y + direction * 9);
    drawingContext.restore();
  }
}

function drawGuide() {
  const remaining = ridges.filter((ridge) => !ridge.played).length;
  const message = playing
    ? `scraping bamboo guiro : ${remaining} ridges left`
    : "click / tap : scrape bamboo guiro upward";

  noStroke();
  fill(246, 239, 221, 224);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, playing ? 270 : 255, 30, 7);
  rectMode(CORNER);

  fill(44, 39, 33, 232);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function bambooPoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = bambooImg.naturalWidth || bambooImg.width;
  const imageHeight = bambooImg.naturalHeight || bambooImg.height;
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
