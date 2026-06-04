let song;
let amp;

let blobs = [];

function preload() {
  song = loadSound("frog.mp3");
}

function setup() {
  createCanvas(700, 420);

  amp = new p5.Amplitude();
  amp.setInput(song);

  blobs = [
    new FrogBlob(130, 90, 65, 45),
    new FrogBlob(300, 75, 55, 42),
    new FrogBlob(520, 95, 75, 90),
    new FrogBlob(115, 210, 35, 45),
    new FrogBlob(240, 270, 55, 50),
    new FrogBlob(340, 200, 35, 45),
    new FrogBlob(390, 320, 50, 60),
    new FrogBlob(520, 290, 65, 42),
    new FrogBlob(95, 330, 28, 20),
    new FrogBlob(640, 240, 45, 20)
  ];
}

function draw() {
  background("azure");

  let level = amp.getLevel();

  for (let b of blobs) {
    b.update(level);
    b.display();
  }
}

function mousePressed() {
  userStartAudio();

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.loop();
  }
}

class FrogBlob {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;

    this.angle = 0;
    this.velocity = 0;
    this.targetAngle = 0;

    // ここで個体差を作る
    this.maxAngle = radians(random(5, 90));
    this.spring = random(0.05, 0.12);
    this.damping = random(0.72, 0.86);

    this.points = [];

    let count = 20;

    for (let i = 0; i < count; i++) {
      let a = TWO_PI * i / count;
      let r = random(0.95, 1.05);
      this.points.push({ a, r });
    }
  }

  update(level) {
    let threshold = 0.03;

    if (level > threshold) {
      this.targetAngle = this.maxAngle;
    } else {
      this.targetAngle = 0;
    }

    let force = (this.targetAngle - this.angle) * this.spring;

    this.velocity += force;
    this.velocity *= this.damping;
    this.angle += this.velocity;
  }

  display() {
    push();
    translate(this.x, this.y);
    rotate(this.angle);

    fill("palegreen");
    stroke(60);
    strokeWeight(3);

    beginShape();

    for (let p of this.points) {
      let px = cos(p.a) * this.w * p.r;
      let py = sin(p.a) * this.h * p.r;
      curveVertex(px, py);
    }

    for (let i = 0; i < 3; i++) {
      let p = this.points[i];
      let px = cos(p.a) * this.w * p.r;
      let py = sin(p.a) * this.h * p.r;
      curveVertex(px, py);
    }

    endShape(CLOSE);
    pop();
  }
}