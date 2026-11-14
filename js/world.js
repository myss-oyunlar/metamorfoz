// The world: a sea basin with two islands, a band of land with trees all around it, and high
// mountains at the outer edge. The water surface is at y = 0; the ground height comes from
// `height(x, z)`. Sea creatures stay in the water, land creatures walk on the land.
const World = (() => {
  const seaRadius = 100000;
  const seaDepth = 30000;
  const landHeight = 6000;
  const mountainRadius = 175000;
  const mountainHeight = 22000;
  const maxWalkableHeight = 9000; // higher than this is mountain: land creatures can't climb it
  const worldHalfSize = 210000;
  const islands = [
    { x: 45000, z: 30000, radius: 20000 },
    { x: -50000, z: -40000, radius: 15000 },
  ];

  function smoothstep(edge0, edge1, x) {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // The smooth shape of the ground, before it is cut into triangles.
  function shapeHeight(x, z) {
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const coast = seaRadius * (1 + 0.1 * Math.sin(3 * angle) + 0.06 * Math.sin(7 * angle + 1.3));
    const floor = -seaDepth + 4000 * Math.sin(x / 9000) * Math.cos(z / 11000);
    const hills = landHeight * (0.7 + 0.3 * Math.sin(x / 7000 + Math.cos(z / 5000)));
    let h = floor + (hills - floor) * smoothstep(coast - 25000, coast + 8000, r);
    for (const island of islands) {
      const k = Math.exp(-((x - island.x) ** 2 + (z - island.z) ** 2) / island.radius ** 2);
      h = Math.max(h, floor + (landHeight * 0.8 - floor) * k);
    }
    const edge = mountainRadius * (1 + 0.05 * Math.sin(5 * angle + 0.7));
    h += mountainHeight * smoothstep(edge - 12000, edge + 12000, r);
    return h;
  }

  // The ground is drawn as triangles between grid points. Between the points those triangles
  // can be hundreds of units off the smooth shape, so creatures stand on the triangles instead.
  const gridSegments = 320;
  const cellSize = (worldHalfSize * 2) / gridSegments;
  const gridHeights = new Float32Array((gridSegments + 1) ** 2);
  for (let iz = 0; iz <= gridSegments; iz++) {
    for (let ix = 0; ix <= gridSegments; ix++) {
      gridHeights[iz * (gridSegments + 1) + ix] = shapeHeight(ix * cellSize - worldHalfSize, iz * cellSize - worldHalfSize);
    }
  }

  // Height of the drawn ground at (x, z). Each grid cell is split into two triangles along the
  // diagonal from (0, 1) to (1, 0), the same way three.js splits a PlaneGeometry.
  function height(x, z) {
    const gx = THREE.MathUtils.clamp((x + worldHalfSize) / cellSize, 0, gridSegments - 1e-6);
    const gz = THREE.MathUtils.clamp((z + worldHalfSize) / cellSize, 0, gridSegments - 1e-6);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const at = (dx, dz) => gridHeights[(iz + dz) * (gridSegments + 1) + ix + dx];
    if (fx + fz <= 1) return at(0, 0) + (at(1, 0) - at(0, 0)) * fx + (at(0, 1) - at(0, 0)) * fz;
    return at(1, 1) + (at(0, 1) - at(1, 1)) * (1 - fx) + (at(1, 0) - at(1, 1)) * (1 - fz);
  }

  const sand = new THREE.Color('#d9c48f');
  const deepSand = new THREE.Color('#5b6b63');
  const grass = new THREE.Color('#5a8f3a');
  const rock = new THREE.Color('#8a877a');
  const snow = new THREE.Color('#f4f7fb');

  function groundColor(h, out) {
    if (h < -200) return out.copy(deepSand).lerp(sand, THREE.MathUtils.clamp(1 + h / 15000, 0, 1));
    if (h < 300) return out.copy(sand);
    if (h < 12000) return out.copy(grass).lerp(rock, smoothstep(maxWalkableHeight - 1500, maxWalkableHeight + 500, h));
    return out.copy(rock).lerp(snow, smoothstep(14000, 18000, h));
  }

  function createGround() {
    const size = worldHalfSize * 2;
    const geometry = new THREE.PlaneGeometry(size, size, gridSegments, gridSegments).rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const h = shapeHeight(positions.getX(i), positions.getZ(i));
      positions.setY(i, h);
      groundColor(h, color).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
  }

  function createWater() {
    const size = worldHalfSize * 2;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: '#3fb6dc', transparent: true, opacity: 0.3, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false,
      })
    );
  }

  // Trees on the land and the islands: giants to an ant, bushes to a dragon.
  function createTrees(count) {
    const trunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.06, 0.1, 0.4, 6).translate(0, 0.2, 0),
      new THREE.MeshStandardMaterial({ color: '#7a4f2a', flatShading: true }),
      count
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.35, 0.8, 7).translate(0, 0.75, 0),
      new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true }),
      count
    );
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    const innerRadius = 30000;
    const outerRadius = mountainRadius;
    let placed = 0;
    for (let attempt = 0; attempt < count * 10 && placed < count; attempt++) {
      const r = Math.sqrt(innerRadius ** 2 + Math.random() * (outerRadius ** 2 - innerRadius ** 2));
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const h = height(x, z);
      if (h < 400 || h > maxWalkableHeight - 1000) continue;
      const scale = 1200 + Math.random() * 1300;
      rotation.setFromAxisAngle(up, Math.random() * Math.PI * 2);
      matrix.compose(new THREE.Vector3(x, h, z), rotation, new THREE.Vector3(scale, scale, scale));
      trunks.setMatrixAt(placed, matrix);
      crowns.setMatrixAt(placed, matrix);
      crowns.setColorAt(placed, color.setHSL(0.27 + Math.random() * 0.08, 0.5, 0.25 + Math.random() * 0.12));
      placed++;
    }
    trunks.count = crowns.count = placed;
    trunks.frustumCulled = crowns.frustumCulled = false;
    const group = new THREE.Group();
    group.add(trunks, crowns);
    return group;
  }

  function create() {
    const group = new THREE.Group();
    group.add(createGround(), createWater(), createTrees(3000));
    return group;
  }

  // Keeps a sea creature of `size` in the water: under the surface, above the floor, and off the
  // land. A move into water too shallow for it is undone, unless it leads to deeper water.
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

  const isWalkable = (h) => h > 50 && h < maxWalkableHeight;

  // Keeps a land creature standing on the ground. A step into the water or up a mountain is undone.
  function keepOnLand(position, size, previous) {
    let ground = height(position.x, position.z);
    let blocked = false;
    if (!isWalkable(ground)) {
      position.x = previous.x;
      position.z = previous.z;
      ground = height(position.x, position.z);
      blocked = true;
    }
    position.y = ground + size * 0.45;
    return blocked;
  }

  // Keeps a creature where it lives; `place` is 'deniz' (sea) or 'kara' (land).
  // Returns whether the move was blocked.
  function keepInPlace(place, position, size, previous) {
    return place === 'kara' ? keepOnLand(position, size, previous) : keepInWater(position, size, previous);
  }

  // Whether a creature of `size` fits at (x, z), and the height it would be at there.
  // Returns null if it doesn't fit; `y` is only a wish for sea creatures, which can swim at any depth.
  function placeAt(place, x, y, z, size) {
    const ground = height(x, z);
    if (place === 'kara') return isWalkable(ground) ? ground + size * 0.45 : null;
    const floor = ground + size * 0.45;
    const ceiling = -size * 0.3;
    return floor > ceiling ? null : THREE.MathUtils.clamp(y, floor, ceiling);
  }

  // Where the land adventure starts: on the shore, looking away from the sea.
  function landStart() {
    for (let r = seaRadius * 0.8; r < mountainRadius; r += 100) {
      if (isWalkable(height(r, 0)) && height(r, 0) > 300) return new THREE.Vector3(r + 500, 0, 0);
    }
    return new THREE.Vector3(seaRadius * 1.3, 0, 0);
  }

  return { create, height, keepInPlace, placeAt, landStart };
})();
