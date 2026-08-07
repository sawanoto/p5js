let cherryImage;
let startedAt = 0;
let pausedAt = 0;
let paused = false;
let language = "ja";
let leaves = [];
let aromas = [];
let motes = [];

const STORY_SECONDS = 54;
const chapters = [0, 8, 17, 28, 39, 46, 54];
const poem = {
  ja: {
    intro: ["さくらんぼ", "ぷっくら赤い み", "ならんでる"],
    breeze: ["そよそよ風に", "ゆられてる"],
    leaves: ["みどりの葉っぱに囲まれて"],
    friends: ["なかよしふたつ", "いい香り"],
    sweet: ["あまずっぱい", "つやつやの真っ赤な実"],
    juicy: ["口の中で じゅわっと広がって", "甘い香りが広がるよ"],
    seed: ["ぷっと口からだした種"],
    sleep: ["冷やして ぐっすり眠ったら"],
    hello: ["小さいふたばが", "こんにちは"],
    grow: ["大きく 大きく", "育ったら"],
    return: ["さくらんぼ", "ぷっくら赤い み", "ならんだよ"]
  },
  en: {
    intro: ["Cherries, cherries,", "plump and red,", "side by side."],
    breeze: ["Swaying, swaying", "in the gentle breeze."],
    leaves: ["Surrounded by green leaves,"],
    friends: ["two little friends,", "sweet and bright."],
    sweet: ["Sweet and sour,", "shiny, bright red fruit."],
    juicy: ["Juicy sweetness fills my mouth,", "and a lovely fragrance spreads."],
    seed: ["Ptooey! Out comes the little seed."],
    sleep: ["Keep it cool and let it sleep,"],
    hello: ["then one day, two tiny leaves", "pop up and say, “Hello!”"],
    grow: ["Growing bigger,", "bigger and bigger..."],
    return: ["Cherries, cherries,", "plump and red,", "side by side again."]
  }
};

function preload() {
  cherryImage = loadImage("Cherry.png");
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(devicePixelRatio, 2));
  imageMode(CENTER);
  textAlign(CENTER, CENTER);
  startedAt = millis();
  makeScenery();
  document.querySelector("#control").addEventListener("click", (event) => {
    event.stopPropagation();
    togglePause();
  });
  document.querySelector("#language").addEventListener("click", (event) => {
    event.stopPropagation();
    toggleLanguage();
  });
}

function makeScenery() {
  randomSeed(83);
  leaves = Array.from({ length: 18 }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    x: random(.06, .43), y: random(.1, .86),
    size: random(.07, .15), angle: random(-1.15, 1.15), phase: random(TWO_PI)
  }));
  aromas = Array.from({ length: 25 }, () => ({
    x: random(-.3, .3), drift: random(-.12, .12), speed: random(.55, 1.05),
    size: random(4, 11), phase: random(1)
  }));
  motes = Array.from({ length: 45 }, () => ({
    x: random(1), y: random(1), size: random(1, 4), phase: random(TWO_PI)
  }));
}

function draw() {
  const elapsed = paused ? pausedAt : (millis() - startedAt) / 1000;
  const t = elapsed % STORY_SECONDS;
  drawPaperBackground(t);

  if (t < 8) sceneIntroduction(t);
  else if (t < 17) sceneLeaves(t);
  else if (t < 28) sceneTaste(t);
  else if (t < 39) sceneSeed(t);
  else if (t < 46) sceneGrowth(t);
  else sceneReturn(t);

  drawProgress(t);
}

function drawPaperBackground(t) {
  const season = smoothPulse(t, 14, 38);
  const top = lerpColor(color("#f8f2e9"), color("#e9f2df"), season * .42);
  const bottom = lerpColor(color("#eadfce"), color("#cbdcad"), season * .5);
  for (let y = 0; y < height; y += 5) {
    stroke(lerpColor(top, bottom, y / height));
    strokeWeight(6);
    line(0, y, width, y);
  }
  noStroke();
  for (const m of motes) {
    const a = 13 + 8 * sin(frameCount * .012 + m.phase);
    fill(255, 251, 235, a);
    circle(m.x * width, m.y * height, m.size);
  }
}

function sceneIntroduction(t) {
  const appear = ease(constrain(t / 1.8, 0, 1));
  const sway = t < 3 ? 0 : sin((t - 3) * 1.55) * min(width, height) * .018 * constrain((t - 3) / 2, 0, 1);
  drawCherry(width / 2 + sway, height * .54, min(width * .68, height * .73), appear, sin(t * 1.55) * .025);
  showPoem(t, 0, 3.7, poem[language].intro, .18);
  showPoem(t, 4.4, 7.8, poem[language].breeze, .18);
  drawWind(t, appear);
}

function sceneLeaves(t) {
  const local = t - 8;
  drawLeaves(constrain(local / 2.5, 0, 1), t);
  drawCherry(width / 2, height * .55, min(width * .57, height * .66), 1, sin(t * 1.1) * .018);
  showPoem(t, 8.4, 12.6, poem[language].leaves, .2);
  showPoem(t, 12.7, 16.8, poem[language].friends, .18);
  if (local > 4) drawAroma((local - 4) / 5, false);
}

function sceneTaste(t) {
  const local = t - 17;
  const zoom = lerp(min(width * .58, height * .68), min(width * .88, height * .96), ease(constrain(local / 5, 0, 1)));
  push();
  drawingContext.filter = `saturate(${1 + .25 * constrain(local / 4, 0, 1)})`;
  drawCherry(width / 2, height * .57, zoom, 1, 0);
  pop();
  drawJuiceGlow(local);
  showPoem(t, 17.4, 21.2, poem[language].sweet, .16);
  showPoem(t, 21.1, 27.8, poem[language].juicy, .17);
  if (local > 4) drawAroma((local - 4) / 7, true);
}

function sceneSeed(t) {
  const local = t - 28;
  const groundY = height * .72;
  drawGround(groundY, constrain((local - 2) / 2, 0, 1));
  if (local < 4.5) {
    const p = ease(constrain(local / 2.2, 0, 1));
    const x = lerp(width * .28, width / 2, p);
    const y = lerp(height * .43, groundY - 17, p) - sin(p * PI) * height * .17;
    drawSeed(x, y, min(width, height) * .043, local * 3);
  } else {
    drawSeed(width / 2, groundY - 10, min(width, height) * .043, 0);
    drawCold(local, groundY);
    if (local > 8) drawSprout(width / 2, groundY, constrain((local - 8) / 2.6, 0, 1), 1);
  }
  showPoem(t, 28.2, 31.8, poem[language].seed, .18);
  showPoem(t, 32, 35.5, poem[language].sleep, .17);
  showPoem(t, 35.6, 38.9, poem[language].hello, .18);
}

function sceneGrowth(t) {
  const local = t - 39;
  const groundY = height * .78;
  drawGround(groundY, 1);
  const growth = ease(constrain(local / 5.4, 0, 1));
  drawTree(width / 2, groundY, growth, t);
  showPoem(t, 39.2, 43.8, poem[language].grow, .2);
}

function sceneReturn(t) {
  const local = t - 46;
  const treeFade = 1 - ease(constrain(local / 2.5, 0, 1));
  if (treeFade > .01) {
    drawGround(height * .78, treeFade);
    push(); tint(255, 255 * treeFade); drawTree(width / 2, height * .78, 1, t); pop();
  }
  const appear = ease(constrain((local - 1.6) / 2.2, 0, 1));
  drawCherry(width / 2, height * .55, min(width * .66, height * .72), appear, sin(t * .9) * .012);
  showPoem(t, 48.2, 53.7, poem[language].return, .2);
}

function drawCherry(x, y, size, alpha, rotation) {
  if (alpha <= 0) return;
  const aspect = cherryImage.width / cherryImage.height;
  push(); translate(x, y); rotate(rotation); tint(255, 255 * alpha);
  image(cherryImage, 0, 0, size * aspect, size);
  pop(); noTint();
}

function drawLeaves(alpha, t) {
  push();
  for (const leaf of leaves) {
    const x = leaf.side < 0 ? leaf.x * width : width - leaf.x * width;
    const y = leaf.y * height;
    const s = leaf.size * min(width, height) * ease(alpha);
    push(); translate(x, y); rotate(leaf.angle + sin(t * 1.2 + leaf.phase) * .08); scale(leaf.side, 1);
    noStroke(); fill(61, 111, 57, 185 * alpha);
    beginShape(); vertex(0, 0); bezierVertex(s * .35, -s * .65, s, -s * .42, s * 1.1, 0); bezierVertex(s * .72, s * .55, s * .2, s * .42, 0, 0); endShape(CLOSE);
    stroke(227, 239, 197, 100 * alpha); strokeWeight(1); line(0, 0, s * .87, 0);
    pop();
  }
  pop();
}

function drawAroma(progress, pink) {
  const p = constrain(progress, 0, 1);
  noFill(); strokeWeight(1.3);
  for (const a of aromas) {
    const life = (p * a.speed + a.phase) % 1;
    const y = lerp(height * .67, height * .18, life);
    const x = width / 2 + a.x * width + sin(life * TAU * 1.5 + a.phase * 8) * width * .04 + a.drift * width * life;
    const fade = sin(life * PI) * 90;
    stroke(pink ? 225 : 111, pink ? 112 : 151, pink ? 130 : 74, fade);
    circle(x, y, a.size * (1 + life));
  }
}

function drawWind(t, alpha) {
  noFill(); stroke(255, 255, 245, 90 * alpha); strokeWeight(1.2);
  for (let i = 0; i < 5; i++) {
    const y = height * (.28 + i * .11);
    const x = ((t * 90 + i * width * .23) % (width * 1.35)) - width * .2;
    arc(x, y, width * .18, height * .07, PI, TWO_PI);
  }
}

function drawJuiceGlow(local) {
  const p = constrain((local - 3) / 6, 0, 1);
  noStroke();
  for (let i = 6; i > 0; i--) {
    fill(213, 35, 70, 4 * p);
    circle(width / 2, height * .59, min(width, height) * (.38 + i * .1) * p);
  }
}

function drawGround(y, alpha) {
  noStroke(); fill(90, 68, 48, 185 * alpha); rect(0, y, width, height - y);
  fill(121, 91, 55, 90 * alpha);
  for (let i = 0; i < 20; i++) circle((i * 97) % width, y + 18 + (i * 31) % max(20, height - y - 20), 3 + i % 4);
}

function drawSeed(x, y, s, rotation) {
  push(); translate(x, y); rotate(rotation); noStroke(); fill(91, 54, 37); ellipse(0, 0, s * .72, s); fill(173, 115, 74, 90); ellipse(-s * .1, -s * .12, s * .16, s * .52); pop();
}

function drawCold(local, groundY) {
  const a = sin(constrain((local - 4.5) / 3.5, 0, 1) * PI) * 150;
  stroke(194, 228, 235, a); strokeWeight(1); noFill();
  for (let i = 0; i < 9; i++) {
    const x = width * (.24 + (i * .077)); const y = groundY - 35 - (i % 3) * 28;
    line(x - 5, y, x + 5, y); line(x, y - 5, x, y + 5); line(x - 4, y - 4, x + 4, y + 4); line(x + 4, y - 4, x - 4, y + 4);
  }
}

function drawSprout(x, groundY, growth, alpha) {
  const h = min(width, height) * .15 * ease(growth);
  stroke(67, 123, 54, 255 * alpha); strokeWeight(max(2, min(width, height) * .006)); line(x, groundY, x, groundY - h);
  noStroke(); fill(88, 148, 63, 255 * alpha);
  ellipse(x - h * .25, groundY - h * .78, h * .54 * growth, h * .28 * growth, -.35);
  ellipse(x + h * .25, groundY - h * .78, h * .54 * growth, h * .28 * growth, .35);
}

function drawTree(x, groundY, growth, t) {
  if (growth <= 0) return;
  const h = min(height * .7, width * .62) * growth;
  stroke(93, 64, 39); strokeWeight(max(4, h * .045)); strokeCap(ROUND);
  line(x, groundY, x, groundY - h * .75);
  line(x, groundY - h * .42, x - h * .28, groundY - h * .68);
  line(x, groundY - h * .5, x + h * .3, groundY - h * .78);
  noStroke();
  const canopy = [{x:0,y:-.76,s:.42},{x:-.27,y:-.65,s:.34},{x:.27,y:-.67,s:.36},{x:-.13,y:-.92,s:.31},{x:.14,y:-.94,s:.3}];
  for (let i = 0; i < canopy.length; i++) {
    const c = canopy[i]; fill(58 + i * 4, 117 + i * 5, 57, 225);
    circle(x + c.x * h + sin(t + i) * 2, groundY + c.y * h, c.s * h);
  }
  fill(194, 36, 58, 235);
  for (let i = 0; i < 10; i++) {
    const angle = i * 2.4; const radius = h * (.1 + (i % 4) * .045);
    circle(x + cos(angle) * radius, groundY - h * (.74 + .05 * sin(i)), max(4, h * .025));
  }
}

function showPoem(t, from, to, lines, spacingFactor) {
  if (t < from || t > to) return;
  const fade = min(constrain((t - from) / .8, 0, 1), constrain((to - t) / .8, 0, 1));
  const mobile = width < 600;
  const fontSize = constrain(min(width, height) * (mobile ? (language === "en" ? .032 : .036) : .031), 15, 30);
  const boxY = mobile ? height * .14 : height * .16;
  const lineH = fontSize * 1.65;
  textFont(language === "en" ? "Georgia" : '"Yu Mincho", "Hiragino Mincho ProN", serif');
  textSize(fontSize); textLeading(lineH); textStyle(NORMAL);
  drawingContext.shadowColor = "rgba(255,252,244,.95)"; drawingContext.shadowBlur = 14;
  fill(57, 47, 38, 245 * ease(fade)); noStroke();
  text(lines.join("\n"), width / 2, boxY + (lines.length - 1) * fontSize * spacingFactor);
  drawingContext.shadowBlur = 0;
}

function drawProgress(t) {
  const y = height - 22;
  const gap = 14;
  const total = (chapters.length - 1) * gap;
  noStroke();
  for (let i = 0; i < chapters.length - 1; i++) {
    const active = t >= chapters[i] && t < chapters[i + 1];
    fill(69, 57, 45, active ? 155 : 42);
    circle(width / 2 - total / 2 + i * gap + gap / 2, y, active ? 5 : 3);
  }
}

function smoothPulse(t, start, end) {
  const enter = ease(constrain((t - start) / 4, 0, 1));
  const exit = ease(constrain((end - t) / 4, 0, 1));
  return min(enter, exit);
}

function ease(v) { return v * v * (3 - 2 * v); }

function togglePause() {
  if (paused) {
    startedAt = millis() - pausedAt * 1000;
    paused = false;
  } else {
    pausedAt = (millis() - startedAt) / 1000;
    paused = true;
  }
  const button = document.querySelector("#control");
  button.textContent = paused ? "▶" : "Ⅱ";
  button.setAttribute("aria-label", paused ? "再生" : "一時停止");
  document.querySelector("#hint").textContent = paused ? "クリックで再生" : "クリックで一時停止";
}

function toggleLanguage() {
  language = language === "ja" ? "en" : "ja";
  document.documentElement.lang = language;
  const button = document.querySelector("#language");
  button.textContent = language === "ja" ? "EN" : "日本語";
  button.setAttribute("aria-label", language === "ja" ? "Switch to English" : "日本語に切り替える");
}

function mousePressed(event) {
  if (event?.target?.closest?.("button")) return;
  togglePause();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  makeScenery();
}
