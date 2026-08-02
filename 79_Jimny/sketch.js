const ART_W = 1024;
const ART_H = 1536;

let jimny;
let plateBlur;
let lookX = 0;
let lookY = 0;
let blink = 1;
let nextBlink = 0;
let surpriseUntil = 0;
let horn;
let hintAlpha = 255;

function preload() {
  jimny = loadImage("Jimny.png");
  horn = loadSound("horn.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  // 個人情報が読めないよう、ナンバープレート部分のぼかし画像を作る。
  plateBlur = jimny.get(438, 787, 125, 70);
  plateBlur.resize(25, 14);
  plateBlur.resize(125, 70);
  plateBlur.filter(BLUR, 5);
  nextBlink = millis() + random(1800, 4200);

  horn.playMode("restart");
  horn.setVolume(0.7);
}

function draw() {
  drawRoad();
  const view = imageView();
  const driveTime = millis() * 0.001;
  const shakeX = sin(driveTime * 28) * 0.28 + sin(driveTime * 43) * 0.12;
  const shakeY = sin(driveTime * 34) * 0.5 + sin(driveTime * 19) * 0.18;
  const carX = view.x + shakeX;
  const carY = view.y + shakeY;

  image(jimny, carX, carY, view.w, view.h);
  image(
    plateBlur,
    carX + 438 * view.scale,
    carY + 787 * view.scale,
    125 * view.scale,
    70 * view.scale
  );

  const localPointer = screenToArt(mouseX, mouseY, view);
  const targetX = constrain((localPointer.x - ART_W / 2) / 260, -1, 1);
  const targetY = constrain((localPointer.y - 680) / 260, -1, 1);
  lookX = lerp(lookX, targetX, 0.09);
  lookY = lerp(lookY, targetY, 0.09);

  updateBlink();
  push();
  translate(carX, carY);
  scale(view.scale);
  drawSpinningWheels();
  drawFace();
  pop();

  drawHint();
}

function drawRoad() {
  const horizon = height * 0.39;
  const ctx = drawingContext;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#72838a");
  sky.addColorStop(1, "#d6d0b9");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);

  // 遠くの山並みと地平線。
  noStroke();
  fill(57, 72, 69);
  beginShape();
  vertex(0, horizon);
  vertex(0, horizon - height * 0.055);
  vertex(width * 0.18, horizon - height * 0.1);
  vertex(width * 0.34, horizon - height * 0.045);
  vertex(width * 0.55, horizon - height * 0.13);
  vertex(width * 0.78, horizon - height * 0.05);
  vertex(width, horizon - height * 0.09);
  vertex(width, horizon);
  endShape(CLOSE);

  const road = ctx.createLinearGradient(0, horizon, 0, height);
  road.addColorStop(0, "#5d5d59");
  road.addColorStop(1, "#242625");
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(width * 0.42, horizon);
  ctx.lineTo(width * 0.58, horizon);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // 路肩。
  stroke(218, 215, 190, 190);
  strokeWeight(max(2, width * 0.004));
  line(width * 0.42, horizon, 0, height);
  line(width * 0.58, horizon, width, height);

  drawMovingLaneMarks(horizon);
  drawSpeedStreaks(horizon);
}

function drawMovingLaneMarks(horizon) {
  const phase = (millis() * 0.00052) % 1;
  noStroke();
  fill(239, 232, 191, 220);

  // 等間隔ではなく遠方ほど密になる透視配置。
  for (let i = 0; i < 9; i++) {
    // 手前で現れ、時間とともに地平線へ向かう。
    const z1 = ((i / 9 - phase) % 1 + 1) % 1;
    const z2 = min(1, z1 + 0.065 + z1 * 0.055);
    const y1 = lerp(horizon, height * 1.08, z1 * z1);
    const y2 = lerp(horizon, height * 1.08, z2 * z2);
    const w1 = lerp(1, width * 0.018, z1 * z1);
    const w2 = lerp(1, width * 0.024, z2 * z2);
    quad(width / 2 - w1, y1, width / 2 + w1, y1,
         width / 2 + w2, y2, width / 2 - w2, y2);
  }
}

function drawSpeedStreaks(horizon) {
  stroke(225, 226, 216, 65);
  strokeCap(ROUND);
  const roadLength = max(1, height - horizon);
  const phase = (millis() * 0.35) % roadLength;
  for (let i = 0; i < 16; i++) {
    const offset = ((i * 83 - phase) % roadLength + roadLength) % roadLength;
    const y = horizon + offset;
    const depth = (y - horizon) / max(1, height - horizon);
    const side = i % 2 === 0 ? -1 : 1;
    const x = width / 2 + side * lerp(width * 0.09, width * 0.47, depth);
    strokeWeight(1 + depth * 3);
    line(x, y, x + side * depth * 34, y + depth * 16);
  }
}

function drawSpinningWheels() {
  drawWheelSpin(304, 855, 66, 126);
  drawWheelSpin(741, 855, 66, 126);
}

function drawWheelSpin(cx, cy, wheelW, wheelH) {
  push();
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.ellipse(cx, cy, wheelW / 2, wheelH / 2, 0, 0, TWO_PI);
  drawingContext.clip();

  const travel = (millis() * 0.34) % 28;
  stroke(188, 190, 181, 105);
  strokeWeight(5);
  for (let y = cy - wheelH / 2 - 28 + travel; y < cy + wheelH / 2 + 28; y += 28) {
    line(cx - wheelW * 0.42, y - 8, cx + wheelW * 0.42, y + 8);
  }
  stroke(8, 9, 9, 130);
  strokeWeight(4);
  for (let y = cy - wheelH / 2 - 14 + travel; y < cy + wheelH / 2 + 28; y += 28) {
    line(cx - wheelW * 0.38, y + 7, cx + wheelW * 0.38, y - 7);
  }
  drawingContext.restore();
  pop();
}

function imageView() {
  const scale = min(width / ART_W, height / ART_H);
  return {
    scale,
    w: ART_W * scale,
    h: ART_H * scale,
    x: (width - ART_W * scale) / 2,
    y: (height - ART_H * scale) / 2
  };
}

function screenToArt(x, y, view) {
  return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
}

function updateBlink() {
  const now = millis();
  if (now > nextBlink) {
    const phase = (now - nextBlink) / 170;
    blink = phase < 1 ? abs(phase * 2 - 1) : 1;
    if (phase >= 1) nextBlink = now + random(1700, 4300);
  } else {
    blink = lerp(blink, 1, 0.3);
  }
}

function drawFace() {
  const surprised = millis() < surpriseUntil;
  const eyeOpen = surprised ? 1.12 : blink;
  drawEye(351, 681, eyeOpen);
  drawEye(683, 681, eyeOpen);
  drawBrows(surprised);
  drawMouth(surprised);
}

function drawEye(cx, cy, openness) {
  push();
  translate(cx, cy);

  // 元のライトを残し、瞳とまぶただけを重ねる。
  noStroke();
  fill(250, 247, 218, 65);
  ellipse(0, 0, 65, 65 * max(0.08, openness));

  const px = lookX * 13;
  const py = lookY * 10;
  fill(24, 29, 27, 225);
  ellipse(px, py, 27, 31 * max(0.15, openness));
  fill(238, 248, 236, 235);
  ellipse(px - 6, py - 7, 8, 8 * max(0.2, openness));

  // 閉じる瞬間はボディ色のまぶたがライトを横切る。
  if (openness < 0.82) {
    const cover = (1 - openness) * 31;
    fill(231, 226, 190, 245);
    arc(0, 0, 72, 72, PI, TWO_PI, CHORD);
    rect(-37, -2, 74, cover);
    stroke(43, 48, 44, 190);
    strokeWeight(4);
    line(-27, cover - 1, 27, cover - 1);
  }
  pop();
}

function drawBrows(surprised) {
  push();
  noFill();
  stroke(34, 38, 35, 210);
  strokeWeight(9);
  strokeCap(ROUND);
  const lift = surprised ? -18 : lookY * 5;
  line(319, 636 + lift, 378, 630 + lift - lookX * 3);
  line(650, 630 + lift + lookX * 3, 709, 636 + lift);
  pop();
}

function drawMouth(surprised) {
  push();
  noFill();
  strokeCap(ROUND);
  if (surprised) {
    fill(13, 15, 15, 205);
    stroke(180, 184, 174, 150);
    strokeWeight(4);
    ellipse(512, 795, 80, 55);
  } else {
    stroke(10, 12, 12, 225);
    strokeWeight(15);
    bezier(410, 785, 452, 821 + lookY * 5, 572, 821 + lookY * 5, 615, 785);
    stroke(210, 211, 197, 145);
    strokeWeight(3);
    bezier(422, 785, 467, 809, 557, 809, 603, 785);
  }
  pop();
}

function drawHint() {
  if (hintAlpha <= 0) return;
  push();
  textAlign(CENTER, CENTER);
  textFont("sans-serif");
  textSize(constrain(width * 0.018, 13, 20));
  const label = "こっちを見てるよ　クリックでプップー！";
  const boxW = min(width - 28, textWidth(label) + 34);
  noStroke();
  fill(15, 18, 17, hintAlpha * 0.64);
  rectMode(CENTER);
  rect(width / 2, height - 42, boxW, 40, 20);
  fill(255, hintAlpha);
  text(label, width / 2, height - 42);
  pop();
}

function honk() {
  userStartAudio();
  surpriseUntil = millis() + 430;
  hintAlpha = 0;
  horn.play();
  if (navigator.vibrate) navigator.vibrate(35);
}

function mousePressed() {
  honk();
  return false;
}

function touchStarted() {
  honk();
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
