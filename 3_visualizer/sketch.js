let song;
let fft;

function preload() {
  song = loadSound("in_G_Major_BWV_1007.mp3");
}

function setup() {
  createCanvas(600, 400);

  // 0.85 が動きのなめらかさ
  // 数字を上げるほどゆっくり
  fft = new p5.FFT(0.85);

  userStartAudio();
  song.play();
}

function draw() {
  background("royalblue");

  let spectrum = fft.analyze();

  noStroke();
  fill(100, 200, 255);

  let barCount = 24;
  let barWidth = width / barCount;

  for (let i = 0; i < barCount; i++) {
    let amp = spectrum[i];

    // height * 0.7 で高さを控えめに
    let barHeight = map(amp, 0, 255, 0, height * 0.7);

    let x = i * barWidth;
    let y = height - barHeight;

    rect(x, y, barWidth - 4, barHeight);
  }
}