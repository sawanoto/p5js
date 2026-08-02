const ART_FILE = "PaintGiant(origin).jpg";
const WATER_FILE = "PaintGiant(origin).jpg";
const WATER_SOUND_FILE = "/24_Water/water.mp3";
const ART_W = 4032;
const ART_H = 3024;

let art;
let waterSource;
let waterSound;
let waterTextures = [];
let splashDrops = [];

const WATER_REGIONS = [
  [420, 190, 330, 330],
  [690, 200, 330, 300],
  [930, 330, 390, 350],
  [1260, 560, 330, 270],
  [1430, 760, 320, 310],
  [2900, 580, 310, 320],
  [3020, 770, 300, 390],
  [3160, 1110, 250, 430],
  [3450, 1810, 280, 300]
];

function preload() {
  art = loadImage(ART_FILE);
  waterSource = loadImage(WATER_FILE);
  waterSound = loadSound(WATER_SOUND_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  waterTextures = WATER_REGIONS.map((region) => ({
    region,
    image: makeWaterCutout(...region)
  }));
  waterSound.playMode("restart");
  waterSound.setVolume(1);
}

function draw() {
  background(211, 210, 198);

  const fit = min(width / ART_W, height / ART_H);
  const artW = ART_W * fit;
  const artH = ART_H * fit;
  const x = (width - artW) * 0.5;
  const y = (height - artH) * 0.5;

  image(art, x, y, artW, artH);

  push();
  translate(x, y);
  scale(fit);
  drawMovingWater();
  updateAndDrawSplashes();
  drawGiantEye();
  pop();
}

function createSplash(screenX, screenY) {
  const x = screenToArtX(screenX);
  const y = screenToArtY(screenY);
  if (x < 0 || x > ART_W || y < 0 || y > ART_H) return false;

  playWaterSound();

  const count = floor(random(55, 75));
  for (let i = 0; i < count; i++) {
    // 噴水のように、上方向を中心に扇状へ噴き上げる。
    const angle = random(-PI * 0.82, -PI * 0.18);
    const speed = random(10, 29);
    splashDrops.push(new SplashDrop(
      x + random(-24, 24),
      y + random(-12, 12),
      cos(angle) * speed,
      sin(angle) * speed
    ));
  }

  // 中心に残る大きめの水滴
  for (let i = 0; i < 12; i++) {
    splashDrops.push(new SplashDrop(
      x + random(-28, 28),
      y + random(-28, 28),
      random(-2, 2),
      random(-5, -1),
      true
    ));
  }
  if (splashDrops.length > 320) {
    splashDrops.splice(0, splashDrops.length - 320);
  }
  return false;
}

function playWaterSound() {
  // ブラウザの音声ロックが解除された後に再生する。
  userStartAudio().then(() => {
    if (!waterSound || !waterSound.isLoaded()) return;
    if (waterSound.isPlaying()) waterSound.stop();
    waterSound.setVolume(1);
    waterSound.play(0, 1, 1);
  });
}

function updateAndDrawSplashes() {
  for (let i = splashDrops.length - 1; i >= 0; i--) {
    const drop = splashDrops[i];
    drop.update();
    drop.draw();
    if (drop.life <= 0) splashDrops.splice(i, 1);
  }
}

class SplashDrop {
  constructor(x, y, vx, vy, puddle = false) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.puddle = puddle;
    this.life = puddle ? random(150, 210) : random(110, 190);
    this.size = puddle ? random(48, 88) : random(15, 38);
    this.seed = random(1000);
  }

  update() {
    const step = deltaTime / 16.67;
    this.x += this.vx * step;
    this.y += this.vy * step;
    this.vy += (this.puddle ? 0.035 : 0.31) * step;
    this.vx *= 0.986;
    this.life -= (this.puddle ? 0.8 : 1.7) * step;
    if (this.puddle) this.size += 0.08 * step;
  }

  draw() {
    const alpha = constrain(this.life, 0, 205);
    const stretch = this.puddle ? 0.58 : constrain(1 + abs(this.vy) * 0.065, 1, 2.4);
    push();
    translate(this.x, this.y);
    if (!this.puddle) rotate(atan2(this.vy, this.vx) + HALF_PI);
    noStroke();
    // 淡い青の外縁と白い泡の中心で、背景からはっきり浮かせる。
    fill(91, 191, 224, alpha * 0.48);
    ellipse(0, 0, this.size * 1.28, this.size * stretch * 1.18);
    fill(238, 253, 255, alpha * 0.9);
    ellipse(0, 0, this.size, this.size * stretch);
    fill(255, 255, 255, alpha);
    ellipse(-this.size * 0.13, -this.size * 0.18, this.size * 0.55, this.size * stretch * 0.48);
    pop();
  }
}

function drawMovingWater() {
  const t = millis() * 0.001;
  const artMouseX = screenToArtX(mouseX);
  const artMouseY = screenToArtY(mouseY);

  for (let i = 0; i < waterTextures.length; i++) {
    const water = waterTextures[i];
    const [x, y, w, h] = water.region;
    const phase = i * 1.43;
    const nearMouse = constrain(
      1 - dist(artMouseX, artMouseY, x + w * 0.5, y + h * 0.5) / 900,
      0,
      1
    );
    const driftX = sin(t * 0.55 + phase) * (10 + i % 3 * 5) +
                   (artMouseX - (x + w * 0.5)) * nearMouse * 0.012;
    const driftY = cos(t * 0.68 + phase) * (8 + i % 4 * 3) +
                   (artMouseY - (y + h * 0.5)) * nearMouse * 0.009;
    const swell = 1 + sin(t * 0.9 + phase) * 0.035 + nearMouse * 0.025;

    push();
    translate(x + w * 0.5 + driftX, y + h * 0.5 + driftY);
    rotate(sin(t * 0.42 + phase) * 0.025);
    scale(swell);
    imageMode(CENTER);
    tint(255, 175);
    image(water.image, 0, 0, w, h);
    noTint();
    pop();
  }
}

function makeWaterCutout(x, y, w, h) {
  const patch = waterSource.get(x, y, w, h);
  patch.loadPixels();
  for (let py = 0; py < patch.height; py++) {
    for (let px = 0; px < patch.width; px++) {
      const index = 4 * (py * patch.width + px);
      const r = patch.pixels[index];
      const g = patch.pixels[index + 1];
      const b = patch.pixels[index + 2];
      const blueStrength = max(0, b - r * 0.72);
      const saturation = max(r, g, b) - min(r, g, b);
      const darkness = 255 - (r + g + b) / 3;
      const pigment = blueStrength * 2.2 + saturation * 1.8 + darkness * 0.35 - 42;
      const edge = constrain(
        map(min(px, py, w - 1 - px, h - 1 - py), 0, 18, 0, 1),
        0,
        1
      );
      patch.pixels[index + 3] = constrain(pigment * edge, 0, 195);
    }
  }
  patch.updatePixels();
  return patch;
}

function drawGiantEye() {
  const eyeX = 2472;
  const eyeY = 790;
  const artMouseX = screenToArtX(mouseX);
  const artMouseY = screenToArtY(mouseY);
  const lookX = constrain((artMouseX - eyeX) * 0.018, -10, 10);
  const lookY = constrain((artMouseY - eyeY) * 0.018, -8, 8);
  const pulse = sin(millis() * 0.0022) * 2.5;

  noStroke();
  fill(229, 246, 244, 235);
  ellipse(eyeX, eyeY, 108 + pulse, 108 + pulse);

  fill(35, 151, 196, 235);
  ellipse(eyeX, eyeY, 78 + pulse * 0.5, 78 + pulse * 0.5);

  fill(10, 68, 101, 245);
  ellipse(eyeX + lookX, eyeY + lookY, 43, 43);

  fill(244, 255, 252, 245);
  ellipse(eyeX + lookX - 10, eyeY + lookY - 11, 14, 14);

  noFill();
  stroke(12, 89, 128, 210);
  strokeWeight(10);
  ellipse(eyeX, eyeY, 120 + pulse, 120 + pulse);
}

function screenToArtX(screenX) {
  const fit = min(width / ART_W, height / ART_H);
  return (screenX - (width - ART_W * fit) * 0.5) / fit;
}

function screenToArtY(screenY) {
  const fit = min(width / ART_W, height / ART_H);
  return (screenY - (height - ART_H * fit) * 0.5) / fit;
}

function mousePressed() {
  return createSplash(mouseX, mouseY);
}

function touchStarted() {
  return createSplash(mouseX, mouseY);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
