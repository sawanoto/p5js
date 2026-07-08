const IMAGE_FILE = "Mahonia.png";
const SANDSTEP_FILE = "sandstep.mp3";
const CENTER = { x: 0.505, y: 0.475 };
const POT = { x: 0.510, y: 0.690, w: 0.245, h: 0.350 };
const TAILS = [
  { pivot: { x: 0.485, y: 0.445 }, tip: { x: 0.170, y: 0.198 }, width: 0.108, curl: 1.62, delay: 0.00, hue: [218, 238, 104] },
  { pivot: { x: 0.485, y: 0.475 }, tip: { x: 0.075, y: 0.330 }, width: 0.105, curl: 1.42, delay: 0.04, hue: [229, 125, 94] },
  { pivot: { x: 0.445, y: 0.507 }, tip: { x: 0.035, y: 0.535 }, width: 0.116, curl: 1.50, delay: 0.08, hue: [231, 134, 92] },
  { pivot: { x: 0.418, y: 0.572 }, tip: { x: 0.136, y: 0.778 }, width: 0.126, curl: 1.56, delay: 0.12, hue: [186, 226, 83] },
  { pivot: { x: 0.532, y: 0.435 }, tip: { x: 0.642, y: 0.215 }, width: 0.102, curl: -1.42, delay: 0.06, hue: [186, 225, 75] },
  { pivot: { x: 0.555, y: 0.473 }, tip: { x: 0.790, y: 0.302 }, width: 0.108, curl: -1.36, delay: 0.10, hue: [230, 128, 95] },
  { pivot: { x: 0.575, y: 0.512 }, tip: { x: 0.926, y: 0.470 }, width: 0.116, curl: -1.26, delay: 0.14, hue: [232, 130, 91] },
  { pivot: { x: 0.555, y: 0.542 }, tip: { x: 0.518, y: 0.815 }, width: 0.102, curl: -1.32, delay: 0.18, hue: [224, 128, 86] }
];

let mahoniaImg;
let sandstepSound;
let imgBox;
let imageReady = false;
let imageFailed = false;
let soundReady = false;
let audioContext;
let masterGain;
let tails = [];
let ripples = [];
let dust = [];
let lastAutoBreathe = 0;

function preload() {
  mahoniaImg = loadImage(
    IMAGE_FILE,
    () => {
      imageReady = true;
      imageFailed = false;
    },
    () => {
      imageFailed = true;
    }
  );

  sandstepSound = loadSound(
    SANDSTEP_FILE,
    () => {
      soundReady = true;
      sandstepSound.playMode("restart");
      sandstepSound.setVolume(0.62);
    },
    () => {
      soundReady = false;
    }
  );
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  textFont("sans-serif");
  layoutImage();
  tails = TAILS.map((tail, index) => ({
    ...tail,
    amount: 1,
    target: 1,
    velocity: 0,
    pulse: 0,
    index
  }));

  if (sandstepSound && soundReady) {
    sandstepSound.playMode("restart");
    sandstepSound.setVolume(0.62);
  }
}

function draw() {
  drawBackground();

  if (!imageReady) {
    drawLoading();
    return;
  }

  updateTails();
  drawPlantShadow();
  drawFoldedPlantBase();
  drawTails();
  drawPotAndCenter();
  drawRipples();
  drawDust();
  drawGuide();
}

function updateTails() {
  for (const tail of tails) {
    const stiffness = 0.070;
    const damping = 0.785;
    tail.velocity += (tail.target - tail.amount) * stiffness;
    tail.velocity *= damping;
    tail.amount = constrain(tail.amount + tail.velocity, 0, 1.08);
    tail.pulse *= 0.90;
  }

  if (millis() - lastAutoBreathe > 2600 && tails.every((tail) => tail.target < 0.5)) {
    lastAutoBreathe = millis();
    tails[floor(random(tails.length))].pulse = 0.24;
  }
}

function drawBackground() {
  background(19, 31, 25);

  noStroke();
  for (let i = 22; i >= 0; i--) {
    const t = i / 22;
    fill(151, 177, 72, 8 * (1 - t));
    ellipse(width * 0.48, height * 0.42, width * (0.16 + t * 0.86), height * (0.13 + t * 0.65));
  }

  fill(7, 14, 12, 96);
  rect(0, height * 0.76, width, height * 0.24);

  stroke(112, 137, 73, 26);
  strokeWeight(max(1, min(width, height) * 0.0012));
  for (let i = 0; i < 68; i++) {
    const x = width * ((i * 0.381966) % 1);
    const y = height * (0.80 + ((i * 0.127) % 0.18));
    line(x, y, x + sin(i * 1.7) * 12, y - height * (0.026 + noise(i) * 0.048));
  }
}

function drawPlantShadow() {
  push();
  translate(imgBox.x + imgBox.w * 0.012, imgBox.y + imgBox.h * 0.035);
  tint(0, 22, 13, 76);
  image(mahoniaImg, 0, 0, imgBox.w, imgBox.h);
  noTint();
  pop();
}

function drawFoldedPlantBase() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  tint(98, 119, 68, 86);
  image(mahoniaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  drawingContext.restore();

  drawingContext.save();
  beginPotClip();
  tint(225, 214, 182, 220);
  image(mahoniaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  drawingContext.restore();
}

function drawTails() {
  for (const tail of tails) {
    drawTail(tail);
  }
}

function drawTail(tail) {
  const pivot = imagePoint(tail.pivot);
  const tip = imagePoint(tail.tip);
  const dx = tip.x - pivot.x;
  const dy = tip.y - pivot.y;
  const tailAngle = atan2(dy, dx);
  const foldedAngle = angleTowardCenter(tail.pivot, tail.tip) + tail.curl * 0.62;
  const open = easeOutBack(constrain(tail.amount, 0, 1));
  const breathe = sin(frameCount * 0.034 + tail.index * 1.7) * 0.018;
  const pulse = tail.pulse * sin(frameCount * 0.34 + tail.index);
  const angle = lerpAngle(foldedAngle, tailAngle, open) + breathe * open + pulse;
  const stretch = lerp(0.30, 1.0, easeInOutCubic(open));
  const sideSqueeze = lerp(1.18, 1.0, open);
  const snapBulge = sin(constrain(tail.amount, 0, 1) * PI) * 0.035;

  push();
  translate(pivot.x, pivot.y);
  rotate(angle - tailAngle);
  scale(stretch + snapBulge, sideSqueeze);
  translate(-pivot.x, -pivot.y);

  drawingContext.save();
  beginTailClip(tail);
  tint(255, lerp(210, 255, open));
  image(mahoniaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  drawingContext.restore();
  pop();

  drawTailGlow(tail, pivot, tip, angle, tailAngle, open);
}

function drawTailGlow(tail, pivot, tip, angle, tailAngle, open) {
  if (open < 0.12) {
    return;
  }

  const len = dist(pivot.x, pivot.y, tip.x, tip.y);
  const bright = sin(open * PI) * 58 + tail.pulse * 85;

  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  push();
  translate(pivot.x, pivot.y);
  rotate(angle);
  noFill();
  stroke(tail.hue[0], tail.hue[1], tail.hue[2], bright);
  strokeWeight(max(1.2, imgBox.w * 0.004));
  arc(len * 0.50, 0, len * 0.92, imgBox.h * tail.width * 0.80, -0.10, 0.20);
  pop();
  drawingContext.restore();
}

function drawPotAndCenter() {
  drawingContext.save();
  beginPotClip();
  tint(244, 229, 189, 245);
  image(mahoniaImg, imgBox.x, imgBox.y, imgBox.w, imgBox.h);
  noTint();
  drawingContext.restore();

  const center = imagePoint(CENTER);
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();
  for (let i = 8; i >= 0; i--) {
    const t = i / 8;
    fill(202, 238, 112, 8 * (1 - t));
    ellipse(center.x, center.y, imgBox.w * (0.030 + t * 0.18), imgBox.h * (0.024 + t * 0.13));
  }
  drawingContext.restore();
}

function beginTailClip(tail) {
  const pivot = imagePoint(tail.pivot);
  const tip = imagePoint(tail.tip);
  const dx = tip.x - pivot.x;
  const dy = tip.y - pivot.y;
  const len = max(1, sqrt(dx * dx + dy * dy));
  const nx = -dy / len;
  const ny = dx / len;
  const px = dx / len;
  const py = dy / len;
  const maxWidth = imgBox.h * tail.width;

  drawingContext.beginPath();
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const widthScale = sin(t * PI) * 0.55 + 0.45;
    const wobble = sin(t * PI * 5 + tail.index) * maxWidth * 0.075;
    const x = pivot.x + dx * t + nx * maxWidth * widthScale + px * wobble;
    const y = pivot.y + dy * t + ny * maxWidth * widthScale + py * wobble;
    if (i === 0) {
      drawingContext.moveTo(x, y);
    } else {
      drawingContext.lineTo(x, y);
    }
  }

  for (let i = 32; i >= 0; i--) {
    const t = i / 32;
    const widthScale = sin(t * PI) * 0.55 + 0.45;
    const wobble = sin(t * PI * 5 + tail.index + PI) * maxWidth * 0.075;
    const x = pivot.x + dx * t - nx * maxWidth * widthScale + px * wobble;
    const y = pivot.y + dy * t - ny * maxWidth * widthScale + py * wobble;
    drawingContext.lineTo(x, y);
  }

  drawingContext.closePath();
  drawingContext.clip();
}

function beginPotClip() {
  const p = imagePoint({ x: POT.x, y: POT.y });
  const w = imgBox.w * POT.w;
  const h = imgBox.h * POT.h;

  drawingContext.beginPath();
  drawingContext.ellipse(p.x, p.y, w, h, 0, 0, TWO_PI);
  drawingContext.clip();
}

function pressAt(x, y) {
  ensureAudio();
  const closest = nearestTail(x, y);

  if (closest.distance < min(width, height) * 0.28) {
    const willOpen = closest.tail.target <= 0.5;
    closest.tail.target = willOpen ? 1 : 0;
    closest.tail.velocity += willOpen ? 0.12 : -0.10;
    closest.tail.pulse = 0.52;
    makeRipple(x, y, closest.tail);
    playTailSound(willOpen, closest.tail.index, closest.distance, x);
    return;
  }

  const shouldOpen = tails.some((tail) => tail.target < 0.5);
  for (let i = 0; i < tails.length; i++) {
    const tail = tails[i];
    tail.target = shouldOpen ? 1 : 0;
    tail.velocity += (shouldOpen ? 0.055 : -0.050) * (1 + i * 0.04);
    tail.pulse = shouldOpen ? 0.34 : 0.18;
  }
  makeRipple(x, y, null);
  playTailSound(shouldOpen, 0, 0, x);
}

function nearestTail(x, y) {
  let best = { tail: tails[0], distance: Infinity };

  for (const tail of tails) {
    const pivot = imagePoint(tail.pivot);
    const tip = imagePoint(tail.tip);
    const distance = distanceToSegment(x, y, pivot.x, pivot.y, tip.x, tip.y);
    if (distance < best.distance) {
      best = { tail, distance };
    }
  }

  return best;
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : constrain(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  const x = ax + dx * t;
  const y = ay + dy * t;
  return dist(px, py, x, y);
}

function makeRipple(x, y, tail) {
  ripples.push({
    x,
    y,
    born: millis(),
    color: tail ? tail.hue : [222, 229, 145],
    size: tail ? imgBox.w * 0.12 : imgBox.w * 0.18
  });

  for (let i = 0; i < 12; i++) {
    dust.push({
      x,
      y,
      vx: random(-0.9, 0.9),
      vy: random(-1.0, 0.35),
      born: millis(),
      life: random(460, 860),
      size: random(1.3, 3.6),
      color: tail ? tail.hue : [222, 229, 145]
    });
  }
}

function drawRipples() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noFill();

  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i];
    const age = (millis() - ripple.born) / 680;
    if (age >= 1) {
      ripples.splice(i, 1);
      continue;
    }

    stroke(ripple.color[0], ripple.color[1], ripple.color[2], 95 * (1 - age));
    strokeWeight(max(1.2, min(width, height) * 0.002));
    circle(ripple.x, ripple.y, ripple.size * (0.25 + age * 1.5));
  }

  drawingContext.restore();
}

function drawDust() {
  drawingContext.save();
  drawingContext.globalCompositeOperation = "screen";
  noStroke();

  for (let i = dust.length - 1; i >= 0; i--) {
    const mote = dust[i];
    const age = millis() - mote.born;
    const life = 1 - age / mote.life;
    if (life <= 0) {
      dust.splice(i, 1);
      continue;
    }
    fill(mote.color[0], mote.color[1], mote.color[2], 88 * life);
    circle(mote.x + mote.vx * age * 0.05, mote.y + mote.vy * age * 0.05, mote.size * (0.7 + life));
  }

  drawingContext.restore();
}

function drawLoading() {
  noStroke();
  fill(238, 241, 218, 228);
  rectMode(CENTER);
  rect(width * 0.5, height * 0.5, 310, 42, 6);
  rectMode(CORNER);

  fill(18, 31, 25);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(imageFailed ? `${IMAGE_FILE} could not be loaded` : `Loading ${IMAGE_FILE}...`, width * 0.5, height * 0.5);
}

function drawGuide() {
  noStroke();
  fill(237, 241, 214, 225);
  rectMode(CENTER);
  rect(width * 0.5, height - 30, 292, 28, 6);
  rectMode(CORNER);

  fill(19, 31, 25, 238);
  textAlign(CENTER, CENTER);
  textSize(13);
  text("click / tap : curl and stretch leaves", width * 0.5, height - 30);
}

function mousePressed() {
  pressAt(mouseX, mouseY);
}

function touchStarted() {
  const first = touches[0];
  pressAt(first ? first.x : mouseX, first ? first.y : mouseY);
  return false;
}

function keyPressed() {
  if (key === " ") {
    ensureAudio();
    const shouldOpen = tails.some((tail) => tail.target < 0.5);
    for (const tail of tails) {
      tail.target = shouldOpen ? 1 : 0;
      tail.pulse = 0.38;
    }
    playTailSound(shouldOpen, 0, 0, width * 0.5);
    return false;
  }
}

function ensureAudio() {
  if (typeof userStartAudio === "function") {
    userStartAudio();
  }

  if (audioContext) {
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioContext = new AudioContextClass();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.35;
  masterGain.connect(audioContext.destination);
}

function playTailSound(opening, index, distance, x) {
  if (opening) {
    playSnap(true, index, distance, x);
    return;
  }

  playSandstep(index, x);
}

function playSandstep(index, x) {
  if (!sandstepSound || !soundReady) {
    playSnap(false, index, 0, x);
    return;
  }

  sandstepSound.rate(random(0.92, 1.10));
  sandstepSound.pan(constrain(map(x, 0, width, -0.62, 0.62), -0.62, 0.62));
  sandstepSound.setVolume(random(0.50, 0.72));
  sandstepSound.play();
}

function playSnap(opening, index, distance, x) {
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const noise = audioContext.createBufferSource();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const pan = audioContext.createStereoPanner();
  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.12, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < data.length; i++) {
    data[i] = random(-1, 1) * pow(1 - i / data.length, 2.2);
  }

  osc.type = "triangle";
  osc.frequency.setValueAtTime(opening ? 170 + index * 18 : 120 + index * 10, now);
  osc.frequency.exponentialRampToValueAtTime(opening ? 410 + index * 22 : 85, now + 0.08);

  filter.type = "bandpass";
  filter.frequency.value = opening ? 1450 : 820;
  filter.Q.value = 1.4;
  pan.pan.value = constrain(map(x, 0, width, -0.65, 0.65), -0.65, 0.65);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(map(constrain(distance, 0, min(width, height) * 0.28), 0, min(width, height) * 0.28, 0.17, 0.08), now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  noise.buffer = buffer;
  noise.connect(filter);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(pan);
  pan.connect(masterGain);

  noise.start(now);
  osc.start(now);
  noise.stop(now + 0.12);
  osc.stop(now + 0.16);
}

function imagePoint(point) {
  return {
    x: imgBox.x + imgBox.w * point.x,
    y: imgBox.y + imgBox.h * point.y
  };
}

function angleTowardCenter(pivot, tip) {
  const pivotPoint = imagePoint(pivot);
  const centerPoint = imagePoint(CENTER);
  return atan2(centerPoint.y - pivotPoint.y, centerPoint.x - pivotPoint.x);
}

function lerpAngle(a, b, t) {
  let diff = (b - a + PI) % TWO_PI - PI;
  if (diff < -PI) {
    diff += TWO_PI;
  }
  return a + diff * t;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * pow(t - 1, 3) + c1 * pow(t - 1, 2);
}

function layoutImage() {
  if (!mahoniaImg) {
    return;
  }

  const margin = min(width, height) * 0.015;
  const scaleAmount = min((width - margin * 2) / mahoniaImg.width, (height - margin * 2) / mahoniaImg.height) * 0.98;
  const w = mahoniaImg.width * scaleAmount;
  const h = mahoniaImg.height * scaleAmount;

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
}
