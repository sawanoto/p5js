const DURATION = 20;
const CYCLE_DURATION = 10;
const FLOWER_TEXT_SIZE = 220;
const FLOWER_SCALE = 5;
const STEM_GAP = 62;

let startedAt;
let groundY;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont('"Yu Mincho", "Hiragino Mincho ProN", serif');
  startedAt = millis();
}

function draw() {
  background(247, 245, 239);
  groundY = height * 0.72;

  const seconds = ((millis() - startedAt) / 1000) % DURATION;

  drawGround(seconds);
  if (seconds < CYCLE_DURATION) {
    drawWordCycle(seconds, "花", "話", false);
  } else {
    drawWordCycle(seconds - CYCLE_DURATION, "話", "花", true);
  }
  drawRestartGuide(seconds);
}

function drawWordCycle(seconds, sourceWord, targetWord, sourceHasPlant) {
  drawSourceWord(seconds, sourceWord, sourceHasPlant);
  drawFallingPetal(seconds, sourceHasPlant);
  drawSeedAndSprout(seconds, targetWord);
}

function drawGround(seconds) {
  const margin = min(width * 0.13, 120);

  stroke(32, 29, 25, 220);
  strokeWeight(1.5);
  line(margin, groundY, width - margin, groundY);
}

function drawSourceWord(seconds, word, sourceHasPlant) {
  const appear = easeOutCubic(progress(seconds, 0.0, 1.4));
  const tilt = easeInOutCubic(progress(seconds, 1.7, 3.0));
  const fade = 1 - easeInOutCubic(progress(seconds, 3.0, 3.65));
  const alpha = 255 * (sourceHasPlant ? 1 : appear) * fade;

  if (alpha <= 1) {
    return;
  }

  const size = FLOWER_TEXT_SIZE;
  const x = width * 0.5;
  const y = height * 0.31;

  if (sourceHasPlant) {
    drawMaturePlant(x, y, fade);
  }

  push();
  translate(x, y);
  rotate(radians(30) * tilt);
  scale(FLOWER_SCALE);
  textAlign(CENTER, CENTER);
  textSize(size);
  noStroke();
  fill(28, 25, 22, alpha);
  text(word, 0, word === "話" ? size * 0.03 : 0);

  // The pale patch makes one small stroke feel as if it has left the glyph.
  const detach = easeInOutCubic(progress(seconds, 3.0, 3.7));
  if (detach > 0) {
    fill(247, 245, 239, alpha * detach);
    ellipse(size * 0.16, size * 0.13, size * 0.19, size * 0.075);
  }
  pop();
}

function drawFallingPetal(seconds, sourceHasPlant) {
  const fall = easeInCubic(progress(seconds, 3.0, 5.4));
  const settle = progress(seconds, 5.4, 6.1);

  if (fall <= 0 || settle >= 1) {
    return;
  }

  const size = min(width, height) * 0.27;
  const startX = width * 0.5 + size * 0.04;
  const sourceY = height * 0.31;
  const startY = sourceY + size * 0.10;
  const endX = width * 0.5;
  const endY = groundY - 6;
  const spiralAngle = -HALF_PI + fall * TWO_PI * 1.35;
  const spiralRadius = size * 0.24 * sin(fall * PI);
  const x = lerp(startX, endX, fall) + cos(spiralAngle) * spiralRadius;
  const y = lerp(startY, endY, fall) + sin(spiralAngle) * spiralRadius * 0.62;
  const alpha = 255 * (1 - settle);

  push();
  translate(x, y);
  rotate(radians(30) + spiralAngle + fall * PI);
  noStroke();
  fill(36, 32, 27, alpha);
  petalShape(0, 0, size * 0.11, size * 0.035);
  pop();
}

function drawSeedAndSprout(seconds, targetWord) {
  const seedAppear = easeOutCubic(progress(seconds, 5.25, 5.8));
  const sprout = easeInOutCubic(progress(seconds, 6.0, 8.3));
  const bloom = elasticOut(progress(seconds, 8.0, 9.7));
  const x = width * 0.5;
  const stemTop = lerp(groundY - 2, height * 0.31, sprout);
  const visibleStemTop = stemTop + STEM_GAP;

  if (seedAppear > 0) {
    textAlign(CENTER, CENTER);
    textSize(30);
    noStroke();
    fill(41, 35, 28, 255 * seedAppear);
    text("種", x, groundY + 9);
  }

  if (sprout > 0) {
    stroke(42, 74, 49, 235);
    strokeWeight(2.2);
    noFill();
    drawSpiralStem(x, groundY + 3, visibleStemTop, sprout);

    const leaf = easeOutCubic(progress(seconds, 6.9, 7.8));
    drawLeaf(x - 2, lerp(groundY, visibleStemTop, 0.43), -1, leaf);
    drawLeaf(x + 3, lerp(groundY, visibleStemTop, 0.66), 1, leaf);
  }

  if (bloom > 0) {
    drawWordFlower(x, stemTop, bloom, seconds, targetWord);
  }
}

function drawSpiralStem(x, bottomY, topY, amount) {
  if (amount <= 0) {
    return;
  }

  beginShape();
  const stemSteps = 70;
  for (let i = 0; i <= stemSteps; i++) {
    const t = i / stemSteps;
    if (t > amount) {
      break;
    }

    const localT = t / amount;
    const angle = HALF_PI + localT * TWO_PI;
    const radius = 34 * sin(localT * PI);
    const stemX = x + cos(angle) * radius;
    const stemY = lerp(bottomY, topY, localT)
      + sin(angle) * radius * 0.48;
    curveVertex(stemX, stemY);
  }
  endShape();
}

function drawMaturePlant(x, topY, alphaAmount) {
  const visibleStemTop = topY + STEM_GAP;

  stroke(42, 74, 49, 235 * alphaAmount);
  strokeWeight(2.2);
  noFill();
  drawSpiralStem(x, groundY + 3, visibleStemTop, 1);

  drawLeaf(
    x - 2,
    lerp(groundY, visibleStemTop, 0.43),
    -1,
    alphaAmount
  );
  drawLeaf(
    x + 3,
    lerp(groundY, visibleStemTop, 0.66),
    1,
    alphaAmount
  );
}

function drawLeaf(x, y, direction, amount) {
  if (amount <= 0) {
    return;
  }

  push();
  translate(x, y);
  scale(direction * amount, amount);
  noStroke();
  fill(70, 101, 66, 215);
  beginShape();
  vertex(0, 0);
  bezierVertex(17, -18, 35, -14, 41, -5);
  bezierVertex(26, 4, 12, 5, 0, 0);
  endShape(CLOSE);
  pop();
}

function drawWordFlower(x, y, amount, seconds, word) {
  push();
  translate(x, y);
  rotate(sin(seconds * 0.8) * 0.025);

  textAlign(CENTER, CENTER);
  textSize(FLOWER_TEXT_SIZE);
  scale(FLOWER_SCALE * amount);
  noStroke();
  fill(30, 27, 23, 255 * constrain(amount, 0, 1));
  text(word, 0, word === "話" ? FLOWER_TEXT_SIZE * 0.03 : 0);
  pop();
}

function drawRestartGuide(seconds) {
  const alpha = seconds < 1.4 ? 75 * (1 - seconds / 1.4) : 0;
  if (alpha <= 0) {
    return;
  }

  textAlign(RIGHT, BOTTOM);
  textSize(12);
  noStroke();
  fill(55, alpha);
  text("click to restart", width - 20, height - 16);
}

function petalShape(x, y, w, h) {
  beginShape();
  vertex(x - w * 0.5, y);
  bezierVertex(x - w * 0.18, y - h, x + w * 0.28, y - h, x + w * 0.5, y);
  bezierVertex(x + w * 0.18, y + h, x - w * 0.28, y + h, x - w * 0.5, y);
  endShape(CLOSE);
}

function progress(seconds, start, end) {
  return constrain((seconds - start) / (end - start), 0, 1);
}

function easeOutCubic(x) {
  return 1 - pow(1 - x, 3);
}

function easeInCubic(x) {
  return x * x * x;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;
}

function elasticOut(x) {
  if (x === 0 || x === 1) {
    return x;
  }

  return pow(2, -10 * x) * sin((x * 10 - 0.75) * TWO_PI / 3) + 1;
}

function mousePressed() {
  startedAt = millis();
}

function touchStarted() {
  startedAt = millis();
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
