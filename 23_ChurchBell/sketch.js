let bellSound;
let bellImg;
let amp;
let fft;

let started = false;
let bellPresence = 0;
let bellGlow = 0;
let swing = 0;
let swingVelocity = 0;

let confetti = [];
let dust = [];
let ringWaves = [];
let sketchSeed = 23;

function preload() {
  bellSound = loadSound("ChurchBell.mp3");
  bellImg = loadImage("ChurchBell.png");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.88);
  fft = new p5.FFT(0.86, 1024);
  amp.setInput(bellSound);
  fft.setInput(bellSound);

  makeConfetti();
  makeDust();
  makeRingWaves();
}

function draw() {
  updateAudio();

  drawPaper();
  drawWhiteConfetti();
  drawGoldenBell();
  drawForegroundMist();
  drawPaperGrain();
  drawGuide();
}

function mousePressed() {
  userStartAudio();

  if (bellSound.isPlaying()) {
    bellSound.stop();
  }

  bellSound.play();
  started = true;
  bellPresence = max(bellPresence, 0.28);
  bellGlow = max(bellGlow, 0.65);
  swingVelocity += random([-1, 1]) * 0.12;

  for (let wave of ringWaves) {
    wave.birth = millis() + wave.delay;
  }
}

function makeConfetti() {
  confetti = [];

  for (let i = 0; i < 4000; i++) {
    confetti.push({
      x: random(-40, width + 40),
      y: random(-height, height),
      w: random(20, 60),
      h: random(10, 40),
      speed: random(0.45, 1.75),
      drift: random(0.25, 1.35),
      spin: random(0.012, 0.045),
      angle: random(TWO_PI),
      seed: random(1000),
      alpha: random(90, 190)
    });
  }
}

function makeDust() {
  dust = [];

  for (let i = 0; i < 170; i++) {
    dust.push({
      x: random(width),
      y: random(height),
      r: random(0.6, 2.2),
      seed: random(1000),
      gold: random() < 0.38
    });
  }
}

function makeRingWaves() {
  ringWaves = [];

  for (let i = 0; i < 7; i++) {
    ringWaves.push({
      delay: i * 145,
      birth: -9999,
      maxR: 120 + i * 52,
      tilt: random(0.34, 0.48)
    });
  }
}

function updateAudio() {
  let targetPresence = 0;
  let targetGlow = 0;

  if (bellSound.isPlaying()) {
    let level = amp.getLevel();
    fft.analyze();

    let bronze = fft.getEnergy(90, 520);
    let shimmer = fft.getEnergy(900, 3600);
    let lowBell = map(bronze, 18, 138, 0, 1, true);
    let highBell = map(shimmer, 12, 112, 0, 1, true);
    let loudness = map(level, 0.002, 0.065, 0, 1, true);
    let soundGate = smoothstep(0.006, 0.020, level);
    let signal = max(loudness * 1.35, lowBell * 0.72, highBell * 0.52);

    targetPresence = pow(constrain(signal, 0, 1), 0.72) * soundGate;
    targetGlow = pow(max(loudness * 1.5, highBell * 0.74), 0.82) * soundGate;
  }

  bellPresence = lerp(bellPresence, targetPresence, targetPresence > bellPresence ? 0.42 : 0.16);
  bellGlow = lerp(bellGlow, targetGlow, targetGlow > bellGlow ? 0.48 : 0.18);

  let strike = easeOutCubic(constrain(bellPresence, 0, 1));
  swingVelocity += sin(frameCount * 0.033) * 0.0018 + strike * 0.0045;
  swingVelocity *= 0.965;
  swing += swingVelocity;
  swing *= 0.985;
}

function drawPaper() {
  for (let y = 0; y < height; y++) {
    let amt = y / height;
    let c1 = color(247, 246, 239);
    let c2 = color(229, 231, 226);
    let c3 = color(252, 249, 240);
    let c = amt < 0.64
      ? lerpColor(c1, c2, amt / 0.64)
      : lerpColor(c2, c3, (amt - 0.64) / 0.36);
    stroke(c);
    line(0, y, width, y);
  }
}

function drawWhiteConfetti() {
  noStroke();
  rectMode(CENTER);

  for (let piece of confetti) {
    let fall = frameCount * piece.speed;
    let y = (piece.y + fall) % (height + 90) - 45;
    let x = piece.x
      + sin(frameCount * 0.018 + piece.seed) * 28 * piece.drift
      + noise(piece.seed, frameCount * 0.006) * 24 - 12;
    let flutter = sin(frameCount * piece.spin + piece.seed);
    let scaleY = map(abs(flutter), 0, 1, 0.28, 1.0);
    let a = piece.alpha * (0.72 + bellGlow * 0.28);

    push();
    translate(x, y);
    rotate(piece.angle + frameCount * piece.spin + flutter * 0.7);
    fill(255, 255, 255, a);
    rect(0, 0, piece.w, piece.h * scaleY, 0.8);

    fill(255, 255, 255, a * 0.32);
    rect(0, 0, piece.w + 2.2, piece.h * scaleY + 1.5, 1.2);
    pop();
  }

  rectMode(CORNER);
}

function drawGoldenBell() {
  let visible = easeOutCubic(constrain(map(bellPresence, 0.05, 0.82, 0, 1), 0, 1));
  let vanish = 1 - visible;
  let glow = easeOutCubic(constrain(bellGlow, 0, 1));
  let cx = width * 0.5;
  let cy = height * 0.48 - visible * 16 + vanish * 30;
  let angle = sin(swing) * (0.09 + visible * 0.045);

  if (visible < 0.006) {
    return;
  }

  push();
  translate(cx, cy);
  rotate(angle);

  drawBellGlow(visible, glow);
  drawBellPhoto(visible, glow);
  drawBellGaussianVeil(visible, glow);

  pop();
}

function drawBellGlow(visible, glow) {
  blendMode(SCREEN);
  noStroke();

  for (let i = 0; i < 8; i++) {
    let p = 1 - i / 8;
    fill(229, 177, 72, 12 * visible * p + glow * 14 * p);
    ellipse(0, 18, 430 + i * 38 + glow * 80, 310 + i * 34 + glow * 46);
  }

  blendMode(BLEND);
}

function drawBellPhoto(visible, glow) {
  let breathe = 1 + glow * 0.018;
  let imgW = 548 * breathe;
  let imgH = 548 * breathe;

  imageMode(CENTER);

  push();
  drawingContext.filter = "saturate(0.88) sepia(0.18) contrast(1.06)";
  tint(255, 178 * visible);
  image(bellImg, 8, 8, imgW, imgH, 70, 48, 1120, 1080);
  noTint();
  drawingContext.filter = "none";
  pop();

  blendMode(SCREEN);
  noStroke();
  fill(255, 205, 77, (18 + glow * 34) * visible);
  ellipse(0, 72, 500, 152);
  blendMode(BLEND);

  noStroke();
  fill(247, 244, 231, 20 + 16 * (1 - visible));
  ellipse(0, 15, 650, 590);
}

function drawBellGaussianVeil(visible, glow) {
  let veil = visible * (0.55 + glow * 0.35);

  push();
  noStroke();
  drawingContext.filter = "blur(18px)";

  for (let i = 0; i < 14; i++) {
    let t = i / 13;
    let edgePower = pow(t, 2.4);
    let w = lerp(210, 650, t);
    let h = lerp(150, 520, t);
    let alpha = lerp(0, 30, edgePower) * veil;

    fill(250, 248, 238, alpha);
    ellipse(0, 35, w, h);
  }

  drawingContext.filter = "blur(28px)";
  fill(255, 255, 250, 30 * (1 - visible) + 16 * veil);
  ellipse(0, 18, 720, 610);

  drawingContext.filter = "none";
  pop();

  push();
  blendMode(SCREEN);
  noStroke();
  drawingContext.filter = "blur(12px)";

  for (let i = 0; i < 9; i++) {
    let t = i / 8;
    let alpha = pow(t, 2.1) * 20 * veil;
    fill(255, 238, 177, alpha);
    ellipse(0, 58, 290 + t * 370, 105 + t * 335);
  }

  drawingContext.filter = "none";
  blendMode(BLEND);
  pop();
}

function drawPhotoPencilLines(visible, glow) {
  randomSeed(sketchSeed + 220);
  noFill();

  for (let pass = 0; pass < 5; pass++) {
    let j = 1.0 + pass * 0.55;
    stroke(24, 22, 19, (22 + pass * 14) * visible);
    strokeWeight(0.7 + pass * 0.14);

    jitteredArc(0, 128, 532, 126, 0.02 * PI, 0.98 * PI, 2, visible);
    jitteredArc(0, 66, 430, 360, 0.12 * PI, 0.88 * PI, 2, visible);
    jitteredArc(0, -114, 335, 90, 1.02 * PI, 1.98 * PI, 2, visible);

    beginShape();
    for (let i = 0; i <= 38; i++) {
      let t = i / 38;
      let y = lerp(-116, 125, t);
      let x = -154 - sin(t * PI) * 92 + random(-j, j);
      vertex(x, y + random(-j, j));
    }
    endShape();

    beginShape();
    for (let i = 0; i <= 38; i++) {
      let t = i / 38;
      let y = lerp(-116, 125, t);
      let x = 154 + sin(t * PI) * 92 + random(-j, j);
      vertex(x, y + random(-j, j));
    }
    endShape();

    line(-34 + random(-j, j), -208, -32 + random(-j, j), -138);
    line(32 + random(-j, j), -208, 32 + random(-j, j), -138);
    line(-220 + random(-j, j), -206, 220 + random(-j, j), -206);
  }

  for (let i = 0; i < 88; i++) {
    let y = random(-110, 145);
    let side = random([-1, 1]);
    let x = side * random(80, 235);
    let len = random(15, 58);
    stroke(55, 39, 20, random(10, 34) * visible);
    strokeWeight(random(0.45, 1.1));
    line(x, y, x + side * len, y + random(-6, 11));
  }

  stroke(255, 238, 154, (24 + glow * 52) * visible);
  strokeWeight(1.4);
  for (let i = 0; i < 18; i++) {
    let y = random(-120, 70);
    line(random(-18, 10), y, random(8, 32), y + random(24, 72));
  }
}

function drawBellWash(visible, glow) {
  noStroke();

  for (let i = 0; i < 32; i++) {
    let t = i / 31;
    let y = lerp(-138, 128, t);
    let w = bellWidthAt(y);
    let shade = 1 - abs(t - 0.42) * 0.42;
    let c = lerpColor(color(250, 214, 98, 42), color(104, 73, 33, 48), t);
    c.setAlpha((34 + glow * 58) * visible * shade);
    fill(c);
    ellipse(0, y, w * 1.9, 18 + t * 14);
  }

  fill(255, 239, 151, 42 * visible * (0.5 + glow));
  ellipse(-82, -38, 72, 218);

  fill(84, 53, 24, 46 * visible);
  ellipse(0, 129, 455, 72);

  fill(239, 188, 72, 60 * visible * (0.65 + glow));
  ellipse(0, 116, 438, 49);

  fill(61, 42, 27, 52 * visible);
  ellipse(0, 139, 342, 42);
}

function drawBellCrown(visible, glow) {
  randomSeed(sketchSeed + 40);
  rectMode(CENTER);
  noStroke();

  fill(178, 126, 46, 72 * visible);
  rect(0, -158, 110, 44, 15);
  rect(0, -188, 66, 44, 16);
  ellipse(0, -203, 83, 36);

  fill(255, 232, 126, 42 * visible * (0.65 + glow));
  rect(-18, -162, 42, 32, 12);
  ellipse(-18, -205, 32, 16);

  stroke(31, 27, 21, 92 * visible);
  strokeWeight(1.3);
  noFill();
  jitteredRect(-55, -180, 110, 45, 13, 4, visible);
  jitteredRect(-34, -219, 68, 46, 15, 4, visible);
  jitteredEllipse(0, -201, 84, 37, 4, visible);

  rectMode(CORNER);
}

function drawBellBands(visible, glow) {
  randomSeed(sketchSeed + 70);
  noFill();

  let bands = [
    { y: -94, w: 225, h: 25, a: 60 },
    { y: -18, w: 294, h: 38, a: 44 },
    { y: 87, w: 392, h: 42, a: 66 },
    { y: 119, w: 448, h: 54, a: 80 }
  ];

  for (let band of bands) {
    stroke(54, 38, 22, band.a * visible);
    strokeWeight(1.7);
    jitteredArc(0, band.y, band.w, band.h, 0.06 * PI, 0.94 * PI, 4, visible);

    stroke(255, 230, 123, (20 + glow * 34) * visible);
    strokeWeight(1.1);
    jitteredArc(0, band.y - 5, band.w * 0.82, band.h * 0.48, 0.16 * PI, 0.58 * PI, 3, visible);
  }
}

function drawBellPencilLines(visible) {
  randomSeed(sketchSeed);
  noFill();

  for (let pass = 0; pass < 5; pass++) {
    let a = (36 + pass * 18) * visible;
    let jitter = 1.2 + pass * 0.6;

    stroke(26, 24, 20, a);
    strokeWeight(0.8 + pass * 0.18);

    beginShape();
    for (let i = 0; i <= 44; i++) {
      let t = i / 44;
      let y = bellY(t);
      let x = -bellWidthAt(y) + random(-jitter, jitter);
      vertex(x, y + random(-jitter, jitter));
    }
    for (let i = 0; i <= 44; i++) {
      let t = i / 44;
      let y = bellY(1 - t);
      let x = bellWidthAt(y) + random(-jitter, jitter);
      vertex(x, y + random(-jitter, jitter));
    }
    endShape(CLOSE);

    beginShape();
    for (let i = 0; i <= 54; i++) {
      let t = i / 54;
      let x = lerp(-226, 226, t) + random(-jitter, jitter);
      let y = 118 + sin(t * PI) * 30 + random(-jitter, jitter);
      vertex(x, y);
    }
    endShape();

    beginShape();
    for (let i = 0; i <= 30; i++) {
      let t = i / 30;
      let x = lerp(-78, 78, t) + random(-jitter, jitter);
      let y = -137 + sin(t * PI) * -12 + random(-jitter, jitter);
      vertex(x, y);
    }
    endShape();

    line(-74 + random(-jitter, jitter), -138, -98 + random(-jitter, jitter), -106);
    line(74 + random(-jitter, jitter), -138, 98 + random(-jitter, jitter), -106);
  }
}

function drawBellHatching(visible, glow) {
  randomSeed(sketchSeed + 100);
  noFill();

  for (let i = 0; i < 92; i++) {
    let y = random(-114, 108);
    let half = bellWidthAt(y) * random(0.12, 0.88);
    let side = random([-1, 1]);
    let x = side * half;
    let len = random(18, 58) * (1 + glow * 0.32);
    let slope = side * random(0.45, 0.9);

    stroke(70, 52, 29, random(14, 46) * visible);
    strokeWeight(random(0.45, 1.25));
    line(x, y, x + side * len, y + slope * len * 0.24);
  }

  for (let i = 0; i < 42; i++) {
    let y = random(-112, 90);
    let x = random(-18, 42);
    let len = random(38, 96);
    stroke(70, 48, 24, random(10, 25) * visible);
    strokeWeight(random(0.45, 0.9));
    line(x, y, x + random(-10, 10), y + len);
  }

  for (let i = 0; i < 34; i++) {
    let y = random(-90, 88);
    let half = bellWidthAt(y) * random(0.22, 0.72);
    stroke(255, 236, 145, random(18, 45) * visible * (0.65 + glow));
    strokeWeight(random(0.7, 1.6));
    line(-half * 0.65, y, -half * 0.18, y - random(5, 18));
  }
}

function drawClapper(visible) {
  let clapperSwing = sin(swing * 1.9 + frameCount * 0.025) * (8 + bellPresence * 16);

  stroke(28, 23, 17, 102 * visible);
  strokeWeight(2.2);
  line(clapperSwing * 0.14, 72, clapperSwing, 128);

  stroke(255, 225, 124, 28 * visible);
  strokeWeight(1);
  line(clapperSwing * 0.14 - 3, 76, clapperSwing - 4, 122);

  fill(123, 79, 35, 88 * visible);
  stroke(28, 23, 17, 95 * visible);
  strokeWeight(1.4);
  ellipse(clapperSwing, 137, 62, 35);

  fill(255, 229, 129, 28 * visible);
  noStroke();
  ellipse(clapperSwing - 11, 130, 19, 9);
}

function drawSoundWaves() {
  let now = millis();
  let soundAlpha = 120 * bellPresence + 40 * bellGlow;

  noFill();
  strokeWeight(1.2);

  for (let wave of ringWaves) {
    let age = (now - wave.birth) / 2100;
    if (age < 0 || age > 1.25) {
      continue;
    }

    let t = constrain(age, 0, 1);
    let r = easeOutCubic(t) * wave.maxR;
    let alpha = soundAlpha * (1 - t);

    stroke(188, 143, 56, alpha * 0.38);
    ellipse(width * 0.5, height * 0.5 - 4, r * 2.12, r * wave.tilt);
  }
}

function drawForegroundMist() {
  noStroke();

  for (let d of dust) {
    let driftX = sin(frameCount * 0.009 + d.seed) * 14;
    let driftY = cos(frameCount * 0.007 + d.seed) * 9;
    let goldAlpha = d.gold ? 20 + bellGlow * 48 : 18;
    let paleAlpha = 16 + (1 - bellPresence) * 18;

    if (d.gold) {
      fill(224, 178, 75, goldAlpha);
    } else {
      fill(255, 255, 250, paleAlpha);
    }

    ellipse(d.x + driftX, d.y + driftY, d.r * (1 + bellGlow), d.r);
  }
}

function drawPaperGrain() {
  randomSeed(1000);
  noStroke();

  for (let i = 0; i < 650; i++) {
    let x = random(width);
    let y = random(height);
    let a = random(6, 18);
    fill(85, 76, 61, a);
    rect(x, y, 1, 1);
  }
}

function drawGuide() {
  if (started && frameCount > 110) {
    return;
  }

  let alpha = started ? max(0, 150 - frameCount * 2) : 150;
  fill(90, 84, 73, alpha);
  textAlign(CENTER, CENTER);
  textSize(16);
  text("click / tap", width * 0.5, height - 42);
}

function bellY(t) {
  return -138 + t * 266;
}

function bellWidthAt(y) {
  let t = constrain((y + 138) / 266, 0, 1);
  let neck = smoothstep(0.00, 0.16, t);
  let shoulder = smoothstep(0.08, 0.36, t);
  let waist = smoothstep(0.30, 0.68, t);
  let flare = smoothstep(0.66, 1.00, t);
  let rimBulge = smoothstep(0.83, 1.00, t);
  let lipTuck = smoothstep(0.95, 1.00, t);

  return 56 + neck * 34 + shoulder * 46 + waist * 42 + flare * 40 + rimBulge * 35 - lipTuck * 8;
}

function jitteredRect(x, y, w, h, r, passes, visible) {
  for (let pass = 0; pass < passes; pass++) {
    let j = 0.9 + pass * 0.45;
    rect(x + w * 0.5 + random(-j, j), y + h * 0.5 + random(-j, j), w, h, r);
  }
}

function jitteredEllipse(x, y, w, h, passes, visible) {
  for (let pass = 0; pass < passes; pass++) {
    let j = 0.8 + pass * 0.45;
    ellipse(x + random(-j, j), y + random(-j, j), w + random(-j, j), h + random(-j, j));
  }
}

function jitteredArc(x, y, w, h, start, stop, passes, visible) {
  for (let pass = 0; pass < passes; pass++) {
    let j = 0.8 + pass * 0.45;
    arc(x + random(-j, j), y + random(-j, j), w + random(-j, j), h + random(-j, j), start, stop);
  }
}

function smoothstep(edge0, edge1, x) {
  let t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x) {
  return 1 - pow(1 - x, 3);
}
