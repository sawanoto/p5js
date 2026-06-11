let waterSound;
let amp;
let fft;

let bubbles = [];
let ripples = [];
let started = false;
let waterEnergy = 0;
let flowEnergy = 0;
let levelSmooth = 0;
let spawnCarry = 0;

const maxBubbles = 120;

function preload() {
  waterSound = loadSound("water.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.88);
  fft = new p5.FFT(0.84, 1024);
  amp.setInput(waterSound);
  fft.setInput(waterSound);

  makeRipples();
}

function draw() {
  updateAudio();
  emitBubbles();
  updateBubbles();

  drawWaterPaper();
  drawStreamBand();
  drawRipples();
  drawBubbles();
  drawSurfaceSpecks();
  drawGuide();
}

function mousePressed() {
  userStartAudio();

  if (waterSound.isPlaying()) {
    waterSound.stop();
  }

  waterSound.play();
  started = true;
  waterEnergy = max(waterEnergy, 0.32);
  flowEnergy = max(flowEnergy, 0.36);

  for (let i = 0; i < 24; i++) {
    bubbles.push(makeBubble(random(0.0, 0.26)));
  }
}

function makeRipples() {
  ripples = [];

  for (let i = 0; i < 28; i++) {
    ripples.push({
      t: random(1),
      y: random(height * 0.33, height * 0.96),
      len: random(70, 210),
      seed: random(1000),
      weight: random(0.5, 1.2)
    });
  }
}

function makeBubble(startT) {
  let t = startT === undefined ? random(0, 0.08) : startT;
  let size = bubbleSizeAt(t) * random(0.72, 1.18);
  let pos = streamPoint(t, random(-1, 1));

  return {
    t,
    x: pos.x,
    y: pos.y,
    r: size,
    baseR: size,
    wobble: random(TWO_PI),
    seed: random(1000),
    speed: random(0.62, 1.55),
    lane: random(-1, 1),
    flatness: random(0.58, 1.42),
    spin: random(-0.018, 0.018),
    alpha: 0,
    age: 0
  };
}

function updateAudio() {
  if (!waterSound.isPlaying()) {
    levelSmooth *= 0.86;
    waterEnergy = lerp(waterEnergy, 0, 0.16);
    flowEnergy = lerp(flowEnergy, 0, 0.18);
    return;
  }

  let level = amp.getLevel();
  levelSmooth = lerp(levelSmooth, level, 0.34);

  fft.analyze();
  let low = fft.getEnergy(80, 420);
  let splash = fft.getEnergy(900, 5200);
  let hiss = fft.getEnergy(5200, 10000);
  let loudness = map(levelSmooth, 0.002, 0.068, 0, 1, true);
  let waterNoise = map(splash * 0.7 + hiss * 0.3, 16, 132, 0, 1, true);
  let body = map(low, 16, 126, 0, 1, true);
  let gate = smoothstep(0.004, 0.018, levelSmooth);

  let target = max(waterNoise, loudness * 1.08, body * 0.55) * gate;
  let flowTarget = pow(constrain(max(waterNoise, loudness), 0, 1), 0.82) * gate;

  waterEnergy = lerp(waterEnergy, target, target > waterEnergy ? 0.48 : 0.16);
  flowEnergy = lerp(flowEnergy, flowTarget, flowTarget > flowEnergy ? 0.54 : 0.18);
}

function emitBubbles() {
  let soundGate = waterSound.isPlaying() ? smoothstep(0.035, 0.24, waterEnergy) : 0;
  spawnCarry += (0.25 + flowEnergy * 4.8) * soundGate;

  while (spawnCarry >= 1 && bubbles.length < maxBubbles) {
    bubbles.push(makeBubble(random(0, 0.045)));
    spawnCarry -= 1;
  }

  if (!waterSound.isPlaying()) {
    spawnCarry = 0;
  }
}

function updateBubbles() {
  let movement = 0.0012 + flowEnergy * 0.0048;
  let visibleTarget = waterSound.isPlaying() ? easeOutCubic(waterEnergy) : 0;

  for (let i = bubbles.length - 1; i >= 0; i--) {
    let b = bubbles[i];
    let laneNoise = noise(b.seed, frameCount * 0.014) - 0.5;
    let current = movement * b.speed * (0.78 + laneNoise * 0.34);

    b.t += current;
    b.age += 1;
    b.wobble += 0.014 + flowEnergy * 0.07 + b.speed * 0.004;
    b.alpha = lerp(b.alpha, visibleTarget, visibleTarget > b.alpha ? 0.20 : 0.12);

    let lane = b.lane + sin(b.wobble * 0.7 + b.seed) * (0.18 + flowEnergy * 0.42);
    let pos = streamPoint(b.t, lane);
    let smallness = bubbleSizeAt(b.t) / max(1, bubbleSizeAt(0));

    b.x = pos.x + sin(b.wobble + b.seed) * (4 + flowEnergy * 16) * smallness;
    b.y = pos.y + cos(b.wobble * 0.84) * (2 + flowEnergy * 7);
    b.r = lerp(b.r, b.baseR * smallness, 0.16);

    if (b.t > 1.08 || b.alpha < 0.012 || b.r < 0.7) {
      bubbles.splice(i, 1);
    }
  }
}

function streamPoint(t, lane) {
  let eased = easeInOutCubic(constrain(t, 0, 1));
  let x = lerp(width + 92, -70, eased);
  let y = lerp(height + 22, height * 0.20, eased);
  y += sin(eased * PI * 2.3 + 0.45) * 62;

  let band = lerp(138, 28, eased);
  let normalX = -0.22;
  let normalY = 1.0;

  return {
    x: x + normalX * lane * band,
    y: y + normalY * lane * band
  };
}

function bubbleSizeAt(t) {
  let e = constrain(t, 0, 1);
  return lerp(56, 3.2, pow(e, 0.72));
}

function drawWaterPaper() {
  for (let y = 0; y < height; y++) {
    let amt = y / height;
    let c1 = color(247, 251, 251);
    let c2 = color(224, 237, 239);
    let c3 = color(238, 245, 244);
    let c = amt < 0.68
      ? lerpColor(c1, c2, amt / 0.68)
      : lerpColor(c2, c3, (amt - 0.68) / 0.32);
    stroke(c);
    line(0, y, width, y);
  }

  noStroke();
  fill(255, 255, 255, 42);
  rect(0, 0, width, height);
}

function drawStreamBand() {
  let glow = easeOutCubic(waterEnergy);

  push();
  drawingContext.filter = "blur(18px)";
  noFill();
  strokeWeight(46 + glow * 34);
  stroke(178, 218, 225, 20 + glow * 22);

  beginShape();
  for (let i = 0; i <= 58; i++) {
    let t = i / 58;
    let p = streamPoint(t, 0);
    vertex(p.x, p.y);
  }
  endShape();

  drawingContext.filter = "none";
  pop();

  noFill();
  strokeWeight(1);
  for (let k = -2; k <= 2; k++) {
    stroke(255, 255, 255, 15 + glow * 18);
    beginShape();
    for (let i = 0; i <= 42; i++) {
      let t = i / 42;
      let p = streamPoint(t, k * 0.45 + sin(frameCount * 0.012 + i) * 0.04);
      vertex(p.x, p.y);
    }
    endShape();
  }
}

function drawRipples() {
  let glow = easeOutCubic(waterEnergy);

  noFill();
  for (let r of ripples) {
    r.t += 0.0008 + flowEnergy * 0.004 * r.weight;
    if (r.t > 1) {
      r.t = 0;
      r.y = random(height * 0.26, height * 0.94);
    }

    let p = streamPoint(r.t, sin(r.seed) * 1.35);
    let fade = sin(r.t * PI);
    let w = r.len * lerp(1.0, 0.25, r.t);
    let h = (8 + 16 * (1 - r.t)) * r.weight;

    stroke(78, 122, 132, (12 + glow * 34) * fade);
    strokeWeight(0.65 + r.weight * 0.42);
    ellipse(p.x, p.y, w, h);
  }
}

function drawBubbles() {
  for (let b of bubbles) {
    let a = b.alpha * 210;
    let speedStretch = constrain(flowEnergy * b.speed, 0, 1);
    let rx = max(1.2, b.r * (1.18 + speedStretch * 0.58));
    let ry = max(0.8, b.r * (0.76 + b.flatness * 0.16 - speedStretch * 0.18));
    let angle = -0.15 + sin(b.wobble + b.seed) * 0.14 + b.spin * frameCount;

    push();
    translate(b.x, b.y);
    rotate(angle);

    noStroke();
    fill(61, 102, 112, a * 0.10);
    ellipse(3, 4, rx * 2.12, ry * 2.05);

    fill(255, 255, 255, a * 0.18);
    ellipse(0, 0, rx * 2.02, ry * 2.0);

    noFill();
    stroke(8, 21, 24, a * 0.78);
    strokeWeight(constrain(1.1 + b.r * 0.035, 1.1, 4.2));
    ellipse(0, 0, rx * 1.9, ry * 1.78);

    stroke(255, 255, 255, a * 0.42);
    strokeWeight(constrain(0.55 + b.r * 0.018, 0.55, 1.7));
    arc(-rx * 0.16, -ry * 0.12, rx * 1.15, ry * 0.86, PI * 1.05, PI * 1.86);

    pop();
  }
}

function drawSurfaceSpecks() {
  randomSeed(2401);
  noStroke();

  for (let i = 0; i < 360; i++) {
    let x = random(width);
    let y = random(height);
    let shimmer = noise(i * 0.7, frameCount * 0.015);
    let a = random(5, 14) + waterEnergy * 20 * shimmer;
    fill(70, 112, 122, a * 0.34);
    rect(x, y, 1, 1);
  }
}

function drawGuide() {
  if (started && frameCount > 105) {
    return;
  }

  let alpha = started ? max(0, 150 - frameCount * 2) : 150;
  fill(58, 82, 88, alpha);
  textAlign(CENTER, CENTER);
  textSize(16);
  text("click / tap", width * 0.5, height - 42);
}

function smoothstep(edge0, edge1, x) {
  let t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x) {
  return 1 - pow(1 - x, 3);
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;
}
