let song;
let amp;

let marks = [];

function preload() {
  song = loadSound("Car.mp3");
}

function setup() {
  createCanvas(700, 420);
  amp = new p5.Amplitude();
  amp.setInput(song);

  // タイヤ痕の位置
  marks = [
    { y: 180, base: 10, max: 35 },
    { y: 120, base: 60, max: 80 },
    { y: 300, base: 60, max: 80 },
    { y: 240, base: 10, max: 35 }
  ];
}

function draw() {
  background(245);

  let level = amp.getLevel();

  // 音量を膨らみに変換
  let power = map(level, 0, 0.25, 0, 1);
  power = constrain(power, 0, 1);

  for (let m of marks) {
    drawTireMark(m.y, m.base, m.max, power);
  }
}

function drawTireMark(y, baseThick, maxThick, power) {

  noStroke();
  fill(0);

  let step = 8;

  // 波の中心位置
  let moveX = (frameCount * 6) % width;

  for (let x = 0; x < width; x += step) {

    // 中心との距離
    let d = dist(x, 0, moveX, 0);

    // 距離が近いほど膨らむ
    let wave = map(d, 0, 250, 1, 0);
    wave = constrain(wave, 0, 1);

    // なめらかに
    wave = wave * wave;

    wave = pow(wave, 1.2);

    let thickness =
      baseThick + wave * maxThick * power;

    rect(
      x,
      y - thickness / 2,
      step + 1,
      thickness
    );
  }
}

function mousePressed() {
  if (song.isPlaying()) {
    song.pause();
  } else {
    song.play();
  }
}