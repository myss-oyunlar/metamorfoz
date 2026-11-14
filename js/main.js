// Starter scene: a player cube on a field that collects coins.
// The real game replaces this once its idea is decided.

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 30, 70);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x447744, 0.8));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(10, 20, 8);
sun.castShadow = true;
sun.shadow.camera.left = -25;
sun.shadow.camera.right = 25;
sun.shadow.camera.top = 25;
sun.shadow.camera.bottom = -25;
scene.add(sun);

const fieldHalfSize = 20;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(fieldHalfSize * 2, fieldHalfSize * 2),
  new THREE.MeshStandardMaterial({ color: 0x55aa55 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const player = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xe74c3c })
);
player.position.y = 0.5;
player.castShadow = true;
scene.add(player);

const coin = new THREE.Mesh(
  new THREE.SphereGeometry(0.4, 24, 16),
  new THREE.MeshStandardMaterial({ color: 0xf1c40f, emissive: 0x664400 })
);
coin.castShadow = true;
scene.add(coin);

function placeCoin() {
  const range = fieldHalfSize - 2;
  coin.position.set((Math.random() * 2 - 1) * range, 0.6, (Math.random() * 2 - 1) * range);
}
placeCoin();

const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
let score = 0;
let best = Save.load('best', 0);
bestEl.textContent = best;

const keys = new Set();
window.addEventListener('keydown', (e) => keys.add(e.code));
window.addEventListener('keyup', (e) => keys.delete(e.code));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const speed = 8;
const clock = new THREE.Clock();

function update(dt) {
  const move = new THREE.Vector3(
    (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0),
    0,
    (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0)
  );
  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(speed * dt);
    player.position.add(move);
    const limit = fieldHalfSize - 0.5;
    player.position.x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -limit, limit);
  }

  coin.rotation.y += dt * 3;
  coin.position.y = 0.6 + Math.sin(clock.elapsedTime * 3) * 0.15;

  if (player.position.distanceTo(coin.position) < 1) {
    score++;
    scoreEl.textContent = score;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      Save.store('best', best);
    }
    placeCoin();
  }

  camera.position.set(player.position.x, 12, player.position.z + 12);
  camera.lookAt(player.position);
}

renderer.setAnimationLoop(() => {
  update(Math.min(clock.getDelta(), 0.1));
  renderer.render(scene, camera);
});
