let song;
let fft;

let particles = [];

function preload() {
  song = loadSound("bunbunbun_inst.mp3");
}

function setup() {
  createCanvas(400, 400);

  fft = new p5.FFT();

  // 雨粒生成
  for (let i = 0; i < 15; i++) {
    particles.push({
      x: random(width),
      y: random(height),
      size: random(3, 8),
      speed: random(4, 10)
    });
  }
}

function draw() {

  // 背景
  background("lightskyblue");

  // ======================
  // 雨
  // ======================

  stroke(255);
  strokeWeight(2);

  for (let p of particles) {

    // 雨線
    line(
      p.x,
      p.y,
      p.x,
      p.y + p.size * 4
    );

    // 下へ移動
    p.y += p.speed;

    // 画面下へ行ったら上へ戻す
    if (p.y > height) {
      p.y = -20;
      p.x = random(width);
    }
  }

  // ======================
  // 音解析
  // ======================

  fft.analyze();

  let mid = fft.getEnergy("mid");

  // 音量でサイズ変化
  let circleSize = map(mid, 0, 255, 20, 300);

  let x = width / 2;
  let y = height / 2;

  let r = circleSize / 2;

  // ======================
  // 黄色の球
  // ======================

  noStroke();
  fill(255, 220, 0);

  circle(x, y, circleSize);

  // ======================
  // 黒い横縞
  // ======================

  stroke(0);
  strokeWeight(8);

  for (let yy = y - r; yy <= y + r; yy += 20) {

    // 円の横幅を計算
    let dx = sqrt(r * r - (yy - y) * (yy - y));

    line(
      x - dx,
      yy,
      x + dx,
      yy
    );
  }

  // ======================
  // テキスト
  // ======================

  noStroke();
  fill(255);

  text("mid: " + floor(mid), 20, 30);
  text("click to play / pause", 20, 50);
}

function mousePressed() {

  userStartAudio();

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.loop();
  }
}