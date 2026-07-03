const FLOWER_FILE = "CoreopsisLanceolata.png";
const FLOW_SECONDS = 18;
const BAR_X = 0.45;
const STAGE_ASPECT = 4 / 3;

const flowerMap = [
  { x: 0.30, y: 0.54, s: 0.072, r: -0.18, d: 0.00 },
  { x: 0.35, y: 0.52, s: 0.065, r: 0.10, d: 0.13 },
  { x: 0.40, y: 0.58, s: 0.058, r: -0.04, d: 0.27 },
  { x: 0.45, y: 0.63, s: 0.070, r: 0.16, d: 0.42 },
  { x: 0.49, y: 0.61, s: 0.054, r: -0.22, d: 0.58 },
  { x: 0.53, y: 0.67, s: 0.062, r: 0.05, d: 0.72 },
  { x: 0.58, y: 0.71, s: 0.082, r: -0.12, d: 0.86 },
  { x: 0.62, y: 0.73, s: 0.076, r: 0.20, d: 1.02 },
  { x: 0.66, y: 0.77, s: 0.089, r: -0.08, d: 1.18 },
  { x: 0.70, y: 0.76, s: 0.065, r: 0.07, d: 1.33 },
  { x: 0.74, y: 0.79, s: 0.074, r: -0.16, d: 1.48 },
  { x: 0.78, y: 0.83, s: 0.063, r: 0.12, d: 1.62 },
  { x: 0.83, y: 0.76, s: 0.085, r: -0.03, d: 1.77 },
  { x: 0.88, y: 0.70, s: 0.072, r: 0.18, d: 1.91 },
  { x: 0.92, y: 0.78, s: 0.067, r: -0.14, d: 2.04 },
  { x: 0.96, y: 0.69, s: 0.076, r: 0.09, d: 2.21 },
  { x: 0.52, y: 0.48, s: 0.047, r: 0.11, d: 0.51 },
  { x: 0.24, y: 0.62, s: 0.060, r: -0.12, d: 0.18 },
  { x: 0.57, y: 0.88, s: 0.060, r: 0.16, d: 1.05 },
  { x: 0.68, y: 0.90, s: 0.057, r: -0.07, d: 1.42 }
];

let flowerImg;
let flowerSprite;
let imgBox;
let flowers = [];
let windStreaks = [];
let pulses = [];
let startedAt = 0;
let playing = false;
let lastOffset = 0;
let audioContext;
let masterGain;
let reverbDelay;
let reverbFeedback;

function preload() {
  flowerImg = loadImage(FLOWER_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  buildFlowerSprite();
  buildFlowers();
  layoutImage();
}

function draw() {
  drawBackground();

  if (!imgBox || !flowerSprite) {
    return;
  }

  const flow = currentFlow();
  updateWind(flow);
  drawFlowers(flow);
  drawPulses();
  drawWindStreaks(flow);
  drawBar();
}

function buildFlowerSprite() {
  flowerImg.loadPixels();
  flowerSprite = createImage(flowerImg.width, flowerImg.height);
  flowerSprite.loadPixels();

  for (let y = 0; y < flowerImg.height; y++) {
    for (let x = 0; x < flowerImg.width; x++) {
      const i = 4 * (y * flowerImg.width + x);
      const r = flowerImg.pixels[i];
      const g = flowerImg.pixels[i + 1];
      const b = flowerImg.pixels[i + 2];
      const warmth = r + g * 0.9 - b * 1.65;
      const saturation = max(r, g, b) - min(r, g, b);
      const isPetal = warmth > 255 && saturation > 30 && r > 125 && g > 75;
      const edge = constrain((warmth - 230) / 90, 0, 1) * constrain((saturation - 18) / 55, 0, 1);

      flowerSprite.pixels[i] = r;
      flowerSprite.pixels[i + 1] = g;
      flowerSprite.pixels[i + 2] = b;
      flowerSprite.pixels[i + 3] = isPetal ? 255 * smoothstep(edge) : 0;
    }
  }

  flowerSprite.updatePixels();
}

function buildFlowers() {
  flowers = flowerMap.map((flower, index) => ({
    ...flower,
    index,
    playedCycle: -1,
    seed: random(1000)
  }));
}

function drawBackground() {
  background(11, 19, 15);

  if (!imgBox) {
    return;
  }

  noStroke();
  fill(15, 27, 19);
  rect(imgBox.x, imgBox.y, imgBox.w, imgBox.h);

  for (let i = 12; i >= 0; i--) {
    const t = i / 12;
    fill(255, 170, 26, 9 * (1 - t));
    ellipse(
      imgBox.x + imgBox.w * 0.68,
      imgBox.y + imgBox.h * 0.78,
      imgBox.w * (0.16 + t * 0.74),
      imgBox.h * (0.10 + t * 0.46)
    );
  }

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  for (let i = 0; i < 34; i++) {
    const x = imgBox.x + imgBox.w * ((i * 0.173) % 1);
    const top = imgBox.y + imgBox.h * (0.18 + ((i * 0.071) % 0.42));
    const h = imgBox.h * (0.22 + ((i * 0.053) % 0.36));
    stroke(92, 132, 61, 22);
    strokeWeight(max(1, imgBox.w * 0.002));
    line(x, top, x + imgBox.w * 0.025, top + h);
  }
  drawingContext.restore();
}

function currentFlow() {
  if (!playing) {
    return 0;
  }

  const elapsed = ((millis() - startedAt) / 1000) % FLOW_SECONDS;
  return elapsed / FLOW_SECONDS;
}

function updateWind(flow) {
  if (playing && frameCount % 4 === 0) {
    windStreaks.push({
      x: imgBox.x + imgBox.w * random(0.64, 1.10),
      y: imgBox.y + imgBox.h * random(0.55, 0.96),
      len: imgBox.w * random(0.035, 0.12),
      bornAt: millis(),
      seed: random(1000)
    });
  }

  const cycle = floor((millis() - startedAt) / 1000 / FLOW_SECONDS);
  if (playing && flow < lastOffset) {
    for (const flower of flowers) {
      flower.playedCycle = -1;
    }
  }

  for (const flower of flowers) {
    const position = flowerPosition(flower, flow);
    const barX = imgBox.x + imgBox.w * BAR_X;

    if (
      playing &&
      flower.playedCycle !== cycle &&
      position.previousX > barX &&
      position.x <= barX
    ) {
      flower.playedCycle = cycle;
      pulses.push({ x: barX, y: position.y, bornAt: millis(), size: position.size });
      playChime(flower, position);
    }
  }

  lastOffset = flow;
}

function drawFlowers(flow) {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (const flower of flowers) {
    const p = flowerPosition(flower, flow);
    const breathe = 1 + sin(frameCount * 0.025 + flower.seed) * 0.035;
    const sway = sin(frameCount * 0.035 + flower.seed) * 0.10;

    push();
    translate(p.x, p.y);
    rotate(flower.r + sway);
    tint(255, 236);
    image(flowerSprite, 0, 0, p.size * breathe, p.size * breathe * 0.67);
    pop();
  }

  noTint();
  drawingContext.restore();
}

function drawWindStreaks(flow) {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  strokeCap(ROUND);

  for (let i = windStreaks.length - 1; i >= 0; i--) {
    const streak = windStreaks[i];
    const age = (millis() - streak.bornAt) / 1000;
    const life = 1 - age / 1.15;

    if (life <= 0) {
      windStreaks.splice(i, 1);
      continue;
    }

    const x = streak.x - imgBox.w * age * 0.25;
    const y = streak.y - imgBox.h * age * 0.20 + sin(age * 8 + streak.seed) * 5;
    stroke(225, 247, 212, 70 * life);
    strokeWeight(max(1, imgBox.w * 0.0014));
    line(x, y, x - streak.len, y - streak.len * 0.42);
  }

  drawingContext.restore();
}

function drawPulses() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";

  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    const age = (millis() - pulse.bornAt) / 1000;
    const life = 1 - age / 1.35;

    if (life <= 0) {
      pulses.splice(i, 1);
      continue;
    }

    noFill();
    stroke(167, 236, 255, 165 * life);
    strokeWeight(2.2);
    circle(pulse.x, pulse.y, pulse.size * (0.4 + age * 2.2));

    stroke(255, 230, 141, 115 * life);
    strokeWeight(1.2);
    circle(pulse.x, pulse.y, pulse.size * (0.1 + age * 3.4));
  }

  drawingContext.restore();
}

function drawBar() {
  const x = imgBox.x + imgBox.w * BAR_X;
  const top = imgBox.y - imgBox.h * 0.02;
  const bottom = imgBox.y + imgBox.h * 1.02;

  drawingContext.save();
  strokeCap(ROUND);
  stroke(178, 184, 178, 92);
  strokeWeight(constrain(imgBox.w * 0.004, 3, 6));
  line(x, top, x, bottom);
  drawingContext.restore();
}

function flowerPosition(flower, flow) {
  const base = (flow + flower.d * 0.08) % 1;
  const previous = (lastOffset + flower.d * 0.08) % 1;
  const moveX = -imgBox.w * (base * 1.28);
  const moveY = -imgBox.h * (base * 0.58);
  const previousMoveX = -imgBox.w * (previous * 1.28);
  const wave = sin(base * TWO_PI * 1.6 + flower.seed) * imgBox.h * 0.035;
  const previousWave = sin(previous * TWO_PI * 1.6 + flower.seed) * imgBox.h * 0.035;
  const originX = imgBox.x + imgBox.w * flower.x + imgBox.w * 0.22;
  const originY = imgBox.y + imgBox.h * flower.y + imgBox.h * 0.10;
  const size = imgBox.w * flower.s;

  return {
    x: originX + moveX,
    y: originY + moveY + wave,
    previousX: originX + previousMoveX,
    previousY: originY - imgBox.h * (previous * 0.58) + previousWave,
    size
  };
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

  if (playing) {
    playing = false;
    return;
  }

  startedAt = millis();
  lastOffset = 0;
  playing = true;
  windStreaks = [];
  pulses = [];

  for (const flower of flowers) {
    flower.playedCycle = -1;
  }
}

function ensureAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.82;

    reverbDelay = audioContext.createDelay(1.5);
    reverbFeedback = audioContext.createGain();
    reverbDelay.delayTime.value = 0.36;
    reverbFeedback.gain.value = 0.34;
    reverbDelay.connect(reverbFeedback);
    reverbFeedback.connect(reverbDelay);
    reverbDelay.connect(masterGain);

    masterGain.connect(audioContext.destination);
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playChime(flower, position) {
  if (!audioContext || !masterGain) {
    return;
  }

  const now = audioContext.currentTime;
  const pan = map(position.x, imgBox.x, imgBox.x + imgBox.w, -0.75, 0.75);
  const base = 900 + flower.s * 5200 + (flower.index % 5) * 72;
  const panner = audioContext.createStereoPanner();
  const output = audioContext.createGain();
  const highpass = audioContext.createBiquadFilter();

  output.gain.setValueAtTime(0.0001, now);
  output.gain.exponentialRampToValueAtTime(0.19, now + 0.01);
  output.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
  panner.pan.setValueAtTime(constrain(pan, -0.8, 0.8), now);
  highpass.type = "highpass";
  highpass.frequency.value = 650;

  const ratios = [1, 1.52, 2.04, 2.77];
  const voices = [];
  for (let i = 0; i < ratios.length; i++) {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = now + i * 0.028;
    const decay = 1.2 + i * 0.36;
    const freq = base * ratios[i] * random(0.985, 1.012);

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.085 / (i + 1), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    osc.connect(gain);
    gain.connect(highpass);
    osc.start(start);
    osc.stop(start + decay + 0.08);
    voices.push({ osc, gain });
  }

  highpass.connect(output);
  output.connect(panner);
  panner.connect(masterGain);
  output.connect(reverbDelay);

  voices[0].osc.onended = () => {
    for (const voice of voices) {
      voice.osc.disconnect();
      voice.gain.disconnect();
    }
    highpass.disconnect();
    output.disconnect();
    panner.disconnect();
  };
}

function layoutImage() {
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

function smoothstep(t) {
  const v = constrain(t, 0, 1);
  return v * v * (3 - 2 * v);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
