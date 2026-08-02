const PHOTO_W = 1536;
const PHOTO_H = 1024;
const MAX_DROPS = 1500;

let horsetail;
let bathwater;
let drops = [];
let ripples = [];
let emitClock = 0;
let hintAlpha = 255;

// 写真上の水滴の位置。枝先を小さな噴水口として扱う。
const SPOUTS = [
  [857, 72,  0.05, -0.35, 1.00],
  [837, 102, -0.38, -0.10, 0.75],
  [859, 110,  0.42, -0.05, 0.75],
  [821, 145, -0.45,  0.00, 0.68],
  [802, 213, -0.55, -0.15, 0.95],
  [838, 225,  0.55, -0.10, 0.92],
  [777, 273, -0.62, -0.05, 0.82],
  [830, 294,  0.60, -0.12, 0.88],
  [768, 330, -0.58, -0.18, 0.75],
  [748, 351, -0.72, -0.05, 0.82],
  [809, 350,  0.58, -0.12, 0.82],
  [742, 423, -0.72, -0.10, 0.72],
  [834, 444,  0.68, -0.08, 0.88],
  [710, 458, -0.78, -0.15, 1.00],
  [746, 478, -0.50,  0.02, 0.72],
  [812, 478,  0.65, -0.12, 0.90],
  [687, 548, -0.75, -0.10, 0.92],
  [767, 554,  0.52, -0.12, 0.82],
  [807, 569,  0.72, -0.08, 0.98],
  [692, 603, -0.68, -0.05, 0.82],
  [826, 633,  0.70, -0.10, 0.78],
  [659, 665, -0.78, -0.15, 1.05],
  [701, 678, -0.48, -0.08, 0.82],
  [798, 690,  0.64, -0.12, 0.92],
  [666, 709, -0.65, -0.02, 0.75],
  [803, 734,  0.72, -0.10, 0.88],
  [833, 752,  0.78, -0.08, 0.82]
];

function preload() {
  horsetail = loadImage("horsetail.png");
  bathwater = loadSound("bathwater.mp3");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CORNER);
}

function draw() {
  const view = photoView();
  background(65, 75, 67);
  image(horsetail, view.x, view.y, view.w, view.h);

  // 写真となじむ、ごく薄い庭の光。
  noStroke();
  fill(111, 157, 64, 12);
  ellipse(view.x + view.w * 0.52, view.y + view.h * 0.48,
          view.w * 0.40, view.h * 0.92);

  drawLake(view);
  emitWater(view);
  updateWater(view);
  drawRipples(view);
  drawPointer();
  drawHint();
}

function emitWater(view) {
  emitClock += deltaTime;
  // 溢液が静かにほどける程度の細い流量。
  const interval = mouseIsPressed ? 12 : 16;

  while (emitClock > interval) {
    emitClock -= interval;
    // 全部を一度に出さず、水量に自然な揺らぎを作る。
    for (let i = 0; i < SPOUTS.length; i++) {
      const s = SPOUTS[i];
      if (random() > 0.48 * s[4]) continue;

      const x = view.x + s[0] * view.scale;
      const y = view.y + s[1] * view.scale;
      const speed = random(0.35, 0.72) * view.scale;
      drops.push(new WaterDrop(
        x + random(-0.55, 0.55) * view.scale,
        y,
        (s[2] * speed + random(-0.035, 0.035)) * 0.85,
        (s[3] * speed + random(0.01, 0.06)) * 0.75,
        random(1.15, 2.35) * constrain(view.scale, 0.65, 1.35),
        x
      ));
    }
  }

  if (drops.length > MAX_DROPS) {
    drops.splice(0, drops.length - MAX_DROPS);
  }
}

function updateWater(view) {
  blendMode(SCREEN);
  const lakeY = view.y + 916 * view.scale;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.update(view);
    d.draw();
    if (d.y >= lakeY) {
      if (d.py < lakeY && random() < 0.62) {
        ripples.push({
          x: d.x,
          y: lakeY,
          r: random(1.5, 3.5),
          a: random(45, 82)
        });
      }
      drops.splice(i, 1);
    } else if (d.dead(view)) {
      drops.splice(i, 1);
    }
  }
  blendMode(BLEND);
}

class WaterDrop {
  constructor(x, y, vx, vy, size, sourceX) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.sourceX = sourceX;
    this.life = random(210, 360);
    this.glint = random(0.55, 1);
    this.history = [];
  }

  update(view) {
    const step = min(deltaTime / 16.667, 2);
    this.px = this.x;
    this.py = this.y;
    this.history.unshift({ x: this.x, y: this.y });
    if (this.history.length > 9) this.history.pop();

    const dx = this.x - mouseX;
    const dy = this.y - mouseY;
    const distance = sqrt(dx * dx + dy * dy);
    const radius = mouseIsPressed ? 155 : 105;

    if (distance < radius && distance > 1) {
      const force = pow(1 - distance / radius, 2) *
                    (mouseIsPressed ? 1.45 : 0.62);
      this.vx += (dx / distance) * force * step;
      this.vy += (dy / distance) * force * step;

      // ドラッグの方向を水へ少し移す。
      if (mouseIsPressed) {
        this.vx += (mouseX - pmouseX) * 0.035 * force;
        this.vy += (mouseY - pmouseY) * 0.035 * force;
      }
    }

    // 水の重さと粘性。横へ散った水はゆっくり一本の流れへ戻る。
    this.vy += 0.052 * view.scale * step;
    this.vx *= pow(0.975, step);
    this.vy *= pow(0.994, step);
    if (!mouseIsPressed || distance > radius) {
      const returnForce = constrain((this.sourceX - this.x) * 0.00022, -0.025, 0.025);
      this.vx += returnForce * step;
    }
    this.x += this.vx * step;
    this.y += this.vy * step;
    this.life -= step;
  }

  draw() {
    const alpha = min(210, this.life * 1.4);
    const tail = this.history.length;

    // 数フレーム分をつないだ透明な水の膜。丸い粒の輪郭を消す。
    noFill();
    strokeJoin(ROUND);
    strokeCap(ROUND);
    stroke(73, 174, 209, alpha * 0.16);
    strokeWeight(this.size * 1.8);
    beginShape();
    for (let i = tail - 1; i >= 0; i--) {
      curveVertex(this.history[i].x, this.history[i].y);
    }
    curveVertex(this.x, this.y);
    curveVertex(this.x, this.y);
    endShape();

    stroke(206, 244, 250, alpha * 0.42);
    strokeWeight(max(0.7, this.size * 0.62));
    beginShape();
    for (let i = tail - 1; i >= 0; i--) {
      curveVertex(this.history[i].x, this.history[i].y);
    }
    curveVertex(this.x, this.y);
    curveVertex(this.x, this.y);
    endShape();

    stroke(255, 255, 255, alpha * this.glint * 0.48);
    strokeWeight(max(0.45, this.size * 0.25));
    line(this.px, this.py, this.x, this.y);
  }

  dead(view) {
    return this.life <= 0 ||
           this.y > view.y + view.h + 30 ||
           this.x < view.x - 80 ||
           this.x > view.x + view.w + 80;
  }
}

function drawRipples(view) {
  noFill();
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    stroke(211, 244, 242, r.a);
    strokeWeight(1);
    ellipse(r.x, r.y, r.r * 3.4, r.r * 0.68);
    if (r.r > 7) {
      stroke(165, 220, 219, r.a * 0.45);
      ellipse(r.x, r.y, r.r * 2.15, r.r * 0.42);
    }
    r.r += 0.31;
    r.a -= 1.15;
    if (r.a <= 0) ripples.splice(i, 1);
  }
}

function drawLake(view) {
  const cx = view.x + 756 * view.scale;
  const cy = view.y + 921 * view.scale;
  const lakeW = 500 * view.scale;
  const lakeH = 112 * view.scale;
  const breathe = sin(millis() * 0.0007);

  push();
  noStroke();

  // 土と根元の上に、ごく浅い水面を重ねる。
  fill(36, 91, 91, 72);
  ellipse(cx, cy + 8 * view.scale, lakeW, lakeH);
  fill(91, 151, 142, 38);
  ellipse(cx, cy, lakeW * 0.94, lakeH * 0.72);
  fill(184, 220, 207, 22);
  ellipse(cx - 36 * view.scale, cy - 7 * view.scale,
          lakeW * 0.68, lakeH * 0.34);

  noFill();
  strokeCap(ROUND);
  stroke(211, 237, 224, 52);
  strokeWeight(max(0.8, view.scale));
  arc(cx, cy - 3 * view.scale,
      lakeW * (0.70 + breathe * 0.008),
      lakeH * 0.28, PI + 0.12, TWO_PI - 0.12);

  stroke(146, 199, 190, 38);
  arc(cx + 25 * view.scale, cy + 13 * view.scale,
      lakeW * 0.82, lakeH * 0.37, 0.12, PI - 0.12);

  // 水面を横切る、静かな反射の断片。
  for (let i = 0; i < 7; i++) {
    const phase = millis() * 0.00045 + i * 1.7;
    const yy = cy + (-20 + i * 7) * view.scale;
    const xx = cx + sin(phase) * 35 * view.scale;
    const len = (20 + (i % 3) * 14) * view.scale;
    stroke(221, 241, 228, 24 + i * 2);
    line(xx - len, yy, xx + len, yy);
  }
  pop();
}

function drawPointer() {
  if (mouseX < 0 || mouseY < 0) return;
  const pulse = sin(millis() * 0.004) * 3;
  noFill();
  stroke(231, 252, 250, mouseIsPressed ? 160 : 95);
  strokeWeight(1);
  circle(mouseX, mouseY, (mouseIsPressed ? 58 : 38) + pulse);
  fill(239, 255, 253, 170);
  noStroke();
  circle(mouseX, mouseY, 4);
}

function drawHint() {
  if (hintAlpha <= 0) return;
  hintAlpha -= deltaTime * 0.018;
  push();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.012, 12, 16));
  fill(246, 252, 244, hintAlpha);
  noStroke();
  text("水にふれてください", width * 0.5, height - 30);
  pop();
}

function photoView() {
  // cover 表示。画面いっぱいにしつつ写真座標との対応を保つ。
  const scale = max(width / PHOTO_W, height / PHOTO_H);
  const w = PHOTO_W * scale;
  const h = PHOTO_H * scale;
  return {
    scale,
    w,
    h,
    x: (width - w) * 0.5,
    y: (height - h) * 0.5
  };
}

function mouseMoved() {
  hintAlpha = min(hintAlpha, 70);
}

function mousePressed() {
  hintAlpha = 0;
  startBathwater();
  return false;
}

function touchStarted() {
  hintAlpha = 0;
  startBathwater();
  return false;
}

function touchMoved() {
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function startBathwater() {
  userStartAudio().then(() => {
    if (!bathwater || !bathwater.isLoaded() || bathwater.isPlaying()) return;
    bathwater.setLoop(true);
    bathwater.setVolume(0);
    bathwater.play();
    bathwater.amp(0.42, 2.2);
  });
}
