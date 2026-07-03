const IMAGE_FILE = "EveningPrimrose.png";

const flowerMap = [
  { x: 0.347, y: 0.288, r: 0.048, note: 146.83, pan: -0.42, delay: 0.3 },
  { x: 0.506, y: 0.333, r: 0.046, note: 174.61, pan: -0.12, delay: 1.0 },
  { x: 0.555, y: 0.286, r: 0.034, note: 196.00, pan: 0.02, delay: 1.7 },
  { x: 0.628, y: 0.459, r: 0.060, note: 130.81, pan: 0.18, delay: 2.4 },
  { x: 0.383, y: 0.567, r: 0.046, note: 164.81, pan: -0.36, delay: 3.1 },
  { x: 0.443, y: 0.546, r: 0.032, note: 220.00, pan: -0.18, delay: 3.8 },
  { x: 0.610, y: 0.584, r: 0.047, note: 155.56, pan: 0.12, delay: 4.5 },
  { x: 0.650, y: 0.628, r: 0.038, note: 233.08, pan: 0.22, delay: 5.2 },
  { x: 0.724, y: 0.642, r: 0.045, note: 185.00, pan: 0.38, delay: 5.9 },
  { x: 0.765, y: 0.500, r: 0.042, note: 207.65, pan: 0.48, delay: 6.6 },
  { x: 0.797, y: 0.616, r: 0.028, note: 261.63, pan: 0.55, delay: 7.3 }
];

let primroseImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let reverbDelay;
let reverbFeedback;
let reverbFilter;
let started = false;
let flowers = [];
let motes = [];
let bubbles = [];
let ripples = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildFlowers();
  loadPrimroseImage();
}

function draw() {
  drawDeepSea();
  updateWaterMotes();

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawUnderwaterImage();
  updateFlowers();
  drawFlowerShifts();
  drawFlowerGlows();
  drawRipples();
  drawMotes();
  drawVignette();
  drawGuide();
}

function buildFlowers() {
  flowers = flowerMap.map((flower, index) => ({
    ...flower,
    index,
    nextAt: 1200 + flower.delay * 1000,
    activeUntil: 0,
    hitAt: -9999,
    wobbleSeed: random(1000),
    glowSize: 1
  }));
}

function loadPrimroseImage() {
  primroseImg = new Image();
  primroseImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
  };
  primroseImg.onerror = () => {
    imageLoadFailed = true;
  };
  primroseImg.src = IMAGE_FILE;
}

function drawDeepSea() {
  background(4, 17, 29);

  noStroke();
  for (let i = 18; i >= 0; i--) {
    const t = i / 18;
    fill(18, 73, 86, 16 * (1 - t));
    ellipse(width * 0.50, height * 0.52, width * (0.20 + t * 1.10), height * (0.15 + t * 0.92));
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  stroke(78, 184, 203, 11);
  strokeWeight(1);
  for (let i = 0; i < 14; i++) {
    const x = width * ((i + 0.5) / 14);
    const drift = sin(frameCount * 0.010 + i * 0.77) * width * 0.018;
    line(x + drift, 0, x - drift * 1.5, height);
  }
  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(214, 242, 244, 230);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawUnderwaterImage() {
  const waveX = sin(frameCount * 0.010) * 3;
  const waveY = cos(frameCount * 0.008) * 2;
  drawingContext.drawImage(primroseImg, imgBox.x + waveX, imgBox.y + waveY, imgBox.w, imgBox.h);

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  fill(5, 30, 47, 58);
  rect(0, 0, width, height);
  drawingContext.restore();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  fill(45, 156, 176, 44);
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
}

function togglePlayback() {
  ensureAudio();
  started = !started;

  if (started) {
    const now = millis();
    for (const flower of flowers) {
      flower.nextAt = now + random(300, 2600) + flower.delay * 120;
    }
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.82;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 20;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.34;

    reverbDelay = audioContext.createDelay(1.2);
    reverbFeedback = audioContext.createGain();
    reverbFilter = audioContext.createBiquadFilter();
    reverbDelay.delayTime.value = 0.42;
    reverbFeedback.gain.value = 0.34;
    reverbFilter.type = "lowpass";
    reverbFilter.frequency.value = 1050;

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

function updateFlowers() {
  if (!started) {
    return;
  }

  const now = millis();

  for (const flower of flowers) {
    if (now >= flower.nextAt) {
      triggerFlower(flower);
      flower.nextAt = now + random(4200, 9800);
    }
  }
}

function triggerFlower(flower) {
  flower.activeUntil = millis() + 2200;
  flower.hitAt = millis();
  flower.glowSize = random(0.86, 1.28);

  const center = flowerPoint(flower);
  ripples.push({
    x: center.x,
    y: center.y,
    r: imgBox.w * flower.r * 0.9,
    bornAt: millis()
  });

  for (let i = 0; i < 12; i++) {
    motes.push({
      x: center.x + random(-8, 8),
      y: center.y + random(-7, 7),
      vx: random(-0.20, 0.20),
      vy: random(-0.62, -0.08),
      size: random(1.2, 4.0),
      bornAt: millis(),
      hue: random() > 0.5 ? "pink" : "cyan"
    });
  }

  playBloom(flower);
}

function playBloom(flower) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const accent = random(0.72, 1.02);
  const output = audioContext.createGain();
  const panner = audioContext.createStereoPanner();
  const toneFilter = audioContext.createBiquadFilter();
  const strike = createNoiseSource(0.035);
  const strikeFilter = audioContext.createBiquadFilter();
  const strikeGain = audioContext.createGain();
  const partials = [
    { ratio: 1.00, level: 0.112, decay: 2.65 },
    { ratio: 2.01, level: 0.030, decay: 1.72 },
    { ratio: 3.00, level: 0.014, decay: 1.04 }
  ];

  toneFilter.type = "bandpass";
  toneFilter.frequency.setValueAtTime(flower.note * 7.0, now);
  toneFilter.Q.setValueAtTime(8.5, now);

  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(0.34 * accent, now + 0.006);
  output.gain.exponentialRampToValueAtTime(0.100 * accent, now + 0.46);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 2.65);

  strikeFilter.type = "highpass";
  strikeFilter.frequency.setValueAtTime(3200, now);
  strikeGain.gain.setValueAtTime(0.0001, now);
  strikeGain.gain.exponentialRampToValueAtTime(0.060 * accent, now + 0.002);
  strikeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.030);
  panner.pan.setValueAtTime(flower.pan, now);

  const oscillators = [];
  for (let i = 0; i < partials.length; i++) {
    const partial = partials[i];
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = now + i * 0.002;
    const freq = flower.note * 7.0 * partial.ratio;

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.998, start + partial.decay);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(partial.level * accent, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + partial.decay);

    osc.connect(gain);
    gain.connect(toneFilter);
    osc.start(start);
    osc.stop(start + partial.decay + 0.04);
    oscillators.push({ osc, gain });
  }

  toneFilter.connect(output);
  strike.connect(strikeFilter);
  strikeFilter.connect(strikeGain);
  strikeGain.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  output.connect(reverbDelay);

  strike.start(now);
  strike.stop(now + 0.035);

  oscillators[0].osc.onended = () => {
    for (const partial of oscillators) {
      partial.osc.disconnect();
      partial.gain.disconnect();
    }
    toneFilter.disconnect();
    strike.disconnect();
    strikeFilter.disconnect();
    strikeGain.disconnect();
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
    data[i] = random(-1, 1) * pow(1 - t, 2.2);
  }

  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  return source;
}

function drawFlowerShifts() {
  for (const flower of flowers) {
    const active = constrain((flower.activeUntil - millis()) / 2200, 0, 1);
    if (active <= 0) {
      continue;
    }

    const center = flowerPoint(flower);
    const radius = imgBox.w * flower.r * 1.28;
    const shake = sin((millis() - flower.hitAt) * 0.010 + flower.index) * active;
    const dx = shake * imgBox.w * 0.006;
    const dy = cos((millis() - flower.hitAt) * 0.008) * active * imgBox.h * 0.003;

    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.ellipse(center.x, center.y, radius * 1.15, radius * 0.92, 0, 0, TWO_PI);
    drawingContext.clip();
    drawingContext.drawImage(primroseImg, imgBox.x + dx, imgBox.y + dy, imgBox.w, imgBox.h);
    drawingContext.restore();
  }
}

function drawFlowerGlows() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (const flower of flowers) {
    const active = constrain((flower.activeUntil - millis()) / 2200, 0, 1);
    const center = flowerPoint(flower);
    const waterWobble = sin(frameCount * 0.020 + flower.wobbleSeed) * imgBox.w * 0.004;
    const waterLift = cos(frameCount * 0.016 + flower.wobbleSeed) * imgBox.h * 0.003;
    const pulse = active > 0 ? pow(active, 0.45) : 0.10 + 0.04 * sin(frameCount * 0.018 + flower.index);
    const radius = imgBox.w * flower.r * flower.glowSize;

    noStroke();
    for (let i = 4; i >= 0; i--) {
      const t = i / 4;
      fill(255, 210, 228, (12 + active * 36) * (1 - t));
      ellipse(
        center.x + waterWobble,
        center.y + waterLift,
        radius * (0.95 + t * 1.15) * (0.82 + pulse * 0.22),
        radius * (0.68 + t * 0.88) * (0.82 + pulse * 0.22)
      );
    }

    fill(255, 249, 219, 26 + active * 72);
    ellipse(center.x + waterWobble, center.y + waterLift, radius * 0.92, radius * 0.62);
  }

  drawingContext.restore();
}

function drawRipples() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i];
    const age = (millis() - ripple.bornAt) / 1000;
    const life = 1 - age / 1.65;

    if (life <= 0) {
      ripples.splice(i, 1);
      continue;
    }

    noFill();
    stroke(155, 231, 238, 92 * life);
    strokeWeight(1.1 + life * 2.6);
    ellipse(ripple.x, ripple.y, ripple.r * (1 + age * 4.2), ripple.r * (0.34 + age * 1.35));
  }

  drawingContext.restore();
}

function updateWaterMotes() {
  if (frameCount % 8 === 0) {
    bubbles.push({
      x: random(width),
      y: height + random(20, 80),
      vx: random(-0.12, 0.12),
      vy: random(0.18, 0.58),
      size: random(1.0, 4.5),
      seed: random(1000)
    });
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const bubble = bubbles[i];
    bubble.x += sin(frameCount * 0.016 + bubble.seed) * 0.22 + bubble.vx;
    bubble.y -= bubble.vy;

    if (bubble.y < -20) {
      bubbles.splice(i, 1);
    }
  }
}

function drawMotes() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (const bubble of bubbles) {
    fill(137, 226, 238, 34);
    circle(bubble.x, bubble.y, bubble.size);
  }

  for (let i = motes.length - 1; i >= 0; i--) {
    const mote = motes[i];
    const age = (millis() - mote.bornAt) / 1000;
    const life = 1 - age / 1.45;

    if (life <= 0) {
      motes.splice(i, 1);
      continue;
    }

    const x = mote.x + mote.vx * age * 120 + sin(age * 4.0) * 4;
    const y = mote.y + mote.vy * age * 120;
    if (mote.hue === "pink") {
      fill(255, 192, 221, 92 * life);
    } else {
      fill(150, 238, 240, 82 * life);
    }
    circle(x, y, mote.size * life);
  }

  drawingContext.restore();
}

function drawVignette() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  for (let i = 0; i < 6; i++) {
    const a = i / 10;
    fill(0, 10, 19, 8);
    rect(-a * width * 0.04, -a * height * 0.04, width * (1 + a * 0.08), height * (1 + a * 0.08));
  }
  fill(0, 9, 18, 24);
  rect(0, 0, width, height);
  drawingContext.restore();
}

function drawGuide() {
  const message = started
    ? "deep sea evening primrose : random bloom"
    : "click / tap : awaken the glowing flowers";

  noStroke();
  fill(210, 237, 239, 220);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, started ? 280 : 300, 30, 7);
  rectMode(CORNER);

  fill(5, 24, 35, 236);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function flowerPoint(flower) {
  return {
    x: imgBox.x + imgBox.w * flower.x,
    y: imgBox.y + imgBox.h * flower.y
  };
}

function layoutImage() {
  const imageWidth = primroseImg.naturalWidth || primroseImg.width;
  const imageHeight = primroseImg.naturalHeight || primroseImg.height;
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

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);

  if (imageLoaded) {
    layoutImage();
  }
}
