let banana;
let displayBox;
let spots = [];
let ripples = [];
let creatureLayer;
let playing = false;
let scanProgress = 0;
let lastProgress = 0;
let delayFx;

const SCAN_SECONDS = 24;
const SAMPLE_STEP = 4;
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];

function preload() {
  banana = loadImage("Banana.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  banana.loadPixels();
  findBrownSpots();
  layoutBanana();
  delayFx = new p5.Delay();
}

function draw() {
  drawBackground();
  updateScan();
  drawBananaScene();
}

function drawBananaScene() {
  const motion = creatureMotion();
  push();
  translate(width * .5 + motion.x, height * .5 + motion.y);
  rotate(motion.angle);
  scale(motion.scaleX, motion.scaleY);
  translate(-width * .5, -height * .5);
  drawBanana();
  drawCreatureInside();
  drawSpotHeartbeats();
  drawWaveFront();
  drawRipples();
  pop();
}

function creatureMotion() {
  const t = millis() * .001;
  const energy = playing ? 1 : .22;
  const beat = humanHeartbeat(t);
  return {
    x: sin(t * .39) * displayBox.w * .008 * energy,
    y: (sin(t * .71) * displayBox.h * .008 - beat * displayBox.h * .009) * energy,
    angle: sin(t * .31) * .008 * energy,
    scaleX: 1 + beat * .006 * energy,
    scaleY: 1 + beat * .018 * energy
  };
}

function humanHeartbeat(t) {
  // 1.18秒の中に強い一拍と小さな二拍目を置く。
  const phase = (t % 1.18) / 1.18;
  const first = exp(-sq((phase - .13) / .035));
  const second = exp(-sq((phase - .25) / .052)) * .48;
  return first + second;
}

function drawBackground() {
  background(20, 18, 11);
  const ctx = drawingContext;
  const glow = ctx.createRadialGradient(
    width * .5, height * .55, 20,
    width * .5, height * .55, max(width, height) * .7
  );
  glow.addColorStop(0, "rgba(86,76,38,.28)");
  glow.addColorStop(.55, "rgba(35,31,18,.18)");
  glow.addColorStop(1, "rgba(8,8,6,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  drawCocoonThreads();
}

function drawCocoonThreads() {
  const t = millis() * .00018;
  noFill();
  strokeCap(ROUND);
  randomSeed(72);

  // 暗闇に浮かぶ繭糸。ゆっくり呼吸する程度にだけ動かす。
  for (let i = 0; i < 34; i++) {
    const y = random(-height * .1, height * 1.1);
    const bend = random(-height * .16, height * .16);
    const drift = sin(t * TWO_PI + i * 1.73) * 9;
    stroke(238, 220, 157, random(5, 16));
    strokeWeight(random(.35, 1.05));
    bezier(
      -width * .08, y + drift,
      width * .28, y + bend,
      width * .67, y - bend,
      width * 1.08, y - drift
    );
  }

  // 繭の周囲を包む、短くほつれた繊維。
  for (let i = 0; i < 28; i++) {
    const angle = random(TWO_PI);
    const rx = displayBox.w * random(.40, .57);
    const ry = displayBox.h * random(.28, .47);
    const x = width * .5 + cos(angle) * rx;
    const y = height * .54 + sin(angle) * ry;
    const length = random(18, 72);
    stroke(255, 235, 170, random(8, 24));
    line(x, y, x + cos(angle) * length, y + sin(angle) * length);
  }
}

function layoutBanana() {
  const margin = min(width, height) * .09;
  const scale = min((width - margin * 2) / banana.width,
                    (height - margin * 2) / banana.height);
  displayBox = {
    w: banana.width * scale,
    h: banana.height * scale
  };
  displayBox.x = (width - displayBox.w) * .5;
  displayBox.y = (height - displayBox.h) * .5;
  creatureLayer = createGraphics(max(1, floor(displayBox.w)), max(1, floor(displayBox.h)));
  creatureLayer.pixelDensity(1);
}

function drawBanana() {
  drawGoldenAura();

  push();
  drawingContext.shadowColor = "rgba(0,0,0,.72)";
  drawingContext.shadowBlur = min(width, height) * .055;
  drawingContext.shadowOffsetY = min(width, height) * .018;
  image(banana, displayBox.x, displayBox.y, displayBox.w, displayBox.h);
  drawingContext.shadowBlur = 0;
  drawingContext.shadowOffsetY = 0;
  pop();

  // 波がまだ訪れていない部分だけ、眠っているように少し暗くする。
  const edge = displayBox.x + scanProgress * displayBox.w;
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  ctx.rect(edge, displayBox.y, displayBox.x + displayBox.w - edge, displayBox.h);
  ctx.clip();
  tint(44, 38, 22, 46);
  image(banana, displayBox.x, displayBox.y, displayBox.w, displayBox.h);
  noTint();
  ctx.restore();
}

function drawGoldenAura() {
  const pulse = .82 + humanHeartbeat(millis() * .001) * .3;
  const ctx = drawingContext;

  // 広く淡い発光。
  push();
  ctx.save();
  ctx.shadowColor = `rgba(255, 166, 18, ${.68 * pulse})`;
  ctx.shadowBlur = displayBox.h * (.105 + pulse * .025);
  tint(255, 193, 45, 52);
  image(banana, displayBox.x, displayBox.y, displayBox.w, displayBox.h);
  ctx.shadowBlur = 0;
  noTint();
  ctx.restore();
  pop();

  // 輪郭のすぐ外側に残る、芯のある黄金光。
  push();
  ctx.save();
  ctx.shadowColor = `rgba(255, 205, 45, ${.92 * pulse})`;
  ctx.shadowBlur = displayBox.h * .035;
  tint(255, 207, 58, 88);
  image(banana, displayBox.x, displayBox.y, displayBox.w, displayBox.h);
  noTint();
  ctx.shadowBlur = 0;
  ctx.restore();
  pop();
}

function drawCreatureInside() {
  if (!creatureLayer) return;

  const g = creatureLayer;
  const t = millis() * .001;
  const awake = playing ? 1 : .24;
  const crawl = t * .22;
  const cx = g.width * (.52 + sin(crawl) * .025 * awake);
  const cy = g.height * (.53 + sin(t * .67) * .012 * awake);
  const heartbeat = humanHeartbeat(t);
  const breath = 1 + sin(t * .82) * .025 + heartbeat * .085;

  g.clear();
  g.push();
  g.translate(cx, cy);
  g.rotate(sin(t * .31) * .025);
  g.noStroke();

  // 形を断定できない、バナナの中を横切る長い生命の気配。
  const segments = 19;
  for (let i = 0; i < segments; i++) {
    const p = i / (segments - 1);
    const x = map(p, 0, 1, -g.width * .235, g.width * .235);
    const arch = sin(p * PI);
    const y = g.height * (.035 + arch * .115)
      + sin(p * TWO_PI * 1.35 + t * 1.05) * g.height * .012 * awake;
    const taper = .78 + sin(p * PI) * .24;
    const size = g.height * .116 * taper * breath;
    g.fill(31, 17, 8, 55 + sin(p * PI) * 20);
    g.ellipse(x, y, size * 1.22, size);
  }

  // 端は頭部に見えすぎないよう、胴体へ溶ける丸い膨らみだけにする。
  const headX = -g.width * .25;
  const headY = g.height * .035 + sin(t * 1.05) * g.height * .009;
  g.fill(25, 13, 6, 72);
  g.ellipse(headX, headY, g.height * .132 * breath, g.height * .118 * breath);
  g.pop();

  // バナナの透明度をマスクにして、影が皮の外へ漏れないようにする。
  g.drawingContext.save();
  g.drawingContext.globalCompositeOperation = "destination-in";
  g.image(banana, 0, 0, g.width, g.height);
  g.drawingContext.restore();

  push();
  drawingContext.save();
  drawingContext.globalCompositeOperation = "multiply";
  drawingContext.filter = `blur(${max(3, displayBox.h * .009)}px)`;
  tint(255, playing ? 178 : 125);
  image(g, displayBox.x, displayBox.y, displayBox.w, displayBox.h);
  noTint();
  drawingContext.filter = "none";
  drawingContext.restore();
  pop();

  // 生き物が膜に触れた場所に、ごく弱い内側の光を残す。
  noStroke();
  fill(255, 207, 75, playing ? 18 + heartbeat * 12 : 7);
  circle(
    displayBox.x + cx,
    displayBox.y + cy,
    displayBox.h * (.16 + sin(t * 1.62) * .008)
  );
}

function updateScan() {
  lastProgress = scanProgress;
  if (!playing) return;

  scanProgress += deltaTime / (SCAN_SECONDS * 1000);
  if (scanProgress >= 1.025) {
    scanProgress = -.025;
    lastProgress = scanProgress;
    for (const spot of spots) spot.played = false;
  }

  for (const spot of spots) {
    const wave = waveProgressAt(spot.ny);
    if (!spot.played && lastProgress < spot.nx && wave >= spot.nx) {
      spot.played = true;
      spot.hitAt = millis();
      playMusicBox(spot);
      ripples.push({ x: spot.nx, y: spot.ny, life: 1, size: spot.size });
    }
  }
}

function waveProgressAt(ny) {
  const t = millis() * .001;
  return scanProgress
    + sin(ny * TWO_PI * 2.15 + t * 1.18) * .021
    + sin(ny * TWO_PI * 5.1 - t * .72) * .008;
}

function drawWaveFront() {
  if (scanProgress < 0 || scanProgress > 1) return;
  noFill();
  strokeCap(ROUND);

  for (let glow = 3; glow >= 0; glow--) {
    stroke(255, 231, 132, glow === 0 ? 128 : 11);
    strokeWeight(glow === 0 ? 1.15 : glow * 4);
    let drawing = false;
    for (let y = 0; y <= banana.height; y += 5) {
      const nx = waveProgressAt(y / banana.height);
      const x = constrain(floor(nx * banana.width), 0, banana.width - 1);
      if (isBananaPixel(x, y)) {
        const sx = displayBox.x + nx * displayBox.w;
        const sy = displayBox.y + (y / banana.height) * displayBox.h;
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

function drawSpotHeartbeats() {
  noStroke();
  for (const spot of spots) {
    const recentHit = spot.hitAt ? constrain(1 - (millis() - spot.hitAt) / 650, 0, 1) : 0;
    const pulse = 1 + .035 * pow(max(0, sin(frameCount * .045 + spot.phase)), 5)
      + recentHit * .42;
    const x = displayBox.x + spot.nx * displayBox.w;
    const y = displayBox.y + spot.ny * displayBox.h;
    const d = constrain(spot.size * displayBox.w / banana.width, 2.2, 12) * pulse;

    // 黒い斑点が、波に弾かれて持ち上がるオルゴールのピン。
    if (recentHit > 0) {
      stroke(255, 214, 91, 125 * recentHit);
      strokeWeight(max(.7, d * .12));
      line(x, y + d * .28, x, y - d * (.35 + recentHit * .5));
      noStroke();
    }
    fill(43, 24, 12, 125 + recentHit * 95);
    circle(x, y, d);
    fill(255, 224, 137, 45 + recentHit * 155);
    circle(x - d * .16, y - d * .18, max(1, d * .22));
  }
}

function drawRipples() {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    const x = displayBox.x + r.x * displayBox.w;
    const y = displayBox.y + r.y * displayBox.h;
    const radius = map(r.life, 1, 0, 4, 42);
    noFill();
    stroke(255, 234, 154, 115 * r.life);
    strokeWeight(1);
    circle(x, y, radius);
    r.life -= deltaTime * .0012;
    if (r.life <= 0) ripples.splice(i, 1);
  }
}

function playMusicBox(spot) {
  const index = constrain(floor(map(spot.ny, .30, .80, NOTES.length - 1, 0)),
                          0, NOTES.length - 1);
  const osc = new p5.Oscillator("sine");
  const overtone = new p5.Oscillator("sine");
  const env = new p5.Envelope();
  const overtoneEnv = new p5.Envelope();
  const pan = map(spot.nx, 0, 1, -.72, .72);
  const volume = map(constrain(spot.size, 8, 42), 8, 42, .025, .075);

  osc.freq(NOTES[index]);
  overtone.freq(NOTES[index] * 2.01);
  osc.pan(pan);
  overtone.pan(pan);
  osc.amp(0);
  overtone.amp(0);
  osc.start();
  overtone.start();

  env.setADSR(.003, .13, .08, 1.15);
  env.setRange(volume, 0);
  overtoneEnv.setADSR(.002, .055, .02, .62);
  overtoneEnv.setRange(volume * .27, 0);
  env.play(osc);
  overtoneEnv.play(overtone);
  delayFx.process(osc, .22, .18, 1900);

  setTimeout(() => {
    osc.stop();
    overtone.stop();
    if (osc.dispose) osc.dispose();
    if (overtone.dispose) overtone.dispose();
  }, 1700);
}

function findBrownSpots() {
  const cols = ceil(banana.width / SAMPLE_STEP);
  const rows = ceil(banana.height / SAMPLE_STEP);
  const dark = new Uint8Array(cols * rows);
  const seen = new Uint8Array(cols * rows);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = min(gx * SAMPLE_STEP, banana.width - 1);
      const y = min(gy * SAMPLE_STEP, banana.height - 1);
      const i = 4 * (y * banana.width + x);
      const r = banana.pixels[i];
      const g = banana.pixels[i + 1];
      const b = banana.pixels[i + 2];
      const a = banana.pixels[i + 3];
      // 黄色い皮の中にある茶色だけを拾う。黒い切り口は後段の範囲で除外。
      if (a > 180 && r < 135 && g < 112 && b < 72 && r > b * 1.18) {
        dark[gy * cols + gx] = 1;
      }
    }
  }

  for (let start = 0; start < dark.length; start++) {
    if (!dark[start] || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    let head = 0, count = 0, sx = 0, sy = 0;

    while (head < queue.length && count < 1500) {
      const cell = queue[head++];
      const x = cell % cols;
      const y = floor(cell / cols);
      count++;
      sx += x;
      sy += y;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue;
          const nx = x + ox, ny = y + oy;
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const next = ny * cols + nx;
          if (dark[next] && !seen[next]) {
            seen[next] = 1;
            queue.push(next);
          }
        }
      }
    }

    const nx = (sx / count * SAMPLE_STEP) / banana.width;
    const ny = (sy / count * SAMPLE_STEP) / banana.height;
    if (count >= 2 && count <= 105 && nx > .17 && nx < .91 && ny > .30 && ny < .79) {
      spots.push({
        nx, ny,
        size: sqrt(count) * SAMPLE_STEP,
        phase: random(TWO_PI),
        played: false
      });
    }
  }

  // 密集部で和音が濁りすぎないよう、近すぎる候補を間引く。
  spots.sort((a, b) => b.size - a.size);
  spots = spots.filter((spot, i, all) =>
    all.slice(0, i).every(other =>
      dist(spot.nx, spot.ny, other.nx, other.ny) > .013
    )
  ).slice(0, 85);
}

function isBananaPixel(x, y) {
  if (x < 0 || x >= banana.width || y < 0 || y >= banana.height) return false;
  return banana.pixels[4 * (floor(y) * banana.width + floor(x)) + 3] > 80;
}

function togglePlay() {
  userStartAudio();
  playing = !playing;
  const guide = document.getElementById("guide");
  guide.classList.add("started");
  guide.textContent = playing ? "クリック：一時停止　／　R：はじめから" : "クリックして再開";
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
  if (key === "r" || key === "R") {
    scanProgress = 0;
    lastProgress = 0;
    ripples = [];
    for (const spot of spots) spot.played = false;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutBanana();
}
