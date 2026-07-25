let photo;
let seasideSound;
let audioStarted = false;
let lastChime = -1000;
let waveEnergy = 0;
let foam = [];
let flowerGlints = [];
let flowerLandmarks = [];

// Flower positions marked in red by the artist (normalised canvas positions).
const markedFlowers = [
  [.179,.165],[.220,.137],[.244,.179],[.333,.191],[.369,.165],[.420,.083],
  [.436,.123],[.448,.158],[.426,.184],[.075,.276],[.126,.260],[.154,.218],
  [.178,.192],[.198,.249],[.196,.278],[.177,.306],[.175,.363],[.190,.330],
  [.204,.293],[.218,.302],[.226,.326],[.240,.291],[.248,.311],[.250,.342],
  [.173,.410],[.214,.374],[.244,.352],[.264,.359],[.276,.377],[.288,.392],
  [.342,.369],[.360,.371],[.376,.382],[.414,.352],[.430,.371],[.443,.392],
  [.456,.410],[.469,.387],[.481,.402],[.492,.424],[.504,.400],[.515,.421],
  [.477,.470],[.219,.581],[.237,.576],[.250,.607],[.332,.599],[.349,.630],
  [.368,.618],[.352,.663],[.379,.747],[.081,.672],[.175,.775],[.197,.799],
  [.171,.824],[.162,.829],[.090,.861]
];

// The blue-marked plant mass is treated as a stationary island.
const island = [[0,0],[.39,0],[.435,.035],[.475,.105],[.485,.145],[.455,.195],
  [.405,.216],[.326,.224],[.245,.225],[.205,.213],[.174,.178],[.145,.185],
  [.113,.242],[.073,.295],[0,.335]];

// 写真の中にある「ヒメイワダレソウとタイルの境界」をなぞった点。
const shore = [
  [1.02,.18], [.94,.22], [.88,.28], [.84,.36], [.81,.45], [.75,.51],
  [.69,.55], [.65,.61], [.62,.68], [.56,.72], [.50,.77], [.45,.84],
  [.39,.91], [.34,.99], [.26,1.04]
];

function preload() {
  photo = loadImage('Lippia.jpg');
  seasideSound = loadSound('Seaside.mp3');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  // Full Retina resolution is expensive for this full-screen photographic work.
  pixelDensity(1);
  frameRate(30);
  imageMode(CORNER);
  for (let i = 0; i < 70; i++) foam.push(makeFoam(floor(random(shore.length - 1))));
  findFlowerGlints();
  flowerLandmarks = markedFlowers.map(p => ({ nx:p[0], ny:p[1], phase:random(TWO_PI),
    speed:random(.75,1.45), size:random(4.5,8), marked:true }));
}

function draw() {
  image(photo, 0, 0, width, height);
  waveEnergy *= .965;

  const t = millis() * .001;
  // ゆっくり寄せ、少し間を置いて引く。マウス移動で波が大きくなる。
  const tide = pow((sin(t * 1.05 - 1.1) + 1) * .5, 2.2);
  const advance = (8 + 82 * tide + 55 * waveEnergy) * min(width / 1818, height / 1364);

  drawWetSand(advance, t);
  drawAdvancingLippia(advance, t);
  drawFoamBand(advance, t, tide);
  drawFoamLine(advance, t, tide);
  drawFoamSpecks(advance, t, tide);
  drawFlowerGlints(advance, t, tide);
}

// Pick pale pink flower pixels from the photograph. The shoreline test keeps
// similarly bright grains in the tiles from being selected.
function findFlowerGlints() {
  photo.loadPixels();
  randomSeed(68);
  const candidates = [];
  for (let y = 30; y < photo.height; y += 6) {
    for (let x = 8; x < photo.width; x += 6) {
      const nx = x / photo.width;
      const ny = y / photo.height;
      if (!isLippiaSide(nx, ny)) continue;
      const k = 4 * (y * photo.width + x);
      const r = photo.pixels[k], g = photo.pixels[k + 1], b = photo.pixels[k + 2];
      const bright = (r + g + b) / 3;
      const flowerPink = r > g * 1.025 && b > g * .93;
      if (bright > 135 && flowerPink && r - g < 75) candidates.push({ nx, ny });
    }
  }
  shuffle(candidates, true);
  flowerGlints = candidates.slice(0, 150).map(p => ({
    ...p, phase: random(TWO_PI), speed: random(.65, 1.8), size: random(2, 6.5)
  }));
}

function isLippiaSide(nx, ny) {
  if (ny <= shore[0][1]) return true;
  for (let i = 0; i < shore.length - 1; i++) {
    const a = shore[i], b = shore[i + 1];
    if (ny >= a[1] && ny <= b[1]) {
      const u = (ny - a[1]) / (b[1] - a[1]);
      return nx < lerp(a[0], b[0], u) - .015;
    }
  }
  return nx < shore[shore.length - 1][0];
}

function isInsideIsland(nx, ny) {
  let inside = false;
  for (let i = 0, j = island.length - 1; i < island.length; j = i++) {
    const a = island[i], b = island[j];
    if (((a[1] > ny) !== (b[1] > ny)) &&
        nx < (b[0] - a[0]) * (ny - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

function drawFlowerGlints(advance, t, tide) {
  blendMode(ADD);
  drawingContext.lineCap = 'round';
  // One soft halo pass is much cheaper than changing canvas shadowBlur for
  // every flower, especially on high-resolution displays.
  noStroke();
  for (const s of [...flowerGlints, ...flowerLandmarks]) {
    const travel = sin(t * 1.35 + s.nx * 15 - s.ny * 9);
    const blink = max(0, sin(t * s.speed * 3.2 + s.phase));
    let power = pow(blink, 7) * max(0, travel * .7 + .3);
    power = min(1.35, power + pointerLight(s) * .92);
    if (power < (s.marked ? .08 : .22)) continue;
    const drift = isInsideIsland(s.nx, s.ny) ? 0 : advance * .20;
    fill(255, 238, 150, power * (s.marked ? 68 : 38));
    circle(s.nx * width + drift, s.ny * height + drift, s.size * (s.marked ? 3.8 : 3.2));
  }

  // Draw sharp star cores only for the glints that are currently bright.
  for (const s of [...flowerGlints, ...flowerLandmarks]) {
    // A travelling light front makes the sparkle roll across the Lippia.
    const travel = sin(t * 1.35 + s.nx * 15 - s.ny * 9);
    const blink = max(0, sin(t * s.speed * 3.2 + s.phase));
    let power = pow(blink, 7) * max(0, travel * .7 + .3);
    power = min(1.35, power + pointerLight(s) * .92);
    if (power < (s.marked ? .12 : .28)) continue;
    const drift = isInsideIsland(s.nx, s.ny) ? 0 : advance * .20;
    const x = s.nx * width + drift;
    const y = s.ny * height + drift;
    const z = s.size * (1 + tide * .55) * power * (s.marked ? 1.25 : 1);
    stroke(255, 246, 185, 90 + power * 165);
    strokeWeight(.7 + power * 1.1);
    line(x - z, y, x + z, y);
    line(x, y - z, x, y + z);
    noStroke(); fill(255, 255, 232, 130 + power * 125);
    circle(x, y, 1.2 + power * 2.2);
  }
  blendMode(BLEND);
}

// Brighten only flowers near the pointer while it is over the Lippia "sea".
function pointerLight(s) {
  if (mouseX < 0 || mouseY < 0 || mouseX > width || mouseY > height) return 0;
  if (!isLippiaSide(mouseX / width, mouseY / height)) return 0;
  const d = dist(mouseX, mouseY, s.nx * width, s.ny * height);
  const radius = min(width, height) * .22;
  return pow(max(0, 1 - d / radius), 2);
}

function startSeaside() {
  if (audioStarted) return;
  userStartAudio();
  seasideSound.setLoop(true);
  seasideSound.setVolume(.42);
  seasideSound.play();
  audioStarted = true;
}

// A short synthesized wind chime; no extra audio file is needed.
function playWindChime() {
  if (!audioStarted || millis() - lastChime < 480) return;
  lastChime = millis();
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  const baseNotes = [659.25, 783.99, 987.77, 1174.66, 1318.51];
  const base = random(baseNotes);
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.value = base * [1, 1.25, 1.5][i];
    gain.gain.setValueAtTime(0.0001, now + i * .045);
    gain.gain.exponentialRampToValueAtTime(.035 / (i + 1), now + .025 + i * .045);
    gain.gain.exponentialRampToValueAtTime(.0001, now + 1.4 + i * .18);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now + i * .045); osc.stop(now + 1.7 + i * .18);
  }
}

function displacedPoint(i, advance, t) {
  const p = shore[i];
  const ripple = sin(i * 1.55 + t * 2.1) * 4 + sin(i * .63 - t * 1.4) * 3;
  // 海（左上）から砂浜（右下）へ進む方向。
  return { x: p[0] * width + (advance + ripple) * .72,
           y: p[1] * height + (advance + ripple) * .70 };
}

function traceShore(advance, t, reverse = false) {
  const ids = [...shore.keys()];
  if (reverse) ids.reverse();
  for (const i of ids) {
    const p = displacedPoint(i, advance, t);
    curveVertex(p.x, p.y);
  }
}

function drawWetSand(advance, t) {
  noStroke(); fill(28, 64, 54, 36);
  beginShape();
  traceShore(advance + 13, t);
  for (let i = shore.length - 1; i >= 0; i--) curveVertex(shore[i][0] * width, shore[i][1] * height);
  endShape(CLOSE);
}

function drawAdvancingLippia(advance, t) {
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();
  let p = displacedPoint(0, advance, t); ctx.moveTo(p.x, p.y);
  for (let i = 1; i < shore.length; i++) { p = displacedPoint(i, advance, t); ctx.lineTo(p.x, p.y); }
  ctx.lineTo(0, height); ctx.lineTo(0, 0); ctx.lineTo(width, 0); ctx.closePath();
  // Cut the island out of the moving layer so it remains anchored to the land.
  ctx.moveTo(island[0][0] * width, island[0][1] * height);
  for (let i = 1; i < island.length; i++) ctx.lineTo(island[i][0] * width, island[i][1] * height);
  ctx.closePath();
  ctx.clip('evenodd');
  // 写真そのものを岸方向へずらし、植物が本当にせり出すように見せる。
  image(photo, advance * .55, advance * .52, width, height);
  ctx.restore();
}

// A wide, soft surf zone like the white water on a sandy beach.
function drawFoamBand(advance, t, tide) {
  const band = 12 + tide * 34;
  noStroke();

  // Turquoise water glow on the plant side of the shore.
  fill(20, 154, 170, 18 + tide * 30);
  beginShape();
  traceShore(advance - band * 1.8, t + .25);
  for (let i = shore.length - 1; i >= 0; i--) {
    const p = displacedPoint(i, advance - 4, t);
    curveVertex(p.x, p.y);
  }
  endShape(CLOSE);

  // Main white-water band between two moving shorelines.
  fill(255, 255, 245, 38 + tide * 88);
  beginShape();
  traceShore(advance + band, t + .18);
  for (let i = shore.length - 1; i >= 0; i--) {
    const p = displacedPoint(i, advance - band * .35, t - .15);
    curveVertex(p.x, p.y);
  }
  endShape(CLOSE);

  // Broken patches make the band less like a single drawn line.
  fill(255, 255, 250, 26 + tide * 64);
  for (let i = 0; i < shore.length - 1; i++) {
    if ((i + floor(t * 1.3)) % 3 === 0) {
      const a = displacedPoint(i, advance + band * .35, t);
      ellipse(a.x, a.y, 28 + tide * 42, 9 + tide * 16);
    }
  }
}

function drawFoamLine(advance, t, tide) {
  noFill();
  stroke(247, 253, 222, 75 + tide * 115); strokeWeight(2.2 + tide * 2.2);
  beginShape(); traceShore(advance + 3, t); endShape();
  stroke(255, 255, 244, 35 + tide * 65); strokeWeight(1);
  beginShape(); traceShore(advance + 10, t + .8); endShape();
}

function makeFoam(segment) {
  return { segment: constrain(floor(segment), 0, shore.length - 2), u: random(),
           offset: random(2, 32), size: random(1.2, 5), phase: random(TWO_PI) };
}

function drawFoamSpecks(advance, t, tide) {
  noStroke();
  for (const f of foam) {
    const a = displacedPoint(f.segment, advance + f.offset, t);
    const b = displacedPoint(f.segment + 1, advance + f.offset, t);
    const flicker = .5 + .5 * sin(t * 2.6 + f.phase);
    fill(255, 255, 236, (25 + tide * 120) * flicker);
    ellipse(lerp(a.x,b.x,f.u), lerp(a.y,b.y,f.u), f.size * (1 + tide), f.size * .65);
  }
}

function mouseMoved() {
  waveEnergy = min(1, waveEnergy + .12);
  if (isLippiaSide(mouseX / width, mouseY / height)) playWindChime();
}
function touchMoved() {
  waveEnergy = min(1, waveEnergy + .16);
  if (isLippiaSide(mouseX / width, mouseY / height)) playWindChime();
  return false;
}
function mousePressed() {
  startSeaside();
  waveEnergy = 1;
  if (isLippiaSide(mouseX / width, mouseY / height)) playWindChime();
}
function touchStarted() { startSeaside(); return false; }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
