const ART_FILE = "PaintFlower.png";
const ART_SIZE = 1024;

let art;
let smokeTexture;
let headTexture;
let cloudTextures = [];
let puffs = [];
let nextBreathAt = 0;
let blinkStartedAt = -9999;
let nextBlinkAt = 1400;
let breathPower = 0;
let hintAlpha = 255;
let lastBreathInputAt = -9999;
let headX = 0;
let headY = 0;
let headAngle = 0;

const CLOUD_REGIONS = [
  [94, 112, 100, 112], [268, 111, 122, 137],
  [576, 72, 76, 78], [672, 71, 63, 92],
  [596, 174, 77, 91], [718, 145, 82, 160],
  [478, 281, 150, 142], [748, 353, 216, 105],
  [599, 437, 90, 126], [704, 449, 108, 151],
  [574, 555, 147, 148], [611, 641, 121, 154],
  [695, 674, 133, 119], [666, 734, 117, 189]
];

function preload() {
  art = loadImage(ART_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  smokeTexture = makeSmokeTexture();
  headTexture = makeHeadTexture();
  cloudTextures = CLOUD_REGIONS.map((region) => ({
    region,
    image: makeWatercolorCutout(...region)
  }));
  resetScene();
}

function resetScene() {
  puffs = [];
  nextBreathAt = millis() + 700;
}

function draw() {
  drawRoom();

  const fit = min(width / ART_SIZE, height / ART_SIZE);
  const artW = ART_SIZE * fit;
  const artH = ART_SIZE * fit;
  const ox = (width - artW) * 0.5;
  const oy = (height - artH) * 0.5;

  push();
  translate(ox, oy);
  scale(fit);
  imageMode(CORNER);
  image(art, 0, 0, ART_SIZE, ART_SIZE);

  updateHeadTracking();
  drawPaintedClouds();
  drawHeadFollower();
  drawLivingFace();
  updateAndDrawSmoke();
  pop();

  drawHint();
  breathPower *= 0.92;
}

function drawRoom() {
  background(42, 32, 30);
  const ctx = drawingContext;
  const glow = ctx.createRadialGradient(
    width * 0.5, height * 0.44, 10,
    width * 0.5, height * 0.5, max(width, height) * 0.72
  );
  glow.addColorStop(0, "rgba(241,220,204,0.22)");
  glow.addColorStop(1, "rgba(15,9,8,0.32)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function drawLivingFace() {
  const t = millis() * 0.001;
  const breathing = sin(t * 1.7) * 2.2;
  const startled = breathPower * 5;

  push();
  applyHeadTransform();

  // 帽子：水彩の上端が柔らかく上下する
  drawArtPatch(348, 279, 132, 122, 0, breathing - startled * 0.25, 1, 1, sin(t) * 0.012);

  // 耳：聞き耳を立てるように小さく揺れる
  const earPulse = 1 + sin(t * 3.1) * 0.025 + breathPower * 0.035;
  drawArtPatch(307, 474, 81, 142, -2 + sin(t * 2.2) * 2, 0, earPulse, 1, -0.025);

  // 鼻：呼吸に合わせて前へ出る
  drawArtPatch(483, 512, 86, 112, sin(t * 2.4) * 2 + breathPower * 6, breathing, 1, 1, 0);

  // あご：口の開閉と一緒に下がる
  const jaw = max(0, sin(t * 1.25 - 0.5)) * 3 + breathPower * 9;
  drawArtPatch(397, 571, 119, 104, 0, jaw, 1, 1, 0.008);

  // 舌：元の赤い水彩だけを、口から少し伸ばす
  const tongue = 1 + max(0, sin(t * 1.65)) * 0.07 + breathPower * 0.12;
  drawArtPatch(441, 623, 111, 108, 4 + breathPower * 8, jaw * 0.65, tongue, 1, 0.018);

  drawEyes(t);
  drawMouth(t, jaw);
  pop();
}

function updateHeadTracking() {
  const mx = screenToArtX(mouseX);
  const my = screenToArtY(mouseY);
  const targetX = constrain((mx - 445) * 0.075, -28, 28);
  const targetY = constrain((my - 500) * 0.055, -20, 20);
  const targetAngle = constrain((mx - 445) * 0.00025, -0.105, 0.105);
  headX = lerp(headX, targetX, 0.095);
  headY = lerp(headY, targetY, 0.095);
  headAngle = lerp(headAngle, targetAngle, 0.085);
}

function applyHeadTransform() {
  // 首元を支点に、頭全体でポインターを追いかける
  translate(405, 700);
  rotate(headAngle);
  translate(-405 + headX, -700 + headY);
}

function drawHeadFollower() {
  push();
  applyHeadTransform();
  imageMode(CORNER);
  tint(255, 248);
  image(headTexture, 250, 240);
  noTint();
  pop();
}

function drawPaintedClouds() {
  const t = millis() * 0.001;
  for (let i = 0; i < cloudTextures.length; i++) {
    const cloud = cloudTextures[i];
    const [x, y, w, h] = cloud.region;
    const phase = i * 1.37;
    const driftX = sin(t * 0.42 + phase) * (5 + i % 3);
    const driftY = cos(t * 0.55 + phase) * (4 + i % 4);
    const swell = 1 + sin(t * 0.7 + phase) * 0.025;
    push();
    translate(x + w * 0.5 + driftX, y + h * 0.5 + driftY);
    rotate(sin(t * 0.31 + phase) * 0.018);
    scale(swell);
    imageMode(CENTER);
    tint(255, 190);
    image(cloud.image, 0, 0, w, h);
    noTint();
    pop();
  }
}

function drawArtPatch(sx, sy, sw, sh, dx, dy, scaleX, scaleY, rotation) {
  push();
  translate(sx + sw * 0.5 + dx, sy + sh * 0.5 + dy);
  rotate(rotation);
  scale(scaleX, scaleY);
  imageMode(CENTER);
  tint(255, 225);
  image(art, 0, 0, sw, sh, sx, sy, sw, sh);
  noTint();
  pop();
}

function drawEyes(t) {
  const now = millis();
  if (now > nextBlinkAt) {
    blinkStartedAt = now;
    nextBlinkAt = now + random(1900, 4300);
  }
  const blinkAge = now - blinkStartedAt;
  const blink = blinkAge < 180 ? sin(map(blinkAge, 0, 180, 0, PI)) : 0;

  const localMouseX = screenToArtX(mouseX);
  const localMouseY = screenToArtY(mouseY);
  const lookX = constrain((localMouseX - 443) / 150, -1, 1) * 12;
  const lookY = constrain((localMouseY - 486) / 150, -1, 1) * 9;

  push();
  noStroke();
  fill(238, 218, 207, 205);
  ellipse(440, 483, 40, max(2, 48 * (1 - blink)));
  fill(120, 65, 73, 205);
  ellipse(440 + lookX, 483 + lookY, 24, max(1.6, 30 * (1 - blink)));
  fill(34, 20, 25, 235);
  ellipse(440 + lookX, 483 + lookY, 12, max(1.2, 18 * (1 - blink)));
  fill(255, 244, 234, 225);
  ellipse(436 + lookX, 477 + lookY, 5.5, max(0.8, 7 * (1 - blink)));
  if (blink > 0.55) {
    stroke(71, 42, 46, 120);
    strokeWeight(3);
    noFill();
    arc(440, 486, 43, 13, 0.12, PI - 0.12);
  }
  pop();
}

function drawMouth(t, jaw) {
  const open = 5 + max(0, sin(t * 1.25 - 0.5)) * 7 + breathPower * 13;
  push();
  noStroke();
  fill(72, 35, 42, 105);
  ellipse(479 + breathPower * 3, 656 + jaw * 0.55, 24 + breathPower * 8, open);
  fill(186, 70, 91, 85);
  ellipse(485 + breathPower * 5, 659 + jaw * 0.62, 13 + breathPower * 9, max(2, open * 0.34));
  pop();
}

function updateAndDrawSmoke() {
  const now = millis();
  if (now > nextBreathAt) {
    exhale(false);
    nextBreathAt = now + random(2200, 3900);
  }

  for (let i = puffs.length - 1; i >= 0; i--) {
    const puff = puffs[i];
    puff.update();
    puff.display();
    if (puff.life <= 0) puffs.splice(i, 1);
  }
}

function exhale(strong) {
  const count = strong ? 20 : 7;
  breathPower = strong ? 1 : max(breathPower, 0.35);

  const mouthX = 502 + headX;
  const mouthY = 657 + headY;
  let aimX = screenToArtX(mouseX) - mouthX;
  let aimY = screenToArtY(mouseY) - mouthY;
  const aimLength = sqrt(aimX * aimX + aimY * aimY);
  if (aimLength < 35) {
    aimX = 1;
    aimY = 0;
  } else {
    aimX /= aimLength;
    aimY /= aimLength;
  }

  for (let i = 0; i < count; i++) {
    puffs.push(new WatercolorPuff(
      mouthX + random(-2, 8),
      mouthY + random(-7, 7),
      strong ? random(1.1, 1.8) : random(0.75, 1.15),
      i * (strong ? 24 : 54),
      aimX,
      aimY
    ));
  }
  if (puffs.length > 90) puffs.splice(0, puffs.length - 90);
}

class WatercolorPuff {
  constructor(x, y, energy, delay, aimX, aimY) {
    this.x = x;
    this.y = y;
    this.energy = energy;
    this.delay = delay;
    this.life = 255;
    this.age = -delay;
    this.size = random(32, 62) * map(energy, 0.7, 1.8, 0.8, 1.2, true);
    const spread = random(-0.28, 0.28);
    const directionX = aimX * cos(spread) - aimY * sin(spread);
    const directionY = aimX * sin(spread) + aimY * cos(spread);
    const speed = random(2.7, 5.2) * energy;
    this.vx = directionX * speed;
    this.vy = directionY * speed;
    this.spin = random(-0.018, 0.018);
    this.angle = random(TWO_PI);
    this.seed = random(1000);
  }

  update() {
    this.age += deltaTime;
    if (this.age < 0) return;
    const drift = noise(this.seed, this.age * 0.0015) - 0.5;
    this.x += (this.vx + drift * 0.34) * deltaTime / 16.67;
    this.y += this.vy * deltaTime / 16.67;
    this.vy += random(-0.018, 0.004);
    this.vx *= 0.994;
    this.size += 0.32 * deltaTime / 16.67;
    this.angle += this.spin;
    this.life -= 0.58 * deltaTime / 16.67;
  }

  display() {
    if (this.age < 0) return;
    const born = constrain(this.age / 260, 0, 1);
    const alpha = min(205 * born, this.life);
    push();
    translate(this.x, this.y);
    rotate(this.angle);
    imageMode(CENTER);
    tint(255, alpha);
    image(smokeTexture, 0, 0, this.size * 1.35, this.size);
    noTint();
    pop();
  }
}

function makeSmokeTexture() {
  // 左側の「煙」と記された水彩から色と輪郭を借りる
  const patch = art.get(14, 375, 224, 226);
  patch.resize(190, 190);
  patch.loadPixels();
  for (let y = 0; y < patch.height; y++) {
    for (let x = 0; x < patch.width; x++) {
      const i = 4 * (y * patch.width + x);
      const r = patch.pixels[i];
      const g = patch.pixels[i + 1];
      const b = patch.pixels[i + 2];
      const colorDistance = max(r, g, b) - min(r, g, b);
      const darkness = 255 - (r + g + b) / 3;
      const edge = constrain(map(dist(x, y, 95, 95), 42, 95, 1, 0), 0, 1);
      patch.pixels[i + 3] = constrain((darkness * 1.8 + colorDistance * 2.4 - 22) * edge, 0, 185);
    }
  }
  patch.updatePixels();
  return patch;
}

function makeHeadTexture() {
  const head = art.get(250, 240, 360, 500);
  const maskCanvas = createGraphics(360, 500);
  maskCanvas.pixelDensity(1);
  maskCanvas.clear();
  maskCanvas.noStroke();
  maskCanvas.fill(255);
  maskCanvas.beginShape();
  maskCanvas.vertex(105, 35);
  maskCanvas.vertex(205, 28);
  maskCanvas.vertex(285, 92);
  maskCanvas.vertex(330, 192);
  maskCanvas.vertex(312, 305);
  maskCanvas.vertex(275, 407);
  maskCanvas.vertex(205, 488);
  maskCanvas.vertex(112, 480);
  maskCanvas.vertex(35, 408);
  maskCanvas.vertex(10, 275);
  maskCanvas.vertex(30, 125);
  maskCanvas.endShape(CLOSE);
  maskCanvas.filter(BLUR, 5);
  head.mask(maskCanvas.get());
  maskCanvas.remove();
  return head;
}

function makeWatercolorCutout(x, y, w, h) {
  const patch = art.get(x, y, w, h);
  patch.loadPixels();
  for (let py = 0; py < patch.height; py++) {
    for (let px = 0; px < patch.width; px++) {
      const i = 4 * (py * patch.width + px);
      const r = patch.pixels[i];
      const g = patch.pixels[i + 1];
      const b = patch.pixels[i + 2];
      const brightness = (r + g + b) / 3;
      const colorDistance = max(r, g, b) - min(r, g, b);
      const pigment = (255 - brightness) * 2.85 + colorDistance * 3.6 - 62;
      const edge = constrain(map(min(px, py, w - px, h - py), 0, 9, 0, 1), 0, 1);
      patch.pixels[i + 3] = constrain(pigment * edge, 0, 215);
    }
  }
  patch.updatePixels();
  return patch;
}

function drawHint() {
  if (hintAlpha <= 0) return;
  hintAlpha = max(0, hintAlpha - 0.22);
  push();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.018, 13, 18));
  noStroke();
  fill(64, 39, 40, hintAlpha * 0.72);
  text("クリック / タップで煙をふきだす", width * 0.5, height - 28);
  pop();
}

function screenToArtX(x) {
  const fit = min(width / ART_SIZE, height / ART_SIZE);
  return (x - (width - ART_SIZE * fit) * 0.5) / fit;
}

function screenToArtY(y) {
  const fit = min(width / ART_SIZE, height / ART_SIZE);
  return (y - (height - ART_SIZE * fit) * 0.5) / fit;
}

function triggerBreath() {
  if (millis() - lastBreathInputAt < 240) return false;
  lastBreathInputAt = millis();
  exhale(true);
  hintAlpha = 0;
  return false;
}

function mousePressed() {
  return triggerBreath();
}

function touchStarted() {
  return triggerBreath();
}

function keyPressed() {
  if (key === " " || keyCode === ENTER) triggerBreath();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
