let song;
let amp;
let fft;

let songStarted = false;
let smoothLevel = 0;
let previousLevel = 0;
let lastStepAt = -1000;
let nextSide = -1;
let stepCount = 0;
let footsteps = [];
let dust = [];

const cooldownMs = 260;

function preload() {
  song = loadSound("footsteps.mp3");
}

function setup() {
  createCanvas(900, 700);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.82);
  fft = new p5.FFT(0.78, 1024);
  amp.setInput(song);
  fft.setInput(song);
}

function draw() {
  background(0);

  updateAudio();
  updateFootsteps();
  updateDust();

  drawDeepSpace();
  drawDust();
  drawFootsteps();
}

function updateAudio() {
  if (!song.isPlaying()) {
    smoothLevel *= 0.94;
    previousLevel *= 0.96;
    return;
  }

  let level = amp.getLevel();
  smoothLevel = lerp(smoothLevel, level, 0.35);
  fft.analyze();

  let low = fft.getEnergy(35, 240);
  let mid = fft.getEnergy(240, 900);
  let hitEnergy = map(low * 0.72 + mid * 0.28, 18, 130, 0, 1, true);
  let levelRise = smoothLevel - previousLevel;
  let transient = map(levelRise, 0.002, 0.020, 0, 1, true);
  let hit = max(hitEnergy * 0.75, transient);

  if (hit > 0.36 && millis() - lastStepAt > cooldownMs) {
    addFootstep(hit);
    lastStepAt = millis();
  }

  previousLevel = smoothLevel;
}

function addFootstep(force) {
  let side = nextSide;
  let lane = side * random(0.24, 0.32);
  let z = 0.12;

  footsteps.push({
    side: side,
    lane: lane,
    z: z,
    age: 0,
    born: millis(),
    force: constrain(force, 0.45, 1.25),
    wobbleSeed: random(1000),
    rot: side * random(0.08, 0.16),
    stepIndex: stepCount
  });

  for (let i = 0; i < 15; i++) {
    dust.push({
      lane: lane + random(-0.04, 0.04),
      z: z + random(-0.015, 0.025),
      yLift: random(0.0, 0.18),
      age: random(0.0, 0.12),
      speed: random(0.006, 0.014),
      size: random(2, 8) * force,
      alpha: random(18, 58)
    });
  }

  nextSide *= -1;
  stepCount++;
}

function updateFootsteps() {
  for (let foot of footsteps) {
    foot.z += 0.0068 + smoothLevel * 0.035;
    foot.age = (millis() - foot.born) / 1000;
  }

  footsteps = footsteps.filter((foot) => foot.z < 1.22 && foot.age < 7.5);
}

function updateDust() {
  for (let p of dust) {
    p.z += 0.0058 + smoothLevel * 0.025;
    p.yLift += p.speed;
    p.age += 0.018;
  }

  dust = dust.filter((p) => p.z < 1.15 && p.age < 1.9);
}

function drawDeepSpace() {
  noFill();

  for (let i = 0; i < 9; i++) {
    let t = i / 8;
    let y = perspectiveY(t);
    let a = map(i, 0, 8, 4, 18);

    stroke(255, a);
    strokeWeight(1);
    line(width * 0.18, y, width * 0.82, y);
  }

  let drift = (frameCount * 0.004) % 1;
  for (let i = -2; i <= 2; i++) {
    let xNear = width / 2 + i * width * 0.18;
    let xFar = width / 2 + i * width * 0.025;

    stroke(255, 8);
    line(xFar, height * 0.12, xNear, height + drift * 90);
  }
}

function drawDust() {
  noStroke();

  for (let p of dust) {
    let pos = project(p.lane, p.z);
    let scaleAmount = perspectiveScale(p.z);
    let alpha = p.alpha * (1 - p.age / 1.9);
    let y = pos.y - p.yLift * 210 * scaleAmount;

    fill(255, alpha);
    ellipse(pos.x + random(-0.8, 0.8), y, p.size * scaleAmount, p.size * scaleAmount);
  }
}

function drawFootsteps() {
  let sorted = footsteps.slice().sort((a, b) => a.z - b.z);

  for (let foot of sorted) {
    drawFootstep(foot);
  }
}

function drawFootstep(foot) {
  let pos = project(foot.lane, foot.z);
  let s = perspectiveScale(foot.z);
  let birth = constrain(foot.age / 0.5, 0, 1);
  let fade = constrain(map(foot.z, 0.88, 1.18, 1, 0), 0, 1);
  let pulse = sin(constrain(foot.age / 0.9, 0, 1) * PI);
  let glowLift = easeOutCubic(constrain(foot.age / 1.3, 0, 1));
  let alpha = 230 * birth * fade;
  let w = (76 + foot.force * 28) * s;
  let h = (34 + foot.force * 12) * s;

  push();
  translate(pos.x, pos.y);
  rotate(foot.rot);

  drawGlow(0, -h * (0.35 + glowLift * 2.2), w, h, s, pulse, alpha);

  drawingContext.shadowBlur = 24 * s;
  drawingContext.shadowColor = "rgba(255,255,255,0.85)";
  noStroke();
  fill(255, alpha);
  handMadeEllipse(0, 0, w, h, foot.wobbleSeed, 1.8 * s);

  drawingContext.shadowBlur = 0;
  fill(255, 38 * alpha / 230);
  ellipse(-w * 0.08, -h * 0.10, w * 1.22, h * 1.36);
  pop();
}

function drawGlow(x, y, w, h, s, pulse, alpha) {
  noStroke();

  for (let i = 6; i >= 1; i--) {
    let t = i / 6;
    let gw = w * lerp(1.4, 3.6, t) * (1 + pulse * 0.28);
    let gh = h * lerp(1.2, 4.8, t) * (1 + pulse * 0.42);
    let gy = y - h * t * 1.4;
    let a = alpha * 0.09 * (1 - t * 0.45) * pulse;

    fill(255, a);
    ellipse(x, gy, gw, gh);
  }

  fill(255, alpha * 0.10 * pulse);
  ellipse(x, y - h * 1.8, w * 1.5, h * 5.8 * s);
}

function handMadeEllipse(x, y, w, h, seed, jitter) {
  beginShape();
  for (let i = 0; i < 58; i++) {
    let a = map(i, 0, 58, 0, TWO_PI);
    let n = noise(seed, cos(a) * 0.8 + 5, sin(a) * 0.8 + frameCount * 0.004);
    let offset = map(n, 0, 1, -jitter, jitter);
    vertex(x + cos(a) * (w / 2 + offset), y + sin(a) * (h / 2 + offset));
  }
  endShape(CLOSE);
}

function project(lane, z) {
  let y = perspectiveY(z);
  let spread = lerp(width * 0.08, width * 0.82, pow(z, 1.25));
  let x = width / 2 + lane * spread;
  return { x, y };
}

function perspectiveY(z) {
  return lerp(height * 0.13, height * 1.02, pow(z, 1.58));
}

function perspectiveScale(z) {
  return lerp(0.18, 2.65, pow(z, 1.35));
}

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}

function mousePressed() {
  toggleSong();
}

function keyPressed() {
  if (key.toLowerCase() === "f") {
    userStartAudio();
    addFootstep(0.9);
  }
}

function toggleSong() {
  userStartAudio();
  songStarted = true;

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.play();
  }
}
