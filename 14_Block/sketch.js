let song;
let amp;

let fallingBlocks = [];
let stackedBlocks = [];
let lastHitTime = 0;
let hitInterval = 160;
let floorY;
let cameraOffset = 0;
let targetCameraOffset = 0;

function preload() {
  song = loadSound("Block.mp3");
}

function setup() {
  createCanvas(1050, 650);

  amp = new p5.Amplitude();
  amp.setInput(song);

  floorY = height - 45;
}

function draw() {
  background(250);

  let level = amp.getLevel();

  if (level > 0.035 && millis() - lastHitTime > hitInterval) {
    addFallingBlock(level);
    lastHitTime = millis();
  }

  updateFallingBlocks();
  updateCamera();

  push();
  translate(0, cameraOffset);
  drawFloor();
  drawBlocks(stackedBlocks);
  drawBlocks(fallingBlocks);
  pop();

  fill(80);
  noStroke();
  textSize(14);
  text("click to play / pause", 24, 32);
}

function addFallingBlock(level) {
  let blockSize = random(115, 165);
  let x = width / 2;

  if (stackedBlocks.length > 0) {
    let topBlock = getTopBlock();
    x = topBlock.x + random(-90, 90);
  }

  x = constrain(x, width * 0.24, width * 0.76);
  let y = -blockSize - cameraOffset;

  fallingBlocks.push({
    x: x,
    y: y,
    w: blockSize * random(0.96, 1.06),
    h: blockSize * random(0.95, 1.05),
    angle: random(-0.05, 0.05),
    speed: map(level, 0.035, 0.18, 8, 18, true),
    wobble: random(TWO_PI),
    corners: makeHandDrawnCorners(blockSize)
  });
}

function updateFallingBlocks() {
  for (let i = fallingBlocks.length - 1; i >= 0; i--) {
    let b = fallingBlocks[i];
    let landingY = getLandingY(b.x, b.w, b.h);

    b.y += b.speed;
    b.speed += 0.35;
    b.angle += sin(frameCount * 0.08 + b.wobble) * 0.002;

    if (b.y >= landingY) {
      b.y = landingY;
      stackedBlocks.push(b);
      fallingBlocks.splice(i, 1);
    }
  }

  targetCameraOffset = getCameraTarget();
}

function getLandingY(x, blockW, blockH) {
  let landingY = floorY - blockH / 2;

  for (let b of stackedBlocks) {
    let overlap = abs(x - b.x) < (blockW + b.w) * 0.4;
    if (overlap) {
      landingY = min(landingY, b.y - b.h * 0.9);
    }
  }

  return landingY;
}

function recalculateStack() {
  let oldBlocks = stackedBlocks;
  stackedBlocks = [];

  for (let b of oldBlocks) {
    b.y = getLandingY(b.x, b.w, b.h);
    stackedBlocks.push(b);
  }
}

function updateCamera() {
  targetCameraOffset = getCameraTarget();
  cameraOffset = lerp(cameraOffset, targetCameraOffset, 0.08);
}

function getCameraTarget() {
  if (stackedBlocks.length <= 3) {
    return 0;
  }

  let topBlock = getTopBlock();
  let step = getAverageStep();
  let targetTopScreenY = floorY - step * 2.25;

  return max(0, targetTopScreenY - topBlock.y);
}

function getAverageStep() {
  let total = 0;
  let count = 0;
  let start = max(0, stackedBlocks.length - 3);

  for (let i = start; i < stackedBlocks.length; i++) {
    total += stackedBlocks[i].h * 0.9;
    count++;
  }

  if (count === 0) {
    return 110;
  }

  return total / count;
}

function getTopBlock() {
  let topBlock = stackedBlocks[0];

  for (let b of stackedBlocks) {
    if (b.y < topBlock.y) {
      topBlock = b;
    }
  }

  return topBlock;
}

function drawBlocks(blocks) {
  for (let b of blocks) {
    push();
    translate(b.x, b.y);
    rotate(b.angle);

    fill(255);
    stroke(15);
    strokeWeight(3);
    strokeJoin(ROUND);
    strokeCap(ROUND);

    beginShape();
    for (let p of b.corners) {
      vertex(p.x * b.w, p.y * b.h);
    }
    endShape(CLOSE);

    pop();
  }
}

function makeHandDrawnCorners(size) {
  let jitter = 0.018;

  return [
    { x: -0.5 + random(-jitter, jitter), y: -0.5 + random(-jitter, jitter) },
    { x: 0.5 + random(-jitter, jitter), y: -0.5 + random(-jitter, jitter) },
    { x: 0.5 + random(-jitter, jitter), y: 0.5 + random(-jitter, jitter) },
    { x: -0.5 + random(-jitter, jitter), y: 0.5 + random(-jitter, jitter) }
  ];
}

function drawFloor() {
  stroke(25);
  strokeWeight(3);
  noFill();
  line(120, floorY + 2, width - 120, floorY);
}

function mousePressed() {
  userStartAudio();

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.play();
  }
}
