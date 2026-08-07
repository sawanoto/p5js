let leftSource;
let rightSource;
let leftFish;
let rightFish;
let leftJelly;
let rightJelly;
let fishes = [];
let jellies = [];
let bubbles = [];
let waterSound;

function preload() {
  leftSource = loadImage("CraftFishLeft.PNG");
  rightSource = loadImage("CraftFishRight.PNG");
  waterSound = loadSound("InTheWater.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);

  // 透過PNGを、クラゲ（上）と魚（下）に分けて利用する。
  leftJelly = leftSource.get(110, 0, 370, 555);
  rightJelly = rightSource.get(105, 0, 370, 550);
  leftFish = leftSource.get(35, 515, 525, 405);
  rightFish = rightSource.get(20, 515, 540, 400);

  for (let i = 0; i < 3; i++) fishes.push(new CraftFish(i));
  for (let i = 0; i < 3; i++) jellies.push(new CraftJelly(i));
  for (let i = 0; i < 34; i++) bubbles.push(new Bubble(true));
}

function draw() {
  drawWater();
  drawLightRays();

  for (const bubble of bubbles) bubble.updateAndDraw();
  for (const jelly of jellies) jelly.updateAndDraw();
  for (const fish of fishes) fish.updateAndDraw();

  drawSeaFloor();
  drawSeaweed();
  drawHint();
}

function drawWater() {
  const ctx = drawingContext;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#48c9df");
  gradient.addColorStop(0.38, "#087baa");
  gradient.addColorStop(1, "#06365e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawLightRays() {
  noStroke();
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * width / 6 + sin(millis() * 0.00025 + i) * 35;
    fill(205, 252, 255, 13);
    quad(x - 35, 0, x + 25, 0, x + 150, height * 0.72, x - 100, height * 0.72);
  }
  stroke(220, 255, 255, 38);
  strokeWeight(2);
  noFill();
  for (let y = 24; y < height * 0.26; y += 34) {
    beginShape();
    for (let x = -20; x <= width + 20; x += 18) {
      vertex(x, y + sin(x * 0.025 + millis() * 0.0018 + y) * 4);
    }
    endShape();
  }
}

class CraftFish {
  constructor(index) {
    this.index = index;
    this.dir = index % 2 === 0 ? 1 : -1;
    this.scale = random(0.32, 0.48);
    this.w = 535 * this.scale;
    this.h = 405 * this.scale;
    this.x = map(index, 0, 2, width * 0.14, width * 0.86);
    this.y = map(index, 0, 2, height * 0.25, height * 0.65) + random(-35, 35);
    this.baseY = this.y;
    this.speed = random(0.45, 1.05);
    this.phase = random(TWO_PI);
    this.fleeVX = 0;
    this.fleeVY = 0;
  }

  updateAndDraw() {
    this.x += this.speed * this.dir + this.fleeVX;
    this.baseY += this.fleeVY;
    this.fleeVX *= 0.92;
    this.fleeVY *= 0.92;
    this.baseY = constrain(this.baseY, height * 0.13, height * 0.73);
    this.y = this.baseY + sin(frameCount * 0.018 + this.phase) * 18;

    if (this.dir > 0 && this.x > width + this.w * 0.55) this.wrap(-this.w * 0.55);
    if (this.dir < 0 && this.x < -this.w * 0.55) this.wrap(width + this.w * 0.55);

    // ファイル名のLeft/Rightは撮影側を示し、魚の向きとは逆になる。
    const sprite = this.dir > 0 ? leftFish : rightFish;
    push();
    translate(this.x, this.y);
    rotate(sin(frameCount * 0.022 + this.phase) * 0.035);
    image(sprite, 0, 0, this.w, this.h);
    pop();
  }

  fleeFrom(px, py) {
    if (abs(px - this.x) > this.w * 0.52 || abs(py - this.y) > this.h * 0.5) return false;
    let angle = atan2(this.y - py, this.x - px);
    if (dist(px, py, this.x, this.y) < 5) angle = random(TWO_PI);
    this.fleeVX += cos(angle) * 9;
    this.fleeVY += sin(angle) * 7;
    return true;
  }

  wrap(newX) {
    this.x = newX;
    this.baseY = random(height * 0.2, height * 0.69);
  }
}

class CraftJelly {
  constructor(index) {
    this.sprite = index % 2 === 0 ? leftJelly : rightJelly;
    this.scale = random(0.22, 0.31);
    this.w = 370 * this.scale;
    this.h = 550 * this.scale;
    this.x = map(index, 0, 2, width * 0.2, width * 0.8);
    this.baseX = this.x;
    this.y = random(height * 0.12, height * 0.54);
    this.phase = random(TWO_PI);
    this.rise = random(0.08, 0.19);
    this.fleeVX = 0;
    this.fleeVY = 0;
  }

  updateAndDraw() {
    this.y -= this.rise;
    this.baseX += this.fleeVX;
    this.y += this.fleeVY;
    this.fleeVX *= 0.91;
    this.fleeVY *= 0.91;
    this.x = this.baseX + sin(frameCount * 0.012 + this.phase) * 32;
    if (this.y < -this.h * 0.55) {
      this.y = height * 0.7;
      this.baseX = random(width * 0.12, width * 0.88);
    }
    push();
    translate(this.x, this.y);
    rotate(sin(frameCount * 0.015 + this.phase) * 0.07);
    image(this.sprite, 0, 0, this.w, this.h);
    pop();
  }

  fleeFrom(px, py) {
    if (abs(px - this.x) > this.w * 0.56 || abs(py - this.y) > this.h * 0.5) return false;
    let angle = atan2(this.y - py, this.x - px);
    if (dist(px, py, this.x, this.y) < 5) angle = random(TWO_PI);
    this.fleeVX += cos(angle) * 7;
    this.fleeVY += sin(angle) * 8;
    return true;
  }
}

class Bubble {
  constructor(scatter) {
    this.reset(scatter);
  }

  reset(scatter = false) {
    this.x = random(width);
    this.y = scatter ? random(height) : height + random(20, 180);
    this.r = random(3, 13);
    this.speed = random(0.35, 1.25);
    this.phase = random(TWO_PI);
  }

  updateAndDraw() {
    this.y -= this.speed;
    this.x += sin(frameCount * 0.025 + this.phase) * 0.18;
    if (this.y < -20) this.reset();
    noFill();
    stroke(220, 251, 255, 105);
    strokeWeight(1.2);
    circle(this.x, this.y, this.r * 2);
    noStroke();
    fill(255, 180);
    circle(this.x - this.r * 0.32, this.y - this.r * 0.32, max(1.5, this.r * 0.28));
  }
}

function drawSeaFloor() {
  noStroke();
  fill(20, 91, 88);
  beginShape();
  vertex(0, height);
  vertex(0, height * 0.89);
  for (let x = 0; x <= width; x += 70) vertex(x, height * 0.88 + noise(x * 0.008) * 35);
  vertex(width, height);
  endShape(CLOSE);
  fill(181, 162, 105, 150);
  ellipse(width * 0.2, height * 0.94, 32, 13);
  ellipse(width * 0.68, height * 0.91, 46, 16);
  ellipse(width * 0.82, height * 0.96, 25, 10);
}

function drawSeaweed() {
  strokeCap(ROUND);
  for (let i = 0; i < 15; i++) {
    const x = (i + 0.35) * width / 15;
    const tall = 45 + (i * 37 % 80);
    const sway = sin(frameCount * 0.018 + i * 0.8) * 15;
    noFill();
    stroke(i % 3 === 0 ? color(69, 174, 112) : color(25, 137, 105));
    strokeWeight(7 + i % 3);
    bezier(x, height, x - 8, height - tall * 0.4, x + sway, height - tall * 0.72, x + sway, height - tall);
    strokeWeight(3);
    line(x + sway * 0.55, height - tall * 0.62, x + sway * 0.55 - 17, height - tall * 0.76);
  }
}

function drawHint() {
  if (frameCount > 420) return;
  const a = frameCount < 330 ? 210 : map(frameCount, 330, 420, 210, 0);
  noStroke();
  fill(2, 38, 66, a * 0.7);
  rectMode(CENTER);
  rect(width / 2, 35, min(330, width - 30), 42, 21);
  fill(255, a);
  textAlign(CENTER, CENTER);
  textSize(15);
  text("クリックで音が流れるよ。魚やクラゲも逃げ出すよ", width / 2, 35);
}

function mousePressed() {
  startWaterSound();
  for (const fish of fishes) fish.fleeFrom(mouseX, mouseY);
  for (const jelly of jellies) jelly.fleeFrom(mouseX, mouseY);
  for (let i = 0; i < 8; i++) {
    const bubble = new Bubble(false);
    bubble.x = mouseX + random(-25, 25);
    bubble.y = mouseY + random(-12, 12);
    bubbles.push(bubble);
  }
  if (bubbles.length > 70) bubbles.splice(0, bubbles.length - 70);
  return false;
}

function startWaterSound() {
  userStartAudio();
  if (waterSound && waterSound.isLoaded() && !waterSound.isPlaying()) {
    waterSound.setVolume(0.42);
    waterSound.loop();
  }
}

function touchStarted() {
  mousePressed();
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  for (const fish of fishes) fish.baseY = constrain(fish.baseY, height * 0.18, height * 0.7);
}
