let mic;
let fft;
let amp;

let micStarted = false;
let smoothLevel = 0;
let smoothPitch = 0.5;
let eggPoints = [];

function setup() {
  createCanvas(1050, 650);
  textFont("sans-serif");
  pixelDensity(1);

  mic = new p5.AudioIn();
  fft = new p5.FFT(0.86, 1024);
  amp = new p5.Amplitude(0.86);

  buildEggPoints();
}

function draw() {
  background(248, 247, 242);

  let level = 0;
  let pitchAmount = smoothPitch;

  if (micStarted) {
    level = amp.getLevel();
    smoothLevel = lerp(smoothLevel, level, 0.28);

    fft.analyze();
    let low = fft.getEnergy(70, 360);
    let high = fft.getEnergy(900, 3600);
    let nextPitch = high / max(1, low + high);

    smoothPitch = lerp(smoothPitch, nextPitch, 0.18);
    pitchAmount = smoothPitch;
  } else {
    smoothLevel *= 0.94;
    smoothPitch = lerp(smoothPitch, 0.5, 0.04);
  }

  drawStage();
  drawEgg(width / 2, height / 2 + 32, smoothLevel, pitchAmount);
  drawMeters(smoothLevel, pitchAmount);
  drawStartMessage();
}

function buildEggPoints() {
  eggPoints = [];

  for (let i = 0; i < 140; i++) {
    let a = map(i, 0, 140, -HALF_PI, TWO_PI - HALF_PI);
    let yRatio = sin(a);
    let topNarrow = map(yRatio, -1, 1, 0.70, 1.08);
    let x = cos(a) * 205 * topNarrow;
    let y = sin(a) * 236 + map(yRatio, -1, 1, -18, 28);

    eggPoints.push({
      x: x,
      y: y,
      seed: random(1000)
    });
  }
}

function drawStage() {
  noStroke();
  fill(224, 219, 207, 90);
  ellipse(width / 2, height / 2 + 270, 420, 54);
}

function drawEgg(cx, cy, level, pitchAmount) {
  let loudness = constrain(map(level, 0.005, 0.18, 0, 1), 0, 1);
  let scaleAmount = lerp(0.84, 1.30, loudness);
  let shake = map(loudness, 0, 1, 0.4, 14);
  let swayX = sin(frameCount * 0.08) * shake;
  let swayY = cos(frameCount * 0.065) * shake * 0.7;
  let swayRot = sin(frameCount * 0.055) * 0.025 * loudness;
  let red = color(236, 64, 54);
  let blue = color(34, 125, 245);
  let centerColor = lerpColor(red, blue, pitchAmount);
  let warmLight = color(255, 231, 195);
  let coolLight = color(205, 232, 255);
  let edgeColor = lerpColor(warmLight, coolLight, pitchAmount);

  push();
  translate(cx + swayX, cy + swayY);
  rotate(swayRot);
  scale(scaleAmount);

  drawingContext.save();
  noStroke();
  fill(centerColor);
  beginEggPath(loudness, shake);
  drawingContext.clip();

  drawEggGradient(centerColor, edgeColor, pitchAmount, loudness);
  drawWaterSheen(pitchAmount, loudness);

  drawingContext.restore();

  drawEggOutline(loudness, shake);
  pop();
}

function beginEggPath(loudness, shake) {
  beginShape();
  for (let p of eggPoints) {
    let n = noise(p.seed, frameCount * 0.012);
    let offset = map(n, 0, 1, -shake, shake) * (0.08 + loudness * 0.45);
    let vx = p.x + offset;
    let vy = p.y + offset * 0.55;
    curveVertex(vx, vy);
  }
  endShape(CLOSE);
}

function drawEggGradient(centerColor, edgeColor, pitchAmount, loudness) {
  let topColor = lerpColor(color(255, 240, 224), color(220, 242, 255), pitchAmount);
  let bottomColor = lerpColor(centerColor, color(17, 95, 216), pitchAmount * 0.35);
  let deepColor = lerpColor(color(178, 36, 56), color(20, 77, 194), pitchAmount);
  let steps = 150;
  let phase = frameCount * (0.016 + loudness * 0.045);

  noStroke();
  for (let i = 0; i <= steps; i++) {
    let t = i / steps;
    let y = lerp(-265, 270, t);
    let wave = sin(phase + t * 9.5) * (3 + loudness * 14);
    let c = lerpColor(topColor, bottomColor, pow(t, 0.82));

    c.setAlpha(245);
    fill(c);
    rect(-260 + wave, y - 2, 520, 6);
  }

  for (let i = 0; i < 8; i++) {
    let t = i / 7;
    let y = lerp(-210, 220, t);
    let wave = sin(phase * 1.7 + i * 0.9) * (12 + loudness * 18);
    let c = lerpColor(edgeColor, deepColor, t);

    c.setAlpha(22 + loudness * 24);
    fill(c);
    beginShape();
    vertex(-230, y + 34);
    bezierVertex(-115, y + wave, 95, y - wave, 230, y + 24);
    vertex(230, y + 78);
    bezierVertex(85, y + 54 - wave, -115, y + 72 + wave, -230, y + 82);
    endShape(CLOSE);
  }
}

function drawWaterSheen(pitchAmount, loudness) {
  let highlight = lerpColor(color(255, 246, 222), color(230, 246, 255), pitchAmount);
  let drift = sin(frameCount * 0.018) * (4 + loudness * 8);

  noStroke();
  highlight.setAlpha(58);
  fill(highlight);
  beginShape();
  vertex(-100 + drift, -205);
  bezierVertex(-135 + drift, -105, -125 + drift, 80, -68 + drift, 200);
  bezierVertex(-40 + drift, 128, -44 + drift, -88, -72 + drift, -205);
  endShape(CLOSE);

  highlight.setAlpha(32);
  fill(highlight);
  beginShape();
  vertex(72 - drift * 0.5, -150);
  bezierVertex(122 - drift * 0.5, -40, 115 - drift * 0.5, 92, 70 - drift * 0.5, 190);
  bezierVertex(98 - drift * 0.5, 50, 98 - drift * 0.5, -50, 72 - drift * 0.5, -150);
  endShape(CLOSE);
}

function drawEggOutline(loudness, shake) {
  noFill();
  stroke(35, 31, 27);
  strokeWeight(4);
  strokeJoin(ROUND);
  strokeCap(ROUND);
  beginEggPath(loudness, shake * 0.42);

  stroke(255, 255, 255, 95);
  strokeWeight(2);
  beginEggPath(loudness * 0.4, shake * 0.18);
}

function drawMeters(level, pitchAmount) {
  let x = 34;
  let y = 34;
  let w = 190;
  let h = 10;
  let loudness = constrain(map(level, 0.005, 0.18, 0, 1), 0, 1);

  noStroke();
  fill(42);
  textSize(14);
  text("volume", x, y);
  fill(222);
  rect(x, y + 10, w, h, 6);
  fill(42);
  rect(x, y + 10, w * loudness, h, 6);

  fill(42);
  text("pitch", x, y + 48);
  fill(236, 64, 54);
  rect(x, y + 58, w / 2, h, 6, 0, 0, 6);
  fill(34, 125, 245);
  rect(x + w / 2, y + 58, w / 2, h, 0, 6, 6, 0);
  fill(25);
  ellipse(x + w * pitchAmount, y + 63, 14, 14);
}

function drawStartMessage() {
  noStroke();
  fill(45);
  textSize(14);

  if (micStarted) {
    text("speak or play sound near the microphone", 34, height - 34);
  } else {
    text("click to start microphone", 34, height - 34);
  }
}

function mousePressed() {
  if (micStarted) {
    return;
  }

  userStartAudio();
  mic.start(function () {
    fft.setInput(mic);
    amp.setInput(mic);
    micStarted = true;
  });
}
