let song;
let amp;

let lastBuzz = 0;
let shakeAmount = 0;
let splitProgress = 0;

function preload() {
  song = loadSound("bee.mp3");
}

function setup() {
  createCanvas(600, 400);
  amp = new p5.Amplitude();
}

function draw() {
  background("lightcyan");

  if (millis() - lastBuzz > 2000) {
    song.play();

    shakeAmount = 40;
    splitProgress = 1;

    lastBuzz = millis();
  }

  shakeAmount *= 0.88;
  splitProgress *= 0.92;

  let volume = amp.getLevel();
  let volumeShake = map(volume, 0, 0.3, 0, 30);
  let totalShake = shakeAmount + volumeShake;

  let centerX = width / 2;
  let centerY = height / 2;

  let bigSize = 110;
  let smallSize = 55;

  let currentSize = lerp(bigSize, smallSize, splitProgress);
  let currentDepth = currentSize * 0.25;
  let currentSplit = splitProgress * 40;

  let angle = random(-totalShake, totalShake) * 0.01;

  if (splitProgress < 0.01) {
    let x = centerX + random(-totalShake, totalShake);
    let y = centerY + random(-totalShake, totalShake);

    drawShadow(x, y, bigSize, angle);
    drawCube(x, y, bigSize, bigSize * 0.25, angle);

  } else {
    let positions = [
      [-1, -1, -1],
      [1, -1, -1],
      [-1, 1, -1],
      [1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [-1, 1, 1],
      [1, 1, 1]
    ];

    for (let i = 0; i < positions.length; i++) {
      let px = positions[i][0];
      let py = positions[i][1];
      let pz = positions[i][2];

      let x = centerX
        + px * currentSplit
        + random(-totalShake, totalShake);

      let y = centerY
        + py * currentSplit
        + pz * currentSplit * 0.1
        + random(-totalShake, totalShake);

      drawShadow(x, y, currentSize, angle);
      drawCube(x, y, currentSize, currentDepth, angle);
    }
  }
}

function drawShadow(x, y, size, angle) {
  push();

  translate(x + 18, y + 22);
  rotate(angle);

  noStroke();
  fill(120, 120, 120, 60);

  ellipse(0, 0, size * 1.2, size * 0.45);

  pop();
}

function drawCube(x, y, size, depth, angle) {
  push();

  translate(x, y);
  rotate(angle);

  let x1 = -size / 2;
  let y1 = -size / 2;
  let x2 = size / 2;
  let y2 = -size / 2;
  let x3 = size / 2;
  let y3 = size / 2;

  let dx = depth;
  let dy = -depth;

  stroke(0);
  strokeWeight(2);

  drawBeeSide(
    x2, y2,
    x3, y3,
    x3 + dx, y3 + dy,
    x2 + dx, y2 + dy
  );

  drawBeeTop(
    x1, y1,
    x2, y2,
    x2 + dx, y2 + dy,
    x1 + dx, y1 + dy
  );

  drawBeeFront(x1, y1, size);

  pop();
}

function drawBeeFront(x, y, size) {
  let stripeCount = 6;
  let totalRatio = 0;

  for (let i = 0; i < stripeCount; i++) {
    totalRatio += i % 2 == 0 ? 1.3 : 0.5;
  }

  let currentY = y;

  for (let i = 0; i < stripeCount; i++) {
    let ratio;

    if (i % 2 == 0) {
      fill(255, 220, 0);
      ratio = 1.3;
    } else {
      fill(20);
      ratio = 0.5;
    }

    let h = size * ratio / totalRatio;

    rect(x, currentY, size, h);

    currentY += h;
  }
}

function drawBeeTop(ax, ay, bx, by, cx, cy, dx, dy) {
  let stripeCount = 6;
  let totalRatio = 0;

  for (let i = 0; i < stripeCount; i++) {
    totalRatio += i % 2 == 0 ? 1.3 : 0.5;
  }

  let currentRatio = 0;

  for (let i = 0; i < stripeCount; i++) {
    let ratio;

    if (i % 2 == 0) {
      fill(255, 220, 0);
      ratio = 1.3;
    } else {
      fill(20);
      ratio = 0.5;
    }

    let t1 = currentRatio / totalRatio;
    let t2 = (currentRatio + ratio) / totalRatio;

    let lx1 = lerp(ax, dx, t1);
    let ly1 = lerp(ay, dy, t1);

    let lx2 = lerp(bx, cx, t1);
    let ly2 = lerp(by, cy, t1);

    let lx3 = lerp(bx, cx, t2);
    let ly3 = lerp(by, cy, t2);

    let lx4 = lerp(ax, dx, t2);
    let ly4 = lerp(ay, dy, t2);

    beginShape();
    vertex(lx1, ly1);
    vertex(lx2, ly2);
    vertex(lx3, ly3);
    vertex(lx4, ly4);
    endShape(CLOSE);

    currentRatio += ratio;
  }
}

function drawBeeSide(ax, ay, bx, by, cx, cy, dx, dy) {
  let stripeCount = 6;
  let totalRatio = 0;

  for (let i = 0; i < stripeCount; i++) {
    totalRatio += i % 2 == 0 ? 1.3 : 0.5;
  }

  let currentRatio = 0;

  for (let i = 0; i < stripeCount; i++) {
    let ratio;

    if (i % 2 == 0) {
      fill(255, 220, 0);
      ratio = 1.3;
    } else {
      fill(20);
      ratio = 0.5;
    }

    let t1 = currentRatio / totalRatio;
    let t2 = (currentRatio + ratio) / totalRatio;

    let lx1 = lerp(ax, bx, t1);
    let ly1 = lerp(ay, by, t1);

    let lx2 = lerp(dx, cx, t1);
    let ly2 = lerp(dy, cy, t1);

    let lx3 = lerp(dx, cx, t2);
    let ly3 = lerp(dy, cy, t2);

    let lx4 = lerp(ax, bx, t2);
    let ly4 = lerp(ay, by, t2);

    beginShape();
    vertex(lx1, ly1);
    vertex(lx2, ly2);
    vertex(lx3, ly3);
    vertex(lx4, ly4);
    endShape(CLOSE);

    currentRatio += ratio;
  }
}