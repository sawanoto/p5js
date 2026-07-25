let seedSheet;
let audioContext = null;
let masterGain = null;
let compressor = null;
let soundStarted = false;
let cells = [];
let pressureWaves = [];
let layout = { x: 0, y: 0, w: 0, h: 0, scale: 1 };

// PNG内の各実：中心x, 中心y, 切り抜き幅, 切り抜き高さ, BPM, 位相, 音程
const seedData = [
  [112, 527, 150, 202, 72, .00, 54],
  [305, 536, 132, 180, 64, .19, 61],
  [511, 526, 154, 207, 78, .43, 49],
  [704, 528, 137, 200, 68, .67, 57],
  [908, 535, 128, 187, 74, .91, 52],
  [1188, 538, 170, 187, 61, 1.17, 46],
  [1405, 540, 160, 184, 70, 1.43, 59]
];

let hearts = [];

function preload() {
  seedSheet = loadImage('CamelliaSeed.png');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  frameRate(60);
  imageMode(CENTER);
  hearts = seedData.map((d, i) => ({
    sx: d[0], sy: d[1], sw: d[2], sh: d[3],
    bpm: d[4], phase: d[5], tone: d[6],
    index: i, lastCycle: -1, nearness: 0, energy: 0
  }));
  for (let i = 0; i < 190; i++) cells.push(makeCell(i));
  updateLayout();
}

function draw() {
  const now = millis() * .001;
  drawCirculatoryBackground(now);
  drawCellMembranes(now);

  let closest = Infinity;
  for (const heart of hearts) {
    const p = heartScreenPosition(heart);
    const d = dist(mouseX, mouseY, p.x, p.y);
    closest = min(closest, d);
    heart.nearness = constrain(1 - d / max(180, p.w * 1.7), 0, 1);

    const cycle = (now + heart.phase) * heart.bpm / 60;
    const cycleNumber = floor(cycle);
    const f = cycle - cycleNumber;
    const first = exp(-pow((f - .075) / .055, 2));
    const second = .58 * exp(-pow((f - .245) / .065, 2));
    heart.energy = max(first, second);

    if (cycleNumber !== heart.lastCycle) {
      heart.lastCycle = cycleNumber;
      pressureWaves.push({ x: p.x, y: p.y, age: 0, strength: .45 + heart.nearness });
      if (soundStarted) playHeartbeat(heart, heart.nearness);
    }
    drawHeart(heart, p, first, second);
  }

  drawPressureWaves();
  drawForegroundBloodCells(now);
  drawMouseAura();

  if (soundStarted) {
    masterGain.gain.setTargetAtTime(closest < 260 ? 1.05 : .72, audioContext.currentTime, .08);
  }
}

function drawCirculatoryBackground(t) {
  // 淡い羊水のような、温かいピンクの空間。
  background(247, 207, 218);
  noStroke();
  for (let r = max(width, height) * 1.35; r > 30; r -= 65) {
    const a = map(r, 30, max(width, height) * 1.35, 7, 0);
    fill(255, 241, 246, a);
    ellipse(width * .5, height * .48, r * 1.55, r);
  }

  drawBackgroundCells(t);
}

function drawCellMembranes(t) {
  // 各実の中間に境界を置き、7つの柔らかな細胞室をつくる。
  const centers = hearts.map(h => heartScreenPosition(h).x);
  const edges = [max(14, centers[0] - (centers[1] - centers[0]) * .52)];
  for (let i = 0; i < centers.length - 1; i++) {
    edges.push((centers[i] + centers[i + 1]) * .5);
  }
  edges.push(min(width - 14, centers[6] + (centers[6] - centers[5]) * .52));

  // 各細胞膜の内側を、淡い水の帯と光の粒が循環する。
  for (let i = 0; i < 7; i++) {
    drawWaterChamber(edges[i], edges[i + 1], i, t);
  }
}

function drawWaterChamber(left, right, index, t) {
  const chamberWidth = right - left;
  const center = (left + right) * .5;
  noFill();
  strokeCap(ROUND);

  for (let band = 0; band < 5; band++) {
    const baseY = height * (.25 + band * .13);
    const phase = t * (.35 + band * .04) + index * .7 + band;
    const travel = sin(phase) * chamberWidth * .09;
    const alpha = 24 + band * 4;
    stroke(
      band % 2 ? 190 : 235,
      band % 2 ? 218 : 229,
      band % 2 ? 238 : 250,
      alpha
    );
    strokeWeight(10 + band * 2);
    bezier(
      left + 8, baseY,
      center - chamberWidth * .16 + travel, baseY - 35,
      center + chamberWidth * .16 + travel, baseY + 35,
      right - 8, baseY
    );
    stroke(255, 255, 255, 38);
    strokeWeight(1);
    bezier(
      left + 8, baseY,
      center - chamberWidth * .16 + travel, baseY - 35,
      center + chamberWidth * .16 + travel, baseY + 35,
      right - 8, baseY
    );
  }

  // 水中を漂う小さな気泡。
  noStroke();
  for (let n = 0; n < 8; n++) {
    const u = (t * (.025 + index * .002) + n * .137 + index * .11) % 1;
    const x = lerp(left + 12, right - 12, u);
    const y = height * (.18 + ((n * .173 + index * .09) % .68)) + sin(t + n) * 6;
    fill(255, 255, 255, 48);
    circle(x, y, 2 + n % 3);
  }
}

function makeCell(i) {
  return {
    lane: i % 7 - 3,
    u: random(),
    speed: random(.018, .052),
    size: random(3, 10),
    offset: random(-22, 22),
    alpha: random(35, 125),
    depth: random() < .72 ? 0 : 1
  };
}

function cellPosition(c, t) {
  let u = (c.u + t * c.speed * (c.lane < 0 ? -1 : 1) + 10) % 1;
  const laneY = height * .5 + c.lane * max(35, height * .065);
  const x = lerp(-40, width + 40, u);
  const y = laneY + sin(u * TWO_PI * 1.7 + c.lane) * height * .095 + c.offset;
  return { x, y, u };
}

function drawBackgroundCells(t) {
  noStroke();
  for (const c of cells) {
    if (c.depth) continue;
    const p = cellPosition(c, t);
    fill(245, 121, 164, c.alpha * .55);
    ellipse(p.x, p.y, c.size * 1.8, c.size);
    fill(255, 201, 222, c.alpha * .48);
    ellipse(p.x, p.y, c.size * .65, c.size * .34);
  }
}

function drawForegroundBloodCells(t) {
  noStroke();
  for (const c of cells) {
    if (!c.depth) continue;
    const p = cellPosition(c, t);
    const nearBoost = nearestHeartEnergy(p.x, p.y);
    fill(246, 104 + nearBoost * 25, 157, c.alpha * .8);
    push();
    translate(p.x, p.y);
    rotate(sin(p.u * TWO_PI * 3 + c.lane) * .45);
    ellipse(0, 0, c.size * 2.1, c.size);
    fill(255, 190, 215, c.alpha * .65);
    ellipse(0, 0, c.size * .85, c.size * .38);
    pop();
  }
}

function nearestHeartEnergy(x, y) {
  let e = 0;
  for (const h of hearts) {
    const p = heartScreenPosition(h);
    const influence = constrain(1 - dist(x, y, p.x, p.y) / 180, 0, 1);
    e = max(e, h.energy * influence);
  }
  return e;
}

function drawHeart(heart, p, first, second) {
  const focus = pow(heart.nearness, 1.5);
  const pulse = first * (.035 + focus * .075) + second * (.018 + focus * .038);
  const sx = 1 + pulse * (1 + heart.index % 3 * .08);
  const sy = 1 + pulse * (1.16 - heart.index % 2 * .10);

  // 鼓動が強い瞬間、実の奥に血液を押し出す光を置く。
  noStroke();
  fill(255, 180, 211, 18 + 38 * focus * heart.energy);
  ellipse(p.x, p.y + p.h * .05, p.w * (1.25 + heart.energy * .2), p.h * (1.05 + heart.energy * .2));

  push();
  translate(p.x, p.y + p.h * .5);
  scale(sx, sy);
  translate(0, -p.h * .5);
  image(
    seedSheet, 0, 0, p.w, p.h,
    heart.sx - heart.sw / 2, heart.sy - heart.sh / 2, heart.sw, heart.sh
  );
  pop();
}

function drawPressureWaves() {
  for (let i = pressureWaves.length - 1; i >= 0; i--) {
    const w = pressureWaves[i];
    w.age += deltaTime / 1000;
    const radius = 25 + w.age * 230;
    const alpha = 25 * (1 - w.age / 1.15) * w.strength;
    noFill();
    stroke(255, 211, 230, max(0, alpha));
    strokeWeight(1 + w.strength * .6);
    ellipse(w.x, w.y, radius * 1.7, radius);
    if (w.age > 1.15) pressureWaves.splice(i, 1);
  }
}

function drawMouseAura() {
  if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
  noFill();
  stroke(255, 250, 253, 65);
  strokeWeight(1);
  circle(mouseX, mouseY, 36 + sin(millis() * .003) * 4);
}

function playHeartbeat(heart, near) {
  const presence = .085 + pow(near, 1.8) * .58;
  const pan = map(heart.sx, 0, seedSheet.width, -.82, .82);
  makeThump(heart.tone, presence, pan, 0);
  makeThump(heart.tone * .82, presence * .62, pan, .17);
}

function makeThump(frequency, volume, pan, delay) {
  const t = audioContext.currentTime + delay;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const panner = audioContext.createStereoPanner();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency * 1.35, t);
  osc.frequency.exponentialRampToValueAtTime(frequency * .62, t + .14);
  filter.type = 'lowpass';
  filter.frequency.value = 185;
  panner.pan.value = pan;
  gain.gain.setValueAtTime(.0001, t);
  gain.gain.exponentialRampToValueAtTime(max(.001, volume), t + .018);
  gain.gain.exponentialRampToValueAtTime(.0001, t + .19);
  osc.connect(filter).connect(gain).connect(panner).connect(masterGain);
  osc.start(t);
  osc.stop(t + .22);
}

function startSound() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioContext.createGain();
    compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 5;
    compressor.attack.value = .008;
    compressor.release.value = .22;
    masterGain.gain.value = .78;
    masterGain.connect(compressor);
    compressor.connect(audioContext.destination);
  }
  audioContext.resume();
  soundStarted = true;
  document.getElementById('guide').classList.add('started');
}

function mousePressed() { startSound(); }
function touchStarted() { startSound(); return false; }

function heartScreenPosition(h) {
  return {
    x: layout.x + h.sx * layout.scale,
    y: layout.y + h.sy * layout.scale,
    w: h.sw * layout.scale,
    h: h.sh * layout.scale
  };
}

function updateLayout() {
  // 7つすべてが常に画面内に収まるサイズにする。
  layout.scale = min(width / seedSheet.width, height / seedSheet.height) * .94;
  layout.w = seedSheet.width * layout.scale;
  layout.h = seedSheet.height * layout.scale;
  layout.x = (width - layout.w) / 2;
  layout.y = (height - layout.h) / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateLayout();
}
