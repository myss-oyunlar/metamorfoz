// The sea: a basin of water with a sea floor, two islands and a coast all around.
// The water surface is at y = 0; the ground height comes from `height(x, z)`.
const World = (() => {
  const seaRadius = 100000;
  const seaDepth = 30000;
  const landHeight = 6000;
  const islands = [
    { x: 45000, z: 30000, radius: 20000 },
    { x: -50000, z: -40000, radius: 15000 },
  ];

  function smoothstep(edge0, edge1, x) {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function height(x, z) {
    const angle = Math.atan2(z, x);
    const coast = seaRadius * (1 + 0.1 * Math.sin(3 * angle) + 0.06 * Math.sin(7 * angle + 1.3));
    const floor = -seaDepth + 4000 * Math.sin(x / 9000) * Math.cos(z / 11000);
    const hills = landHeight * (0.7 + 0.3 * Math.sin(x / 7000 + Math.cos(z / 5000)));
    let h = floor + (hills - floor) * smoothstep(coast - 25000, coast + 8000, Math.hypot(x, z));
    for (const island of islands) {
      const k = Math.exp(-((x - island.x) ** 2 + (z - island.z) ** 2) / island.radius ** 2);
      h = Math.max(h, floor + (landHeight * 0.8 - floor) * k);
    }
    return h;
  }

  const sand = new THREE.Color('#d9c48f');
  const deepSand = new THREE.Color('#5b6b63');
  const grass = new THREE.Color('#5a8f3a');
  const rock = new THREE.Color('#8a877a');

  function groundColor(h, out) {
    if (h < -200) return out.copy(deepSand).lerp(sand, THREE.MathUtils.clamp(1 + h / 15000, 0, 1));
    if (h < 300) return out.copy(sand);
    return out.copy(grass).lerp(rock, smoothstep(3500, 5500, h));
  }

  function create() {
    const group = new THREE.Group();
    const size = 2 * (seaRadius * 1.25 + 20000);

    const ground = new THREE.PlaneGeometry(size, size, 240, 240).rotateX(-Math.PI / 2);
    const positions = ground.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const h = height(positions.getX(i), positions.getZ(i));
      positions.setY(i, h);
      groundColor(h, color).toArray(colors, i * 3);
    }
    ground.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    ground.computeVertexNormals();
    group.add(new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })));

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#3fb6dc', transparent: true, opacity: 0.3, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    group.add(water);
    return group;
  }

  // Keeps a creature of `size` in the water: under the surface, above the floor, and off the land.
  // A move into water too shallow for it is undone, unless it leads to deeper water.
  // Returns whether the move was blocked.
  function keepInWater(position, size, previous) {
    const ceiling = -size * 0.3;
    let ground = height(position.x, position.z);
    let blocked = false;
    if (ground + size * 0.45 > ceiling && ground >= height(previous.x, previous.z)) {
      position.x = previous.x;
      position.z = previous.z;
      ground = height(position.x, position.z);
      blocked = true;
    }
    position.y = THREE.MathUtils.clamp(position.y, Math.min(ground + size * 0.45, ceiling), ceiling);
    return blocked;
  }

  return { create, height, keepInWater };
})();
