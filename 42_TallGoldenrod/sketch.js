const PLANT_FILE = "TallGoldenrod.png";
const STAGE_ASPECT = 4 / 3;
const GROW_SECONDS = 18;
const HOLD_SECONDS = 4;
const RESET_SECONDS = 2;
const GROUND_RATIO = 0.82;
const RISE_DISTANCE = 0.75;

const stemBands = [
  { left: 0.03, right: 0.22, delay: 0.00, pan: -0.65, seed: 11, contacts: [0.24, 0.29, 0.34, 0.39, 0.44, 0.49, 0.54, 0.59] },
  { left: 0.16, right: 0.36, delay: 0.07, pan: -0.38, seed: 23, contacts: [0.20, 0.25, 0.30, 0.36, 0.42, 0.48, 0.55, 0.62] },
  { left: 0.28, right: 0.48, delay: 0.14, pan: -0.12, seed: 37, contacts: [0.18, 0.23, 0.28, 0.34, 0.40, 0.46, 0.52, 0.59] },
  { left: 0.42, right: 0.61, delay: 0.21, pan: 0.16, seed: 41, contacts: [0.19, 0.24, 0.29, 0.35, 0.41, 0.47, 0.53, 0.60] },
  { left: 0.63, right: 0.89, delay: 0.30, pan: 0.58, seed: 59, contacts: [0.31, 0.36, 0.41, 0.46, 0.51, 0.56, 0.61, 0.67, 0.73] }
];

let plantImg;
let imgBox;
let stemState = [];
let dust = [];
let soundBursts = [];
let audioContext;
let masterGain;
let audioReady = false;
let playing = false;
let animationStartedAt = 0;

function preload() {
  plantImg = loadImage(PLANT_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  stemState = stemBands.map((band) => ({
    cycle: -1,
    playedContacts: Array(band.contacts.length).fill(false)
  }));
  animationStartedAt = millis();
  layoutStage();
}

function draw() {
  drawBackground();

  if (!imgBox) {
    return;
  }

  const loopLength = GROW_SECONDS + HOLD_SECONDS + RESET_SECONDS;
  const seconds = playing ? max(0, millis() - animationStartedAt) / 1000 : 0;
  const loopTime = seconds % loopLength;
  const cycle = floor(seconds / loopLength);
  const overall = loopTime < GROW_SECONDS ? loopTime / GROW_SECONDS : 1;
  const fadeOut = loopTime > GROW_SECONDS + HOLD_SECONDS
    ? 1 - (loopTime - GROW_SECONDS - HOLD_SECONDS) / RESET_SECONDS
    : 1;

  drawGrowingImage(overall, cycle, constrain(fadeOut, 0, 1));
  drawGround();
  drawDust();
  cleanSoundBursts();
}

function drawBackground() {
  background(22, 31, 25);

  if (!imgBox) {
    return;
  }

  noStroke();
  fill(30, 43, 33);
  rect(imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  for (let i = 16; i >= 0; i--) {
    const t = i / 16;
    fill(236, 213, 129, 8 * (1 - t));
    ellipse(
      imgBox.x + imgBox.w * 0.50,
      imgBox.y + imgBox.h * 0.28,
      imgBox.w * (0.15 + t * 0.72),
      imgBox.h * (0.12 + t * 0.42)
    );
  }

  stroke(96, 122, 81, 28);
  strokeWeight(max(1, imgBox.w * 0.0015));
  for (let i = 0; i < 46; i++) {
    const x = imgBox.x + imgBox.w * ((i * 0.379) % 1);
    const y = imgBox.y + imgBox.h * (0.40 + ((i * 0.067) % 0.34));
    const h = imgBox.h * (0.10 + ((i * 0.043) % 0.18));
    line(x, y + h, x + sin(i * 1.8) * imgBox.w * 0.012, y);
  }
}

function drawGrowingImage(overall, cycle, opacity) {
  const groundY = imgBox.y + imgBox.h * GROUND_RATIO;
  const imageH = imgBox.h * 0.88;
  const imageW = imageH * (plantImg.width / plantImg.height);
  const imageX = imgBox.x + (imgBox.w - imageW) * 0.5;
  const imageBottom = groundY + imageH * 0.2;
  const imageY = imageBottom - imageH;
  const sway = sin(frameCount * 0.018) * imgBox.w * 0.006;
  const riseDistance = imgBox.h * RISE_DISTANCE;

  for (let i = 0; i < stemBands.length; i++) {
    const band = stemBands[i];
    const raw = (overall - band.delay) / (0.78 - band.delay);
    const progress = constrain(raw, 0, 1);
    const eased = easeInOutCubic(progress);
    const left = imageX + imageW * band.left - imageW * 0.025;
    const right = imageX + imageW * band.right + imageW * 0.025;
    const w = right - left;
    const riseY = (1 - eased) * riseDistance;
    const state = stemState[i];

    if (state.cycle !== cycle) {
      state.cycle = cycle;
      state.playedContacts = Array(band.contacts.length).fill(false);
    }

    for (let j = 0; j < band.contacts.length; j++) {
      const contactY = imageY + imageH * band.contacts[j] + riseY;
      if (playing && !state.playedContacts[j] && contactY <= groundY) {
        state.playedContacts[j] = true;
        const contactX = leafContactX(left, right, j, band.contacts.length, band.seed);
        makeLeafBurst(contactX, groundY, band);
        playWindmillSpin(band, j);
      }
    }

    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(left, imgBox.y, w, imgBox.h);
    drawingContext.clip();

    push();
    translate(sway * sin(band.seed), riseY);
    tint(255, 245 * opacity);
    image(plantImg, imageX, imageY, imageW, imageH);
    noTint();
    pop();

    drawingContext.restore();
  }
}

function leafContactX(left, right, index, count, seed) {
  const side = index % 2 === 0 ? 0.32 : 0.68;
  const spread = sin(seed + index * 1.7) * 0.10;
  const climb = map(index, 0, max(1, count - 1), -0.06, 0.06);
  return lerp(left, right, constrain(side + spread + climb, 0.16, 0.84));
}

function makeLeafBurst(x, y, band) {
  dust.push({
    x,
    y,
    bornAt: millis(),
    size: imgBox.w * 0.052,
    seed: band.seed
  });
}

function drawDust() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = dust.length - 1; i >= 0; i--) {
    const puff = dust[i];
    const age = (millis() - puff.bornAt) / 1000;
    const life = 1 - age / 1.15;

    if (life <= 0) {
      dust.splice(i, 1);
      continue;
    }

    noFill();
    stroke(246, 222, 126, 115 * life);
    strokeWeight(1.5);
    circle(puff.x, puff.y, puff.size * (0.25 + age * 2.0));

    stroke(204, 228, 176, 95 * life);
    strokeWeight(max(1, imgBox.w * 0.002));
    for (let j = 0; j < 7; j++) {
      const a = puff.seed + j * TWO_PI / 7 + age * 6;
      const r = puff.size * (0.2 + age * 0.8);
      point(puff.x + cos(a) * r, puff.y + sin(a) * r * 0.55);
    }
  }

  drawingContext.restore();
}

function drawGround() {
  const groundY = imgBox.y + imgBox.h * GROUND_RATIO;

  noStroke();
  fill(47, 41, 30);
  rect(imgBox.x, groundY, imgBox.w, imgBox.y + imgBox.h - groundY);

  fill(30, 58, 36);
  beginShape();
  vertex(imgBox.x, groundY);
  for (let i = 0; i <= 42; i++) {
    const x = imgBox.x + imgBox.w * (i / 42);
    const y = groundY + sin(i * 1.4) * imgBox.h * 0.007 + noise(i * 0.35, frameCount * 0.01) * imgBox.h * 0.014;
    vertex(x, y);
  }
  vertex(imgBox.x + imgBox.w, imgBox.y + imgBox.h);
  vertex(imgBox.x, imgBox.y + imgBox.h);
  endShape(CLOSE);

  stroke(88, 115, 60, 135);
  strokeWeight(max(1, imgBox.w * 0.002));
  for (let i = 0; i < 84; i++) {
    const x = imgBox.x + imgBox.w * ((i * 0.618) % 1);
    const blade = imgBox.h * (0.014 + ((i * 0.041) % 0.042));
    line(x, groundY + imgBox.h * 0.025, x + sin(i) * 8, groundY - blade);
  }
}

function mousePressed() {
  startWithAudio();
}

function touchStarted() {
  startWithAudio();
  return false;
}

function keyPressed() {
  if (key === " ") {
    startWithAudio();
    return false;
  }
}

function startWithAudio() {
  ensureAudio();
  resetAnimation();

  if (audioContext.state === "running") {
    audioReady = true;
    playing = true;
    return;
  }

  audioContext.resume().then(() => {
    audioReady = true;
    playing = true;
    resetAnimation();
  });
}

function resetAnimation() {
  animationStartedAt = millis();
  dust = [];
  soundBursts = [];

  for (let i = 0; i < stemState.length; i++) {
    stemState[i].cycle = -1;
    stemState[i].playedContacts = Array(stemBands[i].contacts.length).fill(false);
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 1.35;
    masterGain.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playWindmillSpin(band, contactIndex) {
  if (!audioReady || !audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const panner = audioContext.createStereoPanner();
  const burstGain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const duration = 0.82;

  panner.pan.value = band.pan;
  filter.type = "bandpass";
  filter.frequency.value = 900 + band.seed * 6 + contactIndex * 80;
  filter.Q.value = 5;
  burstGain.gain.setValueAtTime(0.0001, now);
  burstGain.gain.exponentialRampToValueAtTime(0.52, now + 0.012);
  burstGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  for (let i = 0; i < 14; i++) {
    const tick = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const t = now + i * 0.048 + random(0.0, 0.012);

    tick.type = i % 3 === 0 ? "square" : "triangle";
    tick.frequency.setValueAtTime(520 + random(70, 380) + band.seed * 3, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.13 + random(0.04), t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.040 + random(0.025));
    tick.connect(gain);
    gain.connect(filter);
    tick.start(t);
    tick.stop(t + 0.09);
  }

  const noise = makeNoiseBuffer(0.08);
  for (let i = 0; i < 8; i++) {
    const source = audioContext.createBufferSource();
    const gain = audioContext.createGain();
    const t = now + i * 0.065 + random(0.018);

    source.buffer = noise;
    source.playbackRate.value = random(0.9, 1.65);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.050);
    source.connect(gain);
    gain.connect(filter);
    source.start(t);
    source.stop(t + 0.08);
  }

  filter.connect(burstGain);
  burstGain.connect(panner);
  panner.connect(masterGain);
  soundBursts.push({ panner, burstGain, filter, bornAt: millis(), duration: duration * 1000 + 220 });
}

function makeNoiseBuffer(seconds) {
  const length = floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    data[i] = random(-1, 1) * pow(1 - i / length, 1.6);
  }

  return buffer;
}

function cleanSoundBursts() {
  for (let i = soundBursts.length - 1; i >= 0; i--) {
    const burst = soundBursts[i];
    if (millis() - burst.bornAt > burst.duration) {
      burst.panner.disconnect();
      burst.burstGain.disconnect();
      burst.filter.disconnect();
      soundBursts.splice(i, 1);
    }
  }
}

function easeInOutCubic(t) {
  const v = constrain(t, 0, 1);
  return v < 0.5 ? 4 * v * v * v : 1 - pow(-2 * v + 2, 3) / 2;
}

function layoutStage() {
  const margin = min(width, height) * 0.012;
  const availableW = width - margin * 2;
  const availableH = height - margin * 2;
  let w = availableW;
  let h = w / STAGE_ASPECT;

  if (h > availableH) {
    h = availableH;
    w = h * STAGE_ASPECT;
  }

  imgBox = {
    x: (width - w) * 0.5,
    y: (height - h) * 0.5,
    w,
    h
  };
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutStage();
}
