let stone;
let displayBox;
let stoneBounds;
let brownMarks = [];
let ripples = [];
let playing = false;
let scanProgress = -0.035;
let reverb;

const SCAN_SECONDS = 28;
const CELL = 14;
const NOTES = [146.83, 164.81, 196.00, 220.00, 246.94, 293.66, 329.63];

function preload() {
  stone = loadImage("Stone.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  stone.loadPixels();
  findStoneBounds();
  findBrownMarks();
  layoutStone();
  reverb = new p5.Reverb();
}

function draw() {
  drawBackground();
  updateScan();
  drawStone();
  drawActiveGlows();
  drawWaveFront();
  drawRipples();
}

function drawBackground() {
  background(8, 7, 6);
  const ctx = drawingContext;
  const glow = ctx.createRadialGradient(
    width * .5, height * .52, 10,
    width * .5, height * .52, max(width, height) * .72
  );
  glow.addColorStop(0, "rgba(91,70,52,.25)");
  glow.addColorStop(.58, "rgba(35,28,23,.13)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

function layoutStone() {
  const marginX = min(width * .075, 90);
  const marginY = min(height * .09, 75);
  const scale = min(
    (width - marginX * 2) / stoneBounds.w,
    (height - marginY * 2) / stoneBounds.h
  );
  displayBox = {
    w: stoneBounds.w * scale,
    h: stoneBounds.h * scale
  };
  displayBox.x = (width - displayBox.w) * .5;
  displayBox.y = (height - displayBox.h) * .5;
}

function drawStone() {
  push();
  drawingContext.shadowColor = "rgba(0,0,0,.9)";
  drawingContext.shadowBlur = min(width, height) * .055;
  drawingContext.shadowOffsetY = min(width, height) * .018;
  image(
    stone,
    displayBox.x, displayBox.y, displayBox.w, displayBox.h,
    stoneBounds.x, stoneBounds.y, stoneBounds.w, stoneBounds.h
  );
  pop();

  // ウェーブ通過前の領域だけをわずかに暗くする。
  const edge = displayBox.x + constrain(scanProgress, 0, 1) * displayBox.w;
  if (scanProgress < 1) {
    const ctx = drawingContext;
    ctx.save();
    ctx.beginPath();
    ctx.rect(edge, displayBox.y, displayBox.x + displayBox.w - edge, displayBox.h);
    ctx.clip();
    tint(93, 84, 76, 105);
    image(
      stone,
      displayBox.x, displayBox.y, displayBox.w, displayBox.h,
      stoneBounds.x, stoneBounds.y, stoneBounds.w, stoneBounds.h
    );
    noTint();
    ctx.restore();
  }
}

function updateScan() {
  if (!playing) return;

  scanProgress += deltaTime / (SCAN_SECONDS * 1000);

  if (scanProgress > 1.04) {
    scanProgress = -0.04;
    ripples = [];
    for (const mark of brownMarks) mark.played = false;
    return;
  }

  for (const mark of brownMarks) {
    const wave = waveProgressAt(mark.ny);
    // うねりを含めた「この高さの波」が到達した時点で発音する。
    // 基準位置との比較を入れると、後方へ湾曲した部分が取りこぼされる。
    if (!mark.played && wave >= mark.nx) {
      mark.played = true;
      mark.hitAt = millis();
      playStone(mark);
      ripples.push({
        x: mark.nx,
        y: mark.ny,
        life: 1,
        strength: mark.strength
      });
    }
  }
}

function waveProgressAt(ny) {
  const t = millis() * .001;
  return scanProgress
    + sin(ny * TWO_PI * 1.8 + t * .78) * .018
    + sin(ny * TWO_PI * 4.7 - t * .41) * .006;
}

function drawWaveFront() {
  if (scanProgress < 0 || scanProgress > 1) return;

  noFill();
  strokeCap(ROUND);
  for (let glow = 4; glow >= 0; glow--) {
    stroke(236, 180, 126, glow === 0 ? 185 : 12);
    strokeWeight(glow === 0 ? 1.1 : glow * 3.7);
    let drawing = false;

    for (let sy = 0; sy < stoneBounds.h; sy += 4) {
      const ny = sy / stoneBounds.h;
      const nx = waveProgressAt(ny);
      const x = floor(stoneBounds.x + nx * stoneBounds.w);
      const y = stoneBounds.y + sy;
      if (isStonePixel(x, y)) {
        const sx = displayBox.x + nx * displayBox.w;
        const sy = displayBox.y + ny * displayBox.h;
        if (!drawing) {
          beginShape();
          drawing = true;
        }
        vertex(sx, sy);
      } else if (drawing) {
        endShape();
        drawing = false;
      }
    }
    if (drawing) endShape();
  }
}

function drawRipples() {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    const x = displayBox.x + r.x * displayBox.w;
    const y = displayBox.y + r.y * displayBox.h;
    const radius = map(r.life, 1, 0, 3, 32 + r.strength * 18);
    noFill();
    stroke(219, 142, 82, 150 * r.life);
    strokeWeight(.8 + r.strength * .7);
    circle(x, y, radius);
    r.life -= deltaTime * .00135;
    if (r.life <= 0) ripples.splice(i, 1);
  }
}

function drawActiveGlows() {
  push();
  blendMode(SCREEN);
  noStroke();

  for (const mark of brownMarks) {
    if (!mark.hitAt) continue;
    const age = (millis() - mark.hitAt) / 1000;
    if (age > 1.45) continue;

    const life = pow(1 - age / 1.45, 2);
    const attack = constrain(age / .07, 0, 1);
    const glow = life * attack;
    const x = displayBox.x + mark.nx * displayBox.w;
    const y = displayBox.y + mark.ny * displayBox.h;
    const size = min(displayBox.w, displayBox.h)
      * (.025 + mark.strength * .035) * (1 + age * .22);

    // 石の内側から滲むような、暖色の発光。
    fill(176, 82, 31, 18 * glow);
    circle(x, y, size * 2.8);
    fill(226, 129, 59, 32 * glow);
    circle(x, y, size * 1.75);
    fill(255, 207, 143, 92 * glow);
    circle(x, y, size * .48);
    fill(255, 239, 210, 175 * glow);
    circle(x, y, max(2.2, size * .105));
  }

  blendMode(BLEND);
  pop();
}

function playStone(mark) {
  const noteIndex = constrain(
    floor(map(mark.ny, .08, .92, NOTES.length - 1, 0)),
    0,
    NOTES.length - 1
  );
  const base = NOTES[noteIndex] * (1 + map(mark.warmth, 0, 1, -.018, .018));
  const pan = map(mark.nx, 0, 1, -.78, .78);
  const volume = map(mark.strength, 0, 1, .018, .058);

  // わずかに不協和な倍音が、石を打ったときの硬い共鳴を作る。
  const partials = [1, 2.71, 4.16];
  const levels = [1, .33, .13];
  for (let i = 0; i < partials.length; i++) {
    const osc = new p5.Oscillator(i === 0 ? "sine" : "triangle");
    const env = new p5.Envelope();
    osc.freq(base * partials[i]);
    osc.pan(pan);
    osc.amp(0);
    osc.start();
    env.setADSR(.001, .025 + i * .012, .015, .34 + i * .08);
    env.setRange(volume * levels[i], 0);
    env.play(osc);
    if (i === 0) reverb.process(osc, 1.7, 1.35);
    setTimeout(() => {
      osc.stop();
      if (osc.dispose) osc.dispose();
    }, 850);
  }

  // 短いノイズは表面のざらつき。
  const noise = new p5.Noise("white");
  const filter = new p5.BandPass();
  const noiseEnv = new p5.Envelope();
  noise.disconnect();
  noise.connect(filter);
  filter.freq(base * 5.2);
  filter.res(8);
  noise.pan(pan);
  noise.amp(0);
  noise.start();
  noiseEnv.setADSR(.001, .012, 0, .055);
  noiseEnv.setRange(volume * .42, 0);
  noiseEnv.play(noise);
  setTimeout(() => {
    noise.stop();
    if (noise.dispose) noise.dispose();
    if (filter.dispose) filter.dispose();
  }, 180);
}

function findBrownMarks() {
  const cols = ceil(stone.width / CELL);
  const rows = ceil(stone.height / CELL);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let brownCount = 0;
      let stoneCount = 0;
      let warmthSum = 0;

      for (let oy = 0; oy < CELL; oy += 2) {
        for (let ox = 0; ox < CELL; ox += 2) {
          const x = gx * CELL + ox;
          const y = gy * CELL + oy;
          if (x >= stone.width || y >= stone.height) continue;
          const i = 4 * (y * stone.width + x);
          const r = stone.pixels[i];
          const g = stone.pixels[i + 1];
          const b = stone.pixels[i + 2];
          if (isStoneColor(r, g, b)) stoneCount++;
          if (isBrownColor(r, g, b)) {
            brownCount++;
            warmthSum += constrain((r - b) / 115, 0, 1);
          }
        }
      }

      if (brownCount >= 2 && stoneCount >= 6) {
        const px = gx * CELL + CELL * .5;
        const py = gy * CELL + CELL * .5;
        if (px < stoneBounds.x || px > stoneBounds.x + stoneBounds.w
          || py < stoneBounds.y || py > stoneBounds.y + stoneBounds.h) continue;
        brownMarks.push({
          nx: (px - stoneBounds.x) / stoneBounds.w,
          ny: (py - stoneBounds.y) / stoneBounds.h,
          strength: constrain(map(brownCount, 2, 20, .10, 1), .10, 1),
          warmth: warmthSum / brownCount,
          played: false
        });
      }
    }
  }

  // 上下5帯から均等に選び、濃い模様が多い上側への偏りを防ぐ。
  const candidates = brownMarks.slice();
  const selected = [];
  const bandCount = 5;
  const marksPerBand = 40;
  for (let band = 0; band < bandCount; band++) {
    const bandMarks = candidates
      .filter(mark => floor(constrain(mark.ny, 0, .9999) * bandCount) === band)
      .sort((a, b) => b.strength - a.strength);
    let added = 0;
    for (const mark of bandMarks) {
      if (selected.every(other =>
        dist(mark.nx, mark.ny, other.nx, other.ny) > .016
      )) {
        selected.push(mark);
        added++;
      }
      if (added >= marksPerBand) break;
    }
  }
  brownMarks = selected;
  brownMarks.sort((a, b) => a.nx - b.nx);
}

function findStoneBounds() {
  let minX = stone.width;
  let minY = stone.height;
  let maxX = 0;
  let maxY = 0;

  // 暗い背景から十分離れた明るさを持つ画素を石として囲む。
  for (let y = 0; y < stone.height; y += 4) {
    for (let x = 0; x < stone.width; x += 4) {
      const i = 4 * (y * stone.width + x);
      const r = stone.pixels[i];
      const g = stone.pixels[i + 1];
      const b = stone.pixels[i + 2];
      if (r + g + b > 390 && max(r, g, b) > 145) {
        minX = min(minX, x);
        minY = min(minY, y);
        maxX = max(maxX, x);
        maxY = max(maxY, y);
      }
    }
  }

  const pad = 18;
  minX = max(0, minX - pad);
  minY = max(0, minY - pad);
  maxX = min(stone.width - 1, maxX + pad);
  maxY = min(stone.height - 1, maxY + pad);
  stoneBounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function isBrownColor(r, g, b) {
  const maxChannel = max(r, g, b);
  const minChannel = min(r, g, b);
  const saturation = maxChannel - minChannel;
  return r > 72 && r < 225 && r > g * 1.10 && g > b * .95
    && r - b > 25 && saturation > 28;
}

function isStoneColor(r, g, b) {
  return r + g + b > 260 && max(r, g, b) > 105;
}

function isStonePixel(x, y) {
  if (x < 0 || x >= stone.width || y < 0 || y >= stone.height) return false;
  const i = 4 * (floor(y) * stone.width + floor(x));
  return isStoneColor(stone.pixels[i], stone.pixels[i + 1], stone.pixels[i + 2]);
}

function togglePlay() {
  userStartAudio();
  playing = !playing;
  const guide = document.getElementById("guide");
  guide.classList.add("started");
  guide.textContent = playing
    ? "クリック：一時停止　　R：はじめから"
    : "クリックして再開";
}

function resetScan() {
  scanProgress = -0.035;
  ripples = [];
  for (const mark of brownMarks) {
    mark.played = false;
    mark.hitAt = 0;
  }
}

function mousePressed() {
  togglePlay();
}

function touchStarted() {
  togglePlay();
  return false;
}

function keyPressed() {
  if (key === " ") togglePlay();
  if (key === "r" || key === "R") resetScan();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutStone();
}
