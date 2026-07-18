const IMAGE_FILE = "OakleafHydrangea.png";

let hydrangea;
let flowerSprites = [];
let drills = [];
let sparks = [];
let imageLayout;
let fireFlowerSound;
let hintAlpha = 255;

// 写真の中にある花房の位置（画像サイズに対する比率）
const FLOWER_SPOTS = [
  [0.25, 0.31, 0.13], [0.44, 0.31, 0.12], [0.54, 0.34, 0.13],
  [0.16, 0.55, 0.15], [0.34, 0.43, 0.12], [0.48, 0.48, 0.12],
  [0.28, 0.69, 0.16], [0.48, 0.63, 0.16], [0.58, 0.79, 0.13]
];

function preload() {
  hydrangea = loadImage(IMAGE_FILE);
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  imageMode(CENTER);
  fireFlowerSound = new Audio("FireFlower.mp3");
  fireFlowerSound.preload = "auto";
  fireFlowerSound.load();
  makeFlowerSprites();
  layoutImage();
}

function makeFlowerSprites() {
  for (const [nx, ny, ns] of FLOWER_SPOTS) {
    const size = floor(hydrangea.width * ns);
    const piece = hydrangea.get(
      floor(hydrangea.width * nx - size / 2),
      floor(hydrangea.height * ny - size / 2),
      size, size
    );
    const mask = createGraphics(size, size);
    mask.pixelDensity(1);
    mask.clear();
    mask.noStroke();
    const gradient = mask.drawingContext.createRadialGradient(
      size / 2, size / 2, size * 0.22,
      size / 2, size / 2, size * 0.5
    );
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.72, "rgba(255,255,255,1)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    mask.drawingContext.fillStyle = gradient;
    mask.drawingContext.fillRect(0, 0, size, size);
    piece.mask(mask.get());
    mask.remove();
    flowerSprites.push(piece);
  }
}

function layoutImage() {
  // 縦長の写真全体が画面内に収まるようにし、少し余白を残す
  const scale = min(width / hydrangea.width, height / hydrangea.height) * 0.92;
  imageLayout = {
    x: width / 2, y: height / 2,
    w: hydrangea.width * scale,
    h: hydrangea.height * scale
  };
}

function draw() {
  background(4, 10, 5);
  image(hydrangea, imageLayout.x, imageLayout.y, imageLayout.w, imageLayout.h);
  drawShade();

  for (let i = drills.length - 1; i >= 0; i--) {
    drills[i].update();
    drills[i].display();
    if (drills[i].dead()) drills.splice(i, 1);
  }
  updateSparks();
  drawHint();
}

function drawShade() {
  noStroke();
  fill(1, 8, 3, 38);
  rect(0, 0, width, height);
}

class FlowerDrill {
  constructor(x, y, sound) {
    this.x = x;
    this.y = y;
    this.sound = sound;
    this.startedAt = millis();
    this.durationMs = Number.isFinite(sound.duration) ? sound.duration * 1000 : 6000;
    this.soundEnded = false;
    this.burst = false;
    this.heading = outwardHeading(x, y) + random(-0.16, 0.16);
    this.speed = random(1.6, 2.4);
    this.turn = random([-1, 1]) * random(0.001, 0.003);
    this.spin = random(TWO_PI);
    this.spinSpeed = random([-1, 1]) * random(0.19, 0.28);
    this.age = 0;
    this.length = random(63, 96);
    this.radius = this.length * random(0.23, 0.31);
    this.size = random(0.82, 1.12);
    this.nodes = [];

    const count = floor(this.length / 7);
    for (let i = 0; i < count; i++) {
      const t = i / max(1, count - 1); // 0:先端、1:根元
      this.nodes.push({
        t,
        theta: random(TWO_PI),
        ring: sqrt(random()) * (0.25 + t * 0.75),
        sprite: floor(random(flowerSprites.length)),
        jitter: random(-4, 4)
      });
    }

    sound.addEventListener("loadedmetadata", () => {
      if (Number.isFinite(sound.duration)) this.durationMs = sound.duration * 1000;
    });
    sound.addEventListener("ended", () => {
      this.soundEnded = true;
      this.scatter();
    });
  }

  update() {
    this.age++;
    this.heading += this.turn + sin(this.age * 0.075) * 0.0015;
    this.speed = min(this.speed * 1.002, 3.3);
    this.x += cos(this.heading) * this.speed;
    this.y += sin(this.heading) * this.speed;
    this.spin += this.spinSpeed;

    // 画面外へ抜けず、端に当たった角度で自然に跳ね返る
    const edge = 18;
    if (this.x <= edge && cos(this.heading) < 0) {
      this.x = edge;
      this.heading = PI - this.heading;
    } else if (this.x >= width - edge && cos(this.heading) > 0) {
      this.x = width - edge;
      this.heading = PI - this.heading;
    }
    if (this.y <= edge && sin(this.heading) < 0) {
      this.y = edge;
      this.heading = -this.heading;
    } else if (this.y >= height - edge && sin(this.heading) > 0) {
      this.y = height - edge;
      this.heading = -this.heading;
    }

    // 音が完全に終わる少し前に花火のように四散させる
    if (!this.burst && this.progress() >= 0.88) this.scatter();

    if (this.age % 3 === 0) {
      sparks.push(new Spark(
        this.x - cos(this.heading) * this.length * 0.72,
        this.y - sin(this.heading) * this.length * 0.72,
        this.heading + PI + random(-0.8, 0.8)
      ));
    }
  }

  display() {
    const fadeIn = constrain(this.age / 12, 0, 1);
    const fadeOut = constrain((1 - this.progress()) / 0.12, 0, 1);
    const alpha = 255 * min(fadeIn, fadeOut);

    push();
    translate(this.x, this.y);
    rotate(this.heading);

    const ordered = [...this.nodes].sort((a, b) =>
      sin(a.theta + this.spin) - sin(b.theta + this.spin)
    );
    for (const n of ordered) {
      const coneRadius = this.radius * n.t * n.ring;
      const phase = n.theta + this.spin + n.t * TWO_PI * 1.6;
      const along = -n.t * this.length + cos(phase) * coneRadius * 0.22;
      const across = sin(phase) * coneRadius;
      const depth = (cos(phase) + 1) * 0.5;
      const flowerSize = (4.2 + n.t * 6.6) * this.size * (0.72 + depth * 0.5);

      tint(255, alpha * (0.58 + depth * 0.42));
      image(flowerSprites[n.sprite], along + n.jitter, across, flowerSize, flowerSize);
    }

    noTint();
    pop();
  }

  dead() {
    return this.burst || this.soundEnded || millis() - this.startedAt > this.durationMs + 200;
  }

  scatter() {
    if (this.burst) return;
    this.burst = true;

    // 円錐形だった花房を、進行方向と全周へ勢いよく分解する
    for (let i = 0; i < 34; i++) {
      const angle = i < 20
        ? this.heading + random(-1.15, 1.15)
        : random(TWO_PI);
      sparks.push(new FlowerShard(
        this.x + random(-18, 18),
        this.y + random(-18, 18),
        angle,
        floor(random(flowerSprites.length))
      ));
    }
    for (let i = 0; i < 14; i++) {
      sparks.push(new Spark(this.x, this.y, random(TWO_PI)));
    }
  }

  progress() {
    if (Number.isFinite(this.sound.duration) && this.sound.duration > 0) {
      return constrain(this.sound.currentTime / this.sound.duration, 0, 1);
    }
    return constrain((millis() - this.startedAt) / this.durationMs, 0, 1);
  }
}

function outwardHeading(x, y) {
  const left = imageLayout.x - imageLayout.w / 2;
  const right = imageLayout.x + imageLayout.w / 2;
  const top = imageLayout.y - imageLayout.h / 2;
  const bottom = imageLayout.y + imageLayout.h / 2;
  const exits = [
    { distance: abs(x - left), angle: PI },
    { distance: abs(right - x), angle: 0 },
    { distance: abs(y - top), angle: -HALF_PI },
    { distance: abs(bottom - y), angle: HALF_PI }
  ];
  exits.sort((a, b) => a.distance - b.distance);
  return exits[0].angle;
}

class Spark {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = cos(angle) * random(0.4, 2.2);
    this.vy = sin(angle) * random(0.4, 2.2);
    this.life = 38;
    this.size = random(3, 8);
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.97;
    this.vy = this.vy * 0.97 + 0.025;
    this.life--;
  }
  display() {
    noStroke();
    fill(244, 248, 205, this.life * 5);
    ellipse(this.x, this.y, this.size, this.size * 0.65);
  }
}

class FlowerShard {
  constructor(x, y, angle, sprite) {
    this.x = x;
    this.y = y;
    const speed = random(2.8, 10.5);
    this.vx = cos(angle) * speed;
    this.vy = sin(angle) * speed;
    this.sprite = sprite;
    this.rotation = random(TWO_PI);
    this.rotationSpeed = random(-0.28, 0.28);
    this.life = floor(random(55, 90));
    this.maxLife = this.life;
    this.size = random(10, 25);
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.975;
    this.vy = this.vy * 0.975 + 0.055;
    this.rotation += this.rotationSpeed;
    this.life--;
  }
  display() {
    push();
    translate(this.x, this.y);
    rotate(this.rotation);
    tint(255, 255 * constrain(this.life / (this.maxLife * 0.45), 0, 1));
    image(flowerSprites[this.sprite], 0, 0, this.size, this.size);
    noTint();
    pop();
  }
}

function updateSparks() {
  for (let i = sparks.length - 1; i >= 0; i--) {
    sparks[i].update();
    sparks[i].display();
    if (sparks[i].life <= 0) sparks.splice(i, 1);
  }
}

function drawHint() {
  if (hintAlpha <= 0) return;
  hintAlpha = max(0, hintAlpha - (drills.length ? 8 : 0));
  push();
  textAlign(CENTER, CENTER);
  textSize(constrain(width * 0.034, 15, 25));
  textStyle(BOLD);
  fill(250, 255, 226, hintAlpha);
  noStroke();
  text("花をクリックすると、花房が飛び立ちます", width / 2, height - 38);
  pop();
}

function launchDrill(x, y) {
  // 連続クリックでも、それぞれの花房と効果音を独立して再生する
  const sound = fireFlowerSound.cloneNode(true);
  sound.volume = 0.78;
  sound.currentTime = 0;
  const drill = new FlowerDrill(x, y, sound);
  drills.push(drill);
  sound.play().catch(() => {
    // 再生できない環境でも、既定時間でアニメーションは完走させる
  });
}

function mousePressed() {
  launchDrill(mouseX, mouseY);
  return false;
}

function touchStarted() {
  launchDrill(mouseX, mouseY);
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  layoutImage();
}
