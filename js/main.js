// The game: start as a bacterium, eat smaller sea creatures to grow, and become the kraken.
// Everything moves on the z = 0 plane; the camera looks at it from the side.

const stages = CANLILAR;
const lastStage = stages.length - 1;
const firstCageBreaker = stages.find((stage) => stage.kafesKirar) ?? stages[lastStage];

// ---------- Scene ----------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const shallowColor = new THREE.Color(0x2bb5d8);
const deepColor = new THREE.Color(0x041c3a);
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0x000000, 1, 2);
scene.add(new THREE.HemisphereLight(0xd8f6ff, 0x08304a, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(0.3, 1, 0.8);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Floating specks that show the water moving past. Each speck repeats on a grid whose cell
// size follows the camera distance, so the water looks the same at every creature size.
const speckCount = 500;
const speckSeeds = Float32Array.from({ length: speckCount * 3 }, () => Math.random());
const speckPositions = new Float32Array(speckCount * 3);
const speckGeometry = new THREE.BufferGeometry();
speckGeometry.setAttribute('position', new THREE.BufferAttribute(speckPositions, 3));
const specks = new THREE.Points(speckGeometry, new THREE.PointsMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.6 }));
specks.frustumCulled = false;
scene.add(specks);

function updateSpecks(center, cellSize) {
  const wrap = (value) => ((value % cellSize) + cellSize) % cellSize - cellSize / 2;
  for (let i = 0; i < speckCount; i++) {
    speckPositions[i * 3] = center.x + wrap(speckSeeds[i * 3] * cellSize - center.x);
    speckPositions[i * 3 + 1] = center.y + wrap(speckSeeds[i * 3 + 1] * cellSize - center.y);
    speckPositions[i * 3 + 2] = (speckSeeds[i * 3 + 2] - 0.7) * cellSize;
  }
  speckGeometry.attributes.position.needsUpdate = true;
  specks.material.size = cellSize * 0.004;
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
};

for (let i = lastStage; i >= 1; i--) {
  const item = document.createElement('li');
  item.textContent = stages[i].ad;
  item.dataset.stage = i;
  hud.ladder.appendChild(item);
}

function updateHud() {
  hud.stageName.textContent = stages[state.stage].ad;
  if (state.stage < lastStage) {
    hud.progress.textContent = `${state.eaten} / ${AYARLAR.yemekSayisi}`;
    hud.bar.style.width = `${(100 * state.eaten) / AYARLAR.yemekSayisi}%`;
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

function saveProgress() {
  Save.store('ilerleme', { stage: state.stage, eaten: state.eaten });
}

let entities = [];
let player = null;
let carriedDiver = null; // the diver the player is carrying to the ship in its mouth
let depth = (state.stage - 1) / (lastStage - 1);
const cameraTarget = new THREE.Vector3();

function createEntity(kind, model, size, position) {
  const root = new THREE.Group();
  const flip = new THREE.Group();
  flip.add(model.root);
  root.add(flip);
  root.position.copy(position);
  root.scale.setScalar(size);
  scene.add(root);
  return {
    kind,
    model,
    root,
    flip,
    size,
    displaySize: size,
    velocity: new THREE.Vector3(),
    facing: 1,
    heading: Math.random() * Math.PI * 2,
    phase: Math.random() * 100,
    dying: -1,
    removed: false,
  };
}

function spawnCreature(stageIndex, position) {
  const stage = stages[stageIndex];
  const creature = createEntity('creature', Creatures.build(stage.sekil, stage.renk), stage.boy, position);
  creature.stageIndex = stageIndex;
  entities.push(creature);
}

function spawnCage(position) {
  // Cages grow with very big players, so the kraken can still see them.
  const size = Math.max(AYARLAR.insanBoyu * 1.6, player.size * 0.12);
  const cage = createEntity('cage', Creatures.buildCage(), size, position);
  cage.hits = Math.max(1, Math.round((AYARLAR.kafesCani * firstCageBreaker.boy) / player.size));
  cage.cooldown = 0;
  cage.shake = 0;
  cage.label = makeLabel();
  cage.label.sprite.position.set(0, 0.85, 0);
  cage.label.sprite.scale.setScalar(0.6);
  cage.label.set(cage.hits);
  cage.root.add(cage.label.sprite);
  entities.push(cage);

  const shipSize = size * 3;
  const shipPosition = position.clone();
  shipPosition.y += size * Creatures.ropeLength - shipSize * 0.4; // crane arm right above the rope
  const ship = createEntity('ship', Creatures.buildShip(), shipSize, shipPosition);
  ship.noFlip = true;
  entities.push(ship);
  cage.ship = ship;
}

function createPlayer(position) {
  const stage = stages[state.stage];
  const previous = player;
  player = createEntity('player', Creatures.build(stage.sekil, stage.renk), stage.boy, position);
  if (previous) {
    // Grow smoothly from the previous size instead of jumping.
    player.displaySize = previous.displaySize;
    player.root.scale.setScalar(previous.displaySize);
    player.velocity.copy(previous.velocity);
    player.facing = previous.facing;
    player.flip.rotation.copy(previous.flip.rotation);
    scene.remove(previous.root);
  } else {
    cameraTarget.copy(position);
  }
}

function playerSpeed() {
  return player.size * AYARLAR.hiz;
}

function isThreat(entity) {
  return entity.kind === 'creature' && entity.stageIndex > state.stage && stages[entity.stageIndex].saldirir;
}

function randomPointAround(center, minDistance, maxDistance) {
  const angle = Math.random() * Math.PI * 2;
  const distance = minDistance + Math.random() * (maxDistance - minDistance);
  return new THREE.Vector3(center.x + Math.cos(angle) * distance, center.y + Math.sin(angle) * distance, 0);
}

// Mostly creatures one step smaller, sometimes two or three steps smaller.
function pickPreyStage() {
  const r = Math.random();
  const stepsDown = r < 0.6 ? 1 : r < 0.9 ? 2 : 3;
  return Math.max(0, state.stage - stepsDown);
}

function pickBigStage() {
  const candidates = [state.stage + 1, state.stage + 2].filter((i) => i <= lastStage);
  if (candidates.length === 0) return -1;
  return Math.random() < 0.75 ? candidates[0] : candidates[candidates.length - 1];
}

// Keeps enough creatures around the player. With `fill`, fills the screen at once
// (game start, growing up); otherwise adds at most one of each kind per frame just off screen.
function maintainPopulation(fill) {
  const center = player.root.position;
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

  const preyWanted = 14;
  const bigWanted = 2;
  do {
    if (prey < preyWanted) {
      spawnCreature(pickPreyStage(), randomPointAround(center, fill ? 2 * s : 8 * s, fill ? 9 * s : 12 * s));
      prey++;
    }
  } while (fill && prey < preyWanted);

  do {
    const bigStage = big < bigWanted ? pickBigStage() : -1;
    if (bigStage < 0) break;
    spawnCreature(bigStage, randomPointAround(center, fill ? 8 * s : 9 * s, 13 * s));
    big++;
  } while (fill);

  if (stages[state.stage].kafesKirar && rescues === 0 && (fill || Math.random() < 0.004)) {
    spawnCage(randomPointAround(center, 5 * s, 7 * s));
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

// ---------- Eating, growing, getting hurt ----------

function eat(entity) {
  entity.dying = 0;
  addProgress(1);
}

function addProgress(amount) {
  state.eaten += amount;
  if (state.stage < lastStage && state.eaten >= AYARLAR.yemekSayisi) {
    growUp();
  }
  saveProgress();
  updateHud();
}

function growUp() {
  state.stage++;
  state.eaten = 0;
  state.lives = AYARLAR.canSayisi;
  createPlayer(player.root.position.clone());
  const name = stages[state.stage].ad;
  showBanner(state.stage === lastStage ? `${name} oldun! Okyanusun kralı artık sensin!` : `Büyüdün! Yeni hâlin: ${name}`);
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
  diver.noFlip = true;
  diver.ship = cage.ship;
  entities.push(diver);
  showBanner('Kafes kırıldı! Dalgıcı ağzına al, gemiye götür!');
}

function pickUpDiver(diver) {
  carriedDiver = diver;
  showBanner('Şimdi dalgıcı gemiye götür! Yukarı yüz ⬆');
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
  const away = new THREE.Vector3().subVectors(player.root.position, entity.root.position);
  if (away.lengthSq() < 1e-9) away.set(1, 0, 0);
  away.normalize();
  player.root.position.copy(entity.root.position).addScaledVector(away, reach);
  player.velocity.copy(away).multiplyScalar(playerSpeed() * 0.6);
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
  if (event.code.startsWith('Arrow')) event.preventDefault();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
const pressed = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0);

// Holding the mouse button (or a finger) swims toward it.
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
const raycaster = new THREE.Raycaster();
const swimPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

function updatePlayer(dt) {
  const direction = new THREE.Vector3(
    pressed('ArrowRight', 'KeyD') - pressed('ArrowLeft', 'KeyA'),
    pressed('ArrowUp', 'KeyW') - pressed('ArrowDown', 'KeyS'),
    0
  );
  if (pointerDown) {
    raycaster.setFromCamera(pointer, camera);
    const target = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(swimPlane, target)) {
      direction.subVectors(target, player.root.position).setZ(0);
      if (direction.length() < player.size * 0.3) direction.set(0, 0, 0);
    }
  }
  if (direction.lengthSq() > 0) direction.normalize().multiplyScalar(playerSpeed());
  player.velocity.lerp(direction, Math.min(1, dt * 4));
  player.root.position.addScaledVector(player.velocity, dt);

  player.displaySize += (player.size - player.displaySize) * Math.min(1, dt * 2);
  player.root.scale.setScalar(player.displaySize);
}

// The carried diver rides in the player's mouth.
function updateCarriedDiver(diver) {
  diver.root.position.copy(player.root.position);
  diver.root.position.x += player.facing * player.displaySize * 0.45;
  diver.velocity.set(0, 0, 0);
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
    e.heading += (Math.random() - 0.5) * dt * 2;
    desired.set(Math.cos(e.heading), Math.sin(e.heading) * 0.5, 0);
  }

  e.velocity.lerp(desired.multiplyScalar(speed), Math.min(1, dt * 2));
  e.root.position.addScaledVector(e.velocity, dt);
}

// Eaten creatures shrink into the player's mouth.
function updateDying(e, dt) {
  e.dying += dt;
  const progress = e.dying / 0.25;
  if (progress >= 1) {
    e.removed = true;
    return;
  }
  const mouth = player.root.position.clone();
  mouth.x += player.facing * player.displaySize * 0.4;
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
  cage.flip.position.x = Math.sin(t * 60) * cage.shake * 0.1;
  cage.flip.position.y = Math.sin(t * 1.5 + cage.phase) * 0.03;
}

// Turns a creature toward where it swims, and tilts it up or down.
function updateFacing(e, dt) {
  if (e.noFlip) return;
  if (Math.abs(e.velocity.x) > e.size * 0.05) e.facing = Math.sign(e.velocity.x);
  const targetYaw = e.facing > 0 ? 0 : Math.PI;
  e.flip.rotation.y += (targetYaw - e.flip.rotation.y) * Math.min(1, dt * 8);
  const pitch = THREE.MathUtils.clamp(Math.atan2(e.velocity.y, Math.abs(e.velocity.x) + e.size * 0.1), -0.6, 0.6);
  e.flip.rotation.z += (pitch * 0.6 - e.flip.rotation.z) * Math.min(1, dt * 5);
}

function updateCamera(dt) {
  cameraTarget.lerp(player.root.position, Math.min(1, dt * 5));
  const distance = player.displaySize * 7;
  camera.position.set(cameraTarget.x, cameraTarget.y + distance * 0.05, distance);
  camera.lookAt(cameraTarget.x, cameraTarget.y, 0);
  camera.near = distance * 0.02;
  camera.far = distance * 6;
  camera.updateProjectionMatrix();

  // The water gets darker as the player grows, like swimming into the deep sea.
  depth += ((state.stage - 1) / (lastStage - 1) - depth) * Math.min(1, dt);
  scene.background.copy(shallowColor).lerp(deepColor, depth);
  scene.fog.color.copy(scene.background);
  scene.fog.near = distance * 0.9;
  scene.fog.far = distance * 3;

  updateSpecks(cameraTarget, distance * 2.5);
}

// ---------- Start, restart, main loop ----------

function startGame() {
  for (const e of entities) scene.remove(e.root);
  entities = [];
  carriedDiver = null;
  if (player) scene.remove(player.root);
  player = null;
  createPlayer(new THREE.Vector3());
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
  updateFacing(player, dt);
  player.model.animate(t);
  player.root.visible = state.invulnerable <= 0 || Math.floor(t * 10) % 2 === 0;

  for (const e of entities) {
    if (e.removed) continue;
    if (e.dying >= 0) updateDying(e, dt);
    else if (e.kind === 'cage') updateCage(e, dt, t);
    else if (e === carriedDiver) updateCarriedDiver(e);
    else if (e.kind !== 'ship') updateCreature(e, dt);
    updateFacing(e, dt);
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
