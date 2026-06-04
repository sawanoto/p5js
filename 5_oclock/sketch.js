let song;
let amp;

let lastTick = 0;
let shakeAmount = 0;

function preload() {

  // 時計の音
  song = loadSound("clock.mp3");
}

function setup() {
  createCanvas(600, 300);

  amp = new p5.Amplitude();
}

function draw() {

  background(255);

  // ======================
  // 1秒ごとに音を鳴らす
  // ======================

  if (millis() - lastTick > 1000) {

    song.play();

    shakeAmount = 40;

    lastTick = millis();
  }

  // ======================
  // 揺れを徐々に減らす
  // ======================

  shakeAmount *= 0.85;

  // ======================
  // 音量でも少し揺らす
  // ======================

  let volume = amp.getLevel();

  let volumeShake = map(volume, 0, 0.3, 0, 30);

  let totalShake = shakeAmount + volumeShake;

  // ======================
  // 横棒描画
  // ======================

  let centerY = height / 2;

  stroke(20);
  strokeWeight(8);
  noFill();

let y = centerY + random(-totalShake, totalShake);
let angle = 0;

if (totalShake > 1) {
  angle = random(-0.03, 0.03);
}

push();
translate(50, y); // 左端固定位置
rotate(angle);

stroke(0);
strokeWeight(8);
line(0, 0, 500, 0);

pop();

}