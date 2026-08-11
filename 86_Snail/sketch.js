let artwork, emptyLeaf, snailLayer;
let audioStarted = false;
let audioTimer = null;
let nextChordTime = 0;
let audioContext = null;
let rainAudio = null;

const SOURCE_W = 1524;
const SOURCE_H = 1033;
const SNAIL_PATH = [
  [513,733],[539,618],[622,286],[851,244],[1006,279],[1045,397],
  [1165,337],[1240,351],[1145,572],[1123,666],[856,706],[612,748]
];

// One chord lasts four slow beats. The motion returns home every four chords.
const CHORD_SECONDS = 2.5;
const PROGRESSION = [
  [73.42,110.00,130.81,174.61], // Dm7: D2 A2 C3 F3
  [49.00,87.31,138.59,220.00], // Faug/G: G1 F2 C#3 A3
  [65.41,98.00,130.81,164.81] // C: C2 G2 C3 E3
];

function preload(){
  artwork = loadImage('Snail.png');
  emptyLeaf = loadImage('Snail_background.png');
}

function setup(){
  createCanvas(windowWidth,windowHeight);
  pixelDensity(min(window.devicePixelRatio || 1,2));
  imageMode(CENTER);
  buildVisualLayers();
  rainAudio = new Audio('Rain.mp3');
  rainAudio.loop = true;
  rainAudio.volume = .28;
  rainAudio.preload = 'auto';
}

function buildVisualLayers(){
  snailLayer = createGraphics(SOURCE_W,SOURCE_H);
  snailLayer.pixelDensity(1);
  const ctx = snailLayer.drawingContext;
  ctx.save(); ctx.beginPath();
  ctx.moveTo(SNAIL_PATH[0][0],SNAIL_PATH[0][1]);
  for(let i=1;i<SNAIL_PATH.length;i++) ctx.lineTo(SNAIL_PATH[i][0],SNAIL_PATH[i][1]);
  ctx.closePath(); ctx.clip();
  snailLayer.image(artwork,0,0,SOURCE_W,SOURCE_H);
  ctx.restore();

}

function draw(){
  background(248);
  const f = fittedFrame();
  image(emptyLeaf,width/2,height/2,f.w,f.h);

  const cycle = (millis()*.001)%12.8;
  const phase = cycle/12.8;
  // Rest, slowly advance along the leaf, pause, then return to the exact start.
  let travel;
  if(phase<.12) travel=0;
  else if(phase<.43) travel=easeInOut(map(phase,.12,.43,0,1));
  else if(phase<.57) travel=1;
  else if(phase<.90) travel=1-easeInOut(map(phase,.57,.90,0,1));
  else travel=0;

  const dx = f.w*.055*travel;
  const bob = sin(phase*TWO_PI*5)*f.h*.0025*sin(travel*PI);

  push(); translate(width/2+dx,height/2+bob);
  image(snailLayer,0,0,f.w,f.h);
  pop();

  // A faint contact shadow makes the separated paper layer feel grounded.
  noStroke(); fill(27,68,35,9*travel);
  ellipse(width/2+dx+f.w*.06,height/2+f.h*.18,f.w*.36,f.h*.025);
}

function mousePressed(){ startAudio(); return false; }
function touchStarted(){ startAudio(); return false; }

async function startAudio(){
  if(audioStarted) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if(!AudioContextClass) return;
  audioContext = audioContext || new AudioContextClass();
  const ctx = audioContext;
  // Start the media element directly inside the click gesture so Chrome does
  // not block it. The piano scheduler follows as soon as Web Audio resumes.
  const rainPromise = rainAudio?.play();
  if(ctx.state==='suspended') await ctx.resume();
  if(rainPromise) await rainPromise.catch(()=>{});
  audioStarted=true;
  document.querySelector('#hint')?.classList.add('started');
  nextChordTime=ctx.currentTime+.08;
  let chordIndex=0;
  const schedule=()=>{
    while(nextChordTime<ctx.currentTime+1.5){
      playPianoChord(PROGRESSION[chordIndex%3],nextChordTime);
      chordIndex++; nextChordTime+=CHORD_SECONDS;
    }
  };
  schedule(); audioTimer=setInterval(schedule,500);
}

function playPianoChord(notes,start){
  const ctx=audioContext;
  const master=ctx.createGain();
  const warmth=ctx.createBiquadFilter();
  warmth.type='lowpass'; warmth.frequency.value=1650; warmth.Q.value=.35;
  master.gain.value=.95; master.connect(warmth); warmth.connect(ctx.destination);

  // Low note first, then a very soft rolled voicing like a patient footstep.
  notes.forEach((frequency,i)=>{
    const when=start+i*.075;
    [1,2,3].forEach((partial,p)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type=p===0?'triangle':'sine';
      osc.frequency.value=frequency*partial;
      osc.detune.value=(p-1)*1.7;
      const peak=[.12,.028,.009][p]*(i===0?1.08:.94);
      gain.gain.setValueAtTime(.0001,when);
      gain.gain.exponentialRampToValueAtTime(peak,when+.012+p*.006);
      gain.gain.exponentialRampToValueAtTime(peak*.34,when+.38);
      gain.gain.exponentialRampToValueAtTime(.0001,when+2.75);
      osc.connect(gain); gain.connect(master);
      osc.start(when); osc.stop(when+2.85);
    });
  });
}

function fittedFrame(){
  const aspect=SOURCE_W/SOURCE_H;
  let w=width,h=w/aspect;
  if(h>height){h=height;w=h*aspect;}
  return {w,h};
}

function easeInOut(t){return t*t*(3-2*t);}
function windowResized(){resizeCanvas(windowWidth,windowHeight);}
