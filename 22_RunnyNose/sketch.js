let runnyNose;
let amp;
let fft;

let bubbles = [];
let strands = [];
let started = false;
let sniffEnergy = 0;
let sniffVelocity = 0;
let levelSmooth = 0;
let suctionPulse = 0;

function preload() {
  runnyNose = loadSound("RunnyNose.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.88);
  fft = new p5.FFT(0.86, 1024);
  amp.setInput(runnyNose);
  fft.setInput(runnyNose);

  makeBubbles();
  makeStrands();
}

function draw() {
  updateAudio();
  updateBubbles();

  drawMucusField();
  drawViscousStrands();
  drawSuctionColumn();
  drawBubbles();
  drawSurfaceFilm();
  drawGuide();
}

function mousePressed() {
  userStartAudio();

  if (runnyNose.isPlaying()) {
    runnyNose.stop();
  }

  runnyNose.play();
  started = true;
  suctionPulse = 1;

  for (let b of bubbles) {
    b.wobble = random(TWO_PI);
  }
}

function makeBubbles() {
  bubbles = [];

  for (let i = 0; i < 58; i++) {
    let smallBubble = random() < 0.42;

    bubbles.push({
      x: random(width * 0.18, width * 0.82),
      y: random(height * 0.16, height * 0.94),
      r: smallBubble ? random(3.8, 8.5) : random(8, 20),
      seed: random(1000),
      speed: smallBubble ? random(0.62, 1.65) : random(0.45, 1.35),
      vx: 0,
      vy: 0,
      wobble: random(TWO_PI),
      stretch: random(0.72, 1.35),
      lane: random(-1, 1),
      goo: random(0.72, 1.35),
      stuck: random(0.55, 1.15)
    });
  }
}

function makeStrands() {
  strands = [];

  for (let i = 0; i < 18; i++) {
    strands.push({
      x: random(width * 0.15, width * 0.85),
      y: random(height),
      len: random(120, 300),
      weight: random(0.6, 1.8),
      seed: random(1000),
      alpha: random(16, 48)
    });
  }
}

function updateAudio() {
  if (!runnyNose.isPlaying()) {
    levelSmooth *= 0.90;
    sniffEnergy = lerp(sniffEnergy, 0, 0.10);
    sniffVelocity = lerp(sniffVelocity, 0, 0.22);
    suctionPulse *= 0.92;
    return;
  }

  let level = amp.getLevel();
  levelSmooth = lerp(levelSmooth, level, 0.32);

  fft.analyze();
  let lowMid = fft.getEnergy(90, 720);
  let hiss = fft.getEnergy(1300, 5200);
  let wetNoise = map(lowMid * 0.74 + hiss * 0.26, 24, 145, 0, 1, true);
  let loudness = map(levelSmooth, 0.004, 0.090, 0, 1, true);
  let target = max(wetNoise, loudness * 0.9);
  let velocityTarget = pow(constrain(max(wetNoise, loudness), 0, 1), 1.45);

  sniffEnergy = lerp(sniffEnergy, target, target > sniffEnergy ? 0.42 : 0.14);
  sniffVelocity = lerp(sniffVelocity, velocityTarget, velocityTarget > sniffVelocity ? 0.62 : 0.20);
  suctionPulse = lerp(suctionPulse, target, 0.22);
}

function updateBubbles() {
  let pull = easeOutCubic(sniffEnergy);
  let speedPull = constrain((sniffVelocity - 0.025) / 0.975, 0, 1);
  let speedCurve = pow(speedPull, 1.6);
  let slimeDrag = 0.84 + (1 - speedCurve) * 0.11;
  let now = frameCount;

  for (let b of bubbles) {
    let centerBias = (width * 0.5 - b.x) * 0.0013 * pull;
    let stickyNoise = noise(b.seed, now * 0.018);
    let stickyGate = smoothstep(0.18, 0.85, stickyNoise + speedCurve * 0.38);
    let thickResistance = 0.34 + b.stuck * 0.23;
    let upward = (speedCurve * 8.6 + sniffEnergy * 0.16) * b.speed * (0.58 + b.r * 0.028);
    let targetVy = upward * (1 - thickResistance) * (0.28 + stickyGate * 0.72);
    let targetVx = centerBias + sin(now * 0.035 + b.seed) * (pull + speedCurve) * 0.42 * b.lane;
    let follow = 0.045 + speedCurve * 0.105;

    b.vy = lerp(b.vy, targetVy, follow);
    b.vx = lerp(b.vx, targetVx, 0.035 + speedCurve * 0.075);
    b.vy *= slimeDrag;
    b.vx *= 0.90;

    b.y -= b.vy;
    b.x += b.vx;
    b.wobble += 0.018 + pull * 0.045 + speedCurve * 0.13 + b.vy * 0.012;

    if (b.y < -b.r * 2) {
      b.y = height + random(18, 110);
      b.x = random(width * 0.18, width * 0.82);
      let smallBubble = random() < 0.42;
      b.r = smallBubble ? random(3.8, 8.5) : random(8, 20);
      b.speed = smallBubble ? random(0.62, 1.65) : random(0.45, 1.35);
      b.vx = 0;
      b.vy = 0;
      b.goo = random(0.72, 1.35);
      b.stuck = random(0.55, 1.15);
    }
  }
}

function drawMucusField() {
  for (let y = 0; y < height; y++) {
    let amt = y / height;
let c1 = color(242, 244, 243);
let c2 = color(224, 228, 226);
let c3 = color(204, 210, 207);
    let c = amt < 0.58
      ? lerpColor(c1, c2, amt / 0.58)
      : lerpColor(c2, c3, (amt - 0.58) / 0.42);
    stroke(c);
    line(0, y, width, y);
  }

  noStroke();
  fill(255, 255, 255, 42);
  rect(0, 0, width, height);

  for (let i = 0; i < 90; i++) {
    let x = noise(i * 18.2, frameCount * 0.004) * width;
    let y = (i * 47 + frameCount * 0.12) % (height + 80) - 40;
    let a = 8 + noise(i, frameCount * 0.01) * 18;
    fill(145, 154, 150, a * 0.45);
    ellipse(x, y, 1.5 + noise(i) * 3.5, 1.5 + noise(i + 9) * 3.5);
  }
}

function drawViscousStrands() {
  noFill();

  for (let s of strands) {
    let pull = sniffEnergy * 34 * s.weight;
    let drift = sin(frameCount * 0.011 + s.seed) * 18;
    let x = s.x + drift + (width * 0.5 - s.x) * sniffEnergy * 0.08;
    let top = (s.y - pull + height) % (height + s.len) - s.len;

    stroke(255, 255, 255, s.alpha + sniffEnergy * 42);
    strokeWeight(s.weight);
    beginShape();
    for (let j = 0; j < 9; j++) {
      let yy = top + j * (s.len / 8);
      let wave = sin(j * 0.95 + frameCount * 0.018 + s.seed) * (9 + sniffEnergy * 20);
      vertex(x + wave, yy);
    }
    endShape();
  }

  noStroke();
}

function drawSuctionColumn() {
  let pulse = easeOutCubic(suctionPulse);
  if (pulse < 0.01) {
    return;
  }

  blendMode(SCREEN);
  noStroke();
  for (let i = 0; i < 9; i++) {
    let w = 150 + i * 42 + pulse * 35;
    let a = (24 - i * 2) * pulse;
    fill(255, 255, 255, a);
    ellipse(width * 0.5, height * 0.5 - pulse * 20, w, height * 1.18);
  }
  blendMode(BLEND);
}

function drawBubbles() {
  let pull = easeOutCubic(sniffEnergy);

  for (let b of bubbles) {
    let wobbleX = sin(b.wobble + b.seed) * pull * 3.5;
    let wobbleY = cos(b.wobble * 0.72) * pull * 1.7;
    let dragStretch = constrain(b.vy / 4.5, 0, 1);
    let rx = b.r * (1 - pull * 0.08 - dragStretch * 0.10);
    let ry = b.r * (1 + pull * 0.32 * b.stretch + dragStretch * 0.58 * b.goo);

    push();
    translate(b.x + wobbleX, b.y + wobbleY);
    rotate(sin(b.wobble) * pull * 0.08 + b.vx * 0.012);

    noStroke();
    fill(118, 128, 124, 28);
    ellipse(2, 5, rx * 2.25, ry * 2.15);

    fill(255, 255, 255, 82);
    ellipse(0, 0, rx * 2.0, ry * 2.0);

    stroke(245, 248, 247, 172);
    strokeWeight(1.5);
    noFill();
    ellipse(0, 0, rx * 1.85, ry * 1.85);

    noStroke();
    fill(255, 255, 255, 190);
    ellipse(-rx * 0.32, -ry * 0.38, max(2.5, rx * 0.38), max(2.5, ry * 0.24));

    pop();

    if (pull > 0.16 || b.vy > 0.18) {
      drawBubbleTrail(b, pull);
    }
  }
}

function drawBubbleTrail(b, pull) {
  noStroke();

  let trailPower = max(pull, constrain(b.vy / 5.2, 0, 1));
  let trailLen = 0.78 + b.vy * 0.24;

  for (let i = 1; i <= 5; i++) {
    let fade = (1 - i / 6) * trailPower;
    fill(255, 255, 255, 34 * fade);
    ellipse(
      b.x + sin(frameCount * 0.04 + b.seed + i) * (2.4 + b.goo),
      b.y + i * b.r * trailLen,
      b.r * (0.68 - i * 0.07),
      b.r * (0.38 - i * 0.025)
    );
  }
}

function drawSurfaceFilm() {
  blendMode(SCREEN);
  noStroke();
  fill(255, 255, 255, 20 + sniffEnergy * 10);
  rect(0, 0, width, height);
  blendMode(BLEND);
}

function drawGuide() {
  if (started && frameCount > 100) {
    return;
  }

  let alpha = started ? max(0, 150 - frameCount * 2) : 150;
  fill(86, 92, 90, alpha);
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
