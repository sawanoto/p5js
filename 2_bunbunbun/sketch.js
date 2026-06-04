let song;
let fft;

let beeImg;

let particles = [];

function preload() {

  song = loadSound("bunbunbun_inst.mp3");

  // 画像読み込み
  beeImg = loadImage("bee.png");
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
      speed: random(3, 8)
    });
  }
}

function draw() {

  background("lightgreen");

  // ======================
  // 雨
  // ======================

  stroke("yellow");
  strokeWeight(5);

  for (let p of particles) {

    line(
      p.x,
      p.y,
      p.x,
      p.y + p.size * 4
    );

    p.y += p.speed;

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

  // サイズ変化
  let imgSize = map(mid, 0, 255, 80, 200);

  let x = width / 2;
  let y = height / 2;

  // ======================
  // 画像表示
  // ======================

  imageMode(CENTER);

  image(
    beeImg,
    x,
    y,
    imgSize,
    imgSize
  );
}

function mousePressed() {

  userStartAudio();

  if (song.isPlaying()) {
    song.pause();
  } else {
    song.loop();
  }
}