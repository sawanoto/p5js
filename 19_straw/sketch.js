let song;
let amp;
let fft;

let songStarted = false;
let smoothLevel = 0;
let strawEnergy = 0;
let tremble = 0;
let bodyPoints = [];
let waterLinePoints = [];

function preload() {
  song = loadSound("straw.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.84);
  fft = new p5.FFT(0.84, 1024);
  amp.setInput(song);
  fft.setInput(song);

  buildBoxPoints();
}

function draw() {
  background(246, 248, 246);
  updateAudio();

  drawShadow();
  drawAgarBox();
  drawGuide();
}

function updateAudio() {
  if (!song.isPlaying()) {
    smoothLevel *= 0.92;
    strawEnergy = lerp(strawEnergy, 0, 0.08);
    tremble = lerp(tremble, 0, 0.10);
    return;
  }

  let level = amp.getLevel();
  smoothLevel = lerp(smoothLevel, level, 0.30);
  fft.analyze();

  let low = fft.getEnergy(60, 420);
  let mid = fft.getEnergy(420, 1400);
  let high = fft.getEnergy(1400, 5200);
  let hiss = map(high * 0.75 + mid * 0.25, 28, 175, 0, 1, true);
  let loud = map(smoothLevel, 0.006, 0.13, 0, 1, true);

  strawEnergy = lerp(strawEnergy, max(hiss, loud * 0.75), 0.32);
  tremble = lerp(tremble, max(hiss * 1.15, loud), 0.42);
}

function buildBoxPoints() {
  bodyPoints = [];
  waterLinePoints = [];

  addEdge(bodyPoints, -170, -185, 170, -185, 22, "top");
  addEdge(bodyPoints, 170, -185, 215, -105, 12, "topRight");
  addEdge(bodyPoints, 215, -105, 202, 178, 28, "right");
  addEdge(bodyPoints, 202, 178, 158, 205, 12, "bottomRight");
  addEdge(bodyPoints, 158, 205, -158, 205, 26, "bottom");
  addEdge(bodyPoints, -158, 205, -202, 178, 12, "bottomLeft");
  addEdge(bodyPoints, -202, 178, -215, -105, 28, "left");
  addEdge(bodyPoints, -215, -105, -170, -185, 12, "topLeft");

  for (let i = 0; i <= 46; i++) {
    let t = i / 46;
    waterLinePoints.push({
      x: lerp(-207, 207, t),
      y: -104,
      t: t,
      seed: random(1000)
    });
  }
}

function addEdge(list, x1, y1, x2, y2, count, edge) {
  for (let i = 0; i < count; i++) {
    let t = i / count;
    list.push({
      x: lerp(x1, x2, t),
      y: lerp(y1, y2, t),
      t: t,
      edge: edge,
      seed: random(1000)
    });
  }
}

function drawShadow() {
  let loudness = getLoudness();
  noStroke();
  fill(70, 78, 75, 24);
  ellipse(width / 2, height / 2 + 240, lerp(320, 235, loudness), 40);
}

function drawAgarBox() {
  let loudness = getLoudness();
  let squeeze = easeOutCubic(loudness);
  let cx = width / 2;
  let cy = height / 2 + 34;
  let scaleX = lerp(1.0, 0.58, squeeze);
  let scaleY = lerp(1.0, 1.06, squeeze * 0.35);
  let shakeX = random(-1, 1) * tremble * 13;
  let shakeY = random(-1, 1) * tremble * 6;
  let wobbleSize = lerp(2, 22, tremble);

  push();
  translate(cx + shakeX, cy + shakeY);
  scale(scaleX, scaleY);

  drawingContext.save();
  beginBoxPath(squeeze, wobbleSize);
  drawingContext.clip();
  drawInsideGel(squeeze);
  drawTopPlane(squeeze, wobbleSize);
  drawBackWallEdges(squeeze, wobbleSize);
  drawWaterSurface(squeeze, wobbleSize);
  drawingContext.restore();

  drawBodyOutline(squeeze, wobbleSize);
  pop();
}

function beginBoxPath(squeeze, wobbleSize) {
  beginShape();
  for (let p of bodyPoints) {
    let sidePinch = isSideEdge(p.edge) ? abs(p.y) / 205 : 0;
    let neck = squeeze * 54 * sidePinch;
    let direction = p.x < 0 ? 1 : -1;
    let n = noise(p.seed, frameCount * (0.010 + tremble * 0.040));
    let jitter = map(n, 0, 1, -wobbleSize, wobbleSize) * (0.18 + squeeze);
    let x = p.x + direction * neck + jitter * 0.55;
    let y = p.y + jitter * 0.42;

    curveVertex(x, y);
  }
  endShape(CLOSE);
}

function isSideEdge(edge) {
  return edge === "left" || edge === "right" || edge === "topLeft" || edge === "topRight";
}

function drawInsideGel(squeeze) {
  let topColor = color(231, 251, 252, 225);
  let middleColor = color(202, 238, 237, 220);
  let bottomColor = color(180, 222, 219, 230);
  let phase = frameCount * (0.014 + strawEnergy * 0.05);

  noStroke();
  for (let i = 0; i < 150; i++) {
    let t = i / 149;
    let y = lerp(-205, 220, t);
    let wave = sin(phase + t * 8.0) * (5 + strawEnergy * 18);
    let c = t < 0.45
      ? lerpColor(topColor, middleColor, t / 0.45)
      : lerpColor(middleColor, bottomColor, (t - 0.45) / 0.55);

    c.setAlpha(lerp(175, 230, t));
    fill(c);
    rect(-240 + wave, y, 480, 5);
  }

  fill(255, 255, 255, 46);
  beginShape();
  vertex(-112, -170);
  bezierVertex(-152, -50, -140, 70, -84, 170);
  bezierVertex(-60, 92, -66, -70, -96, -170);
  endShape(CLOSE);

  fill(255, 255, 255, 32 + squeeze * 18);
  beginShape();
  vertex(78, -155);
  bezierVertex(122, -35, 110, 75, 66, 178);
  bezierVertex(96, 48, 98, -78, 78, -155);
  endShape(CLOSE);
}

function drawTopPlane(squeeze, wobbleSize) {
  let lift = sin(frameCount * 0.035) * strawEnergy * 4;
  let surfaceDip = squeeze * 18;
  let leftFrontX = -207 + squeeze * 18;
  let rightFrontX = 207 - squeeze * 18;
  let leftBackX = -168 + squeeze * 10;
  let rightBackX = 168 - squeeze * 10;
  let leftFrontY = -104 + surfaceDip + lift;
  let rightFrontY = -104 + surfaceDip - lift * 0.4;
  let backY = -185 + squeeze * 4;

  noStroke();
  fill(229, 252, 252, 105);
  beginShape();
  vertex(leftBackX, backY);
  vertex(rightBackX, backY);
  vertex(rightFrontX, rightFrontY);
  vertex(leftFrontX, leftFrontY);
  endShape(CLOSE);

  fill(255, 255, 255, 58);
  beginShape();
  vertex(leftBackX + 16, backY + 7);
  vertex(rightBackX - 20, backY + 6);
  vertex(rightFrontX - 42, rightFrontY + 8);
  vertex(leftFrontX + 32, leftFrontY + 6);
  endShape(CLOSE);

  noFill();
  stroke(255, 255, 255, 135);
  strokeWeight(2);
  strokeCap(ROUND);
  beginShape();
  for (let i = 0; i <= 32; i++) {
    let t = i / 32;
    let n = noise(900 + t * 4, frameCount * 0.014);
    let x = lerp(leftBackX + 18, rightBackX - 18, t);
    let y = backY + 9 + map(n, 0, 1, -wobbleSize, wobbleSize) * 0.12;
    curveVertex(x, y);
  }
  endShape();
}

function drawBackWallEdges(squeeze, wobbleSize) {
  let leftTop = createVector(-158 + squeeze * 14, -90 + squeeze * 8);
  let rightTop = createVector(158 - squeeze * 14, -90 + squeeze * 8);
  let leftBottom = createVector(-130 + squeeze * 18, 154 - squeeze * 5);
  let rightBottom = createVector(130 - squeeze * 18, 154 - squeeze * 5);
  let sideDrop = 74;

  noFill();
  stroke(70, 120, 124, 38);
  strokeWeight(1.4);
  strokeCap(ROUND);

  drawSoftLine(leftTop.x, leftTop.y, leftBottom.x, leftBottom.y, wobbleSize, 1300);
  drawSoftLine(rightTop.x, rightTop.y, rightBottom.x, rightBottom.y, wobbleSize, 1400);
  drawSoftLine(leftBottom.x, leftBottom.y, rightBottom.x, rightBottom.y, wobbleSize, 1500);

  stroke(255, 255, 255, 42);
  strokeWeight(1.1);
  drawSoftLine(leftBottom.x, leftBottom.y + 3, rightBottom.x, rightBottom.y + 3, wobbleSize, 1600);

  stroke(70, 120, 124, 30);
  strokeWeight(1.2);
  drawSoftLine(leftBottom.x, leftBottom.y, -200 + squeeze * 22, leftBottom.y + sideDrop, wobbleSize, 1700);
  drawSoftLine(rightBottom.x, rightBottom.y, 200 - squeeze * 22, rightBottom.y + sideDrop, wobbleSize, 1800);
}

function drawSoftLine(x1, y1, x2, y2, wobbleSize, seed) {
  beginShape();
  for (let i = 0; i <= 24; i++) {
    let t = i / 24;
    let n = noise(seed + t * 4, frameCount * (0.010 + strawEnergy * 0.022));
    let x = lerp(x1, x2, t);
    let y = lerp(y1, y2, t);
    let wobble = map(n, 0, 1, -wobbleSize, wobbleSize) * 0.045;

    curveVertex(x + wobble, y + wobble * 0.5);
  }
  endShape();
}

function drawWaterSurface(squeeze, wobbleSize) {
  noFill();
  stroke(255, 255, 255, 145);
  strokeWeight(8);
  strokeCap(ROUND);
  drawWaterLine(squeeze, wobbleSize * 0.65, -4);

  stroke(38, 54, 52, 175);
  strokeWeight(2.5);
  drawWaterLine(squeeze, wobbleSize, 0);
}

function drawWaterLine(squeeze, wobbleSize, yOffset) {
  beginShape();
  for (let p of waterLinePoints) {
    let n = noise(p.seed, frameCount * (0.018 + strawEnergy * 0.055));
    let wave = sin(p.t * TWO_PI * 2.0 + frameCount * 0.060) * strawEnergy * 3.5;
    let x = p.x;
    let y = p.y + yOffset + map(n, 0, 1, -wobbleSize, wobbleSize) * 0.34 + wave;

    y += squeeze * sin(p.t * PI) * 19;
    curveVertex(x, y);
  }
  endShape();
}

function drawRim(squeeze, wobbleSize) {
  noFill();
  stroke(31, 39, 37, 190);
  strokeWeight(2.4);
  strokeCap(ROUND);
  strokeJoin(ROUND);

  beginShape();
  for (let i = 0; i <= 54; i++) {
    let t = i / 54;
    let x = lerp(-168, 168, t);
    let y = -185 - sin(t * PI) * lerp(10, 2, squeeze);
    let n = noise(400 + t * 3, frameCount * 0.014);
    curveVertex(x, y + map(n, 0, 1, -wobbleSize, wobbleSize) * 0.16);
  }
  endShape();
}

function drawBodyOutline(squeeze, wobbleSize) {
  noFill();
  stroke(27, 32, 31, 210);
  strokeWeight(2.6);
  strokeCap(ROUND);
  strokeJoin(ROUND);
  beginBoxPath(squeeze, wobbleSize * 0.78);

  stroke(255, 255, 255, 115);
  strokeWeight(1.3);
  beginBoxPath(squeeze * 0.6, wobbleSize * 0.18);
}

function getLoudness() {
  return constrain(map(max(smoothLevel * 1.25, strawEnergy * 0.13), 0.006, 0.16, 0, 1), 0, 1);
}

function drawGuide() {
  noStroke();
  fill(48);
  textSize(14);

  if (!songStarted) {
    text("click to play straw.mp3", 30, height - 34);
  } else if (song.isPlaying()) {
    text("click to pause", 30, height - 34);
  } else {
    text("click to resume", 30, height - 34);
  }

  drawMeters();
}

function drawMeters() {
  let x = 30;
  let y = 30;
  let w = 178;
  let h = 10;

  noStroke();
  fill(48);
  textSize(13);
  text("volume", x, y);
  fill(222);
  rect(x, y + 10, w, h, 5);
  fill(42);
  rect(x, y + 10, w * constrain(smoothLevel * 8, 0, 1), h, 5);

  fill(48);
  text("straw hiss", x, y + 48);
  fill(222);
  rect(x, y + 58, w, h, 5);
  fill(42);
  rect(x, y + 58, w * constrain(strawEnergy, 0, 1), h, 5);
}

function mousePressed() {
  toggleSong();
}

function keyPressed() {
  if (key.toLowerCase() === "s") {
    userStartAudio();
    strawEnergy = 1;
    smoothLevel = 0.12;
    tremble = 1;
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

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}
