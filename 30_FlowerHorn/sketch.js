let flowerImg;
let imgBox;
let flowerLoaded = false;
let flowerLoadFailed = false;
let audioContext;
let hornBus;
let playing = false;
let scanProgress = 0;
let lastProgress = 0;
let startedAt = 0;
let pausedAt = 0;
let noteEvents = [];
let pulses = [];

const SCAN_SECONDS = 13;
const SCAN_TOP = 0.04;
const SCAN_BOTTOM = 0.93;

const flowerEvents = [
  { x: 0.354, y: 0.645, kind: "flower", size: 0.95 },
  { x: 0.518, y: 0.645, kind: "flower", size: 1.08 },
  { x: 0.548, y: 0.568, kind: "flower", size: 0.88 },
  { x: 0.452, y: 0.505, kind: "flower", size: 1.25 }
];

const budEvents = [
  { x: 0.454, y: 0.862, size: 0.50 },
  { x: 0.470, y: 0.837, size: 0.48 },
  { x: 0.433, y: 0.818, size: 0.50 },
  { x: 0.468, y: 0.781, size: 0.52 },
  { x: 0.446, y: 0.763, size: 0.55 },
  { x: 0.445, y: 0.719, size: 0.54 },
  { x: 0.446, y: 0.691, size: 0.50 },
  { x: 0.410, y: 0.610, size: 0.60 },
  { x: 0.547, y: 0.587, size: 0.55 },
  { x: 0.532, y: 0.536, size: 0.62 },
  { x: 0.557, y: 0.485, size: 0.60 },
  { x: 0.505, y: 0.470, size: 0.50 },
  { x: 0.394, y: 0.459, size: 0.62 },
  { x: 0.332, y: 0.446, size: 0.58 },
  { x: 0.502, y: 0.441, size: 0.52 },
  { x: 0.517, y: 0.421, size: 0.45 },
  { x: 0.479, y: 0.383, size: 0.54 },
  { x: 0.573, y: 0.359, size: 0.46 },
  { x: 0.520, y: 0.336, size: 0.50 },
  { x: 0.446, y: 0.315, size: 0.48 },
  { x: 0.468, y: 0.291, size: 0.48 },
  { x: 0.504, y: 0.255, size: 0.44 },
  { x: 0.450, y: 0.244, size: 0.42 },
  { x: 0.472, y: 0.215, size: 0.42 },
  { x: 0.516, y: 0.211, size: 0.40 },
  { x: 0.496, y: 0.184, size: 0.38 },
  { x: 0.450, y: 0.175, size: 0.38 },
  { x: 0.472, y: 0.153, size: 0.36 },
  { x: 0.508, y: 0.131, size: 0.34 },
  { x: 0.470, y: 0.119, size: 0.34 },
  { x: 0.487, y: 0.101, size: 0.32 },
  { x: 0.514, y: 0.082, size: 0.30 },
  { x: 0.487, y: 0.069, size: 0.28 },
  { x: 0.507, y: 0.058, size: 0.26 },
  { x: 0.476, y: 0.047, size: 0.25 }
];

const hornScale = [48, 50, 53, 55, 58, 60, 62, 65, 67, 70, 72, 74, 77, 79, 82, 84, 86];

const stemPath = [
  { y: 0.92, x: 0.462 },
  { y: 0.80, x: 0.455 },
  { y: 0.67, x: 0.452 },
  { y: 0.54, x: 0.466 },
  { y: 0.40, x: 0.480 },
  { y: 0.26, x: 0.486 },
  { y: 0.12, x: 0.492 },
  { y: 0.04, x: 0.500 }
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("sans-serif");
  buildNoteEvents();
  loadFlowerImage();
}

function draw() {
  background(17, 20, 15);

  if (!flowerLoaded) {
    drawLoading();
    return;
  }

  drawBackdrop();
  drawingContext.drawImage(flowerImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  updateScanner();
  drawPulses();
  drawScanner();
  drawGuide();
}

function loadFlowerImage() {
  flowerImg = new Image();
  flowerImg.onload = () => {
    flowerLoaded = true;
    flowerLoadFailed = false;
    layoutImage();
  };
  flowerImg.onerror = () => {
    flowerLoadFailed = true;
  };
  flowerImg.src = "Flower.png";
}

function drawLoading() {
  noStroke();
  fill(63, 71, 50, 220);
  textAlign(CENTER, CENTER);
  textSize(14);

  const message = flowerLoadFailed
    ? "Flower.png could not be loaded"
    : "Loading Flower.png...";

  text(message, width * 0.5, height * 0.5);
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
    restartPiece();
  }
}

function togglePlayback() {
  ensureAudio();

  if (scanProgress >= 1) {
    restartPiece();
    return;
  }

  if (playing) {
    pausedAt = scanProgress;
    playing = false;
  } else {
    scanProgress = pausedAt;
    lastProgress = scanProgress;
    startedAt = millis() - scanProgress * SCAN_SECONDS * 1000;
    playing = true;
  }
}

function restartPiece() {
  ensureAudio();
  scanProgress = 0;
  lastProgress = 0;
  pausedAt = 0;
  startedAt = millis();
  pulses = [];
  playing = true;
}

function buildNoteEvents() {
  noteEvents = [];

  for (const event of flowerEvents) {
    noteEvents.push(makeEvent(event.x, event.y, "flower", event.size));
  }

  for (const event of budEvents) {
    noteEvents.push(makeEvent(event.x, event.y, "bud", event.size));
  }

  noteEvents.sort((a, b) => a.progress - b.progress);
}

function makeEvent(x, y, kind, size) {
  return {
    x: x,
    y: y,
    kind: kind,
    size: size,
    progress: constrain(map(y, SCAN_BOTTOM, SCAN_TOP, 0, 1), 0, 1),
    pan: constrain(map(x, 0.30, 0.62, -0.72, 0.72), -0.85, 0.85)
  };
}

function updateScanner() {
  lastProgress = scanProgress;

  if (!playing) {
    return;
  }

  scanProgress = (millis() - startedAt) / (SCAN_SECONDS * 1000);

  for (const event of noteEvents) {
    if (lastProgress < event.progress && scanProgress >= event.progress) {
      playEvent(event);
    }
  }

  if (scanProgress >= 1) {
    scanProgress = 1;
    pausedAt = 0;
    playing = false;
  }
}

function playEvent(event) {
  const midi = pitchForDistanceFromStem(event);
  const freq = midiToFrequency(midi);
  const isFlower = event.kind === "flower";
  const level = isFlower
    ? map(event.size, 1, 1.25, 0.15, 0.20)
    : map(event.size, 0.30, 0.62, 0.105, 0.165);
  const duration = isFlower ? 1.75 : 0.72;

  playHornVoice(freq, event.pan, level, duration, isFlower);
  pulses.push({ x: event.x, y: event.y, life: 1, kind: event.kind, size: event.size });
}

function pitchForDistanceFromStem(event) {
  const stemX = stemXAt(event.y);
  const distance = abs(event.x - stemX);
  const normalizedDistance = constrain(map(distance, 0.00, 0.18, 0, 1), 0, 1);
  const index = round(normalizedDistance * (hornScale.length - 1));
  return hornScale[index];
}

function stemXAt(y) {
  for (let i = 0; i < stemPath.length - 1; i++) {
    const a = stemPath[i];
    const b = stemPath[i + 1];
    const minY = min(a.y, b.y);
    const maxY = max(a.y, b.y);

    if (y >= minY && y <= maxY) {
      return lerp(a.x, b.x, map(y, a.y, b.y, 0, 1));
    }
  }

  if (y > stemPath[0].y) {
    return stemPath[0].x;
  }

  return stemPath[stemPath.length - 1].x;
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    hornBus = audioContext.createGain();
    const compressor = audioContext.createDynamicsCompressor();
    const delay = audioContext.createDelay(1);
    const feedback = audioContext.createGain();
    const wet = audioContext.createGain();

    hornBus.gain.value = 0.74;
    compressor.threshold.value = -18;
    compressor.knee.value = 14;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.24;
    delay.delayTime.value = 0.24;
    feedback.gain.value = 0.14;
    wet.gain.value = 0.17;

    hornBus.connect(compressor);
    hornBus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function midiToFrequency(note) {
  return 440 * pow(2, (note - 69) / 12);
}

function playHornVoice(freq, pan, level, duration, fullTone) {
  if (!audioContext || !hornBus) {
    return;
  }

  const now = audioContext.currentTime;
  const stopAt = now + duration + 0.14;
  const main = audioContext.createOscillator();
  const bright = audioContext.createOscillator();
  const sub = audioContext.createOscillator();
  const vibrato = audioContext.createOscillator();
  const vibratoGain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner();

  main.type = "triangle";
  bright.type = "sawtooth";
  sub.type = "triangle";
  vibrato.type = "sine";
  filter.type = "bandpass";

  main.frequency.setValueAtTime(freq, now);
  bright.frequency.setValueAtTime(freq * 2.0, now);
  sub.frequency.setValueAtTime(freq * 0.5, now);
  vibrato.frequency.setValueAtTime(fullTone ? 4.8 : 5.8, now);
  vibratoGain.gain.setValueAtTime(fullTone ? freq * 0.004 : freq * 0.002, now);
  filter.frequency.setValueAtTime(constrain(freq * 3.1, 850, 3200), now);
  filter.Q.setValueAtTime(fullTone ? 4.8 : 6.5, now);
  panner.pan.setValueAtTime(pan, now);

  gain.gain.setValueAtTime(0.0001, now);

  if (fullTone) {
    gain.gain.exponentialRampToValueAtTime(level * 0.82, now + 0.12);
    gain.gain.setTargetAtTime(level * 0.68, now + 0.34, 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.32);
  } else {
    gain.gain.exponentialRampToValueAtTime(level * 0.82, now + 0.055);
    gain.gain.setTargetAtTime(level * 0.56, now + 0.16, 0.30);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.14);
  }

  vibrato.connect(vibratoGain);
  vibratoGain.connect(main.frequency);
  vibratoGain.connect(bright.frequency);
  main.connect(filter);
  bright.connect(filter);
  sub.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(hornBus);

  main.start(now);
  bright.start(now);
  sub.start(now);
  vibrato.start(now);
  main.stop(stopAt);
  bright.stop(stopAt);
  sub.stop(stopAt);
  vibrato.stop(stopAt);

  main.onended = () => {
    main.disconnect();
    bright.disconnect();
    sub.disconnect();
    vibrato.disconnect();
    vibratoGain.disconnect();
    filter.disconnect();
    gain.disconnect();
    panner.disconnect();
  };
}

function drawPulses() {
  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const point = imagePoint(pulse.x, pulse.y);
    const isFlower = pulse.kind === "flower";
    const diameter = isFlower
      ? map(pulse.life, 1, 0, 18, 118) * pulse.size
      : map(pulse.life, 1, 0, 6, 36) * pulse.size;
    const alpha = 230 * pulse.life;

    noFill();
    stroke(isFlower ? 205 : 231, isFlower ? 68 : 143, isFlower ? 126 : 64, alpha);
    strokeWeight(isFlower ? 2.4 : 1.4);
    ellipse(point.x, point.y, diameter, diameter * (isFlower ? 0.74 : 1));

    noStroke();
    fill(255, 239, 178, alpha * 0.72);
    circle(point.x, point.y, (isFlower ? 8 : 4) * pulse.life * pulse.size);

    pulse.life *= isFlower ? 0.94 : 0.88;
    if (pulse.life < 0.025) {
      pulses.splice(i, 1);
    }
  }
}

function drawScanner() {
  const y = imgBox.y + imgBox.h * map(scanProgress, 0, 1, SCAN_BOTTOM, SCAN_TOP);
  const left = imgBox.x + imgBox.w * 0.25;
  const right = imgBox.x + imgBox.w * 0.72;
  const glow = playing ? 0.78 + sin(frameCount * 0.16) * 0.12 : 0.50;

  stroke(255, 200, 74, 30 * glow);
  strokeWeight(20);
  line(left, y, right, y);
  stroke(255, 176, 57, 80 * glow);
  strokeWeight(6);
  line(left, y, right, y);
  stroke(255, 252, 215, 230 * glow);
  strokeWeight(1.4);
  line(left, y, right, y);

  noStroke();
  fill(66, 75, 47, 210);
  rectMode(CENTER);
  rect(right + 14, y, 18, 28, 5);
  fill(222, 173, 69, 230);
  triangle(right + 2, y - 13, right + 2, y + 13, right + 24, y);
  rectMode(CORNER);
}

function drawBackdrop() {
  noStroke();
  for (let i = 8; i > 0; i--) {
    fill(78, 102, 48, 5);
    ellipse(width * 0.5, height * 0.52, width * i / 5, height * i / 6);
  }
}

function drawGuide() {
  noStroke();
  fill(244, 239, 218, 215);
  textAlign(CENTER, CENTER);
  textSize(13);

  const message = playing
    ? "space : pause    R : restart"
    : scanProgress >= 1
      ? "click / tap : replay"
      : "click / tap : play";

  text(message, width * 0.5, height - 26);
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = flowerImg.naturalWidth || flowerImg.width;
  const imageHeight = flowerImg.naturalHeight || flowerImg.height;
  const margin = min(width, height) * 0.035;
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
  if (flowerLoaded) {
    layoutImage();
  }
}
