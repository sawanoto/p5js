let brushing;
let amp;
let fft;

let bubbles = [];
let rowBubbles = [];
let rowOffsets = [];
let rowSlots = [];
let rowSwaps = [];
let started = false;
let levelSmooth = 0;
let brushEnergy = 0;
let scrapeEnergy = 0;

function preload() {
  brushing = loadSound("brushing.mp3");
}

function setup() {
  createCanvas(900, 650);
  pixelDensity(1);
  textFont("sans-serif");

  amp = new p5.Amplitude(0.86);
  fft = new p5.FFT(0.82, 1024);
  amp.setInput(brushing);
  fft.setInput(brushing);

  makeBubbles();
}

function draw() {
  updateAudio();
  drawMouthFoamBackground();
  drawBubbleField();
  drawFrictionMist();
  drawGuide();
}

function makeBubbles() {
  bubbles = [];
  rowBubbles = [];
  rowOffsets = [];
  rowSlots = [];
  rowSwaps = [];

  let gap = 32;
  let margin = 28;

  for (let row = 0, y = margin; y <= height - margin; row++, y += gap) {
    rowOffsets[row] = random(-width * 0.08, width * 0.08);
    rowBubbles[row] = [];
    rowSlots[row] = [];
    rowSwaps[row] = null;

    for (let col = 0, x = margin; x <= width - margin; col++, x += gap) {
      let stagger = (row % 2) * gap * 0.5;
      let bx = x + stagger + random(-1.5, 1.5);
      let by = y + random(-1.5, 1.5);

      if (bx > width - margin) {
        continue;
      }

      let side = (col + row) % 2 === 0 ? -1 : 1;

      let bubble = {
        x: bx,
        y: by,
        row: row,
        col: col,
        slot: col,
        r: randomBubbleRadius(),
        side: side,
        seed: random(1000),
        weight: random(0.72, 1.18),
        shine: random(0.35, 1.0)
      };

      bubbles.push(bubble);
      rowBubbles[row].push(bubble);
      rowSlots[row][col] = { x: bx, y: by };
    }
  }
}

function updateAudio() {
  if (!brushing.isPlaying()) {
    levelSmooth *= 0.93;
    brushEnergy = lerp(brushEnergy, 0, 0.08);
    scrapeEnergy = lerp(scrapeEnergy, 0, 0.12);
    return;
  }

  let level = amp.getLevel();
  levelSmooth = lerp(levelSmooth, level, 0.30);

  fft.analyze();
  let mid = fft.getEnergy(450, 1900);
  let high = fft.getEnergy(1900, 7200);
  let scratch = map(high * 0.74 + mid * 0.26, 18, 160, 0, 1, true);
  let loudness = map(levelSmooth, 0.003, 0.10, 0, 1, true);

  brushEnergy = lerp(brushEnergy, max(scratch, loudness * 0.78), 0.42);
  scrapeEnergy = lerp(scrapeEnergy, scratch, 0.54);
}

function randomBubbleRadius() {
  let roll = random();

  if (roll < 0.18) {
    return random(5.5, 8.5);
  }

  if (roll > 0.78) {
    return random(16.0, 22.0);
  }

  return random(8.5, 16.0);
}

function drawMouthFoamBackground() {
  background(255);
}

function drawBubbleField() {
  let split = easeOutCubic(brushEnergy);
  let scratch = scrapeEnergy;
  let time = frameCount;
  let positions = [];

  advanceRowOffsets();
  updateRowSwaps();
  noStroke();

  for (let b of bubbles) {
    let slot = rowSlots[b.row][b.slot];
    let rowDirection = getRowDirection(b.row);
    let swapMotion = getSwapMotion(b);
    let conveyorX = wrapCanvasX(swapMotion.x + rowOffsets[b.row]);
    let localWave = sin(time * (0.15 + scratch * 0.30) + b.row * 0.42 + b.seed);
    let quickRub = sin(time * 0.92 + b.row * 0.34);
    let n = noise(b.seed, time * 0.018);
    let zone = noise(conveyorX * 0.008, slot.y * 0.012, time * 0.010);
    let active = smoothstep(0.28, 0.82, zone + scratch * 0.42);

    let sidePush = b.side * split * b.weight * active * 7;
    let rubX = b.side * quickRub * scratch * active * 1.8;
    let streamJitter = rowDirection * scratch * active * sin(time * 0.21 + b.seed) * 2.0;
    let driftX = (n - 0.5) * 1.1;
    let rubY = localWave * scratch * active * 0.6;

    positions.push({
      bubble: b,
      x: conveyorX + sidePush + rubX + streamJitter + driftX,
      y: slot.y + swapMotion.y + rubY,
      homeY: slot.y + swapMotion.y,
      r: b.r,
      active: active,
      squash: 1,
      alpha: 118 + b.shine * 84 + active * scratch * 48
    });
  }

  resolveBubbleCollisions(positions);

  for (let p of positions) {
    let b = p.bubble;

    drawSingleBubble(p.x, p.y, p.r, p.squash, p.alpha, b.side);

    if (p.active > 0.55 && scratch > 0.08) {
      drawContactSparkle(p.x - b.side * p.r * 1.8, p.y, scratch * p.active);
    }
  }
}

function updateRowSwaps() {
  let motion = max(brushEnergy, scrapeEnergy);

  for (let row = 0; row < rowBubbles.length; row++) {
    let swap = rowSwaps[row];

    if (swap) {
      let progress = (millis() - swap.startTime) / swap.duration;
      if (progress >= 1) {
        swap.big.slot = swap.frontSlot;
        swap.small.slot = swap.behindSlot;
        rowSwaps[row] = null;
      }
      continue;
    }

    if (motion < 0.20 || frameCount % 7 !== row % 7) {
      continue;
    }

    startBubbleSortSwap(row, motion);
  }
}

function startBubbleSortSwap(row, motion) {
  let direction = getRowDirection(row);
  let rowItems = rowBubbles[row];
  let candidates = [];

  for (let i = 0; i < rowItems.length - 1; i++) {
    let left = findBubbleInSlot(rowItems, i);
    let right = findBubbleInSlot(rowItems, i + 1);

    if (!left || !right) {
      continue;
    }

    let behind = direction < 0 ? right : left;
    let front = direction < 0 ? left : right;

    if (behind.r > front.r * 1.08) {
      candidates.push({ behind: behind, front: front });
    }
  }

  if (candidates.length === 0) {
    return;
  }

  let chosen = candidates[floor(random(candidates.length))];
  rowSwaps[row] = {
    big: chosen.behind,
    small: chosen.front,
    behindSlot: chosen.behind.slot,
    frontSlot: chosen.front.slot,
    startTime: millis(),
    duration: lerp(760, 420, constrain(motion, 0, 1)),
    arcSign: row % 2 === 0 ? -1 : 1
  };
}

function findBubbleInSlot(rowItems, slotIndex) {
  for (let b of rowItems) {
    if (b.slot === slotIndex) {
      return b;
    }
  }

  return null;
}

function getSwapMotion(b) {
  let swap = rowSwaps[b.row];
  let slot = rowSlots[b.row][b.slot];

  if (!swap || (b !== swap.big && b !== swap.small)) {
    return { x: slot.x, y: 0 };
  }

  let progress = easeInOutCubic(constrain((millis() - swap.startTime) / swap.duration, 0, 1));
  let fromSlot = b === swap.big ? swap.behindSlot : swap.frontSlot;
  let toSlot = b === swap.big ? swap.frontSlot : swap.behindSlot;
  let from = rowSlots[b.row][fromSlot];
  let to = rowSlots[b.row][toSlot];
  let arc = 0;

  if (b === swap.small) {
    arc = sin(progress * PI) * (swap.big.r + swap.small.r) * 0.72 * swap.arcSign;
  }

  return {
    x: lerp(from.x, to.x, progress),
    y: arc
  };
}

function advanceRowOffsets() {
  let motion = max(brushEnergy, scrapeEnergy * 0.85);

  if (motion < 0.01) {
    return;
  }

  let baseSpeed = motion * 2.6;

  for (let row = 0; row < rowOffsets.length; row++) {
    let direction = getRowDirection(row);
    let rowVariation = 0.72 + noise(row * 10.5) * 0.62;
    let scratchPulse = sin(frameCount * 0.26 + row * 0.7) * scrapeEnergy * 0.7;

    rowOffsets[row] += direction * (baseSpeed * rowVariation + scratchPulse);
    rowOffsets[row] = wrapOffset(rowOffsets[row]);
  }
}

function getRowDirection(row) {
  return row % 2 === 0 ? -1 : 1;
}

function wrapCanvasX(x) {
  let pad = 34;
  let span = width + pad * 2;
  let wrapped = (x + pad) % span;

  if (wrapped < 0) {
    wrapped += span;
  }

  return wrapped - pad;
}

function wrapOffset(offset) {
  let pad = 34;
  let span = width + pad * 2;
  let wrapped = offset % span;

  if (wrapped < -pad) {
    wrapped += span;
  } else if (wrapped > width + pad) {
    wrapped -= span;
  }

  return wrapped;
}

function resolveBubbleCollisions(items) {
  let cellSize = 46;

  for (let pass = 0; pass < 3; pass++) {
    let grid = new Map();

    for (let i = 0; i < items.length; i++) {
      let p = items[i];
      let key = getCellKey(floor(p.x / cellSize), floor(p.y / cellSize));

      if (!grid.has(key)) {
        grid.set(key, []);
      }
      grid.get(key).push(i);
    }

    for (let i = 0; i < items.length; i++) {
      let p = items[i];
      let cx = floor(p.x / cellSize);
      let cy = floor(p.y / cellSize);

      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          let neighbors = grid.get(getCellKey(cx + ox, cy + oy));
          if (!neighbors) {
            continue;
          }

          for (let neighborIndex of neighbors) {
            if (neighborIndex <= i) {
              continue;
            }

            separateBubbles(p, items[neighborIndex]);
          }
        }
      }

      keepBubbleInside(p);
    }
  }
}

function separateBubbles(a, b) {
  let visualRadiusA = a.r * 1.12;
  let visualRadiusB = b.r * 1.12;
  let minDist = visualRadiusA + visualRadiusB + 0.8;
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) {
    return;
  }

  let dist = sqrt(max(distSq, 0.0001));
  let push = (minDist - dist) * 0.5;
  let nx = dx / dist;
  let ny = dy / dist;

  a.x -= nx * push;
  a.y -= ny * push * 0.18;
  b.x += nx * push;
  b.y += ny * push * 0.18;
}

function keepBubbleInside(p) {
  let r = p.r * 1.2;
  p.x = constrain(p.x, -r, width + r);
  p.y = lerp(p.y, p.homeY, 0.45);
  p.y = constrain(p.y, r, height - r);
}

function getCellKey(x, y) {
  return x + "," + y;
}

function drawSingleBubble(x, y, r, squash, alpha, side) {
  push();
  translate(x, y);
  scale(squash, 1 / squash);

  stroke(20, 24, 24, 210);
  strokeWeight(1.25);
  fill(255, 255, 255, alpha * 0.86);
  ellipse(0, 0, r * 2.2, r * 2.2);

  stroke(20, 24, 24, 80);
  strokeWeight(0.8);
  fill(255, 255, 255, alpha * 0.34);
  ellipse(side * r * 0.16, r * 0.10, r * 1.55, r * 1.55);

  noStroke();
  fill(255, 255, 255, alpha);
  ellipse(-r * 0.35, -r * 0.38, max(1.1, r * 0.48), max(1.1, r * 0.35));
  pop();
}

function drawContactSparkle(x, y, amount) {
  stroke(255, 255, 255, 145 * amount);
  strokeWeight(1);
  line(x - 3, y, x + 3, y);
  line(x, y - 2, x, y + 2);
  noStroke();
}

function drawFrictionMist() {
  let amount = scrapeEnergy;
  if (amount < 0.02) {
    return;
  }

  blendMode(SCREEN);
  noStroke();

  for (let i = 0; i < 80; i++) {
    let x = noise(i * 4.7, frameCount * 0.035) * width;
    let y = noise(i * 3.1 + 99, frameCount * 0.030) * height;
    let streak = sin(frameCount * 0.95 + i) * amount * 24;
    fill(255, 255, 255, 19 * amount);
    ellipse(x + streak, y, 24 + amount * 58, 3 + amount * 9);
  }

  fill(255, 255, 255, 12 * amount);
  rect(0, 0, width, height);
  blendMode(BLEND);
}

function drawGuide() {
  fill(30, 56, 58, 150);
  noStroke();
  textSize(14);
  textAlign(LEFT, BASELINE);

  if (!started) {
    text("click to play brushing.mp3", 28, height - 32);
  } else if (brushing.isPlaying()) {
    text("click to pause", 28, height - 32);
  } else {
    text("click to resume", 28, height - 32);
  }

  drawMeters();
}

function drawMeters() {
  let x = 28;
  let y = 28;
  let w = 170;
  let h = 9;

  fill(30, 56, 58, 140);
  textSize(12);
  text("volume", x, y);
  fill(255, 255, 255, 120);
  rect(x, y + 10, w, h, 5);
  fill(80, 158, 166, 170);
  rect(x, y + 10, w * constrain(levelSmooth * 8, 0, 1), h, 5);

  fill(30, 56, 58, 140);
  text("brushing", x, y + 44);
  fill(255, 255, 255, 120);
  rect(x, y + 54, w, h, 5);
  fill(80, 158, 166, 170);
  rect(x, y + 54, w * constrain(brushEnergy, 0, 1), h, 5);
}

function mousePressed() {
  toggleBrushing();
}

function keyPressed() {
  if (key.toLowerCase() === "s") {
    brushEnergy = 1;
    scrapeEnergy = 1;
    levelSmooth = 0.12;
  }
}

function toggleBrushing() {
  userStartAudio();
  started = true;

  if (brushing.isPlaying()) {
    brushing.pause();
  } else {
    brushing.play();
  }
}

function easeOutCubic(t) {
  return 1 - pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2;
}

function smoothstep(edge0, edge1, x) {
  let t = constrain((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
