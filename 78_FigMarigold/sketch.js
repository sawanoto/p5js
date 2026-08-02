const FIG_W = 1536;
const FIG_H = 1024;

let fig;
let flowers;
let flow = 0;
let mist = [];
let soundStarted = false;
let waterNoise;
let waterFilter;
let hintAlpha = 255;

function preload() {
  fig = loadImage("FigMarigold.png");
  flowers = loadImage("FigMarigoldFlower.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
  noStroke();

  // クリック後に聞こえる、低く柔らかな滝の音
  waterNoise = new p5.Noise("brown");
  waterFilter = new p5.LowPass();
  waterNoise.disconnect();
  waterNoise.connect(waterFilter);
  waterFilter.freq(1200);
  waterFilter.res(0.6);
  waterNoise.amp(0);
}

function draw() {
  const view = sceneView();
  drawBackground();
  drawWaterSurface(view);

  // 上端の株は動かさず、崖からあふれ出す「落ち口」にする
  drawPlantCrown(view);
  drawFigMarigoldFalls(view);
  drawFallingFlowers(view);
  drawForegroundMist(view);
  drawRainbow(view);
  drawHint();

  const speed = mouseIsPressed ? 0.16 : 0.075;
  flow = (flow + deltaTime * speed) % 72;
}

function drawBackground() {
  const ctx = drawingContext;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#516d7b");
  sky.addColorStop(0.48, "#8ba09d");
  sky.addColorStop(1, "#263c3e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
}

function drawWaterSurface(view) {
  const waterY = view.y + view.h * 0.84;
  const ctx = drawingContext;

  // 深い滝壺ではなく、光を反射する水平な水面として描く。
  const water = ctx.createLinearGradient(0, waterY, 0, height);
  water.addColorStop(0, "rgba(91, 130, 128, 0.68)");
  water.addColorStop(0.22, "rgba(42, 82, 83, 0.88)");
  water.addColorStop(1, "rgba(20, 48, 52, 1)");
  ctx.fillStyle = water;
  ctx.fillRect(0, waterY, width, height - waterY);

  push();
  noFill();
  strokeCap(ROUND);
  for (let i = 0; i < 22; i++) {
    const yy = waterY + i * max(4, (height - waterY) / 22);
    const phase = millis() * 0.00045 + i * 0.73;
    const x = ((i * 173 + millis() * 0.018) % (width + 180)) - 90;
    const len = 24 + (i % 5) * 18;
    stroke(181, 219, 211, 15 + (i % 4) * 4);
    strokeWeight(max(0.55, view.scale * 0.8));
    line(x + sin(phase) * 18, yy, x + len + sin(phase) * 18, yy);
  }
  stroke(205, 232, 223, 34);
  strokeWeight(max(0.7, view.scale));
  line(0, waterY, width, waterY);
  pop();
}

function drawPlantCrown(view) {
  // 透明PNGの上側だけを描き、ナイアガラの水平な落ち口に見立てる
  image(fig,
    view.x, view.y,
    view.w, 330 * view.scale,
    0, 0,
    FIG_W, 330
  );

  // 落ち口の厚みを少し残す
  tint(255, 225);
  image(fig,
    view.x, view.y + 250 * view.scale,
    view.w, 150 * view.scale,
    0, 250,
    FIG_W, 150
  );
  noTint();
}

function drawFigMarigoldFalls(view) {
  push();
  blendMode(BLEND);

  // 滝全体を1つのクリッピング領域にする。
  // 以前の数千回の短冊描画を、合計4回の画像描画に置き換えている。
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();

  const samples = 48;
  for (let i = 0; i <= samples; i++) {
    const x = map(i, 0, samples, 0, FIG_W);
    const px = view.x + x * view.scale;
    const py = view.y + lipY(x) * view.scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = samples; i >= 0; i--) {
    const x = map(i, 0, samples, 0, FIG_W);
    const px = view.x + x * view.scale;
    const py = view.y + (lipY(x) + fallDepth(x)) * view.scale;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.clip();

  // 動く層の背後に薄い本体を残し、一瞬も空白にならないようにする。
  tint(255, 125);
  image(fig,
    view.x, view.y,
    view.w, view.h * 1.03
  );

  // 72px間隔で多数の像を重ねる。間隔より画像の実体が大きいため、
  // 前の像が消える前に次の像が必ず重なり、花の列が連続して下降する。
  const spacing = 72;
  const first = -6;
  const last = 5;
  const oldFilter = ctx.filter;
  ctx.filter = `blur(${max(0.3, view.scale * 0.55)}px)`;

  for (let i = first; i <= last; i++) {
    const logicalY = flow + i * spacing;
    const edgeFade = min(i - first + 1, last - i + 1, 4) / 4;
    const depth = constrain((logicalY + 260) / 850, 0, 1);
    const alpha = (31 + depth * 8) * edgeFade;
    const spread = depth * 7 * view.scale;

    tint(245, 255, 247, alpha);
    image(fig,
      view.x - spread * 0.5,
      view.y + logicalY * view.scale,
      view.w + spread,
      view.h * 1.03
    );
  }

  ctx.filter = oldFilter;

  ctx.restore();
  noTint();
  pop();
}

function drawFallingFlowers(view) {
  const ctx = drawingContext;
  ctx.save();
  ctx.beginPath();

  // 花もマツバギクの滝の内側だけを流れる。
  const samples = 48;
  for (let i = 0; i <= samples; i++) {
    const x = map(i, 0, samples, 0, FIG_W);
    const px = view.x + x * view.scale;
    const py = view.y + lipY(x) * view.scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = samples; i >= 0; i--) {
    const x = map(i, 0, samples, 0, FIG_W);
    ctx.lineTo(
      view.x + x * view.scale,
      view.y + (lipY(x) + fallDepth(x)) * view.scale
    );
  }
  ctx.closePath();
  ctx.clip();

  // 切り抜かれた花を時間差で落とす。ブラーは使わず花弁を鮮明に残す。
  const spacing = 165;
  const flowerFlow = (millis() * (mouseIsPressed ? 0.12 : 0.063)) % spacing;
  const flowerScale = 0.56;
  const flowerW = view.w * flowerScale;
  const flowerH = view.h * flowerScale;
  noTint();
  for (let i = -3; i <= 4; i++) {
    const dy = view.y + (flowerFlow + i * spacing - 55) * view.scale;
    const edgeFade = min(i + 4, 5 - i, 2) / 2;
    tint(255, 205 * edgeFade);

    // 縮小した花素材を横に2枚配置し、小さな粒の密度を保つ。
    image(flowers,
      view.x - view.w * 0.025,
      dy,
      flowerW,
      flowerH
    );
    image(flowers,
      view.x + view.w * 0.465,
      dy + 34 * view.scale,
      flowerW,
      flowerH
    );
  }

  noTint();
  ctx.restore();
}

// 写真の株の上端に沿う落ち口
function lipY(x) {
  const points = [
    [0, 215], [190, 220], [340, 230], [520, 220],
    [710, 235], [900, 215], [1080, 190], [1240, 170],
    [1380, 205], [1536, 220]
  ];
  return interpolateProfile(points, x);
}

// 中央から右側が深く落ちる、参考写真の馬蹄形
function fallDepth(x) {
  const main = 180 + 500 * pow(sin(map(x, 0, FIG_W, 0, PI)), 1.25);
  const rightMass = 190 * exp(-sq((x - 1110) / 330));
  const brokenEdge = noise(x * 0.018) * 95;
  return main + rightMass + brokenEdge;
}

function interpolateProfile(points, x) {
  for (let i = 0; i < points.length - 1; i++) {
    if (x <= points[i + 1][0]) {
      const t = map(x, points[i][0], points[i + 1][0], 0, 1);
      return lerp(points[i][1], points[i + 1][1], t);
    }
  }
  return points[points.length - 1][1];
}

function drawForegroundMist(view) {
  const waterY = view.y + view.h * 0.84;

  // 実際の各流路の落下点付近から、細かな飛沫を上向きに放つ。
  const amount = mouseIsPressed ? 6 : 3;
  if (mist.length < 260) {
    for (let n = 0; n < amount; n++) {
      const sourceX = random(90, FIG_W - 90);
      const impactX = view.x + sourceX * view.scale;
      const depth = constrain(fallDepth(sourceX) / 900, 0.25, 1);
      const angle = random(-PI * 0.82, -PI * 0.18);
      const speed = random(0.16, 0.48) * (0.65 + depth * 0.5);
      mist.push({
        x: impactX + random(-18, 18) * view.scale,
        y: waterY + random(-3, 5) * view.scale,
        vx: cos(angle) * speed,
        vy: sin(angle) * speed - random(0.05, 0.22),
        size: random(0.65, 2.15) * max(0.65, view.scale),
        life: random(24, 62),
        glint: random(0.45, 1)
      });
    }
  }

  push();
  blendMode(SCREEN);
  for (let i = mist.length - 1; i >= 0; i--) {
    const m = mist[i];
    const alpha = min(150, m.life * 3.2) * m.glint;
    stroke(218, 241, 236, alpha * 0.72);
    strokeWeight(m.size);
    line(m.x, m.y, m.x - m.vx * 8, m.y - m.vy * 8);
    noStroke();
    fill(245, 255, 252, alpha);
    circle(m.x, m.y, m.size * 1.35);

    m.x += m.vx * deltaTime;
    m.y += m.vy * deltaTime;
    m.vy += 0.00072 * deltaTime;
    m.vx *= pow(0.994, deltaTime / 16.667);
    m.life -= deltaTime * 0.06;
    if (m.life <= 0 || m.y > waterY + 16) mist.splice(i, 1);
  }
  pop();
}

function drawRainbow(view) {
  push();
  noFill();
  blendMode(SCREEN);
  const cx = view.x + view.w * 0.22;
  const cy = view.y + view.h * 0.82;
  const diameter = view.w * 0.48;
  const colors = [
    [255, 95, 90], [255, 185, 80], [245, 235, 105],
    [105, 220, 145], [90, 170, 255], [170, 115, 235]
  ];
  for (let i = 0; i < colors.length; i++) {
    stroke(...colors[i], 17);
    strokeWeight(max(1, 3.2 * view.scale));
    arc(cx, cy, diameter - i * 8 * view.scale, diameter - i * 8 * view.scale,
      PI + 0.06, TWO_PI - 0.2);
  }
  pop();
}

function drawHint() {
  if (hintAlpha <= 0) return;
  hintAlpha = max(0, hintAlpha - deltaTime * 0.012);
  fill(250, 255, 250, hintAlpha);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.013, 12, 17));
  text("押して、花の流れを速める", width * 0.5, height - 30);
}

function sceneView() {
  const scale = min(width / FIG_W, height / FIG_H) * 0.94;
  return {
    scale,
    w: FIG_W * scale,
    h: FIG_H * scale,
    x: (width - FIG_W * scale) * 0.5,
    y: (height - FIG_H * scale) * 0.46
  };
}

function startWaterSound() {
  if (soundStarted) return;
  soundStarted = true;
  userStartAudio().then(() => {
    waterNoise.start();
    waterNoise.amp(0.06, 2.4);
  });
}

function mouseMoved() { hintAlpha = min(hintAlpha, 90); }
function mousePressed() { hintAlpha = 0; startWaterSound(); return false; }
function touchStarted() { hintAlpha = 0; startWaterSound(); return false; }
function touchMoved() { return false; }
function windowResized() { resizeCanvas(windowWidth, windowHeight); }
