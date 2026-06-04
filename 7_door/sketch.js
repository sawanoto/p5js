let song;
let amp;

let flash = 0;

function preload() {
  soundFormats('mp3', 'wav');
  song = loadSound("door.mp3");
}

function setup() {
  createCanvas(400, 400);

  amp = new p5.Amplitude();

noStroke();

// 左半分
fill(0);
rect(0, 0, width / 2, height);

// 白い明滅
fill(255, flash);
rect(0, 0, width / 2, height);

// 右半分
fill(255);
rect(width / 2, 0, width / 2, height);

//line(width / 2, 0, width / 2, height);

  // クリックで再生
  userStartAudio();
}

function draw() {

  // 音量取得
  let volume = amp.getLevel();

  

  // 音が大きいときに明滅
  if (volume > 0.05) {
    flash = 255;
  }

  // 徐々に戻す
  flash *= 0.88;

  background(255);

  // 左半分（黒）
  fill(flash);
  rect(0, 0, width / 2, height);

  // 右半分（白）
  fill(255);
  rect(width / 2, 0, width / 2, height);

  // 外枠だけ描画
noFill();

stroke(0);
strokeWeight(4);

rect(0, 0, width, height);
}

function mousePressed() {

  // 再生中なら停止
  if (song.isPlaying()) {
    song.stop();
  } else {
    song.play();
  }
}