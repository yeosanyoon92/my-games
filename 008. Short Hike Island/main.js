(() => {
if (!window.THREE) {
  const startButton = document.querySelector('#start-button');
  const toast = document.querySelector('#toast');
  const message = '寃 洹? 遺?ㅼ? 紐?. ????????????吏瑜??怨??二??';
  toast.textContent = message;
  toast.classList.add('visible');
  startButton.addEventListener('click', () => {
    toast.textContent = message;
    toast.classList.add('visible');
  });
  return;
}

const THREE = window.THREE;
const { createWorld, MAX_FEATHERS } = window.GameWorld;
const { createPlayer } = window.GamePlayer;
const { createQuestState, buildDialogue, journalEntries, ACTIVITY_GOAL } = window.GameQuests;
const { createAudio } = window.GameAudio;

const mount = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(54, 1, .2, 1800);
const clock = new THREE.Clock();
const world = createWorld(scene);
const player = createPlayer(scene, world);
const audio = createAudio();
const quests = createQuestState(world.regions);
const keys = new Set();
const input = { forward: 0, right: 0, jumpPressed: false, glide: false, dive: false };
const glacier = world.findRegionById('glacier-peak');

// ????????? 議 ?????????
const ambient = new THREE.HemisphereLight('#fff0d4', '#71847a', 1.35);
scene.add(ambient);
const sun = new THREE.DirectionalLight('#ffe3b2', 2.45);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -63;
sun.shadow.camera.right = 63;
sun.shadow.camera.top = 63;
sun.shadow.camera.bottom = -63;
sun.shadow.camera.far = 220;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -.00035;
scene.add(sun, sun.target);

// ?? 100媛?媛源 ?硫???? ??誘濡??? 洹 N媛 耳.
const pointLights = [];
scene.traverse(object => { if (object.isPointLight && object.parent === scene) pointLights.push(object); });
const MAX_ACTIVE_LIGHTS = 8;
function updateLights() {
  if (pointLights.length <= MAX_ACTIVE_LIGHTS) return;
  const px = player.position.x;
  const pz = player.position.z;
  for (const light of pointLights) light.userData.d = (light.position.x - px) ** 2 + (light.position.z - pz) ** 2;
  const sorted = pointLights.slice().sort((a, b) => a.userData.d - b.userData.d);
  sorted.forEach((light, i) => { light.visible = i < MAX_ACTIVE_LIGHTS; });
}

const starGeometry = new THREE.BufferGeometry();
const starPositions = new Float32Array(360 * 3);
for (let i = 0; i < 360; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starPositions[i * 3] = 300 * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = Math.abs(300 * Math.cos(phi)) + 40;
  starPositions[i * 3 + 2] = 300 * Math.sin(phi) * Math.sin(theta);
}
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#fff3cc', size: 1.8, transparent: true, opacity: 0, sizeAttenuation: true, fog: false, depthWrite: false }));
scene.add(stars);
const fireflyGeometry = new THREE.BufferGeometry();
const fireflyPositions = new Float32Array(55 * 3);
for (let i = 0; i < 55; i++) {
  fireflyPositions[i * 3] = (Math.random() - .5) * 90;
  fireflyPositions[i * 3 + 1] = 1 + Math.random() * 12;
  fireflyPositions[i * 3 + 2] = (Math.random() - .5) * 90;
}
fireflyGeometry.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
const fireflies = new THREE.Points(fireflyGeometry, new THREE.PointsMaterial({ color: '#ffefab', size: .28, transparent: true, opacity: 0, sizeAttenuation: true }));
scene.add(fireflies);

// ????????? UI 李“ ?????????
const $ = selector => document.querySelector(selector);
const ui = {
  start: $('#start-screen'), featherCount: $('#feather-count'), pips: $('#feather-pips'),
  objective: $('#objective'), region: $('#region'), clock: $('#clock'),
  coin: $('#coin-count'), questCount: $('#quest-count'),
  prompt: $('#prompt'), toast: $('#toast'), dialogue: $('#dialogue'), speaker: $('#speaker'),
  avatar: $('#speaker-avatar'), dialogueText: $('#dialogue-text'), choices: $('#dialogue-choices'),
  ending: $('#ending'), quality: $('#quality-toggle'), sound: $('#sound-toggle'),
  routeArrow: $('#route-arrow'), routeDistance: $('#route-distance'), routeTip: $('#route-tip'),
  help: $('#help-panel'), journal: $('#journal-panel'), journalQuests: $('#journal-quests'),
  map: $('#map-panel'), mapList: $('#world-map-list'), fade: $('#fade'),
  lookout: $('#lookout-overlay'), lookoutTarget: $('#lookout-target')
};

// ????????? ? ?????????
let pixelMode = false;
let started = false;
let endingFrozen = false;
let dialogActive = false;
let sailing = false;
let toastTimer = 0;
let elapsed = 0;
let worldTime = 8.17;
let touchGlideDown = false;
let joystickPointer = null;
let joystickCenter = { x: 0, y: 0 };
let telescopeMode = false;
let lastStepSound = 0;
let activityCooldown = 0;
let currentRegion = null;
let roomObjects = [];
let frame = 0;
const cameraTarget = new THREE.Vector3();
const dayColor = new THREE.Color('#a9c5c4');
const duskColor = new THREE.Color('#d79279');
const nightColor = new THREE.Color('#1e2e4a');
const scratchColor = new THREE.Color();
const scope = { yaw: 0, pitch: 0, fov: 26, targetIndex: 0 };
const normalFog = { near: world.regions.length ? 185 : 185, far: 660 };

const CROWD_LINES = [
  '?ㅻ? 諛??醫??鍮⑤媛 湲 留Ⅴ寃??', '? ?? 遊由ъ??湲 鍮 踰? 嫄?遊ㅼ??',
  '議瑜?以 蹂㈃ ?（媛 ? 吏????', '遺???諛? ?硫??ㅻⅨ ?ш吏 湲???',
  '源??紐⑥?㈃ ???? ?ъ 蹂??', '????NPC??遺? 留?留?蹂??醫??'
];
const ACTIVITY_LINES = {
  delivery: '??瑜?????????, forage: '諛? 寃 ? 二?', fireflies: '諛遺 ??留━ ??щ?',
  fishing: '?以 ???! ??留━ ??', runes: '臾???щ?? 鍮?', dig: '?? 臾媛 ??',
  crystals: '???留? ?━瑜????, surf: '?瑜???踰????, mosaic: '?由щ? ??議 留?',
  sport: '硫 ??? 利?', care: '? ?Ъ????留━ ????, stars: '蹂由щ? ? 李?',
  garden: '苑 臾 二?', signal: '?? ?瑜?蹂?', parade: '???諛瑜?留?',
  performance: '諛瑜?諛?', harvest: '?臾 ??諛????', music: '硫 ? ? ?＜???,
  rescue: '湲??? 移瑜???紐?援ъ“???, photo: '臾?媛??ъ??????李?', gallery: '? ??? 媛???,
  wildlife: '????留━瑜?愿李?', theatre: '臾? 議??留?', explore: '二????蹂?'
};

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = pixelMode ? .58 : 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75) * scale);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  mount.classList.toggle('crisp', pixelMode);
}
window.addEventListener('resize', resize);
resize();

function toast(message, duration = 2200) {
  ui.toast.textContent = message;
  ui.toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ui.toast.classList.remove('visible'), duration);
}

const modalOpen = () => ![ui.help, ui.journal, ui.map].every(panel => panel.classList.contains('hidden'));
const questOf = region => quests.regions[region.id];
const completedCount = () => world.regions.filter(region => questOf(region).status === 'complete').length;

// ????????? HUD ?????????
function timeLabel() {
  const h = worldTime % 24;
  return h < 5 || h >= 21 ? '諛? : h < 8 ? '?Ⅸ ?' : h < 17 ? '?? : h < 20 ? '?' : '???;
}

function dockFor(region) {
  return world.docks.find(dock => dock.userData.regionId === region.id);
}

function refreshHud() {
  const whole = Math.floor(player.featherCount);
  const cold = currentRegion && currentRegion.biome === 'glacier';
  ui.featherCount.innerHTML = `${cold ? '?? : '??} <strong>${whole}</strong> <span>/ ${MAX_FEATHERS}</span>`;
  ui.featherCount.style.color = cold ? '#d9efff' : '';
  ui.pips.innerHTML = Array.from({ length: MAX_FEATHERS }, (_, i) => `<i class="pip${i < whole ? ' on' : ''}"></i>`).join('');
  ui.coin.textContent = player.coins;
  ui.questCount.textContent = `${completedCount()}/${world.regions.length}`;
  ui.region.textContent = currentRegion
    ? `${currentRegion.icon} ${currentRegion.name}  ${timeLabel()}`
    : `諛 ?? ${timeLabel()}`;
  const h = Math.floor(worldTime) % 24;
  const m = Math.floor((worldTime % 1) * 60);
  ui.clock.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  const summitDistance = distanceToSummit();
  let target = world.summit;
  if (quests.summit !== 'complete' && currentRegion !== glacier) {
    const near = currentRegion || world.findRegionAt(player.position.x, player.position.z);
    const dock = near && dockFor(near);
    if (dock) target = dock.position;
  }
  const direction = Math.atan2(target.x - player.position.x, -(target.z - player.position.z)) - player.cameraYaw;
  ui.routeArrow.style.transform = `rotate(${direction * 180 / Math.PI}deg)`;
  if (quests.summit === 'complete') {
    ui.objective.textContent = '?ъ ?濡? ?蹂??;
    ui.routeDistance.textContent = `? ?  遺??${completedCount()}/${world.regions.length}`;
    ui.routeTip.textContent = '吏??M)濡??ㅻⅨ ?ъ 移?ㅼ 留 蹂??;
  } else if (currentRegion === glacier) {
    ui.objective.textContent = '留ㅼ 遊由???';
    ui.routeDistance.textContent = `?源? ${Math.round(summitDistance)} m`;
    ui.routeTip.textContent = player.featherCount < 1 ? '源??????吏 ????ъ 蹂?? : '湲 鍮?μ ?ν ?ㅻⅤ怨? ?湲? ???蹂??;
  } else {
    ui.objective.textContent = '留ㅼ 遊由???';
    ui.routeDistance.textContent = `鍮遊由??? 吏??M)? 異`;
    ui.routeTip.textContent = '?? 媛源 遺?? 媛由ъ?? 遺???E瑜??Ⅴ硫?吏?? ???;
  }
}

function renderJournal() {
  ui.journalQuests.innerHTML = journalEntries(world.regions, quests).map(entry => {
    const done = entry.status === 'complete';
    return `<article class="journal-entry${done ? ' done' : ''}"><span class="quest-icon">${entry.icon}</span><div><strong>${entry.title}</strong><small>${entry.detail}</small></div><em>${entry.label}</em></article>`;
  }).join('');
}

function openPanel(panel) {
  if (panel === ui.journal) renderJournal();
  if (panel === ui.map) renderMap();
  for (const p of [ui.help, ui.journal, ui.map]) p.classList.toggle('hidden', p !== panel);
}
function closePanels() {
  for (const p of [ui.help, ui.journal, ui.map]) p.classList.add('hidden');
}

function renderMap() {
  ui.mapList.innerHTML = '';
  world.regions.forEach(region => {
    const q = questOf(region);
    const button = document.createElement('button');
    button.type = 'button';
    const done = q.status === 'complete';
    button.className = `map-item${region === currentRegion ? ' current' : ''}${done ? ' done' : ''}`;
    button.disabled = region === currentRegion;
    button.innerHTML = `<span class="map-icon">${region.icon}</span><span class="map-name"><strong>${region.name}${region === glacier ? ' ?? : ''}</strong><small>${region.event}  ${done ? '?' : `${Math.min(q.collected, q.required)}/${q.required}`}${region === currentRegion ? '  ? ?' : ''}</small></span>`;
    button.addEventListener('click', () => sailTo(region));
    ui.mapList.appendChild(button);
  });
}

// ????????? ?諛??????????
function distanceToSummit() {
  return Math.hypot(player.position.x - world.summit.x, player.position.z - world.summit.z);
}
function isAtSummit() {
  return !player.interior && player.grounded && distanceToSummit() < 4;
}

function snapCamera() {
  placeCamera(0, true);
}

function sailTo(region) {
  if (sailing) return;
  closePanels();
  sailing = true;
  ui.fade.classList.add('on');
  toast(`${region.name}(??濡?異?⑸?ㅲ?, 1600);
  audio.playSfx('sail');
  window.setTimeout(() => {
    if (player.interior) leaveInterior(false);
    player.teleport(region.centerX + 70, region.centerZ + 10);
    snapCamera();
    updateRegion();
    window.setTimeout(() => { ui.fade.classList.remove('on'); sailing = false; }, 450);
  }, 700);
}

// ????????? 嫄Ъ ?? ?????????
function enterInterior(region) {
  const room = world.interiors.get(region.id);
  if (!room || !region.building) return;
  region.building.visible = false;
  region.building.userData.collider.disabled = true;
  room.group.visible = true;
  player.enterInterior({ cx: room.centerX, cz: room.centerZ, floorY: room.baseY + .35, regionId: region.id });
  roomObjects = [
    { position: new THREE.Vector3(room.centerX, room.baseY, room.centerZ + 6.8), visible: true, userData: { kind: 'exit', region } },
    { position: new THREE.Vector3(room.centerX, room.baseY, room.centerZ - 2.6), visible: true, userData: { kind: 'counter', region } }
  ];
  toast(`${region.landmark} ?濡??ㅼ???);
  audio.playSfx('pickup');
  snapCamera();
}

function leaveInterior(announce = true) {
  const region = player.interior && world.findRegionById(player.interior.regionId);
  if (!region) return;
  const room = world.interiors.get(region.id);
  region.building.visible = true;
  region.building.userData.collider.disabled = false;
  room.group.visible = false;
  roomObjects = [];
  const b = region.building;
  player.exitInterior(b.position.x, b.position.z + b.userData.depth / 2 + 3);
  if (announce) toast('諛濡???');
  snapCamera();
}

// ????????? 留寃??????????
function lookoutTargets() {
  return [{ name: '??留ㅼ 遊由??', pos: world.summit }, ...world.regions.map(region => ({ name: `${region.icon} ${region.name}`, pos: region.landmarkPosition }))];
}
function aimScope(index) {
  const targets = lookoutTargets();
  scope.targetIndex = (index + targets.length) % targets.length;
  const target = targets[scope.targetIndex];
  const eye = world.lookout.position;
  const dx = target.pos.x - eye.x;
  const dz = target.pos.z - eye.z;
  const horizontal = Math.max(1, Math.hypot(dx, dz));
  scope.yaw = Math.atan2(-dx, -dz);
  scope.pitch = Math.atan2(target.pos.y + 12 - (eye.y + 3), horizontal);
  ui.lookoutTarget.textContent = `${target.name}  ${Math.round(horizontal)} m`;
}
function setLookoutMode(active) {
  if (active && !world.lookout) return;
  telescopeMode = active;
  ui.lookout.classList.toggle('hidden', !active);
  scene.fog.near = active ? 900 : normalFog.near;
  scene.fog.far = active ? 2600 : normalFog.far;
  if (active) {
    scope.fov = 26;
    aimScope(0);
    toast('留寃??  Space濡??ㅼ ?? WASD/?洹 ?蹂, E/Esc濡??媛湲?, 3200);
  } else {
    camera.fov = 54;
    camera.updateProjectionMatrix();
    snapCamera();
  }
}

// ????????? ?? ?????????
const interactables = [
  ...world.props.filter(o => ['collectible', 'activity', 'dock', 'lookout'].includes(o.userData.kind)),
  ...world.npcs,
  ...world.regions.filter(r => r.building && r.interior).map(region => ({
    position: new THREE.Vector3(region.building.position.x, region.building.position.y, region.building.position.z + region.building.userData.depth / 2 + 1.6),
    visible: true, userData: { kind: 'door', region }
  }))
];

function nearestObject(maxDistance = 3.4) {
  let nearest = null;
  let distance = maxDistance;
  const list = player.interior ? roomObjects : interactables;
  for (const object of list) {
    if (!object.visible || object.userData.collected) continue;
    const reach = object.userData.kind === 'dock' ? 9 : object.userData.kind === 'lookout' ? 4.2 : maxDistance;
    const d = Math.hypot(player.position.x - object.position.x, player.position.z - object.position.z);
    if (d < reach && d - (reach - maxDistance) < distance) {
      nearest = object;
      distance = d - (reach - maxDistance);
    }
  }
  return nearest;
}

function nearestLabel(object) {
  const data = object.userData;
  switch (data.kind) {
    case 'npc': return `<b>E</b> ?湲??湲? ${data.name}`;
    case 'crowd': return '<b>E</b> ??';
    case 'collectible': return `<b>E</b> ${data.itemName} 以`;
    case 'activity': return `<b>E</b> ${data.region.event}`;
    case 'dock': return '<b>E</b> 諛??怨??ㅻⅨ ?ъ濡?(吏??';
    case 'lookout': return '<b>E</b> 留寃?蹂';
    case 'door': return `<b>E</b> ?ㅼ媛湲? ${data.region.landmark}`;
    case 'exit': return '<b>E</b> 諛濡???湲?;
    case 'counter': return '<b>E</b> ? ???;
    default: return '<b>E</b> ??';
  }
}

function grantRegionReward(region) {
  const q = questOf(region);
  if (q.status === 'complete') return;
  q.status = 'complete';
  player.addFeather(1);
  player.coins += 2;
  audio.playSfx('reward');
  toast(`${region.name} 遺???! ?⑷ 源 +1, ? +2`, 2800);
  refreshHud();
}

function finishActivity(region) {
  const q = questOf(region);
  if (q.activityDone) return;
  q.activityDone = true;
  player.addFeather(1);
  player.coins += 1;
  audio.playSfx('reward');
  toast(`${region.event} ?! ?⑷ 源 +1, ? +1`, 2600);
  refreshHud();
}

function doActivity(region) {
  const q = questOf(region);
  const mode = region.activityType;
  if (mode === 'rings' || mode === 'canoe') {
    toast(q.activityDone ? `${region.event}??瑜? ?? 留?!` : `${region.event}  諛? 怨━瑜?吏??? (${q.activity}/${ACTIVITY_GOAL})`);
    return;
  }
  if (q.activityDone) {
    toast(`${region.event}?(?? ?? 留?. ??? 利?!`);
    audio.playSfx('pickup');
    return;
  }
  if (elapsed < activityCooldown) return;
  activityCooldown = elapsed + .7;
  q.activity++;
  audio.playSfx('pickup');
  toast(`${region.event} ${q.activity}/${ACTIVITY_GOAL}  ${ACTIVITY_LINES[mode] || ACTIVITY_LINES.explore}`);
  if (q.activity >= ACTIVITY_GOAL) finishActivity(region);
}

function interact(object) {
  if (!object) {
    if (player.swimming) { toast('泥⑤泥⑤! 臾援щ? 爾ㅼ??'); audio.playSfx('splash'); }
    else toast('諛 ?━留??ㅻ?? 諛? 寃??移瑜?李遊.');
    return;
  }
  const data = object.userData;
  if (data.kind === 'npc') showDialogue(object);
  else if (data.kind === 'crowd') toast(CROWD_LINES[Math.floor(Math.random() * CROWD_LINES.length)], 2600);
  else if (data.kind === 'collectible') {
    data.collected = true;
    object.visible = false;
    const region = world.findRegionById(data.regionId);
    const q = questOf(region);
    q.collected++;
    audio.playSfx('pickup');
    const ready = q.collected >= q.required && q.status !== 'complete';
    toast(ready ? `${data.itemName} ${q.collected}/${q.required}  ${object.userData.regionId === region.id ? region.npc : '移'}? ?媛 蹂!` : `${data.itemName}瑜?二?  ${Math.min(q.collected, q.required)}/${q.required}`);
  } else if (data.kind === 'activity') doActivity(data.region);
  else if (data.kind === 'dock') openPanel(ui.map);
  else if (data.kind === 'lookout') setLookoutMode(true);
  else if (data.kind === 'door') enterInterior(data.region);
  else if (data.kind === 'exit') leaveInterior();
  else if (data.kind === 'counter') {
    const q = questOf(data.region);
    toast(`${data.region.landmark}: ${data.region.detail}`, 3600);
    if (!q.flags) q.flags = {};
    if (!q.flags.counter) { q.flags.counter = true; player.coins += 1; toast(`${data.region.landmark}: ${data.region.detail} (? +1)`, 3600); refreshHud(); }
  }
  refreshHud();
}

// ????????? ????????????
function closeDialogue() {
  ui.dialogue.classList.add('hidden');
  dialogActive = false;
}

function renderChoices(region, dialogue) {
  ui.choices.innerHTML = '';
  dialogue.choices.forEach(choice => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice.label;
    button.addEventListener('click', () => handleChoice(region, choice));
    ui.choices.appendChild(button);
  });
}

function showDialogue(npc) {
  const spec = npc.userData;
  const region = spec.region;
  const dialogue = buildDialogue(region, questOf(region));
  dialogActive = true;
  ui.speaker.textContent = spec.name;
  ui.avatar.textContent = spec.animal;
  ui.dialogueText.textContent = dialogue.greeting;
  ui.dialogue.classList.remove('hidden');
  renderChoices(region, dialogue);
}

function handleChoice(region, choice) {
  const q = questOf(region);
  if (choice.action === 'close') { closeDialogue(); return; }
  if (choice.action === 'start') {
    if (q.status === 'available') q.status = 'in_progress';
    toast(`????湲? ${region.name}`);
    audio.playSfx('pickup');
  } else if (choice.action === 'complete') {
    if (q.collected >= q.required) grantRegionReward(region);
  }
  ui.dialogueText.textContent = choice.reply || '';
  const next = document.createElement('button');
  next.type = 'button';
  next.textContent = '怨??';
  next.addEventListener('click', closeDialogue);
  ui.choices.replaceChildren(next);
  refreshHud();
}

function triggerEnding() {
  if (quests.summit === 'complete') return;
  player.position.set(world.summit.x, world.summit.y, world.summit.z);
  player.velocity.set(0, 0, 0);
  player.grounded = true;
  quests.summit = 'complete';
  player.addFeather(1);
  endingFrozen = true;
  refreshHud();
  ui.ending.classList.remove('hidden');
  audio.playSfx('reward');
  camera.fov = 46;
  camera.updateProjectionMatrix();
}

// ????????? ? ?????????
function triggerJump() {
  input.jumpPressed = true;
  window.setTimeout(() => { input.jumpPressed = false; }, 120);
}

function handleKeyDown(event) {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) event.preventDefault();
  if (telescopeMode) {
    if (event.code === 'KeyE' || event.code === 'Escape') setLookoutMode(false);
    else if ((event.code === 'Space' || event.code === 'Enter') && !event.repeat) aimScope(scope.targetIndex + (event.shiftKey ? -1 : 1));
    else keys.add(event.code);
    return;
  }
  if (modalOpen()) {
    if (event.code === 'Escape' || (event.code === 'KeyM' && !ui.map.classList.contains('hidden'))) closePanels();
    return;
  }
  if (event.code === 'Enter' && !ui.start.classList.contains('hidden')) { begin(); return; }
  if (!started) return;
  if (event.code === 'Enter' && dialogActive) { ui.choices.querySelector('button')?.click(); return; }
  if (event.code === 'Escape' && dialogActive) { closeDialogue(); return; }
  if (event.code === 'KeyM' && !event.repeat) { openPanel(ui.map); return; }
  if (event.code === 'KeyJ' && !event.repeat) { openPanel(ui.journal); return; }
  if (event.code === 'KeyE' && !event.repeat) {
    if (dialogActive) closeDialogue();
    else interact(nearestObject());
    return;
  }
  if (event.code === 'Space' && !event.repeat) triggerJump();
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.glide = true;
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') input.dive = true;
  keys.add(event.code);
}
function handleKeyUp(event) {
  keys.delete(event.code);
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.code === 'Space') {
    input.glide = touchGlideDown || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
  }
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') input.dive = false;
}
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);
window.addEventListener('blur', () => { keys.clear(); input.glide = false; input.dive = false; });

function syncSoundButton() {
  ui.sound.textContent = audio.enabled ? '???━ ?' : '???━ 耳';
}

function begin() {
  if (started) return;
  started = true;
  ui.start.classList.add('hidden');
  audio.start();
  syncSoundButton();
  updateRegion();
  toast('吏??M)? 鍮遊由??ъ濡?異??湲 鍮?μ ?媛 蹂??', 4200);
}
$('#start-button').addEventListener('click', begin);
$('#ending-close').addEventListener('click', () => { ui.ending.classList.add('hidden'); endingFrozen = false; });
ui.quality.addEventListener('click', () => {
  pixelMode = !pixelMode;
  ui.quality.textContent = pixelMode ? 'CRISP PIXEL' : 'SMOOTH';
  resize();
});
ui.sound.addEventListener('click', () => {
  audio.setEnabled(!audio.enabled);
  syncSoundButton();
});
$('#help-open').addEventListener('click', () => openPanel(ui.help));
$('#help-route').addEventListener('click', () => openPanel(ui.help));
$('#help-close').addEventListener('click', closePanels);
$('#journal-open').addEventListener('click', () => openPanel(ui.journal));
$('#journal-close').addEventListener('click', closePanels);
$('#journal-done').addEventListener('click', closePanels);
$('#journal-from-help').addEventListener('click', () => openPanel(ui.journal));
$('#map-open').addEventListener('click', () => { if (started && !telescopeMode) openPanel(ui.map); });
$('#map-close').addEventListener('click', closePanels);

const canvas = renderer.domElement;
let dragging = false;
let lastPointer = { x: 0, y: 0 };
canvas.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  dragging = true;
  lastPointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  const dx = event.clientX - lastPointer.x;
  const dy = event.clientY - lastPointer.y;
  if (telescopeMode) {
    const k = scope.fov / 54;
    scope.yaw -= dx * .004 * k;
    scope.pitch = THREE.MathUtils.clamp(scope.pitch - dy * .0025 * k, -.6, .8);
  } else {
    player.cameraYaw -= dx * .004;
    player.cameraPitch = THREE.MathUtils.clamp(player.cameraPitch + dy * .0025, -.08, .74);
  }
  lastPointer = { x: event.clientX, y: event.clientY };
});
const stopDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', stopDrag);
canvas.addEventListener('pointercancel', stopDrag);
canvas.addEventListener('wheel', event => {
  if (telescopeMode) {
    event.preventDefault();
    scope.fov = THREE.MathUtils.clamp(scope.fov + Math.sign(event.deltaY) * 3, 8, 44);
  }
}, { passive: false });

const joystick = $('#joystick');
const joystickKnob = joystick.querySelector('span');
joystick.addEventListener('pointerdown', event => {
  event.preventDefault();
  joystickPointer = event.pointerId;
  const rect = joystick.getBoundingClientRect();
  joystickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  joystick.setPointerCapture(event.pointerId);
  updateJoystick(event);
});
joystick.addEventListener('pointermove', event => { if (event.pointerId === joystickPointer) updateJoystick(event); });
function updateJoystick(event) {
  const dx = event.clientX - joystickCenter.x;
  const dy = event.clientY - joystickCenter.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const scale = Math.min(1, 29 / length);
  joystickKnob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  input.right = THREE.MathUtils.clamp(dx / 30, -1, 1);
  input.forward = THREE.MathUtils.clamp(-dy / 30, -1, 1);
}
function resetJoystick(event) {
  if (event.pointerId !== joystickPointer) return;
  joystickPointer = null;
  input.right = 0;
  input.forward = 0;
  joystickKnob.style.transform = '';
}
joystick.addEventListener('pointerup', resetJoystick);
joystick.addEventListener('pointercancel', resetJoystick);
$('#touch-jump').addEventListener('pointerdown', event => { event.preventDefault(); if (started) triggerJump(); });
const glideButton = $('#touch-glide');
glideButton.addEventListener('pointerdown', event => { event.preventDefault(); touchGlideDown = true; input.glide = true; });
['pointerup', 'pointercancel', 'pointerleave'].forEach(type => glideButton.addEventListener(type, () => {
  touchGlideDown = false;
  input.glide = keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight');
}));
$('#touch-action').addEventListener('pointerdown', event => {
  event.preventDefault();
  if (!started || modalOpen()) return;
  if (telescopeMode) aimScope(scope.targetIndex + 1);
  else if (!dialogActive) interact(nearestObject());
  else closeDialogue();
});
$('#lookout-exit').addEventListener('click', () => setLookoutMode(false));
$('#lookout-next').addEventListener('click', () => aimScope(scope.targetIndex + 1));

function applyMovementInput() {
  if (joystickPointer !== null) return;
  input.forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
  input.right = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  input.glide = touchGlideDown || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
  input.dive = keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyX');
}

// ????????? 移???????????
function placeCamera(dt, snap = false) {
  if (telescopeMode) {
    const eye = world.lookout.position;
    camera.position.set(eye.x, eye.y + 3.1, eye.z);
    const dir = new THREE.Vector3(-Math.sin(scope.yaw) * Math.cos(scope.pitch), Math.sin(scope.pitch), -Math.cos(scope.yaw) * Math.cos(scope.pitch));
    camera.lookAt(camera.position.x + dir.x * 100, camera.position.y + dir.y * 100, camera.position.z + dir.z * 100);
    if (Math.abs(camera.fov - scope.fov) > .05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, scope.fov, 10, Math.max(dt, .016));
      camera.updateProjectionMatrix();
    }
    return;
  }
  const distance = player.interior ? 7 : 9.5;
  const yaw = player.cameraYaw;
  const pitch = player.interior ? Math.max(player.cameraPitch, .32) : player.cameraPitch;
  cameraTarget.set(
    player.position.x + Math.sin(yaw) * distance * Math.cos(pitch),
    player.position.y + 2 + Math.sin(pitch) * distance,
    player.position.z + Math.cos(yaw) * distance * Math.cos(pitch)
  );
  // 移?? ???濡???ㅼ? ?
  const groundY = (player.interior ? player.interior.floorY : world.heightAt(cameraTarget.x, cameraTarget.z)) + 1.2;
  if (cameraTarget.y < groundY) cameraTarget.y = groundY;
  if (snap) camera.position.copy(cameraTarget);
  else camera.position.lerp(cameraTarget, 1 - Math.exp(-5 * dt));
  camera.lookAt(player.position.x, player.position.y + 1.05, player.position.z);
  const targetFov = endingFrozen ? 46 : 54;
  if (Math.abs(camera.fov - targetFov) > .1) {
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, Math.max(dt, .016));
    camera.updateProjectionMatrix();
  }
}

// ????????? ?? ?????????
function updateTime(dt) {
  worldTime = (worldTime + dt * .12) % 24;
  const hour = worldTime % 24;
  let daylight;
  let dusk;
  if (hour < 5 || hour > 21) { daylight = .12; dusk = 0; }
  else if (hour < 7) { daylight = THREE.MathUtils.smoothstep(hour, 5, 7) * .78 + .12; dusk = THREE.MathUtils.smoothstep(hour, 5, 6.8); }
  else if (hour < 17) { daylight = 1; dusk = 0; }
  else if (hour < 20) { daylight = 1 - THREE.MathUtils.smoothstep(hour, 17, 20) * .82; dusk = THREE.MathUtils.smoothstep(hour, 17, 19.5); }
  else { daylight = .18 - THREE.MathUtils.smoothstep(hour, 21, 22) * .06; dusk = 0; }
  const night = 1 - daylight;
  scratchColor.copy(dayColor).lerp(duskColor, dusk * .82).lerp(nightColor, night * .88);
  scene.background.copy(scratchColor);
  scene.fog.color.copy(scratchColor);
  ambient.intensity = .43 + daylight * .95;
  sun.intensity = .18 + daylight * 2.27;
  stars.material.opacity = THREE.MathUtils.smoothstep(night, .25, .92);
  fireflies.material.opacity = THREE.MathUtils.smoothstep(night, .3, .9) * .9;
  // 洹┝??移?? ??瑜???ㅻ? ????? 湲?? 諛
  sun.target.position.copy(player.position);
  sun.position.set(
    player.position.x + Math.cos(hour / 24 * Math.PI * 2) * 45,
    player.position.y + Math.max(14, 18 + Math.sin(hour / 24 * Math.PI * 2) * 36),
    player.position.z + 28
  );
  stars.position.copy(player.position);
  fireflies.position.copy(player.position);
}

function updateRegion() {
  const region = player.interior
    ? world.findRegionById(player.interior.regionId)
    : world.findRegionUnderfoot(player.position.x, player.position.z);
  if (region !== currentRegion) {
    currentRegion = region;
    if (region && started) {
      toast(region.intro, 2400);
      audio.setRegion(world.regions.indexOf(region));
    }
    refreshHud();
  }
}

const weatherArray = world.weatherParticles.attributes.position.array;
function updateWeather(dt) {
  const snowing = currentRegion && currentRegion.biome === 'glacier' && !player.interior;
  const target = snowing ? .85 : 0;
  world.weather.material.opacity = THREE.MathUtils.damp(world.weather.material.opacity, target, 2, dt);
  world.weather.visible = world.weather.material.opacity > .01;
  if (!world.weather.visible) return;
  world.weather.position.set(player.position.x, player.position.y - 8, player.position.z);
  for (let i = 0; i < weatherArray.length; i += 3) {
    weatherArray[i + 1] -= dt * 3.2;
    if (weatherArray[i + 1] < 0) weatherArray[i + 1] += 65;
  }
  world.weatherParticles.attributes.position.needsUpdate = true;
}

function angleDamp(current, target, dt) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-6 * dt));
}

// ????????? 硫 猷⑦ ?????????
const waterAttribute = world.water.geometry.attributes.position;
const waterBase = world.water.userData.waveBase;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .1);
  elapsed += dt;
  frame++;
  updateTime(dt);

  let moving = false;
  const uiPaused = !started || endingFrozen || telescopeMode || dialogActive || sailing || modalOpen();
  if (uiPaused) {
    input.forward = 0;
    input.right = 0;
    input.jumpPressed = false;
    input.dive = false;
    if (endingFrozen) {
      input.glide = false;
      player.velocity.set(0, 0, 0);
      player.grounded = true;
    }
  } else {
    applyMovementInput();
    const wasGrounded = player.grounded;
    moving = player.update(dt, input, camera, message => {
      if (message) toast(message, 900);
      if (!wasGrounded && player.grounded && elapsed - lastStepSound > .35) {
        audio.playSfx(player.swimming ? 'splash' : 'step');
        lastStepSound = elapsed;
      }
    });
  }

  if (telescopeMode) {
    const rate = 1.1 * (scope.fov / 54 + .3);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) scope.yaw += rate * dt;
    if (keys.has('KeyD') || keys.has('ArrowRight')) scope.yaw -= rate * dt;
    if (keys.has('KeyW') || keys.has('ArrowUp')) scope.pitch = Math.min(.8, scope.pitch + rate * dt);
    if (keys.has('KeyS') || keys.has('ArrowDown')) scope.pitch = Math.max(-.6, scope.pitch - rate * dt);
  }
  placeCamera(dt);

  if (frame % 6 === 0) updateLights();
  if (frame % 10 === 0) updateRegion();

  // 臾
  for (let i = 0; i < waterAttribute.count; i++) {
    const offset = i * 3;
    waterAttribute.array[offset + 2] = waterBase[offset + 2] +
      Math.sin(waterBase[offset] * .08 + elapsed * .8) * .11 + Math.cos(waterBase[offset + 1] * .1 - elapsed * .65) * .08;
  }
  waterAttribute.needsUpdate = true;
  for (const cloud of world.clouds) {
    cloud.position.x += cloud.userData.drift * dt;
    if (cloud.position.x > 780) cloud.position.x = -780;
  }
  world.summitRing.rotation.z += dt * .34;
  world.summitBeam.material.opacity = .15 + Math.sin(elapsed * 1.5) * .04;
  world.summitGlow.intensity = 4.2 + Math.sin(elapsed * 1.8) * .8;
  updateWeather(dt);

  // 二? ?ㅻ? ?硫??(媛源 寃)
  const px = player.position.x;
  const pz = player.position.z;
  for (const object of interactables) {
    const data = object.userData;
    if (data.kind !== 'collectible' && data.kind !== 'npc' && data.kind !== 'crowd') continue;
    if (!object.rotation) continue;
    const dx = px - object.position.x;
    const dz = pz - object.position.z;
    if (dx * dx + dz * dz > 14400) continue;
    if (data.kind === 'collectible' && !data.collected) {
      if (data.baseY === undefined) data.baseY = object.position.y;
      object.position.y = data.baseY + Math.sin(elapsed * 2 + object.position.x) * .18;
      object.rotation.y += dt * .7;
    } else if (data.kind === 'npc' || data.kind === 'crowd') {
      if (dx * dx + dz * dz < 144) object.rotation.y = angleDamp(object.rotation.y, Math.atan2(dx, dz), dt);
      else object.rotation.y += Math.sin(elapsed * .7 + data.wanderSeed) * dt * .08;
    }
  }
  for (let i = 0; i < 55; i++) fireflyPositions[i * 3 + 1] = 1.3 + Math.sin(elapsed * 1.1 + i * 1.7) * .65 + Math.abs(Math.sin(i)) * 4;
  fireflyGeometry.attributes.position.needsUpdate = true;

  // 鍮 怨━
  if (started && !player.interior) {
    for (const ring of world.checkpointRings) {
      if (ring.userData.passed) continue;
      const region = world.findRegionById(ring.userData.regionId);
      const q = questOf(region);
      if (q.activityDone) continue;
      if (Math.hypot(px - ring.position.x, player.position.y + 1 - ring.position.y, pz - ring.position.z) < 3.4) {
        ring.userData.passed = true;
        ring.material.emissiveIntensity = .08;
        q.activity++;
        audio.playSfx('pickup');
        toast(`${region.event} ${q.activity}/${ACTIVITY_GOAL}  怨━ ?!`);
        if (q.activity >= ACTIVITY_GOAL) finishActivity(region);
      }
    }
  }

  const closest = started && !telescopeMode ? nearestObject() : null;
  if (started && !dialogActive && !modalOpen() && !sailing && closest) {
    ui.prompt.innerHTML = nearestLabel(closest);
    ui.prompt.classList.add('visible');
  } else ui.prompt.classList.remove('visible');

  if (isAtSummit() && ui.ending.classList.contains('hidden') && quests.summit !== 'complete') triggerEnding();
  if (frame % 30 === 0) refreshHud();
  if (moving && player.grounded && elapsed - lastStepSound > .55) {
    audio.playSfx(player.swimming ? 'splash' : 'step');
    lastStepSound = elapsed;
  }
  renderer.render(scene, camera);
}

window.gameDebug = {
  player, quests, world, camera,
  get started() { return started; },
  teleportTo(id) { const r = world.findRegionById(id); player.teleport(r.centerX + 70, r.centerZ + 10); snapCamera(); },
  reachSummit() { player.teleport(world.summit.x, world.summit.z); triggerEnding(); },
  unlockSummit() { player.addFeather(MAX_FEATHERS); },
  setDay(hour) { worldTime = hour; refreshHud(); },
  get state() {
    return { position: player.position.toArray(), feathers: player.featherCount, grounded: player.grounded, coins: player.coins, region: currentRegion && currentRegion.id, quests: { ...quests }, lookout: telescopeMode };
  }
};

updateLights();
refreshHud();
animate();
})();

