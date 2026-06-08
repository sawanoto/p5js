let beep;
let scanStarted = false;
let scanStartTime = 0;

let barcodeLines = [];
let ripples = [];

function preload() {
  beep = loadSound("barcode.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  noStroke();
  textFont("sans-serif");

  makeBarcode();
  makeRipples();
}

function draw() {
  let t = getScanProgress();

  drawDeepWater();
  drawCaustics();
  drawBarcodeFromAbove(t);
  drawSurfaceRipples(t);
  drawWaterFilm(t);
  drawClickHint(t);
}

function mousePressed() {
  userStartAudio();

  if (beep.isPlaying()) {
    beep.stop();
  }

  beep.play();
  scanStarted = true;
  scanStartTime = millis();

  for (let ripple of ripples) {
    ripple.birth = millis() + ripple.delay;
  }
}

function getScanProgress() {
  if (!scanStarted) {
    return 0;
  }

  return constrain((millis() - scanStartTime) / 4700, 0, 1);
}

function makeBarcode() {
  barcodeLines = [];
  let pattern = [
    5, 2, 3, 2, 8, 3, 2, 2, 4, 2, 7, 3, 3, 2, 2, 2, 8, 3,
    4, 2, 2, 3, 7, 2, 3, 3, 5, 2, 9, 3, 3, 2, 4, 3, 2, 2,
    8, 2, 3, 2, 5
  ];

  let totalWidth = 0;
  for (let widthUnit of pattern) {
    totalWidth += widthUnit;
  }

  let scaleX = 3.35;
  let x = -totalWidth * scaleX * 0.5;

  for (let i = 0; i < pattern.length; i++) {
    let w = pattern[i] * scaleX;
    if (i % 2 === 0) {
      barcodeLines.push({
        x: x,
        w: w,
        h: random(178, 235),
        seed: random(1000),
        dissolveSide: random([-1, 1]),
        dissolveSpeed: random(0.75, 1.35)
      });
    }
    x += w;
  }
}

function makeRipples() {
  ripples = [];

  for (let i = 0; i < 5; i++) {
    ripples.push({
      delay: i * 110,
      birth: -9999,
      maxR: 170 + i * 58,
      alpha: 115 - i * 14
    });
  }
}

function drawDeepWater() {
  for (let y = 0; y < height; y++) {
    let amt = y / height;
    let c1 = color(252, 254, 254);
    let c2 = color(248, 253, 253);
    let c3 = color(255, 255, 255);
    let c = amt < 0.58
      ? lerpColor(c1, c2, amt / 0.58)
      : lerpColor(c2, c3, (amt - 0.58) / 0.42);
    stroke(c);
    line(0, y, width, y);
  }
  noStroke();

}

function drawCaustics() {
  noFill();

  for (let layer = 0; layer < 3; layer++) {
    stroke(116, 178, 186, 18 + layer * 4);
    strokeWeight(1.1);

    for (let y = -40 + layer * 28; y < height + 40; y += 52) {
      beginShape();
      for (let x = -40; x <= width + 40; x += 18) {
        let n = noise(x * 0.007, y * 0.012, frameCount * 0.006 + layer * 20);
        let yy = y + sin(x * 0.025 + frameCount * 0.018 + layer) * 12 + n * 25;
        vertex(x, yy);
      }
      endShape();
    }
  }

  noStroke();
}

function drawBarcodeFromAbove(t) {
  let rise = easeOutCubic(constrain(map(t, 0.04, 0.48, 0, 1), 0, 1));
  let dissolve = easeInOutCubic(constrain(map(t, 0.55, 1.0, 0, 1), 0, 1));
  let visible = rise * (1 - dissolve);

  if (visible <= 0.001) {
    return;
  }

  let cx = width * 0.5 + sin(frameCount * 0.012) * 10 * rise;
  let cy = height * 0.5 + cos(frameCount * 0.016) * 8 * rise;
  let farScale = 0.52;
  let nearScale = 1.07;
  let barcodeScale = lerp(farScale, nearScale, rise);
  let depthBlur = 1 - rise;
  let rotation = sin(frameCount * 0.008) * 0.035 * rise;
  let inkAlpha = 238 * visible;
  let paperAlpha = 205 * visible;

  push();
  translate(cx, cy);
  rotate(rotation);
  scale(barcodeScale);

  drawBlurredBarcodeShadow(depthBlur, visible);

  rectMode(CENTER);
  fill(245, 252, 248, paperAlpha * (1 - dissolve * 0.55));
  rect(0, 0, 430, 174, 4);

  rectMode(CORNER);
  for (let lineData of barcodeLines) {
    let melt = dissolve * lineData.dissolveSpeed;
    let wave = sin(frameCount * 0.042 + lineData.seed) * (2 + 18 * dissolve);
    let spread = melt * 34 * lineData.dissolveSide;
    let wobbleX = noise(lineData.seed, frameCount * 0.015) * 18 * dissolve;
    let wobbleY = (noise(lineData.seed + 90, frameCount * 0.012) - 0.5) * 34 * dissolve;
    let soft = 1 + dissolve * randomLike(lineData.seed) * 1.6;
    let lineAlpha = inkAlpha * (1 - melt * 0.82);

    fill(7, 15, 18, lineAlpha);
    rect(
      lineData.x + spread + wobbleX,
      -lineData.h * 0.5 + wave + wobbleY,
      max(0.6, lineData.w * soft),
      lineData.h * (1 - dissolve * 0.18)
    );

    if (dissolve > 0.08) {
      fill(7, 75, 88, lineAlpha * 0.22);
      rect(
        lineData.x + spread * 1.8 + wobbleX,
        -lineData.h * 0.5 + wave + wobbleY,
        lineData.w + dissolve * 38,
        lineData.h * 0.82
      );
    }
  }

  fill(7, 15, 18, inkAlpha * 0.45 * (1 - dissolve));
  rect(-188, 88, 376, 4);
  pop();
}

function drawBlurredBarcodeShadow(depthBlur, visible) {
  if (depthBlur <= 0.01) {
    return;
  }

  rectMode(CENTER);
  fill(3, 23, 33, 75 * depthBlur * visible);
  rect(0, 0, 460 + depthBlur * 90, 205 + depthBlur * 65, 12);

  rectMode(CORNER);
  fill(3, 18, 24, 55 * depthBlur * visible);
  for (let lineData of barcodeLines) {
    rect(
      lineData.x - depthBlur * 8,
      -lineData.h * 0.5 - depthBlur * 8,
      lineData.w + depthBlur * 14,
      lineData.h + depthBlur * 16
    );
  }
}

function drawSurfaceRipples(t) {
  let now = millis();
  let pulse = easeOutCubic(constrain(map(t, 0.02, 0.32, 0, 1), 0, 1));

  noFill();
  strokeWeight(1.8);

  for (let ripple of ripples) {
    let age = (now - ripple.birth) / 1500;
    if (age < 0 || age > 1.2) {
      continue;
    }

    let r = easeOutCubic(constrain(age, 0, 1)) * ripple.maxR;
    let alpha = ripple.alpha * (1 - constrain(age, 0, 1));
    stroke(237, 255, 253, alpha);
    ellipse(width * 0.5, height * 0.5, r * 2.2, r * 1.25);
  }

  stroke(236, 255, 253, 26 + pulse * 34);
  for (let y = 35; y < height; y += 42) {
    beginShape();
    for (let x = -30; x <= width + 30; x += 15) {
      let n = noise(x * 0.012, y * 0.012, frameCount * 0.011);
      vertex(x, y + sin(x * 0.035 + frameCount * 0.025 + y) * 6 + n * 15);
    }
    endShape();
  }

  noStroke();
}

function drawWaterFilm(t) {
  let dissolve = easeInOutCubic(constrain(map(t, 0.55, 1.0, 0, 1), 0, 1));

  blendMode(SCREEN);
  noStroke();
  fill(255, 255, 255, 6 + dissolve * 10);
  rect(0, 0, width, height);
  blendMode(BLEND);

  fill(255, 255, 255, 8 + dissolve * 12);
  rect(0, 0, width, height);
}

function drawClickHint(t) {
  let alpha = 160;
  if (scanStarted) {
    alpha = 160 * (1 - constrain(map(t, 0, 0.18, 0, 1), 0, 1));
  }

  if (alpha <= 1) {
    return;
  }

  fill(242, 255, 253, alpha);
  textAlign(CENTER, CENTER);
  textSize(16);
  text("click / tap", width * 0.5, height - 42);
}

function randomLike(seed) {
  return noise(seed * 0.12) * 2 - 1;
}

function easeOutCubic(x) {
  return 1 - pow(1 - x, 3);
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;
}
