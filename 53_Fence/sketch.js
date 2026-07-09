const IMAGE_FILE = "Fence.png";
const BEAD_COUNT = 8;
const PUSH_RADIUS = 0.155;
const TRACK_FRICTION = 0.945;
const TRACK_SPRING = 0.0048;
const TRACK_MIN = 0.02;
const TRACK_MAX = 0.96;
const SPEED_TO_SOUND = 0.0022;

const NOTES = [
  { name: "C", label: "Do", freq: 261.63, color: [255, 38, 31] },
  { name: "D", label: "Re", freq: 293.66, color: [255, 178, 20] },
  { name: "E", label: "Mi", freq: 329.63, color: [255, 230, 0] },
  { name: "F", label: "Fa", freq: 349.23, color: [32, 185, 84] },
  { name: "G", label: "So", freq: 392.00, color: [20, 165, 220] },
  { name: "A", label: "La", freq: 440.00, color: [164, 72, 173] },
  { name: "B", label: "Si", freq: 493.88, color: [255, 150, 190] },
  { name: "C", label: "Do", freq: 523.25, color: [255, 172, 202] }
];

let fenceImg;
let imgBox;
let imageReady = false;
let imageFailed = false;
let beads = [];
let audioContext;
let masterGain;
let voices = [];
let audioReady = false;
let lastPointer = { x: 0, y: 0, active: false };

function preload() {
  fenceImg = loadImage(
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
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  resetBeads();
}

function draw() {
  background(255);

  if (!imageReady) {
    drawLoading();
    return;
  }

  updateBeads();
  drawFenceStage();
  drawRailGlow();
  drawBeads();
  drawNoteLegend();
  drawGuide();
  updateVoices();
}

function resetBeads() {
  beads = [];

  for (let i = 0; i < BEAD_COUNT; i++) {
    const rest = constrain(0.77 - i * 0.018, 0.58, 0.82);
    beads.push({
      index: i,
      note: NOTES[i],
      t: rest,
      rest,
      velocity: 0,
      spin: random(TWO_PI),
      pulse: 0,
      lastChimeAt: 0
    });
  }
}

function updateBeads() {
  const pointer = pointerInImage();

  for (const bead of beads) {
    const position = railPoint(bead.index, bead.t);
    const radius = beadRadius(bead.index);
    let push = 0;

    if (pointer.active) {
      const d = dist(pointer.x, pointer.y, position.x, position.y);
      const range = imgBox.w * PUSH_RADIUS + radius * 1.4;

      if (d < range) {
        const away = position.x < pointer.x ? -1 : 1;
        const amount = pow(1 - d / range, 1.7);
        push = away * amount * 0.018;
        bead.pulse = max(bead.pulse, amount);
      }
    }

    const wavePull = sin(frameCount * 0.018 + bead.index * 0.9) * 0.0008;
    bead.velocity += (bead.rest - bead.t) * TRACK_SPRING + push + wavePull;
    bead.velocity *= TRACK_FRICTION;
    bead.t += bead.velocity;

    if (bead.t < TRACK_MIN || bead.t > TRACK_MAX) {
      bead.t = constrain(bead.t, TRACK_MIN, TRACK_MAX);
      bead.velocity *= -0.54;
      bead.pulse = 1;
    }

    bead.spin += bead.velocity * 42;
    bead.pulse *= 0.90;
    maybeChime(bead);
  }
}

function drawFenceStage() {
  push();
  translate(imgBox.x + imgBox.w * 0.012, imgBox.y + imgBox.h * 0.018);
  tint(0, 0, 0, 28);
  image(fenceImg, 0, 0, imgBox.w, imgBox.h);
  pop();

  tint(25, 27, 31, 230);
  image(fenceImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();

  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  noStroke();
  fill(255, 255, 255, 30);
  rect(imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  drawingContext.restore();
}

function drawRailGlow() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  strokeCap(ROUND);
  noFill();

  for (const bead of beads) {
    const note = bead.note;
    const active = constrain(abs(bead.velocity) / 0.014, 0, 1);
    stroke(note.color[0], note.color[1], note.color[2], 20 + active * 45);
    strokeWeight(max(2, imgBox.w * 0.005));
    beginShape();
    for (let step = 0; step <= 36; step++) {
      const p = railPoint(bead.index, step / 36);
      vertex(p.x, p.y);
    }
    endShape();
  }

  drawingContext.restore();
}

function drawBeads() {
  for (const bead of beads) {
    const p = railPoint(bead.index, bead.t);
    const r = beadRadius(bead.index) * (1 + bead.pulse * 0.12);
    const note = bead.note;
    const shine = railWave(bead.index, bead.t);

    drawingContext.save();
    drawingContext.globalCompositeOperation = "multiply";
    noStroke();
    fill(0, 0, 0, 24);
    ellipse(p.x + r * 0.22, p.y + r * 0.42, r * 1.75, r * 0.58);
    drawingContext.restore();

    push();
    translate(p.x, p.y);
    rotate(bead.spin);
    noStroke();
    fill(note.color[0], note.color[1], note.color[2]);
    circle(0, 0, r * 2);

    fill(255, 255, 255, 88);
    ellipse(-r * 0.30, -r * 0.36, r * 0.62, r * 0.42);

    stroke(255, 255, 255, 105);
    strokeWeight(max(1.2, r * 0.09));
    noFill();
    arc(0, 0, r * 1.35, r * 1.35, -2.2 + shine * 0.20, -0.75 + shine * 0.20);
    pop();

    if (abs(bead.velocity) > SPEED_TO_SOUND) {
      drawSoundRipple(p, r, note.color, bead.velocity);
    }
  }
}

function drawSoundRipple(p, r, c, speed) {
  const amount = constrain(abs(speed) / 0.024, 0, 1);
  const wave = (frameCount * 0.045) % 1;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();
  stroke(c[0], c[1], c[2], 105 * amount * (1 - wave));
  strokeWeight(max(1.4, r * 0.08));
  ellipse(p.x, p.y, r * (2.3 + wave * 2.1), r * (1.8 + wave * 1.5));
  drawingContext.restore();
}

function drawNoteLegend() {
  const keyW = constrain(width * 0.052, 42, 64);
  const keyH = constrain(height * 0.080, 48, 70);
  const totalW = keyW * NOTES.length;
  const x0 = width * 0.5 - totalW * 0.5;
  const y = 14;

  textAlign(CENTER, CENTER);
  stroke(35, 38, 42, 34);
  strokeWeight(1);

  for (let i = 0; i < NOTES.length; i++) {
    const note = NOTES[i];
    const bead = beads[i];
    const moving = bead && abs(bead.velocity) > SPEED_TO_SOUND;
    const x = x0 + i * keyW;

    fill(note.color[0], note.color[1], note.color[2], moving ? 245 : 158);
    rect(x, y, keyW, keyH, 0, 0, 7, 7);
    fill(255, moving ? 255 : 225);
    textSize(14);
    text(note.name, x + keyW * 0.5, y + keyH * 0.46);
    textSize(9);
    text(note.label, x + keyW * 0.5, y + keyH * 0.72);
  }
}

function drawGuide() {
  const message = audioReady ? "move the mouse near beads" : "click / tap : start bead coaster";

  noStroke();
  fill(255, 255, 255, 222);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, audioReady ? 240 : 270, 28, 6);
  rectMode(CORNER);

  fill(28, 31, 35, 232);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(message, width * 0.5, height - 30);
}

function drawLoading() {
  noStroke();
  fill(245, 245, 245, 232);
  rectMode(CENTER);
  rect(width * 0.5, height * 0.5, 280, 42, 6);
  rectMode(CORNER);

  fill(28, 31, 35);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(imageFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function railPoint(index, t) {
  const yBase = map(index, 0, BEAD_COUNT - 1, 0.842, 0.205);
  const left = map(yBase, 0.20, 0.85, 0.185, 0.075);
  const right = map(yBase, 0.20, 0.85, 0.895, 0.945);
  const xNorm = lerp(left, right, t);
  const slope = map(yBase, 0.20, 0.85, 0.018, -0.026);
  const yNorm = yBase + slope * (t - 0.5) + railWave(index, t) * 0.020;

  return imagePoint(xNorm, yNorm);
}

function railWave(index, t) {
  return sin(t * TWO_PI * 2.2 + index * 0.74 + frameCount * 0.018);
}

function beadRadius(index) {
  return constrain(imgBox.w * map(index, 0, BEAD_COUNT - 1, 0.024, 0.029), 14, 25);
}

function pointerInImage() {
  if (!lastPointer.active) {
    return { x: mouseX, y: mouseY, active: false };
  }

  return {
    x: lastPointer.x,
    y: lastPointer.y,
    active: lastPointer.x >= imgBox.x &&
      lastPointer.x <= imgBox.x + imgBox.w &&
      lastPointer.y >= imgBox.y &&
      lastPointer.y <= imgBox.y + imgBox.h
  };
}

function mouseMoved() {
  lastPointer = { x: mouseX, y: mouseY, active: true };
}

function mouseDragged() {
  lastPointer = { x: mouseX, y: mouseY, active: true };
}

function mousePressed() {
  lastPointer = { x: mouseX, y: mouseY, active: true };
  ensureAudio();
}

function touchStarted() {
  const first = touches[0];
  lastPointer = { x: first ? first.x : mouseX, y: first ? first.y : mouseY, active: true };
  ensureAudio();
  return false;
}

function touchMoved() {
  const first = touches[0];
  lastPointer = { x: first ? first.x : mouseX, y: first ? first.y : mouseY, active: true };
  return false;
}

function mouseOut() {
  lastPointer.active = false;
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }

  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.62;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.28;

    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
    buildVoices();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  audioReady = true;
}

function buildVoices() {
  voices = [];

  for (let i = 0; i < NOTES.length; i++) {
    const note = NOTES[i];
    const osc = audioContext.createOscillator();
    const wobble = audioContext.createOscillator();
    const wobbleGain = audioContext.createGain();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const pan = audioContext.createStereoPanner();

    osc.type = i % 2 === 0 ? "triangle" : "sine";
    wobble.type = "sine";
    osc.frequency.value = note.freq;
    wobble.frequency.value = 4.3 + i * 0.36;
    wobbleGain.gain.value = 0;
    filter.type = "lowpass";
    filter.frequency.value = 1500;
    filter.Q.value = 1.1;
    gain.gain.value = 0.0001;
    pan.pan.value = map(i, 0, NOTES.length - 1, -0.48, 0.48);

    wobble.connect(wobbleGain);
    wobbleGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(masterGain);
    osc.start();
    wobble.start();

    voices.push({ osc, wobble, wobbleGain, gain, filter, pan });
  }
}

function updateVoices() {
  if (!audioContext || voices.length === 0) {
    return;
  }

  const now = audioContext.currentTime;

  for (let i = 0; i < beads.length; i++) {
    const bead = beads[i];
    const voice = voices[i];
    const speed = abs(bead.velocity);
    const moving = speed > SPEED_TO_SOUND;
    const amount = constrain(map(speed, SPEED_TO_SOUND, 0.030, 0, 1), 0, 1);
    const p = railPoint(i, bead.t);
    const wave = railWave(i, bead.t);
    const detune = wave * 9 + bead.velocity * 280;
    const targetGain = moving ? map(amount, 0, 1, 0.012, 0.090) : 0.0001;

    voice.osc.frequency.setTargetAtTime(NOTES[i].freq + detune, now, 0.045);
    voice.wobble.frequency.setTargetAtTime(3.8 + abs(wave) * 4.2 + amount * 3.5, now, 0.08);
    voice.wobbleGain.gain.setTargetAtTime(1.5 + amount * 7.0, now, 0.08);
    voice.filter.frequency.setTargetAtTime(980 + amount * 1900, now, 0.06);
    voice.pan.pan.setTargetAtTime(map(p.x, imgBox.x, imgBox.x + imgBox.w, -0.72, 0.72, true), now, 0.04);
    voice.gain.gain.setTargetAtTime(targetGain, now, moving ? 0.020 : 0.160);
  }
}

function maybeChime(bead) {
  if (!audioContext || abs(bead.velocity) <= 0.018) {
    return;
  }

  const nowMs = millis();
  if (nowMs - bead.lastChimeAt < 180) {
    return;
  }

  bead.lastChimeAt = nowMs;
  playClick(bead);
}

function playClick(bead) {
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const p = railPoint(bead.index, bead.t);

  osc.type = "square";
  osc.frequency.setValueAtTime(bead.note.freq * 2, now);
  osc.frequency.exponentialRampToValueAtTime(bead.note.freq * 1.25, now + 0.075);
  filter.type = "bandpass";
  filter.frequency.value = 1350 + bead.index * 120;
  filter.Q.value = 3.8;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.055, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.090);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.10);
}

function imagePoint(x, y) {
  return {
    x: imgBox.x + imgBox.w * x,
    y: imgBox.y + imgBox.h * y
  };
}

function layoutImage() {
  if (!fenceImg) {
    return;
  }

  const marginX = min(width, height) * 0.020;
  const marginTop = min(width, height) * 0.095;
  const marginBottom = min(width, height) * 0.035;
  const scaleAmount = min((width - marginX * 2) / fenceImg.width, (height - marginTop - marginBottom) / fenceImg.height);
  const w = fenceImg.width * scaleAmount;
  const h = fenceImg.height * scaleAmount;

  imgBox = {
    x: (width - w) * 0.5,
    y: marginTop + (height - marginTop - marginBottom - h) * 0.5,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
