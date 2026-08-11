let artwork, backgroundLayer;
let dropLayers = [];
let audioContext = null;
let audioStarted = false;
let chordIndex = 0;
let nextChordTime = 0;
let scheduler = null;

const SOURCE_W = 1495;
const SOURCE_H = 1052;
const CHORD_SECONDS = 3.2;

// Three paper drops, traced in source-image coordinates.
const DROP_SHAPES = [
  [[316,362],[477,707],[565,713],[596,778],[573,895],[506,978],[373,1008],[208,991],[109,933],[106,722],[185,707]],
  [[688,48],[848,390],[929,387],[937,530],[881,629],[787,656],[638,654],[535,631],[477,520],[477,399],[557,397]],
  [[1148,207],[1237,541],[1353,573],[1342,731],[1295,819],[1198,862],[1051,843],[933,784],[850,729],[882,570],[1008,539]]
];

// Csus4, then the same upper structure over D♭, E♭, F and G.
const PROGRESSION = [
  {name:'Csus4',    notes:[48,55,60,65,67]},
  {name:'Csus4/D♭',notes:[37,55,60,65,67]},
  {name:'Csus4/E♭',notes:[39,55,60,65,67]},
  {name:'Csus4/F', notes:[41,55,60,65,67]},
  {name:'Csus4/G', notes:[43,55,60,65,67]}
];

function preload(){ artwork=loadImage('WaterDrop.png'); }

function setup(){
  createCanvas(windowWidth,windowHeight);
  pixelDensity(min(window.devicePixelRatio||1,2));
  imageMode(CORNER);
  buildLayers();
}

function buildLayers(){
  backgroundLayer=createGraphics(SOURCE_W,SOURCE_H);
  backgroundLayer.pixelDensity(1);
  backgroundLayer.image(artwork,0,0,SOURCE_W,SOURCE_H);

  // The paper is white, so covering each original silhouette creates the
  // clean space into which it can gently fall.
  backgroundLayer.noStroke();
  backgroundLayer.fill(255);
  for(const points of DROP_SHAPES){
    backgroundLayer.beginShape();
    for(const p of points) backgroundLayer.vertex(p[0],p[1]);
    backgroundLayer.endShape(CLOSE);
  }

  dropLayers=DROP_SHAPES.map(points=>{
    const layer=createGraphics(SOURCE_W,SOURCE_H);
    layer.pixelDensity(1);
    const ctx=layer.drawingContext;
    ctx.save(); ctx.beginPath(); ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath(); ctx.clip();
    layer.image(artwork,0,0,SOURCE_W,SOURCE_H);
    ctx.restore();
    return layer;
  });
}

function draw(){
  background(255);
  const b=imageBox();
  image(backgroundLayer,b.x,b.y,b.w,b.h);

  const beat=(millis()*.001)/CHORD_SECONDS;
  for(let i=0;i<3;i++){
    // Each drop has its own phase; a long eased descent is followed by a
    // lighter return, like three voices sharing one pulse.
    const phase=(beat+i/3)%1;
    const fall=phase<.64 ? easeInOut(phase/.64) : 1-easeInOut((phase-.64)/.36);
    const travel=b.h*(.020+i*.006);
    const sway=sin(phase*TWO_PI)*b.w*.0018;
    image(dropLayers[i],b.x+sway,b.y+fall*travel,b.w,b.h);
  }
}

function imageBox(){
  const s=min(width/SOURCE_W,height/SOURCE_H);
  return {w:SOURCE_W*s,h:SOURCE_H*s,x:(width-SOURCE_W*s)/2,y:(height-SOURCE_H*s)/2};
}

function mousePressed(){ startMusic(); return false; }
function touchStarted(){ startMusic(); return false; }

async function startMusic(){
  if(audioStarted) return;
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass) return;
  audioContext=new AudioContextClass();
  await audioContext.resume();
  audioStarted=true;
  document.querySelector('#hint')?.classList.add('started');
  nextChordTime=audioContext.currentTime+.08;
  scheduleMusic();
  scheduler=setInterval(scheduleMusic,400);
}

function scheduleMusic(){
  while(nextChordTime<audioContext.currentTime+1.2){
    const chord=PROGRESSION[chordIndex%PROGRESSION.length];
    playChord(chord.notes,nextChordTime);
    chordIndex++;
    nextChordTime+=CHORD_SECONDS;
  }
}

function playChord(midiNotes,start){
  // Three descending drops articulate the suspended harmony as a soft
  // arpeggio. A tiny filtered-noise splash gives every note a rain attack.
  const order=[0,2,1,3,2,4];
  order.forEach((noteIndex,i)=>{
    const when=start+i*(CHORD_SECONDS/6);
    playWaterTone(midiNotes[noteIndex],when,i%3);
    playRainDrop(when,i%3);
  });
}

function playWaterTone(midi,when,voice){
  const ctx=audioContext;
  const osc=ctx.createOscillator();
  const shimmer=ctx.createOscillator();
  const gain=ctx.createGain();
  const filter=ctx.createBiquadFilter();
  const frequency=440*Math.pow(2,(midi-69)/12);
  osc.type='sine'; osc.frequency.value=frequency;
  shimmer.type='sine'; shimmer.frequency.value=frequency*2.01;
  filter.type='lowpass'; filter.frequency.value=1800+voice*350; filter.Q.value=1.8;
  gain.gain.setValueAtTime(.0001,when);
  gain.gain.exponentialRampToValueAtTime(.075,when+.018);
  gain.gain.exponentialRampToValueAtTime(.018,when+.42);
  gain.gain.exponentialRampToValueAtTime(.0001,when+1.7);
  osc.connect(gain); shimmer.connect(gain); gain.connect(filter); filter.connect(ctx.destination);
  osc.start(when); shimmer.start(when);
  osc.stop(when+1.75); shimmer.stop(when+1.75);
}

function playRainDrop(when,voice){
  const ctx=audioContext;
  const length=floor(ctx.sampleRate*.045);
  const buffer=ctx.createBuffer(1,length,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<length;i++) data[i]=(Math.random()*2-1)*Math.exp(-i/(length*.13));
  const source=ctx.createBufferSource(); source.buffer=buffer;
  const filter=ctx.createBiquadFilter();
  filter.type='bandpass'; filter.frequency.value=2100+voice*900; filter.Q.value=5;
  const gain=ctx.createGain(); gain.gain.value=.055;
  source.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  source.start(when); source.stop(when+.05);
}

function easeInOut(t){ return t*t*(3-2*t); }
function windowResized(){ resizeCanvas(windowWidth,windowHeight); }
