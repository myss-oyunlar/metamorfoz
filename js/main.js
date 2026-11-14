// The game: start as a bacterium, eat smaller sea creatures to grow into the kraken, then go
// ashore as an ant and grow into the dragon. The player always moves forward and steers;
// the camera follows from behind.

const stages = CANLILAR;
const lastStage = stages.length - 1;
const firstCageBreaker = stages.find((stage) => stage.kafesKirar) ?? stages[lastStage];

// Where a stage lives: 'deniz' (sea) or 'kara' (land).
const placeOf = (index) => stages[index].yer ?? 'deniz';

// The stage you grow into after `index`, skipping food rows; -1 after the last one.
function nextStage(index) {
  let next = index + 1;
  while (next <= lastStage && stages[next].besin) next++;
  return next <= lastStage ? next : -1;
}

// The first row (the food) of the place `index` lives in.
function firstStageOfPlace(index) {
  let first = index;
  while (first > 0 && placeOf(first - 1) === placeOf(index)) first--;
  return first;
}

// ---------- Scene ----------

// The logarithmic depth buffer keeps both a bacterium up close and the far coast sharp.
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0x9fd8ff);
const shallowColor = new THREE.Color(0x1f9cc4);
const deepColor = new THREE.Color(0x03162e);
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0x000000, 1, 2);
scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x08304a, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(0.3, 1, 0.5);
scene.add(sun);
scene.add(World.create());

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 1e6);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Floating specks that show the water moving past. Each speck repeats on a grid whose cell
// size follows the camera distance, so the water looks the same at every creature size.
const speckCount = 600;
const speckSeeds = Float32Array.from({ length: speckCount * 3 }, () => Math.random());
const speckPositions = new Float32Array(speckCount * 3);
const speckGeometry = new THREE.BufferGeometry();
speckGeometry.setAttribute('position', new THREE.BufferAttribute(speckPositions, 3));
const specks = new THREE.Points(speckGeometry, new THREE.PointsMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.6 }));
specks.frustumCulled = false;
scene.add(specks);

function updateSpecks(center, cellSize) {
  const wrap = (value) => ((value % cellSize) + cellSize) % cellSize - cellSize / 2;
  const c = [center.x, center.y, center.z];
  for (let i = 0; i < speckCount * 3; i++) {
    speckPositions[i] = c[i % 3] + wrap(speckSeeds[i] * cellSize - c[i % 3]);
  }
  speckGeometry.attributes.position.needsUpdate = true;
  specks.material.size = cellSize * 0.003;
}

// A number floating in the world, drawn on a canvas.
function makeLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.renderOrder = 1;
  return {
    sprite,
    set(text) {
      context.clearRect(0, 0, 128, 128);
      context.font = 'bold 84px system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.lineWidth = 14;
      context.strokeStyle = '#012';
      context.strokeText(text, 64, 68);
      context.fillStyle = '#fff';
      context.fillText(text, 64, 68);
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
      sprite.material.dispose();
    },
  };
}

// ---------- HUD ----------

const hud = {
  stageName: document.getElementById('stage-name'),
  bar: document.getElementById('progress-bar'),
  progress: document.getElementById('progress-text'),
  lives: document.getElementById('lives'),
  ladder: document.getElementById('ladder'),
  banner: document.getElementById('banner'),
  hurtFlash: document.getElementById('hurt-flash'),
  help: document.getElementById('help'),
};

// The list on the right: the stages of the place the player is in now.
function buildLadder() {
  hud.ladder.replaceChildren();
  const place = placeOf(state.stage);
  for (let i = lastStage; i >= 0; i--) {
    if (stages[i].besin || placeOf(i) !== place) continue;
    const item = document.createElement('li');
    item.textContent = stages[i].ad;
    item.dataset.stage = i;
    hud.ladder.appendChild(item);
  }
  hud.help.textContent = place === 'kara'
    ? '← → dön · ya da fareye basılı tutup yönlendir'
    : '← → dön · ↑ ↓ yukarı / aşağı · ya da fareye basılı tutup yönlendir';
}

function foodNeeded() {
  return stages[state.stage].yemek ?? AYARLAR.yemekSayisi;
}

function updateHud() {
  hud.stageName.textContent = stages[state.stage].ad;
  if (nextStage(state.stage) >= 0) {
    hud.progress.textContent = `${state.eaten} / ${foodNeeded()}`;
    hud.bar.style.width = `${(100 * state.eaten) / foodNeeded()}%`;
  } else {
    hud.progress.textContent = `Yediğin: ${state.eaten}`;
    hud.bar.style.width = '100%';
  }
  hud.lives.textContent = '❤️'.repeat(state.lives) + '🤍'.repeat(Math.max(0, AYARLAR.canSayisi - state.lives));
  for (const item of hud.ladder.children) {
    const index = Number(item.dataset.stage);
    item.className = index < state.stage ? 'done' : index === state.stage ? 'current' : '';
  }
}

let bannerTimer = 0;
function showBanner(text) {
  hud.banner.textContent = text;
  hud.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => hud.banner.classList.remove('show'), 3000);
}

function flashHurt() {
  hud.hurtFlash.classList.remove('on');
  void hud.hurtFlash.offsetWidth; // restarts the CSS animation
  hud.hurtFlash.classList.add('on');
}

// ---------- Game state ----------

// `?asama=10` in the address starts at that stage, to try out later stages quickly.
const stageFromAddress = Number(new URLSearchParams(location.search).get('asama'));
const saved = Save.load('ilerleme', null);
const state = {
  stage: THREE.MathUtils.clamp(stageFromAddress || saved?.stage || 1, 1, lastStage),
  eaten: stageFromAddress ? 0 : saved?.eaten ?? 0,
  lives: AYARLAR.canSayisi,
  invulnerable: 0,
};
if (stages[state.stage].besin) state.stage = nextStage(state.stage);

function saveProgress() {
  Save.store('ilerleme', { stage: state.stage, eaten: state.eaten });
}

let entities = [];
let player = null;
let carriedDiver = null; // the diver the player is carrying to the ship in its mouth

// The direction a creature swims for a heading (yaw, around the vertical) and a climb angle (pitch).
function directionOf(yaw, pitch) {
  return new THREE.Vector3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.sin(yaw));
}

function createEntity(kind, model, size, position) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YZX'; // pitch the nose up first, then turn to the heading
  pivot.add(model.root);
  root.add(pivot);
  root.position.copy(position);
  root.scale.setScalar(size);
  scene.add(root);
  return {
    kind,
    model,
    root,
    pivot,
    size,
    displaySize: size,
    velocity: new THREE.Vector3(),
    yaw: Math.random() * Math.PI * 2,
    pitch: 0,
    wanderYaw: Math.random() * Math.PI * 2,
    wanderPitch: 0,
    phase: Math.random() * 100,
    dying: -1,
    removed: false,
  };
}

// A random spot around `center` where a creature of `size` can live. In the sea the spot is
// flattened so creatures stay near the player's depth.
function findSpawnPoint(place, center, minDistance, maxDistance, size) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const yaw = Math.random() * Math.PI * 2;
    const distance = minDistance + Math.random() * (maxDistance - minDistance);
    const point = center.clone().addScaledVector(directionOf(yaw, (Math.random() - 0.5) * 0.8), distance);
    const y = World.placeAt(place, point.x, point.y, point.z, size);
    if (y === null) continue;
    point.y = y;
    return point;
  }
  return null;
}

function spawnCreature(stageIndex, minDistance, maxDistance) {
  const stage = stages[stageIndex];
  const position = findSpawnPoint(placeOf(stageIndex), player.root.position, minDistance, maxDistance, stage.boy);
  if (!position) return;
  const creature = createEntity('creature', Creatures.build(stage.sekil, stage.renk), stage.boy, position);
  creature.stageIndex = stageIndex;
  creature.yaw = creature.wanderYaw;
  entities.push(creature);
}

// A research ship on the surface with a shark cage hanging below it, near the player's depth.
function spawnCage() {
  // Cages grow with very big players, so the kraken can still see them.
  const size = Math.max(AYARLAR.insanBoyu * 1.6, player.size * 0.12);
  const shipSize = size * 3;
  const craneHeight = shipSize * 0.4;
  const center = player.root.position;

  for (let attempt = 0; attempt < 6; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = (4 + Math.random() * 2) * player.size;
    const x = center.x + Math.cos(angle) * distance;
    const z = center.z + Math.sin(angle) * distance;
    const ground = World.height(x, z);
    if (ground > -size * 5) continue; // too shallow for a cage
    const y = THREE.MathUtils.clamp(center.y, ground + size * 1.5, -size * 2.5);

    const ropeLength = (craneHeight - y) / size - 0.5;
    const cage = createEntity('cage', Creatures.buildCage(ropeLength), size, new THREE.Vector3(x, y, z));
    cage.noTurn = true;
    cage.hits = Math.max(1, Math.round((AYARLAR.kafesCani * firstCageBreaker.boy) / player.size));
    cage.cooldown = 0;
    cage.shake = 0;
    cage.label = makeLabel();
    cage.label.sprite.position.set(0, 0.85, 0);
    cage.label.sprite.scale.setScalar(0.6);
    cage.label.set(cage.hits);
    cage.root.add(cage.label.sprite);
    entities.push(cage);

    const ship = createEntity('ship', Creatures.buildShip(), shipSize, new THREE.Vector3(x, 0, z));
    ship.noTurn = true;
    entities.push(ship);
    cage.ship = ship;
    return;
  }
}

function createPlayer(position) {
  const stage = stages[state.stage];
  const previous = player;
  player = createEntity('player', Creatures.build(stage.sekil, stage.renk), stage.boy, position);
  player.yaw = 0;
  if (previous) {
    // Grow smoothly from the previous size instead of jumping.
    player.displaySize = previous.displaySize;
    player.root.scale.setScalar(previous.displaySize);
    player.velocity.copy(previous.velocity);
    player.yaw = previous.yaw;
    player.pitch = previous.pitch;
    scene.remove(previous.root);
  }
}

function playerSpeed() {
  return player.size * (stages[state.stage].hiz ?? AYARLAR.hiz);
}

const onLand = () => placeOf(state.stage) === 'kara';

function isThreat(entity) {
  return entity.kind === 'creature' && entity.stageIndex > state.stage && stages[entity.stageIndex].saldirir;
}

// Mostly creatures one step smaller, sometimes two or three steps smaller.
function pickPreyStage() {
  const r = Math.random();
  const stepsDown = r < 0.6 ? 1 : r < 0.9 ? 2 : 3;
  return Math.max(firstStageOfPlace(state.stage), state.stage - stepsDown);
}

function pickBigStage() {
  const candidates = [state.stage + 1, state.stage + 2].filter((i) => i <= lastStage && placeOf(i) === placeOf(state.stage));
  if (candidates.length === 0) return -1;
  return Math.random() < 0.75 ? candidates[0] : candidates[candidates.length - 1];
}

// Keeps enough creatures around the player. With `fill`, fills the area at once
// (game start, growing up); otherwise adds at most one of each kind per frame, out of sight.
function maintainPopulation(fill) {
  const s = player.size;
  let prey = 0;
  let big = 0;
  let rescues = 0; // cages and divers still waiting to get back to their ship
  for (const e of entities) {
    if (e.removed || e.dying >= 0) continue;
    if (e.kind === 'creature' && e.size < s) prey++;
    else if (e.kind === 'creature' && e.stageIndex > state.stage) big++;
    else if ((e.kind === 'cage' && !e.broken) || e.kind === 'diver') rescues++;
  }

  const preyWanted = 18;
  const bigWanted = 2;
  do {
    if (prey < preyWanted) {
      spawnCreature(pickPreyStage(), fill ? 2 * s : 8 * s, fill ? 9 * s : 12 * s);
      prey++;
    }
  } while (fill && prey < preyWanted);

  do {
    const bigStage = big < bigWanted ? pickBigStage() : -1;
    if (bigStage < 0) break;
    spawnCreature(bigStage, fill ? 8 * s : 9 * s, 13 * s);
    big++;
  } while (fill);

  if (stages[state.stage].kafesKirar && rescues === 0 && (fill || Math.random() < 0.004)) {
    spawnCage();
  }
}

function removeFarEntities() {
  const center = player.root.position;
  for (const e of entities) {
    if (carriedDiver && (e === carriedDiver || e === carriedDiver.ship)) continue;
    const tooFar = e.root.position.distanceTo(center) > 25 * player.size;
    const tooTiny = e.kind === 'creature' && e.size < player.size * 0.05;
    if (tooFar || tooTiny) e.removed = true;
  }
}

// ---------- Eating, growing, getting hurt, rescuing ----------

function eat(entity) {
  entity.dying = 0;
  addProgress(1);
}

function addProgress(amount) {
  state.eaten += amount;
  if (nextStage(state.stage) >= 0 && state.eaten >= foodNeeded()) {
    growUp();
  }
  saveProgress();
  updateHud();
}

function growUp() {
  const previousPlace = placeOf(state.stage);
  state.stage = nextStage(state.stage);
  state.eaten = 0;
  state.lives = AYARLAR.canSayisi;
  const name = stages[state.stage].ad;

  if (placeOf(state.stage) !== previousPlace) {
    startGame();
    showBanner(`Kara macerası başlıyor! Yeni hâlin: minicik bir ${name}`);
    return;
  }

  createPlayer(player.root.position.clone());
  const next = nextStage(state.stage);
  if (next < 0 || placeOf(next) !== placeOf(state.stage)) {
    const kingdom = onLand() ? 'Karanın' : 'Okyanusun';
    showBanner(`${name} oldun! ${kingdom} kralı artık sensin!`);
  } else {
    showBanner(`Büyüdün! Yeni hâlin: ${name}`);
  }
  maintainPopulation(true);
}

function hurt() {
  if (state.invulnerable > 0) return;
  state.lives--;
  state.invulnerable = 2;
  flashHurt();
  if (state.lives <= 0) {
    state.lives = AYARLAR.canSayisi;
    state.eaten = 0;
    for (const e of entities) {
      if (isThreat(e) && e.root.position.distanceTo(player.root.position) < 20 * player.size) e.removed = true;
    }
    showBanner('Yakalandın! Bu aşamaya baştan başlıyorsun.');
    saveProgress();
  }
  updateHud();
}

function hitCage(cage) {
  if (!stages[state.stage].kafesKirar || cage.cooldown > 0) return;
  cage.hits--;
  cage.cooldown = 0.5;
  cage.shake = 0.35;
  cage.label.set(cage.hits);
  if (cage.hits <= 0) breakCage(cage);
}

function breakCage(cage) {
  cage.broken = true;
  cage.breakTime = 0;
  cage.label.sprite.visible = false;
  for (const bar of cage.model.bars) {
    bar.userData.velocity = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3);
    bar.userData.spin = (Math.random() - 0.5) * 8;
  }
  cage.model.root.remove(cage.model.diver.root);
  const diver = createEntity('diver', Creatures.buildDiver(), cage.size / 1.6, cage.root.position);
  diver.noTurn = true;
  diver.ship = cage.ship;
  entities.push(diver);
  showBanner('Kafes kırıldı! Dalgıcı ağzına al, gemiye götür!');
}

function pickUpDiver(diver) {
  carriedDiver = diver;
  showBanner('Şimdi dalgıcı yukarıdaki gemiye götür! ⬆');
}

function deliverDiver(ship) {
  carriedDiver.removed = true;
  carriedDiver = null;
  ship.model.addPassenger();
  showBanner(`Dalgıç gemisine döndü! +${AYARLAR.kafesOdulu}`);
  addProgress(AYARLAR.kafesOdulu);
}

// Moves the player out of an entity it bumped into, and bounces it back a little.
function pushPlayerAway(entity, reach) {
  const before = player.root.position.clone();
  const away = new THREE.Vector3().subVectors(player.root.position, entity.root.position);
  if (away.lengthSq() < 1e-9) away.set(1, 0, 0);
  away.normalize();
  player.root.position.copy(entity.root.position).addScaledVector(away, reach);
  player.velocity.copy(away).multiplyScalar(playerSpeed() * 0.6);
  World.keepInPlace(placeOf(state.stage), player.root.position, player.size, before);
}

function handleCollisions() {
  for (const e of entities) {
    if (e.removed || e.dying >= 0 || e.broken) continue;
    const reach = (player.size + e.size) * 0.4;
    if (e.root.position.distanceTo(player.root.position) > reach) continue;

    if (e.kind === 'diver') {
      if (!carriedDiver) pickUpDiver(e);
    } else if (e.kind === 'ship') {
      if (carriedDiver?.ship === e) deliverDiver(e);
    } else if (e.kind === 'creature' && e.size < player.size) {
      eat(e);
    } else {
      if (isThreat(e)) hurt();
      if (e.kind === 'cage') hitCage(e);
      pushPlayerAway(e, reach);
    }
  }
}

// ---------- Movement ----------

const keys = new Set();
window.addEventListener('keydown', (event) => {
  keys.add(event.code);
  if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
const pressed = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0);

// Holding the mouse button (or a finger) steers toward it: right of the middle turns right,
// above the middle swims up.
const pointer = new THREE.Vector2();
let pointerDown = false;
function setPointer(event) {
  pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
}
renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerDown = true;
  setPointer(event);
});
window.addEventListener('pointermove', setPointer);
window.addEventListener('pointerup', () => (pointerDown = false));

function move(e, dt) {
  const before = e.root.position.clone();
  e.root.position.addScaledVector(e.velocity, dt);
  // Divers and ships belong to the sea; creatures live where their stage lives.
  const place = e.kind === 'creature' ? placeOf(e.stageIndex) : e === player ? placeOf(state.stage) : 'deniz';
  return World.keepInPlace(place, e.root.position, e.size, before);
}

function updatePlayer(dt) {
  let turn = pressed('ArrowLeft', 'KeyA') - pressed('ArrowRight', 'KeyD');
  let climb = pressed('ArrowUp', 'KeyW') - pressed('ArrowDown', 'KeyS');
  if (pointerDown) {
    turn = THREE.MathUtils.clamp(-pointer.x * 2, -1, 1);
    climb = THREE.MathUtils.clamp(pointer.y * 2, -1, 1);
  }
  if (onLand()) climb = 0; // walking: the ground decides the height
  player.yaw += turn * 2 * dt;
  player.pitch += (climb * 0.9 - player.pitch) * Math.min(1, dt * 3);

  const forward = directionOf(player.yaw, player.pitch).multiplyScalar(playerSpeed());
  player.velocity.lerp(forward, Math.min(1, dt * 4));
  move(player, dt);

  player.displaySize += (player.size - player.displaySize) * Math.min(1, dt * 2);
  player.root.scale.setScalar(player.displaySize);
}

function updateCreature(e, dt) {
  const toPlayer = new THREE.Vector3().subVectors(player.root.position, e.root.position);
  const distance = toPlayer.length();
  const isPrey = e.kind === 'creature' && e.size < player.size;
  const desired = new THREE.Vector3();
  let speed = e.size * (e.kind === 'diver' ? 0.2 : 0.8);

  if (isPrey && distance < player.size * 5) {
    desired.copy(toPlayer).negate().normalize();
    speed = e.size * 2.4;
  } else if (isThreat(e) && state.invulnerable <= 0 && distance < e.size * 7) {
    // Big creatures chase, but never faster than the player can swim away.
    desired.copy(toPlayer).normalize();
    speed = Math.min(e.size * 1.6, playerSpeed() * 0.75);
  } else {
    e.wanderYaw += (Math.random() - 0.5) * dt * 2;
    e.wanderPitch = THREE.MathUtils.clamp(e.wanderPitch + (Math.random() - 0.5) * dt, -0.4, 0.4);
    desired.copy(directionOf(e.wanderYaw, e.wanderPitch));
  }
  if (e.kind === 'creature' && placeOf(e.stageIndex) === 'kara') desired.y = 0;

  e.velocity.lerp(desired.multiplyScalar(speed), Math.min(1, dt * 2));
  if (move(e, dt)) e.wanderYaw += Math.PI; // bumped into the shore: turn around
}

// The carried diver rides in the player's mouth.
function updateCarriedDiver(diver) {
  diver.root.position.copy(player.root.position).addScaledVector(directionOf(player.yaw, player.pitch), player.displaySize * 0.45);
  diver.velocity.set(0, 0, 0);
}

// Eaten creatures shrink into the player's mouth.
function updateDying(e, dt) {
  e.dying += dt;
  const progress = e.dying / 0.25;
  if (progress >= 1) {
    e.removed = true;
    return;
  }
  const mouth = player.root.position.clone().addScaledVector(directionOf(player.yaw, player.pitch), player.displaySize * 0.4);
  e.root.position.lerp(mouth, Math.min(1, dt * 12));
  e.root.scale.setScalar(e.size * (1 - progress));
}

function updateCage(cage, dt, t) {
  cage.cooldown -= dt;
  if (cage.broken) {
    cage.breakTime += dt;
    for (const bar of cage.model.bars) {
      bar.position.addScaledVector(bar.userData.velocity, dt);
      bar.rotation.x += bar.userData.spin * dt;
      bar.rotation.z += bar.userData.spin * dt * 0.7;
    }
    if (cage.breakTime > 1.5) cage.removed = true;
    return;
  }
  cage.shake = Math.max(0, cage.shake - dt);
  cage.pivot.position.x = Math.sin(t * 60) * cage.shake * 0.1;
}

const angleBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Turns a creature toward where it swims. The player's heading comes from steering instead.
function updateOrientation(e, dt) {
  if (e.noTurn) return;
  if (e !== player) {
    const speed = e.velocity.length();
    if (speed > e.size * 0.05) {
      const targetYaw = Math.atan2(-e.velocity.z, e.velocity.x);
      const targetPitch = Math.asin(THREE.MathUtils.clamp(e.velocity.y / speed, -1, 1)) * 0.8;
      e.yaw += angleBetween(e.yaw, targetYaw) * Math.min(1, dt * 4);
      e.pitch += (targetPitch - e.pitch) * Math.min(1, dt * 4);
    }
  }
  e.pivot.rotation.set(0, e.yaw, e.pitch);
}

// ---------- Camera ----------

const cameraPosition = new THREE.Vector3();
let cameraPlaced = false;

function updateCamera(dt) {
  const distance = player.displaySize * 5;
  const target = player.root.position;
  const desired = target.clone().addScaledVector(directionOf(player.yaw, 0), -distance);
  desired.y += distance * 0.35;
  desired.y = Math.max(desired.y, World.height(desired.x, desired.z) + distance * 0.1);
  if (cameraPlaced) cameraPosition.lerp(desired, Math.min(1, dt * 4));
  else cameraPosition.copy(desired);
  cameraPlaced = true;

  camera.position.copy(cameraPosition);
  camera.lookAt(target.x, target.y + distance * 0.1, target.z);
  camera.near = distance * 0.01;
  camera.updateProjectionMatrix();

  // Under water: the deeper, the darker, and you can't see far. Above water: sky and no fog.
  const underwater = camera.position.y < 0;
  if (underwater) {
    scene.background.copy(shallowColor).lerp(deepColor, THREE.MathUtils.clamp(-camera.position.y / 15000, 0, 1));
    scene.fog.near = distance * 0.8;
    scene.fog.far = distance * 4;
  } else {
    scene.background.copy(skyColor);
    scene.fog.near = 1e7;
    scene.fog.far = 2e7;
  }
  scene.fog.color.copy(scene.background);
  specks.visible = underwater;
  updateSpecks(target, distance * 3);
}

// ---------- Start, restart, main loop ----------

function startGame() {
  for (const e of entities) scene.remove(e.root);
  entities = [];
  carriedDiver = null;
  if (player) scene.remove(player.root);
  player = null;
  cameraPlaced = false;
  const size = stages[state.stage].boy;
  const start = onLand() ? World.landStart() : new THREE.Vector3(0, -size * 6, 0);
  createPlayer(start);
  World.keepInPlace(placeOf(state.stage), player.root.position, size, start.clone());
  buildLadder();
  maintainPopulation(true);
  updateHud();
}

document.getElementById('restart').addEventListener('click', (event) => {
  event.currentTarget.blur();
  if (!confirm('Baştan başlamak istediğine emin misin?')) return;
  state.stage = 1;
  state.eaten = 0;
  state.lives = AYARLAR.canSayisi;
  saveProgress();
  startGame();
  showBanner('Yine minicik bir bakterisin!');
});

startGame();
showBanner(state.stage === 1 && state.eaten === 0
  ? 'Minicik bir bakterisin. Senden küçükleri ye, büyü!'
  : `Kaldığın yerden devam: ${stages[state.stage].ad}`);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  state.invulnerable = Math.max(0, state.invulnerable - dt);

  updatePlayer(dt);
  updateOrientation(player, dt);
  player.model.animate(t);
  player.root.visible = state.invulnerable <= 0 || Math.floor(t * 10) % 2 === 0;

  for (const e of entities) {
    if (e.removed) continue;
    if (e.dying >= 0) updateDying(e, dt);
    else if (e.kind === 'cage') updateCage(e, dt, t);
    else if (e === carriedDiver) updateCarriedDiver(e);
    else if (e.kind !== 'ship') updateCreature(e, dt);
    updateOrientation(e, dt);
    e.model.animate(t + e.phase);
  }

  handleCollisions();
  removeFarEntities();
  for (const e of entities) {
    if (!e.removed) continue;
    scene.remove(e.root);
    e.label?.dispose();
  }
  entities = entities.filter((e) => !e.removed);
  maintainPopulation(false);

  updateCamera(dt);
  renderer.render(scene, camera);
});
