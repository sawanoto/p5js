let rainbowImg;
let imgBox;
let imageLoaded = false;
let imageLoadFailed = false;
let audioContext;
let masterGain;
let started = false;
let voices = [];
let colorTouches = [];
let noteStates = [];
let lastSelectedIndex = -1;
let barAngle = 2.36;
let targetBarAngle = 2.36;

const IMAGE_FILE = "Rainbow(origin).jpg";
const BAR_LENGTH_SCALE = 1.04;
const SAMPLE_COUNT = 190;
const TOUCH_THRESHOLD = 0.54;
const SILENCE_AFTER_GAP_MS = 500;
const NOTE_DURATION_MS = 1000;
const MAX_ACTIVE_NOTES = 2;

const notes = [
  { name: "C", label: "Red", freq: 261.63, color: [255, 38, 31] },
  { name: "D", label: "Orange", freq: 293.66, color: [255, 133, 28] },
  { name: "E", label: "Yellow", freq: 329.63, color: [255, 230, 26] },
  { name: "F", label: "Green", freq: 349.23, color: [34, 190, 84] },
  { name: "G", label: "Blue", freq: 392.00, color: [24, 165, 220] },
  { name: "A", label: "Indigo", freq: 440.00, color: [146, 66, 171] },
  { name: "B", label: "Violet", freq: 493.88, color: [255, 142, 184] }
];

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  colorMode(RGB, 255, 255, 255, 1);
  textFont("sans-serif");
  resetNoteStates();
  loadRainbowImage();
}

function draw() {
  background(118, 188, 241);

  if (!imageLoaded) {
    drawLoading();
    return;
  }

  drawSkyImage();
  drawMusicalRainbow();
  updateBarAngle();
  colorTouches = detectRainbowTouches();
  updateNoteStates();
  updateVoices();
  drawRotatingBar();
  drawTouchGlow();
  drawMiniPiano();
  drawGuide();
}

function loadRainbowImage() {
  rainbowImg = new Image();
  rainbowImg.onload = () => {
    imageLoaded = true;
    imageLoadFailed = false;
    layoutImage();
  };
  rainbowImg.onerror = () => {
    imageLoadFailed = true;
  };
  rainbowImg.src = IMAGE_FILE;
}

function drawLoading() {
  noStroke();
  fill(255, 255, 255, 0.88);
  rectMode(CENTER);
  rect(width * 0.5, height * 0.5, 310, 42, 8);
  rectMode(CORNER);

  fill(36, 59, 78, 0.92);
  textAlign(CENTER, CENTER);
  textSize(14);
  text(imageLoadFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function mousePressed() {
  started = true;
  ensureAudio();
  setTargetAngleFromPointer(mouseX, mouseY);
}

function mouseDragged() {
  setTargetAngleFromPointer(mouseX, mouseY);
}

function touchStarted() {
  started = true;
  ensureAudio();
  setTargetAngleFromPointer(mouseX, mouseY);
  return false;
}

function touchMoved() {
  setTargetAngleFromPointer(mouseX, mouseY);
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

  if (keyCode === LEFT_ARROW) {
    targetBarAngle -= 0.08;
    return false;
  }

  if (keyCode === RIGHT_ARROW) {
    targetBarAngle += 0.08;
    return false;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.72;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -22;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.32;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
    buildVoices();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function buildVoices() {
  voices = [];

  for (const note of notes) {
    const osc = audioContext.createOscillator();
    const shimmer = audioContext.createOscillator();
    const shimmerGain = audioContext.createGain();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const panner = audioContext.createStereoPanner();

    osc.type = "triangle";
    shimmer.type = "sine";
    osc.frequency.value = note.freq;
    shimmer.frequency.value = 5.2 + note.freq * 0.002;
    shimmerGain.gain.value = note.freq * 0.0025;
    filter.type = "lowpass";
    filter.frequency.value = 1300;
    filter.Q.value = 1.4;
    gain.gain.value = 0.0001;
    panner.pan.value = map(notes.indexOf(note), 0, notes.length - 1, -0.58, 0.58);

    shimmer.connect(shimmerGain);
    shimmerGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(masterGain);
    osc.start();
    shimmer.start();

    voices.push({ gain: gain, filter: filter });
  }
}

function updateVoices() {
  if (!audioContext || voices.length === 0) {
    return;
  }

  const now = audioContext.currentTime;

  for (let i = 0; i < voices.length; i++) {
    const amount = isNoteSounding(i) ? noteStates[i].playAmount : 0;
    const target = amount > TOUCH_THRESHOLD ? map(amount, TOUCH_THRESHOLD, 1, 0.015, 0.105, true) : 0.0001;
    const filterTarget = map(amount, 0, 1, 800, 2300, true);

    voices[i].gain.gain.cancelScheduledValues(now);
    voices[i].gain.gain.setTargetAtTime(max(0.0001, target), now, amount > TOUCH_THRESHOLD ? 0.035 : 0.18);
    voices[i].filter.frequency.setTargetAtTime(filterTarget, now, 0.08);
  }
}

function resetNoteStates() {
  noteStates = notes.map(() => ({
    wasTouching: false,
    silenceUntil: 0,
    sounding: false,
    playUntil: 0,
    playAmount: 0
  }));
  lastSelectedIndex = -1;
}

function updateNoteStates() {
  if (noteStates.length !== notes.length) {
    resetNoteStates();
  }

  const now = millis();
  let activeCount = 0;

  for (let i = 0; i < notes.length; i++) {
    const state = noteStates[i];
    const touching = colorTouches[i] && colorTouches[i].amount > TOUCH_THRESHOLD;

    if (!touching && state.wasTouching) {
      state.silenceUntil = now + SILENCE_AFTER_GAP_MS;
    }

    state.wasTouching = touching;

    if (!started || now >= state.playUntil) {
      state.sounding = false;
      state.playAmount = 0;
    }

    if (state.sounding) {
      activeCount++;
    }
  }

  while (started && activeCount < MAX_ACTIVE_NOTES) {
    const nextIndex = findNextPlayableNote(now);

    if (nextIndex < 0) {
      break;
    }

    startNoteSlot(nextIndex, now);
    activeCount++;
  }
}

function isNoteSounding(index) {
  return noteStates[index] && noteStates[index].sounding;
}

function findNextPlayableNote(now) {
  let bestIndex = -1;
  let bestScore = -1;

  for (let step = 1; step <= notes.length; step++) {
    const i = (lastSelectedIndex + step + notes.length) % notes.length;
    const state = noteStates[i];
    const touch = colorTouches[i];

    if (!touch || touch.amount <= TOUCH_THRESHOLD || state.sounding || now < state.silenceUntil) {
      continue;
    }

    const rotationBonus = step / notes.length * 0.08;
    const score = touch.amount + rotationBonus;

    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function startNoteSlot(index, now) {
  const state = noteStates[index];
  const touch = colorTouches[index];

  state.sounding = true;
  state.playUntil = now + NOTE_DURATION_MS;
  state.playAmount = constrain(touch.amount, TOUCH_THRESHOLD, 1);
  state.silenceUntil = state.playUntil + SILENCE_AFTER_GAP_MS;
  lastSelectedIndex = index;
}

function drawSkyImage() {
  drawingContext.drawImage(rainbowImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  noStroke();
  fill(81, 174, 238, 0.08);
  rect(0, 0, width, height);
}

function drawMusicalRainbow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);
  noFill();

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const active = colorTouches[i] ? colorTouches[i].amount : 0;
    const weight = rainbowBandWeight(i) * (1.0 + active * 0.75);
    const alpha = 0.23 + active * 0.36;

    stroke(note.color[0], note.color[1], note.color[2], alpha);
    strokeWeight(weight);
    drawRainbowCurve(i);
  }

  drawingContext.restore();
}

function drawRainbowCurve(index) {
  beginShape();
  for (let t = -0.05; t <= 1.05; t += 0.018) {
    const point = rainbowPoint(t, index);
    vertex(point.x, point.y);
  }
  endShape();
}

function detectRainbowTouches() {
  const result = notes.map(() => ({ amount: 0, points: [] }));
  const bar = getBar();

  for (let s = 0; s <= SAMPLE_COUNT; s++) {
    const t = s / SAMPLE_COUNT;
    const x = lerp(bar.pivot.x, bar.tip.x, t);
    const y = lerp(bar.pivot.y, bar.tip.y, t);

    for (let i = 0; i < notes.length; i++) {
      const hit = rainbowHitAmount(x, y, i);

      if (hit > result[i].amount) {
        result[i].amount = hit;
      }

      if (hit > TOUCH_THRESHOLD) {
        result[i].points.push({ x: x, y: y, hit: hit });
      }
    }
  }

  return result;
}

function rainbowHitAmount(x, y, index) {
  let best = 0;
  const step = 0.016;
  const band = rainbowBandWeight(index) * 0.78;

  for (let t = 0; t <= 1; t += step) {
    const point = rainbowPoint(t, index);
    const distance = dist(x, y, point.x, point.y);
    const amount = 1 - distance / band;

    if (amount > best) {
      best = amount;
    }
  }

  return constrain(best, 0, 1);
}

function rainbowPoint(t, index) {
  const start = imagePoint(-0.04, 0.93);
  const end = imagePoint(1.03, 0.30);
  const lift = sin(t * PI) * imgBox.h * 0.20;
  const wave = sin(t * PI * 1.6 + 0.35) * imgBox.h * 0.018;
  const nx = lerp(start.x, end.x, t);
  const ny = lerp(start.y, end.y, t) - lift + wave;
  const normalAngle = atan2(end.y - start.y, end.x - start.x) - HALF_PI;
  const spacing = constrain(imgBox.h * 0.017, 11, 23);
  const offset = (index - (notes.length - 1) * 0.5) * spacing;

  return {
    x: nx + cos(normalAngle) * offset,
    y: ny + sin(normalAngle) * offset
  };
}

function rainbowBandWeight(index) {
  const base = constrain(imgBox.h * 0.026, 18, 36);
  const centerBoost = 1.0 + sin(index / (notes.length - 1) * PI) * 0.28;
  return base * centerBoost;
}

function updateBarAngle() {
  if (!mouseIsPressed) {
    targetBarAngle += 0.0032;
  }

  targetBarAngle = wrapAngle(targetBarAngle);
  barAngle = lerpAngle(barAngle, targetBarAngle, 0.085);
}

function setTargetAngleFromPointer(x, y) {
  const pivot = getPivot();
  targetBarAngle = atan2(y - pivot.y, x - pivot.x);
}

function getPivot() {
  return {
    x: width - min(width, height) * 0.09,
    y: height - min(width, height) * 0.10
  };
}

function getBar() {
  const pivot = getPivot();
  const leftBottomLength = dist(pivot.x, pivot.y, 0, height);
  const leftTopLength = dist(pivot.x, pivot.y, 0, 0);
  const length = max(leftBottomLength, leftTopLength) * BAR_LENGTH_SCALE;

  return {
    pivot: pivot,
    tip: {
      x: pivot.x + cos(barAngle) * length,
      y: pivot.y + sin(barAngle) * length
    }
  };
}

function drawRotatingBar() {
  const bar = getBar();
  strokeCap(ROUND);

  stroke(21, 31, 38, 0.86);
  strokeWeight(constrain(min(width, height) * 0.006, 4, 9));
  line(bar.pivot.x, bar.pivot.y, bar.tip.x, bar.tip.y);

  stroke(255, 255, 255, 0.48);
  strokeWeight(constrain(min(width, height) * 0.0018, 1.2, 2.6));
  line(bar.pivot.x - 2, bar.pivot.y - 2, bar.tip.x - 2, bar.tip.y - 2);

  noStroke();
  fill(22, 30, 35, 0.92);
  circle(bar.pivot.x, bar.pivot.y, 24);
  fill(255, 255, 255, 0.76);
  circle(bar.pivot.x, bar.pivot.y, 8);
}

function drawTouchGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = 0; i < colorTouches.length; i++) {
    const touch = colorTouches[i];
    const note = notes[i];

    for (const point of touch.points) {
      fill(note.color[0], note.color[1], note.color[2], 0.10 * point.hit);
      circle(point.x, point.y, 36 + point.hit * 42);
      fill(255, 255, 255, 0.15 * point.hit);
      circle(point.x, point.y, 8 + point.hit * 10);
    }
  }

  drawingContext.restore();
}

function drawMiniPiano() {
  const keyW = constrain(width * 0.052, 42, 70);
  const keyH = constrain(height * 0.11, 68, 96);
  const totalW = keyW * notes.length;
  const x0 = width * 0.5 - totalW * 0.5;
  const y = height - keyH - 18;

  stroke(55, 64, 70, 0.34);
  strokeWeight(1);
  textAlign(CENTER, CENTER);

  for (let i = 0; i < notes.length; i++) {
    const active = isNoteSounding(i);
    const cooling = colorTouches[i] && colorTouches[i].amount > TOUCH_THRESHOLD && !active;
    const note = notes[i];
    const x = x0 + i * keyW;

    fill(active ? color(note.color[0], note.color[1], note.color[2], 0.92) : color(252, 250, 245, cooling ? 0.64 : 0.88));
    rect(x, y, keyW, keyH, 0, 0, 8, 8);

    fill(note.color[0], note.color[1], note.color[2], active ? 1 : cooling ? 0.36 : 0.88);
    circle(x + keyW * 0.5, y + keyH * 0.64, keyW * 0.44);

    fill(active ? 255 : 48, active ? 1 : cooling ? 0.42 : 0.82);
    textSize(15);
    text(note.name, x + keyW * 0.5, y + keyH * 0.64);
    textSize(11);
    text(note.label, x + keyW * 0.5, y + keyH * 0.86);
  }
}

function drawGuide() {
  const activeNames = noteStates
    .map((state, index) => state.sounding ? notes[index].name : "")
    .filter(Boolean)
    .join(" ");
  const message = started ? `playing : ${activeNames || "-"}` : "click / tap : start rainbow piano";

  noStroke();
  fill(255, 255, 255, 0.78);
  rectMode(CENTER);
  rect(width * 0.5, 31, started ? 190 : 270, 30, 7);
  rectMode(CORNER);

  fill(31, 58, 78, 0.95);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, 31);
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  const imageWidth = rainbowImg.naturalWidth || rainbowImg.width;
  const imageHeight = rainbowImg.naturalHeight || rainbowImg.height;
  const scaleAmount = max(width / imageWidth, height / imageHeight);
  const w = imageWidth * scaleAmount;
  const h = imageHeight * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w: w,
    h: h
  };
}

function lerpAngle(a, b, amount) {
  const difference = atan2(sin(b - a), cos(b - a));
  return a + difference * amount;
}

function wrapAngle(angle) {
  return atan2(sin(angle), cos(angle));
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (imageLoaded) {
    layoutImage();
  }
}
