import { Player, FIXED_STEP, overlap, triangleOverlapsRect } from "./physics.js";
import { levels } from "./levels.js";
import { playSound, setSoundEnabled } from "./audio.js";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const stageSelect = document.querySelector("#stage-select");
const startButton = document.querySelector("#start-button");
const hud = document.querySelector("#hud");
const input = { left: false, right: false, up: false, down: false, jump: false, dash: false, rewind: false };
const REWIND_FRAMES = 120;
const MAX_HITS = 3;
const keyMap = { ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right", ArrowUp:"up", KeyW:"up", ArrowDown:"down", KeyS:"down", Space:"jump", KeyX:"jump", KeyC:"jump", KeyZ:"dash", ShiftLeft:"dash", ShiftRight:"dash", KeyR:"rewind" };
let player, stageIndex = 0, cameraY = 0, accumulator = 0, previousTime = 0, lastFrameTime = 0;
let state = "menu", selectedStage = 0, deaths = 0, elapsed = 0, hitStop = 0, shake = 0, rewindGauge = 100;
let hitsTaken = 0;
let history = [], particles = [], trails = [], runFruits = new Set(), stageFruits = new Set(), solids = [];
let currentLevel, soundOn = true, lastDash = false, frameCounter = 0;
let fps = 0, fpsSampleStart = 0, fpsSampleFrames = 0;

function refreshStageSelect() {
  stageSelect.replaceChildren();
  levels.forEach((level, index) => {
    const button = document.createElement("button");
    button.className = `stage-card${selectedStage === index ? " selected" : ""}`;
    button.innerHTML = `<b>0${index + 1}</b><span>${level.name}</span><small>${level.difficulty}</small>`;
    button.setAttribute("aria-label", `Stage ${index + 1}: ${level.name}, ${level.difficulty}`);
    button.title = `${level.name} — ${level.difficulty}`;
    button.addEventListener("click", () => { selectedStage = index; refreshStageSelect(); });
    stageSelect.append(button);
  });
}
refreshStageSelect();

function startStage(index, resetTimer = true) {
  stageIndex = index; currentLevel = levels[index];
  player = new Player(currentLevel.start.x, currentLevel.start.y);
  player.grounded = true;
  cameraY = Math.max(0, currentLevel.height - canvas.height * 2);
  hitsTaken = 0;
  state = "playing";
  if (resetTimer) { elapsed = 0; deaths = 0; runFruits.clear(); }
  hitStop = 0; shake = 0; rewindGauge = 100; history = []; particles = []; trails = [];
  stageFruits = new Set(); solids = currentLevel.platforms.concat(currentLevel.springs, currentLevel.crumble);
  currentLevel.crumble.forEach(tile => { tile.active = true; tile.timer = 0; });
  currentLevel.lasers.forEach(laser => { laser.baseX = laser.x; laser.baseY = laser.y; });
  overlay.classList.add("hidden"); hud.hidden = false; updateHud();
}

function showMenu() {
  state = "menu"; overlay.classList.remove("hidden"); hud.hidden = true;
  startButton.textContent = "INITIALIZE RUN";
  startButton.innerHTML = 'INITIALIZE RUN <span>↗</span>';
}
startButton.addEventListener("click", () => startStage(selectedStage));
document.querySelector("#sound-toggle").addEventListener("click", event => {
  soundOn = !soundOn; setSoundEnabled(soundOn);
  event.currentTarget.innerHTML = `${soundOn ? "♫" : "×"} <span>SOUND</span>`;
});

function updateHud() {
  document.querySelector("#stage-number").textContent = String(stageIndex + 1).padStart(2, "0");
  document.querySelector("#stage-name").textContent = currentLevel.name;
  document.querySelector("#timer").textContent = formatTime(elapsed);
  document.querySelector("#fruit-count").innerHTML = `${String(runFruits.size).padStart(2, "0")} <i>/ 10</i>`;
  document.querySelector("#deaths").textContent = String(deaths).padStart(2, "0");
  document.querySelector("#stamina-fill").style.width = `${player ? player.stamina : 100}%`;
  document.querySelector("#stamina-value").textContent = `${Math.ceil(player ? player.stamina : 100)}%`;
  document.querySelector("#integrity-value").textContent = `${MAX_HITS - hitsTaken}/${MAX_HITS}`;
  document.querySelector("#integrity-fill").style.width = `${(MAX_HITS - hitsTaken) / MAX_HITS * 100}%`;
  document.querySelector("#rewind-fill").style.width = `${Math.min(rewindGauge, history.length / REWIND_FRAMES * 100)}%`;
  const dashReady = player && player.dashes > 0;
  document.querySelector("#dash-status").textContent = dashReady ? "READY" : "EMPTY";
  document.querySelector("#dash-indicator").classList.toggle("empty", !dashReady);
  const ascent = Math.max(0, Math.min(100, (currentLevel.start.y - player.y) / (currentLevel.start.y - currentLevel.goal.y) * 100));
  document.querySelector("#stage-progress").textContent = `${Math.floor(ascent)}%`;
  document.querySelector("#stage-progress-fill").style.width = `${ascent}%`;
}
function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2,"0")}:${(seconds % 60).toFixed(2).padStart(5,"0")}`;
}

function burst(x, y, color, count = 8) {
  for (let i=0;i<count;i++) particles.push({x,y,vx:(Math.random()-.5)*190,vy:(Math.random()-.5)*190,life:.2+Math.random()*.35,color,size:1+Math.random()*2});
}
function spikeTriangles(spike) {
  const count = Math.max(1, Math.ceil(spike.w / 12));
  const step = spike.w / count;
  return Array.from({ length: count }, (_, index) => {
    const x = spike.x + index * step;
    return [
      { x, y: spike.y + spike.h / 2 },
      { x: x + step / 2, y: spike.y },
      { x: x + step, y: spike.y + spike.h / 2 }
    ];
  });
}
function intersectsSpikePath(previousX, previousY, spike) {
  const distance = Math.max(Math.abs(player.x - previousX), Math.abs(player.y - previousY));
  const steps = Math.max(1, Math.ceil(distance / 2));
  const triangles = spikeTriangles(spike);
  for (let step = 0; step <= steps; step++) {
    const ratio = step / steps;
    const box = {
      x: previousX + (player.x - previousX) * ratio,
      y: previousY + (player.y - previousY) * ratio,
      w: player.w,
      h: player.h
    };
    if (triangles.some(triangle => triangleOverlapsRect(triangle, box))) return true;
  }
  return false;
}
function intersectsHazardPath(previousX, previousY, hazard) {
  const distance = Math.max(Math.abs(player.x - previousX), Math.abs(player.y - previousY));
  const steps = Math.max(1, Math.ceil(distance / 2));
  for (let step = 0; step <= steps; step++) {
    const ratio = step / steps;
    if (overlap({
      x: previousX + (player.x - previousX) * ratio,
      y: previousY + (player.y - previousY) * ratio,
      w: player.w,
      h: player.h
    }, hazard)) return true;
  }
  return false;
}
function killPlayer() {
  if (player.invulnerable > 0 || state !== "playing") return;
  playSound("death"); burst(player.x+8,player.y+12,"#ff4e83",15); deaths++; updateHud();
  player.dead = true; state = "dead"; hitStop = .12;
  setTimeout(() => {
    if (state !== "dead") return;
    player = new Player(currentLevel.start.x,currentLevel.start.y); player.grounded=true; cameraY=Math.max(0,currentLevel.height-canvas.height*2);
    hitsTaken = 0;
    history=[]; state="playing";
    updateHud();
  }, 430);
}
function damagePlayer(hazard) {
  if (state !== "playing" || player.invulnerable > 0) return;
  hitsTaken++;
  if (hitsTaken >= MAX_HITS) {
    updateHud();
    killPlayer();
    return;
  }
  const away = Math.sign(player.x + player.w / 2 - (hazard.x + hazard.w / 2)) || -player.facing;
  player.dashTimer = 0;
  player.vx = away * 320;
  player.vy = -360;
  player.dashes = 1;
  player.grounded = false;
  player.wallDir = 0;
  player.facing = away;
  player.invulnerable = 1;
  shake = 5; hitStop = .04;
  burst(player.x + player.w / 2, player.y + player.h / 2, "#ff4e83", 12);
  playSound("hurt");
  updateHud();
}
function rewind() {
  if (rewindGauge < 100 || history.length < REWIND_FRAMES || state !== "playing") return;
  const snapshot = history[history.length - REWIND_FRAMES];
  if (!snapshot) return;
  player.restore(snapshot); rewindGauge = 0; history = [player.snapshot()];
  burst(player.x+8,player.y+12,"#c880ff",18); shake=8; hitStop=.05; playSound("rewind");
}
function update(dt) {
  if (state !== "playing") {
    particles.forEach(p => { p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt; });
    particles=particles.filter(p=>p.life>0); return;
  }
  elapsed += dt; rewindGauge=Math.min(100,rewindGauge+9*dt);
  if (input.rewind) { input.rewind=false; rewind(); }
  for (const tile of currentLevel.crumble) {
    if (tile.timer > 0) { tile.timer -= dt; if (tile.timer <= 0) { tile.active=false; burst(tile.x+tile.w/2,tile.y,"#ffb26b",5); } }
  }
  for (const laser of currentLevel.lasers) {
    const offset=Math.sin(elapsed*laser.speed/60+laser.phase)*laser.range;
    laser.x=laser.baseX+(laser.axis==="x"?offset:0); laser.y=laser.baseY+(laser.axis==="y"?offset:0);
  }
  if (input.jump) { player.jumpPressed(); input.jump=false; }
  if (input.dash && !lastDash) {
    if (player.dashPressed(input)) { hitStop=.05; shake=5; playSound("dash"); burst(player.x+8,player.y+12,"#60f4e3",7); }
  }
  lastDash=input.dash;
  const wasDash=player.dashTimer>0;
  const previousX = player.x, previousY = player.y;
  player.update(dt,input,solids,tile=>{ if(tile.timer<=0)tile.timer=.48; });
  if (player.grounded && player.vy===0 && player.springLock>0) playSound("spring");
  if (wasDash && frameCounter%2===0) trails.push({x:player.x,y:player.y,life:.18});

  const spikeHit = currentLevel.spikes.find(spike => intersectsSpikePath(previousX, previousY, spike));
  const laserHit = spikeHit ? null : currentLevel.lasers.find(laser => intersectsHazardPath(previousX, previousY, laser));
  const hazardHit = spikeHit || laserHit;
  if (hazardHit) {
    damagePlayer(hazardHit);
    if (state !== "playing") return;
  }
  const playerBox={x:player.x,y:player.y,w:player.w,h:player.h};
  for (let i=0;i<currentLevel.crystals.length;i++) {
    const item=currentLevel.crystals[i];
    if (!stageFruits.has(`c${i}`) && overlap(playerBox,{x:item.x,y:item.y,w:16,h:16})) {
      stageFruits.add(`c${i}`); player.dashes=1; burst(item.x,item.y,"#60f4e3",12); playSound("crystal");
    }
  }
  for (let i=0;i<currentLevel.berries.length;i++) {
    const item=currentLevel.berries[i], id=`${stageIndex}-${i}`;
    if (!runFruits.has(id) && overlap(playerBox,{x:item.x,y:item.y,w:16,h:16})) {
      runFruits.add(id); burst(item.x,item.y,"#ffe776",14); playSound("berry");
    }
  }
  if (player.y > currentLevel.height+80) killPlayer();
  if (player.x < currentLevel.goal.x+32 && player.x+player.w > currentLevel.goal.x && player.y < currentLevel.goal.y+38 && player.y+player.h>currentLevel.goal.y) {
    playSound("clear"); state="clear"; hitStop=.12;
    setTimeout(() => {
      if(state!=="clear")return;
      if(stageIndex<levels.length-1){selectedStage=stageIndex+1;refreshStageSelect();startStage(selectedStage,false);}
      else {showMenu();startButton.innerHTML='TOWER CONQUERED <span>↗</span>';}
    },900);
  }
  history.push(player.snapshot()); if(history.length>121)history.shift();
  particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;});
  particles=particles.filter(p=>p.life>0);
  trails.forEach(t=>t.life-=dt);trails=trails.filter(t=>t.life>0);
  const cameraLookAhead = player.vy < -30 ? 350 : 315;
  cameraY += ((player.y - cameraLookAhead) - cameraY) * Math.min(1,dt*5);
  cameraY=Math.max(0,Math.min(currentLevel.height-canvas.height*2,cameraY));
  updateHud();
}

function drawBackground() {
  const gradient=ctx.createLinearGradient(0,0,0,270);
  gradient.addColorStop(0,"#10142c");gradient.addColorStop(1,"#090b1a");ctx.fillStyle=gradient;ctx.fillRect(0,0,480,270);
  for(let i=0;i<44;i++){
    const x=(i*83+19)%480, y=(i*47-Math.floor(cameraY*.12)%270+270)%270;
    ctx.fillStyle=i%4===0?"#57f2e244":"#a6b0d733";ctx.fillRect(x,y,1,1);
  }
  for(let side=0;side<2;side++) for(let i=0;i<9;i++){
    const x=side===0?i*22:480-i*22-14, h=38+(i*47%105), y=270-h+((cameraY*.18+i*19)%28);
    ctx.fillStyle="#11152b";ctx.fillRect(x,y,15,h);
    for(let wy=y+7;wy<270;wy+=11) if((i+Math.floor(wy/11))%3!==0){ctx.fillStyle="#42d7d240";ctx.fillRect(x+4,wy,2,3);}
  }
}
function worldRect(r,color,detail) {
  const y=Math.round((r.y-cameraY)/2);
  if(y<-40||y>290)return;
  ctx.fillStyle=color;ctx.fillRect(Math.round(r.x/2),y,Math.max(1,Math.ceil(r.w/2)),Math.max(1,Math.ceil(r.h/2)));
  if(detail){ctx.fillStyle=detail;ctx.fillRect(Math.round(r.x/2),y,Math.max(1,Math.ceil(r.w/2)),2);}
}
function render() {
  ctx.save();
  if(shake>0){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake=Math.max(0,shake-.45);}
  drawBackground();
  if(currentLevel){
    currentLevel.platforms.forEach(p=>worldRect(p,"#252b46","#58617e"));
    currentLevel.crumble.forEach(p=>{if(p.active!==false){worldRect(p,"#533453",p.timer>0?"#ff8b67":"#ff6795");}});
    currentLevel.springs.forEach(p=>{worldRect(p,"#154b53","#60f4e3");});
    currentLevel.spikes.forEach(s=>{
      const y=(s.y-cameraY)/2;if(y<-20||y>280)return;
      ctx.fillStyle="#ff4e83";
      spikeTriangles(s).forEach(triangle=>{
        ctx.beginPath();
        triangle.forEach((point,index)=>{
          const x=point.x/2,py=(point.y-cameraY)/2;
          if(index===0)ctx.moveTo(x,py);else ctx.lineTo(x,py);
        });
        ctx.closePath();ctx.fill();
      });
    });
    currentLevel.lasers.forEach(l=>{worldRect(l,"#ff4e83","#ffd3dc");});
    currentLevel.crystals.forEach((c,i)=>{if(stageFruits.has(`c${i}`))return;const x=c.x/2,y=(c.y-cameraY)/2;ctx.fillStyle="#60f4e3";ctx.save();ctx.translate(x+4,y+4);ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6);ctx.restore();});
    currentLevel.berries.forEach((b,i)=>{if(runFruits.has(`${stageIndex}-${i}`))return;const x=b.x/2,y=(b.y-cameraY)/2;ctx.fillStyle="#ffe776";ctx.fillRect(x+2,y,4,8);ctx.fillRect(x,y+3,8,4);ctx.fillStyle="#fff6c1";ctx.fillRect(x+3,y+1,2,2);});
    const gx=currentLevel.goal.x/2,gy=(currentLevel.goal.y-cameraY)/2;
    ctx.strokeStyle="#60f4e3";ctx.lineWidth=1;ctx.strokeRect(gx,gy,16,19);ctx.fillStyle="#60f4e322";ctx.fillRect(gx,gy,16,19);
    ctx.fillStyle="#b6fff5";ctx.font="6px monospace";ctx.fillText("EXIT",gx-1,gy-4);
    trails.forEach(t=>{ctx.globalAlpha=t.life/.18;ctx.fillStyle="#60f4e3";ctx.fillRect(t.x/2,(t.y-cameraY)/2,8,12);});ctx.globalAlpha=1;
    if(player && state!=="dead"){
      const px=player.x/2,py=(player.y-cameraY)/2;
      if(!(player.invulnerable>0&&frameCounter%5<2)){
        ctx.fillStyle=player.invulnerable>0?"#ff8aa9":(player.wallDir&&player.stamina<35&&frameCounter%8<4?"#ff4e83":"#f4efff");
        ctx.fillRect(px,py,8,12);ctx.fillStyle="#60f4e3";ctx.fillRect(px+(player.facing>0?5:1),py+3,2,2);
        ctx.fillStyle="#ff4e83";ctx.fillRect(px,py+10,8,2);
      }
    }
  }
  particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life*3);ctx.fillStyle=p.color;ctx.fillRect(p.x/2,(p.y-cameraY)/2,p.size,p.size);});ctx.globalAlpha=1;
  if(state==="clear"){ctx.fillStyle="#60f4e355";ctx.fillRect(0,0,480,270);ctx.fillStyle="#f1f1ff";ctx.font="bold 20px monospace";ctx.textAlign="center";ctx.fillText("SECTOR CLEARED",240,132);ctx.textAlign="left";}
  if(state==="dead"){ctx.fillStyle="#ff4e8333";ctx.fillRect(0,0,480,270);}
  ctx.restore();
}

function frame(time) {
  if(lastFrameTime && time-lastFrameTime<16.2){requestAnimationFrame(frame);return;}
  lastFrameTime=time;
  const dt=Math.min(.05,(time-previousTime)/1000||0);previousTime=time;
  if(!fpsSampleStart)fpsSampleStart=time;
  fpsSampleFrames++;
  if(time-fpsSampleStart>=1000){fps=fpsSampleFrames*1000/(time-fpsSampleStart);fpsSampleFrames=0;fpsSampleStart=time;}
  if(hitStop>0)hitStop-=dt;
  else {accumulator+=dt;while(accumulator>=FIXED_STEP){update(FIXED_STEP);accumulator-=FIXED_STEP;}}
  frameCounter++;render();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener("keydown",event=>{
  const action=event.code==="KeyZ"
    ? (event.repeat ? null : (player && (player.grounded || player.coyote>0) ? "jump" : "dash"))
    : keyMap[event.code];
  if(!action)return;event.preventDefault();
  if(action==="jump"&&!input.jump)input.jump=true;
  else if(action==="dash")input.dash=true;
  else if(action==="rewind"&&!event.repeat)input.rewind=true;
  else if(action==="up"){input.up=true;if(!event.repeat)input.jump=true;}
  else input[action]=true;
});
window.addEventListener("keyup",event=>{if(event.code==="KeyZ"){input.dash=false;return;}const action=keyMap[event.code];if(action&&action!=="rewind"&&action!=="jump")input[action]=false;});
window.addEventListener("blur",()=>Object.keys(input).forEach(key=>input[key]=false));
document.querySelectorAll("[data-touch]").forEach(button=>{
  const action=button.dataset.touch;
  const press=event=>{event.preventDefault();if(action==="jump")input.jump=true;else if(action==="dash")input.dash=true;else input[action]=true;button.setPointerCapture?.(event.pointerId);};
  const release=event=>{event.preventDefault();if(action!=="jump"&&action!=="dash")input[action]=false;if(action==="dash")setTimeout(()=>{input.dash=false;},80);};
  button.addEventListener("pointerdown",press);button.addEventListener("pointerup",release);button.addEventListener("pointercancel",release);button.addEventListener("lostpointercapture",release);
});

window.__GLITCH_ASCENT__ = { startStage, getState:()=>({state,stageIndex,player:player?.snapshot(),deaths,hitsTaken,hitsRemaining:MAX_HITS-hitsTaken,cameraY,fruitCount:runFruits.size,elapsed,fps,historyFrames:history.length,rewindGauge}) };
