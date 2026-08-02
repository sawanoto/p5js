const PHOTO_W = 1024;
const PHOTO_H = 1536;

// 写真上にある「止まれ」標識の三角形（上左・上右・下）の座標
const SIGN_CENTER = { x: 512, y: 575 };
const SIGN_POINTS = [
  { x: 220, y: 405 },
  { x: 808, y: 415 },
  { x: 512, y: 905 }
];

let stopPhoto;
let surprise;
let analyzer;
let pulseStart = -10000;
let hintAlpha = 255;

function preload() {
  stopPhoto = loadImage("StopSymbol.png");
  surprise = loadSound("Surprise.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  strokeJoin(ROUND);
  analyzer = new p5.Amplitude(0.84);
  analyzer.setInput(surprise);
}

function draw() {
  const view = photoView();
  background(34, 31, 32);
  image(stopPhoto, view.x, view.y, view.w, view.h);

  const elapsed = millis() - pulseStart;
  const active = elapsed >= 0 && elapsed < 1450;
  const soundLevel = analyzer ? analyzer.getLevel() : 0;

  drawSignGlow(view, active, elapsed, soundLevel);
  drawOpeningTriangles(view, active, elapsed, soundLevel);
  drawHint(active);
}

function drawOpeningTriangles(view, active, elapsed, soundLevel) {
  if (!active) {
    // 待機中は写真そのものを見せ、三角形は表示しない
    return;
  }

  // 時間差で出発する輪郭が、中心から外へ波紋のように開く
  const delays = [0, 115, 230, 345, 460];
  for (let i = delays.length - 1; i >= 0; i--) {
    const t = constrain((elapsed - delays[i]) / 760, 0, 1);
    if (t <= 0 || t >= 1) continue;

    const eased = 1 - pow(1 - t, 3);
    // 白い内周より外へ出ない範囲で止める
    const scale = min(0.88, lerp(0.13, 0.88, eased) + soundLevel * 0.09);
    const alpha = 235 * pow(1 - t, 0.72);
    const weight = lerp(22, 14, t);

    drawPhotoTriangle(view, scale, color(255, 250, 238, alpha), weight, 0);
    drawPhotoTriangle(view, scale, color(255, 39, 45, alpha * 0.30), weight * 1.75, 0);
  }

  // 音のアタックで中央の三角形も一瞬強く光らせる
  const flash = max(0, 1 - elapsed / 320);
  if (flash > 0) {
    drawPhotoTriangle(
      view,
      0.13 + flash * 0.16,
      color(255, 255, 245, flash * 255),
      17 + flash * 9,
      0
    );
  }
}

function drawSignGlow(view, active, elapsed, soundLevel) {
  if (!active) return;
  const t = constrain(elapsed / 850, 0, 1);
  const fade = 1 - t;
  const beat = constrain(soundLevel * 8, 0, 1);

  // 円形の光は使わず、標識内に収まる三角形の光だけを重ねる
  push();
  blendMode(SCREEN);
  const glowScale = min(0.88, 0.18 + t * 0.70 + beat * 0.025);
  drawPhotoTriangle(
    view,
    glowScale,
    color(255, 42, 42, 42 * fade + beat * 36),
    28,
    0
  );
  pop();
}

function drawPhotoTriangle(view, scale, lineColor, weight, rotation) {
  const center = photoToScreen(SIGN_CENTER.x, SIGN_CENTER.y, view);
  push();
  translate(center.x, center.y);
  rotate(rotation);
  noFill();
  stroke(lineColor);
  strokeWeight(max(1, weight * view.scale));
  beginShape();
  for (const point of SIGN_POINTS) {
    vertex(
      (point.x - SIGN_CENTER.x) * view.scale * scale,
      (point.y - SIGN_CENTER.y) * view.scale * scale
    );
  }
  endShape(CLOSE);
  pop();
}

function drawHint(active) {
  if (active || hintAlpha <= 0) return;
  hintAlpha = max(0, hintAlpha - deltaTime * 0.018);
  push();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.015, 13, 18));
  textStyle(BOLD);
  noStroke();
  fill(255, 250, 240, hintAlpha);
  text("標識をクリックすると動きます", width * 0.5, height - 32);
  pop();
}

function triggerStop() {
  hintAlpha = 0;
  pulseStart = millis();
  userStartAudio().then(() => {
    if (!surprise || !surprise.isLoaded()) return;
    surprise.stop();
    surprise.play();
  });
}

function photoView() {
  // 縦長の写真全体が画面に収まる contain 表示
  const scale = min(width / PHOTO_W, height / PHOTO_H);
  const w = PHOTO_W * scale;
  const h = PHOTO_H * scale;
  return {
    scale,
    w,
    h,
    x: (width - w) * 0.5,
    y: (height - h) * 0.5
  };
}

function photoToScreen(x, y, view) {
  return {
    x: view.x + x * view.scale,
    y: view.y + y * view.scale
  };
}

function mousePressed() {
  triggerStop();
  return false;
}

function touchStarted() {
  triggerStop();
  return false;
}

function touchMoved() {
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
