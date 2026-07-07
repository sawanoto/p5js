let bookImg;
let imgBox;
let imageReady = false;
let imageFailed = false;
let audioContext;
let masterGain;
let started = false;
let scannerX = 0;
let scannerSpeed = 1.35;
let touches = [];
let previousTouching = [];
let lastPlayedAt = [];
let noteBursts = [];

const IMAGE_FILE = "TheVeryHungryCaterpillar.png";
const SCAN_SAMPLES = 145;
const SCAN_WIDTH = 18;
const TOUCH_THRESHOLD = 0.18;
const NOTE_COOLDOWN_MS = 150;

const notes = [
  { name: "C", label: "red", freq: 261.63, color: [210, 44, 48], hue: 356 },
  { name: "D", label: "orange", freq: 293.66, color: [226, 112, 28], hue: 26 },
  { name: "E", label: "yellow", freq: 329.63, color: [226, 205, 20], hue: 55 },
  { name: "F", label: "green", freq: 349.23, color: [54, 157, 39], hue: 112 },
  { name: "G", label: "blue", freq: 392.00, color: [26, 137, 184], hue: 200 },
  { name: "A", label: "purple", freq: 440.00, color: [91, 58, 130], hue: 264 },
  { name: "B", label: "brown", freq: 493.88, color: [84, 46, 29], hue: 19 },
  { name: "C", label: "pink", freq: 523.25, color: [204, 47, 96], hue: 338 }
];

function preload() {
  bookImg = loadImage(
    IMAGE_FILE,
    () => {
      imageReady = true;
      imageFailed = false;
    },
    () => {
      imageFailed = true;
    }
  );
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  colorMode(RGB, 255, 255, 255, 1);
  textFont("sans-serif");
  touches = notes.map(() => ({ amount: 0, points: [] }));
  previousTouching = notes.map(() => false);
  lastPlayedAt = notes.map(() => 0);
  layoutImage();
  scannerX = width * 0.08;
}

function draw() {
  background(210, 216, 210);

  if (!imageReady) {
    drawLoading();
    return;
  }

  drawBookImage();
  updateScanner();
  touches = scanImageColors(scannerX);
  triggerTouchedNotes();
  updateBursts();
  drawScannerGlow();
  drawCaterpillar();
  drawNotes();
  drawStatus();
}

function drawLoading() {
  noStroke();
  fill(255, 255, 255, 0.85);
  rectMode(CENTER);
  rect(width * 0.5, height * 0.5, 360, 44, 8);
  rectMode(CORNER);

  fill(35, 42, 39, 0.9);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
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
    masterGain.gain.value = 0.58;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.24;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playNote(index, amount, pan) {
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const note = notes[index];
  const osc = audioContext.createOscillator();
  const second = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();

  osc.type = "triangle";
  second.type = "sine";
  osc.frequency.value = note.freq;
  second.frequency.value = note.freq * 2.01;
  filter.type = "lowpass";
  filter.frequency.value = map(amount, TOUCH_THRESHOLD, 1, 900, 2400, true);
  filter.Q.value = 1.1;
  panner.pan.value = constrain(pan, -0.75, 0.75);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(map(amount, TOUCH_THRESHOLD, 1, 0.05, 0.12, true), now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

  osc.connect(filter);
  second.connect(filter);
  filter.connect(gain);
  gain.connect(panner);
  panner.connect(masterGain);

  osc.start(now);
  second.start(now);
  osc.stop(now + 0.48);
  second.stop(now + 0.48);

  noteBursts.push({
    index,
    x: scannerX,
    y: getStrongestPoint(index).y,
    born: millis(),
    amount
  });
}

function updateScanner() {
  if (!started) {
    scannerX = lerp(scannerX, width * 0.08, 0.025);
    return;
  }

  scannerX += scannerSpeed * deltaTime / 16.67;

  const rightEdge = imgBox.x + imgBox.w + width * 0.08;
  if (scannerX > rightEdge) {
    scannerX = imgBox.x - width * 0.08;
    previousTouching = notes.map(() => false);
  }
}

function triggerTouchedNotes() {
  const now = millis();

  for (let i = 0; i < notes.length; i++) {
    const touching = touches[i].amount > TOUCH_THRESHOLD;

    if (started && touching && !previousTouching[i] && now - lastPlayedAt[i] > NOTE_COOLDOWN_MS) {
      const pan = map(scannerX, imgBox.x, imgBox.x + imgBox.w, -0.62, 0.62, true);
      playNote(i, touches[i].amount, pan);
      lastPlayedAt[i] = now;
    }

    previousTouching[i] = touching;
  }
}

function scanImageColors(x) {
  const result = notes.map(() => ({ amount: 0, points: [] }));
  const yStart = imgBox.y + imgBox.h * 0.55;
  const yEnd = min(height, imgBox.y + imgBox.h * 0.99);

  for (let s = 0; s <= SCAN_SAMPLES; s++) {
    const y = lerp(yStart, yEnd, s / SCAN_SAMPLES);
    let bestIndex = -1;
    let bestScore = 0;

    for (let dx = -SCAN_WIDTH * 0.5; dx <= SCAN_WIDTH * 0.5; dx += 3) {
      const sample = sampleImageColor(x + dx, y);

      if (!sample || !isColoredBallPixel(sample)) {
        continue;
      }

      const match = classifyColor(sample);
      if (match.score > bestScore) {
        bestScore = match.score;
        bestIndex = match.index;
      }
    }

    if (bestIndex >= 0) {
      const amount = constrain(bestScore, 0, 1);
      result[bestIndex].amount = max(result[bestIndex].amount, amount);
      if (amount > TOUCH_THRESHOLD) {
        result[bestIndex].points.push({ x, y, amount });
      }
    }
  }

  for (const touch of result) {
    if (touch.points.length > 0) {
      touch.amount = constrain(touch.amount + min(touch.points.length / 28, 0.35), 0, 1);
    }
  }

  return result;
}

function sampleImageColor(screenX, screenY) {
  const u = (screenX - imgBox.x) / imgBox.w;
  const v = (screenY - imgBox.y) / imgBox.h;

  if (u < 0 || u > 1 || v < 0 || v > 1) {
    return null;
  }

  const px = floor(u * bookImg.width);
  const py = floor(v * bookImg.height);
  const c = bookImg.get(px, py);

  return { r: c[0], g: c[1], b: c[2] };
}

function isColoredBallPixel(c) {
  const maxChannel = max(c.r, c.g, c.b);
  const minChannel = min(c.r, c.g, c.b);
  const saturation = maxChannel === 0 ? 0 : (maxChannel - minChannel) / maxChannel;
  const brightness = (c.r + c.g + c.b) / 3;

  return saturation > 0.22 && brightness > 35 && brightness < 236;
}

function classifyColor(c) {
  const sampleHue = rgbToHue(c.r, c.g, c.b);
  const maxChannel = max(c.r, c.g, c.b);
  const minChannel = min(c.r, c.g, c.b);
  const saturation = maxChannel === 0 ? 0 : (maxChannel - minChannel) / maxChannel;
  let bestIndex = 0;
  let bestDistance = 999;

  for (let i = 0; i < notes.length; i++) {
    const hueDistance = circularDistance(sampleHue, notes[i].hue, 360);
    const noteColor = notes[i].color;
    const colorDistance = dist(c.r, c.g, c.b, noteColor[0], noteColor[1], noteColor[2]) / 255;
    const distance = hueDistance / 72 + colorDistance * 0.55;

    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }

  const score = constrain(1 - bestDistance * 0.72, 0, 1) * constrain(map(saturation, 0.22, 0.75, 0.35, 1, true), 0, 1);
  return { index: bestIndex, score };
}

function rgbToHue(r, g, b) {
  const nr = r / 255;
  const ng = g / 255;
  const nb = b / 255;
  const high = max(nr, ng, nb);
  const low = min(nr, ng, nb);
  const d = high - low;
  let h = 0;

  if (d === 0) {
    return 0;
  }

  if (high === nr) {
    h = ((ng - nb) / d) % 6;
  } else if (high === ng) {
    h = (nb - nr) / d + 2;
  } else {
    h = (nr - ng) / d + 4;
  }

  return (h * 60 + 360) % 360;
}

function circularDistance(a, b, range) {
  const diff = abs(a - b) % range;
  return min(diff, range - diff);
}

function drawBookImage() {
  image(bookImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(255, 255, 255, 0.08);
  rect(imgBox.x, imgBox.y, imgBox.w, imgBox.h);
}

function drawScannerGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  strokeCap(ROUND);
  stroke(255, 255, 255, 0.58);
  strokeWeight(3);
  line(scannerX, imgBox.y + imgBox.h * 0.53, scannerX, imgBox.y + imgBox.h);

  for (let i = 0; i < touches.length; i++) {
    const note = notes[i];
    for (const point of touches[i].points) {
      fill(note.color[0], note.color[1], note.color[2], 0.13 * point.amount);
      noStroke();
      circle(point.x, point.y, 30 + point.amount * 26);
    }
  }

  drawingContext.restore();
}

function drawCaterpillar() {
  const bob = sin(frameCount * 0.12) * 3;
  const scaleAmount = constrain(min(width, height) * 0.001, 0.58, 0.9);
  const segmentSize = 34 * scaleAmount;
  const groundTopY = imgBox.y + imgBox.h * 0.57;
  const bodyY = groundTopY - segmentSize * 1.5;
  const bodyColors = [
    [59, 151, 43],
    [95, 178, 45],
    [44, 137, 55],
    [112, 183, 45],
    [50, 141, 60]
  ];

  noStroke();

  for (let i = 5; i >= 0; i--) {
    const x = scannerX - i * segmentSize * 0.72;
    const y = bodyY + sin(frameCount * 0.1 - i * 0.8) * 3 + bob;
    const c = bodyColors[i % bodyColors.length];
    fill(c[0], c[1], c[2], 0.95);
    circle(x, y, segmentSize * (i === 0 ? 1.12 : 1));
    fill(24, 94, 38, 0.18);
    circle(x - segmentSize * 0.12, y + segmentSize * 0.12, segmentSize * 0.68);
  }

  const headX = scannerX + segmentSize * 0.52;
  const headY = bodyY - segmentSize * 0.05 + bob;
  fill(198, 42, 42, 0.98);
  circle(headX, headY, segmentSize * 1.18);

  fill(246, 209, 58, 0.98);
  circle(headX - segmentSize * 0.18, headY - segmentSize * 0.12, segmentSize * 0.18);
  circle(headX + segmentSize * 0.16, headY - segmentSize * 0.13, segmentSize * 0.18);
  fill(37, 44, 38, 0.95);
  circle(headX - segmentSize * 0.18, headY - segmentSize * 0.12, segmentSize * 0.08);
  circle(headX + segmentSize * 0.16, headY - segmentSize * 0.13, segmentSize * 0.08);

  stroke(59, 72, 47, 0.9);
  strokeWeight(max(1.4, segmentSize * 0.08));
  line(headX - segmentSize * 0.18, headY - segmentSize * 0.53, headX - segmentSize * 0.34, headY - segmentSize * 0.88);
  line(headX + segmentSize * 0.16, headY - segmentSize * 0.53, headX + segmentSize * 0.32, headY - segmentSize * 0.88);
}

function updateBursts() {
  noteBursts = noteBursts.filter((burst) => millis() - burst.born < 620);
}

function drawNotes() {
  textAlign(CENTER, CENTER);

  for (const burst of noteBursts) {
    const age = millis() - burst.born;
    const t = constrain(age / 620, 0, 1);
    const note = notes[burst.index];
    const y = burst.y - t * 56;

    noStroke();
    fill(note.color[0], note.color[1], note.color[2], 0.85 * (1 - t));
    circle(burst.x, y, 22 + burst.amount * 16);
    fill(255, 255, 255, 0.95 * (1 - t));
    textSize(13);
    text(note.name, burst.x, y + 1);
  }
}

function drawStatus() {
  const active = touches
    .map((touch, index) => touch.amount > TOUCH_THRESHOLD ? notes[index].name : "")
    .filter(Boolean)
    .join(" ");

  noStroke();
  fill(255, 255, 255, 0.82);
  rectMode(CENTER);
  rect(width * 0.5, 30, started ? 180 : 300, 30, 7);
  rectMode(CORNER);

  fill(36, 45, 40, 0.92);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(started ? `playing : ${active || "-"}` : "click / tap : hungry caterpillar piano", width * 0.5, 30);
}

function getStrongestPoint(index) {
  const points = touches[index] ? touches[index].points : [];
  if (points.length === 0) {
    return { x: scannerX, y: imgBox.y + imgBox.h * 0.72 };
  }

  return points.reduce((best, point) => point.amount > best.amount ? point : best, points[0]);
}

function layoutImage() {
  if (!bookImg) {
    return;
  }

  const imageWidth = bookImg.width || 1;
  const imageHeight = bookImg.height || 1;
  const scaleAmount = min(width / imageWidth, height / imageHeight);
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
  layoutImage();
  scannerX = constrain(scannerX, imgBox.x - width * 0.08, imgBox.x + imgBox.w + width * 0.08);
}
