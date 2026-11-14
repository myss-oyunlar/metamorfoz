// 3D models for the sea creatures, the diver and the shark cage.
// Every model is built at unit size (about 1 long, facing +x, centered on the origin);
// the game scales it to the creature's size.
const Creatures = (() => {
  const colorNames = {
    'kırmızı': '#e74c3c',
    'turuncu': '#f39c12',
    'sarı': '#f1c40f',
    'yeşil': '#2ecc71',
    'açık mavi': '#7fd3f7',
    'mavi': '#2e86de',
    'lacivert': '#1f3a93',
    'mor': '#8e44ad',
    'pembe': '#ff8fab',
    'gri': '#8395a7',
    'koyu gri': '#4b5563',
    'beyaz': '#f5f6fa',
    'siyah': '#1e272e',
    'kahverengi': '#8d5524',
  };

  function toColor(color) {
    if (color && color.isColor) return color;
    return new THREE.Color(colorNames[color] ?? color);
  }

  const geometries = {
    sphere: new THREE.SphereGeometry(0.5, 24, 16),
    dome: new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    cone: new THREE.ConeGeometry(0.5, 1, 16),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    // Tapered limb hanging down from its top end, so rotating it swings it like an arm.
    limb: new THREE.CylinderGeometry(0.5, 0.3, 1, 8).translate(0, -0.5, 0),
    box: new THREE.BoxGeometry(1, 1, 1),
  };

  // All models share one material per color and option set.
  const materials = new Map();
  function material(color, options = {}) {
    const c = toColor(color);
    const key = c.getHexString() + JSON.stringify(options);
    if (!materials.has(key)) {
      const resolved = { ...options };
      if (resolved.emissive !== undefined) resolved.emissive = toColor(resolved.emissive);
      materials.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...resolved }));
    }
    return materials.get(key);
  }

  function part(parent, geometry, color, scale, position = [0, 0, 0], rotation = [0, 0, 0], options) {
    const mesh = new THREE.Mesh(geometry, material(color, options));
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    parent.add(mesh);
    return mesh;
  }

  // A pair of eyes, one on each side, so the creature looks at the camera whichever way it faces.
  function eyes(parent, x, y, z, size, eyeball = 'beyaz', eyeballOptions) {
    for (const side of [1, -1]) {
      part(parent, geometries.sphere, eyeball, [size, size, size], [x, y, side * z], undefined, eyeballOptions);
      const pupil = size * 0.55;
      part(parent, geometries.sphere, 'siyah', [pupil, pupil, pupil], [x + size * 0.2, y, side * (z + size * 0.3)]);
    }
  }

  // A chain of limb segments. Each segment hangs from a pivot that can be rotated to curl the chain.
  function tentacle(parent, position, rotation, segments, length, thickness, color) {
    const pivots = [];
    const segmentLength = length / segments;
    let holder = parent;
    for (let i = 0; i < segments; i++) {
      const pivot = new THREE.Group();
      if (i === 0) {
        pivot.position.set(...position);
        pivot.rotation.set(...rotation);
      } else {
        pivot.position.set(0, -segmentLength, 0);
      }
      pivot.userData.baseZ = pivot.rotation.z;
      holder.add(pivot);
      const width = thickness * (1 - i / (segments + 1));
      part(pivot, geometries.limb, color, [width, segmentLength, width]);
      pivots.push(pivot);
      holder = pivot;
    }
    return pivots;
  }

  function sway(pivots, t, speed, amount, offset = 0) {
    pivots.forEach((pivot, i) => {
      pivot.rotation.z = pivot.userData.baseZ + Math.sin(t * speed + offset + i * 0.9) * amount;
    });
  }

  function food(color) {
    const root = new THREE.Group();
    const glow = { emissive: color, emissiveIntensity: 0.6 };
    part(root, geometries.sphere, color, [0.6, 0.6, 0.6], [0, 0, 0], undefined, glow);
    part(root, geometries.sphere, color, [0.4, 0.4, 0.4], [0.3, 0.2, 0], undefined, glow);
    part(root, geometries.sphere, color, [0.35, 0.35, 0.35], [-0.25, -0.2, 0.1], undefined, glow);
    return {
      root,
      animate(t) {
        root.rotation.set(0, t * 0.5, t * 0.8);
      },
    };
  }

  function bacterium(color) {
    const root = new THREE.Group();
    part(root, geometries.sphere, color, [1, 0.45, 0.45], [0, 0, 0], undefined, { transparent: true, opacity: 0.85 });
    const tail = tentacle(root, [-0.45, 0, 0], [0, 0, -Math.PI / 2], 3, 0.6, 0.05, color);
    eyes(root, 0.3, 0.06, 0.13, 0.12);
    return {
      root,
      animate(t) {
        sway(tail, t, 14, 0.5);
      },
    };
  }

  function amoeba(color) {
    const root = new THREE.Group();
    const soft = { transparent: true, opacity: 0.8 };
    part(root, geometries.sphere, color, [0.75, 0.6, 0.55], [0, 0, 0], undefined, soft);
    const lobes = [0, 1.6, 3.3, 4.7].map((angle) =>
      part(root, geometries.sphere, color, [0.35, 0.35, 0.35], [Math.cos(angle) * 0.33, Math.sin(angle) * 0.25, 0], undefined, soft));
    part(root, geometries.sphere, toColor(color).clone().multiplyScalar(0.5), [0.22, 0.22, 0.22], [-0.05, 0, 0]);
    eyes(root, 0.22, 0.1, 0.22, 0.12);
    return {
      root,
      animate(t) {
        lobes.forEach((lobe, i) => lobe.scale.setScalar(0.35 + Math.sin(t * 3 + i * 1.7) * 0.08));
      },
    };
  }

  function waterFlea(color) {
    const root = new THREE.Group();
    const soft = { transparent: true, opacity: 0.8 };
    part(root, geometries.sphere, color, [0.6, 0.75, 0.4], [-0.05, -0.05, 0], [0, 0, 0.3], soft);
    part(root, geometries.sphere, color, [0.35, 0.32, 0.3], [0.25, 0.25, 0], undefined, soft);
    eyes(root, 0.32, 0.28, 0.08, 0.14);
    const arms = [1, -1].map((side) =>
      tentacle(root, [0.2, 0.35, side * 0.1], [side * 0.3, 0, Math.PI - 0.8], 2, 0.5, 0.05, color));
    part(root, geometries.cone, color, [0.06, 0.3, 0.06], [-0.4, -0.35, 0], [0, 0, 2.3]);
    return {
      root,
      animate(t) {
        arms.forEach((arm) => sway(arm, t, 9, 0.4));
      },
    };
  }

  function shrimp(color) {
    const root = new THREE.Group();
    const segments = [[0.3, 0.05, 0.3], [0.12, 0.04, 0.27], [-0.05, 0, 0.24], [-0.2, -0.06, 0.2], [-0.31, -0.14, 0.16]];
    for (const [x, y, size] of segments) part(root, geometries.sphere, color, [size * 1.2, size, size * 0.9], [x, y, 0]);
    part(root, geometries.cone, color, [0.28, 0.16, 0.05], [-0.42, -0.24, 0], [0, 0, -Math.PI / 2 + 0.9]);
    const feelers = [1, -1].map((side) =>
      tentacle(root, [0.42, 0.08, side * 0.05], [side * 0.2, 0, Math.PI / 2 + 0.3], 2, 0.7, 0.02, color));
    const legs = [0.2, 0.08, -0.04, -0.16].map((x) => tentacle(root, [x, -0.1, 0], [0, 0, 0], 1, 0.15, 0.03, color));
    eyes(root, 0.4, 0.14, 0.09, 0.08);
    return {
      root,
      animate(t) {
        feelers.forEach((feeler) => sway(feeler, t, 3, 0.15));
        legs.forEach((leg, i) => sway(leg, t, 12, 0.4, i));
      },
    };
  }

  function jellyfish(color) {
    const root = new THREE.Group();
    const soft = { transparent: true, opacity: 0.75, emissive: color, emissiveIntensity: 0.25, side: THREE.DoubleSide };
    const bell = part(root, geometries.dome, color, [0.7, 0.6, 0.7], [0, 0.05, 0], undefined, soft);
    const strands = [];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      strands.push(tentacle(root, [Math.cos(angle) * 0.25, 0.05, Math.sin(angle) * 0.25], [0, 0, 0], 3, 0.55, 0.025, color));
    }
    eyes(root, 0.2, 0.2, 0.15, 0.09);
    return {
      root,
      animate(t) {
        bell.scale.y = 0.6 + Math.sin(t * 3) * 0.06;
        strands.forEach((strand, i) => sway(strand, t, 3, 0.25, i));
      },
    };
  }

  // Octopus and kraken: a head swimming forward with tentacles trailing behind.
  function cephalopod(color, o) {
    const root = new THREE.Group();
    part(root, geometries.sphere, color, [0.5 * o.head, 0.65 * o.head, 0.5 * o.head], [0.15, 0.05, 0], [0, 0, -1.1]);
    eyes(root, 0.02, 0.12, 0.2, 0.14, o.eyeball, o.eyeballOptions);
    const arms = [];
    for (let i = 0; i < o.tentacles; i++) {
      const spread = i / (o.tentacles - 1) - 0.5;
      arms.push(tentacle(root, [-0.08, -0.02 + (i % 2) * 0.05, spread * 0.3], [0, spread * 1.2, -1.3],
        o.segments, o.length, o.thickness, color));
    }
    return {
      root,
      animate(t) {
        arms.forEach((arm, i) => sway(arm, t, 3, 0.3, i * 1.3));
      },
    };
  }

  function fish(color, o) {
    const root = new THREE.Group();
    const h = o.height;
    const finColor = o.finColor ?? color;
    // Depth of the body's surface at (x, y), to place eyes and teeth on it.
    const surfaceZ = (x, y) => 0.4 * h * Math.sqrt(Math.max(0, 1 - (2 * x) ** 2 - ((2 * y) / h) ** 2));

    part(root, geometries.sphere, color, [1, h, h * 0.8]);
    if (o.belly) part(root, geometries.sphere, o.belly, [0.9, h * 0.6, h * 0.82], [0.02, -h * 0.22, 0]);
    for (const x of o.stripes ?? []) {
      const k = Math.sqrt(1 - (2 * x) ** 2) * 1.04;
      part(root, geometries.sphere, 'beyaz', [0.08, h * k, h * 0.8 * k], [x, 0, 0]);
    }

    const tail = new THREE.Group();
    tail.position.set(-0.45, 0, 0);
    root.add(tail);
    part(tail, geometries.cone, finColor, [o.tail ?? 0.4, 0.3, 0.05], [-0.12, 0, 0], [0, 0, -Math.PI / 2]);

    if (o.dorsal) part(root, geometries.cone, finColor, [0.25, o.dorsal, 0.04], [-0.02, h * 0.42 + o.dorsal * 0.3, 0], [0, 0, 0.35]);
    if (o.pectoral) {
      for (const side of [1, -1]) {
        part(root, geometries.cone, finColor, [0.14, 0.22, 0.03], [0.08, -h * 0.3, side * h * 0.33], [0, 0, 2.4]);
      }
    }
    if (o.beak) part(root, geometries.sphere, color, [0.25, h * 0.28, h * 0.3], [0.5, -h * 0.12, 0]);
    if (o.teeth) {
      const mouthY = -h * 0.1;
      for (const side of [1, -1]) {
        part(root, geometries.box, '#5a1a1a', [0.18, h * 0.05, 0.01], [0.28, mouthY, side * surfaceZ(0.28, mouthY)]);
        for (let i = 0; i < o.teeth; i++) {
          const x = 0.36 - i * 0.03;
          part(root, geometries.cone, 'beyaz', [0.025, 0.045, 0.025], [x, mouthY + h * 0.02, side * surfaceZ(x, mouthY)], [Math.PI, 0, 0]);
        }
      }
    }
    const eyeY = h * 0.12;
    eyes(root, 0.3, eyeY, surfaceZ(0.3, eyeY) - o.eye * 0.2, o.eye);

    return {
      root,
      animate(t) {
        tail.rotation.y = Math.sin(t * (o.wag ?? 8)) * 0.45;
      },
    };
  }

  // ---------- Land animals: they stand with their feet at y = -0.45 ----------

  // A leg hanging from `position` and splayed sideways (`side` is 1 or -1), then fanned
  // forward or back around the vertical by `fan`.
  function splayedLeg(parent, position, side, splay, fan, segments, length, thickness, color) {
    const pivots = tentacle(parent, position, [0, 0, 0], segments, length, thickness, color);
    pivots[0].rotation.order = 'YXZ';
    pivots[0].rotation.set(-side * splay, fan, 0);
    return pivots;
  }

  function walk(legs, t, speed, amount) {
    legs.forEach((leg, i) => {
      leg[0].rotation.z = leg[0].userData.baseZ + Math.sin(t * speed + (i % 2) * Math.PI) * amount;
    });
  }

  function ant(color) {
    const root = new THREE.Group();
    part(root, geometries.sphere, color, [0.25, 0.22, 0.22], [0.33, -0.15, 0]);
    part(root, geometries.sphere, color, [0.28, 0.18, 0.18], [0.08, -0.18, 0]);
    part(root, geometries.sphere, color, [0.42, 0.32, 0.32], [-0.25, -0.12, 0]);
    eyes(root, 0.4, -0.1, 0.08, 0.08);
    const feelers = [1, -1].map((side) => tentacle(root, [0.4, -0.06, side * 0.05], [side * 0.4, 0, Math.PI - 0.6], 2, 0.3, 0.02, color));
    const legs = [];
    for (const side of [1, -1]) {
      for (const fan of [-0.5, 0, 0.5]) legs.push(splayedLeg(root, [0.08, -0.2, side * 0.05], side, 0.8, fan, 1, 0.35, 0.03, color));
    }
    return {
      root,
      animate(t) {
        walk(legs, t, 16, 0.4);
        feelers.forEach((feeler) => sway(feeler, t, 4, 0.2));
      },
    };
  }

  function spider(color) {
    const root = new THREE.Group();
    part(root, geometries.sphere, color, [0.45, 0.38, 0.38], [-0.2, -0.05, 0]);
    part(root, geometries.sphere, color, [0.28, 0.2, 0.25], [0.1, -0.12, 0]);
    eyes(root, 0.22, -0.06, 0.06, 0.06);
    eyes(root, 0.2, -0.01, 0.1, 0.045);
    const legs = [];
    for (const side of [1, -1]) {
      for (const fan of [-0.9, -0.3, 0.3, 0.9]) {
        const leg = splayedLeg(root, [0.08, -0.1, side * 0.08], side, 1.25, fan, 2, 0.6, 0.035, color);
        leg[1].rotation.x = side * 1.4; // knee bends the lower half down to the ground
        legs.push(leg);
      }
    }
    return { root, animate: (t) => walk(legs, t, 14, 0.3) };
  }

  function frog(color) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    part(body, geometries.sphere, color, [0.6, 0.4, 0.55], [-0.05, -0.22, 0], [0, 0, 0.3]);
    part(body, geometries.sphere, color, [0.4, 0.28, 0.45], [0.22, -0.12, 0]);
    part(body, geometries.sphere, '#f6e58d', [0.45, 0.2, 0.4], [0.05, -0.32, 0]);
    eyes(body, 0.28, 0.05, 0.13, 0.15);
    for (const side of [1, -1]) {
      part(body, geometries.sphere, color, [0.35, 0.2, 0.18], [-0.18, -0.33, side * 0.25]);
      tentacle(body, [0.22, -0.25, side * 0.15], [0, 0, 0.3], 1, 0.2, 0.06, color);
    }
    return {
      root,
      animate(t) {
        body.position.y = Math.abs(Math.sin(t * 3)) * 0.15;
      },
    };
  }

  // Four-legged animal. Options: len/h/w of the body, leg length and thickness, head size,
  // snout length, ears ('round', 'pointy', 'long', 'big'), tail ('thin', 'bushy', 'ball', 'thick'),
  // and extras: neck, trunk, wings, horns, glowing eyes.
  function quadruped(color, o) {
    const root = new THREE.Group();
    const dark = toColor(color).clone().multiplyScalar(0.6);
    const bodyY = -0.45 + o.leg + o.h * 0.4;
    part(root, geometries.sphere, color, [o.len, o.h, o.w], [0, bodyY, 0]);

    const head = new THREE.Group();
    head.position.set(o.len * 0.5 + o.head * 0.25 + (o.neck ?? 0) * 0.5, bodyY + o.h * 0.35 + (o.neck ?? 0), 0);
    root.add(head);
    if (o.neck) {
      part(root, geometries.sphere, color, [o.neck * 1.6, o.neck * 2.2, o.w * 0.45],
        [o.len * 0.45 + o.neck * 0.3, bodyY + o.h * 0.25 + o.neck * 0.5, 0], [0, 0, -0.6]);
    }
    const s = o.head;
    part(head, geometries.sphere, color, [s, s * 0.85, s * 0.85]);
    if (o.snout) {
      part(head, geometries.sphere, color, [o.snout, s * 0.45, s * 0.5], [s * 0.45, -s * 0.12, 0]);
      part(head, geometries.sphere, 'siyah', [s * 0.15, s * 0.12, s * 0.15], [s * 0.45 + o.snout * 0.48, -s * 0.05, 0]);
    }
    if (o.glowEyes) eyes(head, s * 0.3, s * 0.15, s * 0.3, s * 0.24, 'sarı', { emissive: '#ffb000', emissiveIntensity: 0.8 });
    else eyes(head, s * 0.3, s * 0.15, s * 0.3, s * 0.22);

    for (const side of [1, -1]) {
      if (o.ears === 'round') part(head, geometries.sphere, color, [s * 0.1, s * 0.35, s * 0.35], [-s * 0.05, s * 0.4, side * s * 0.3]);
      if (o.ears === 'pointy') part(head, geometries.cone, color, [s * 0.25, s * 0.4, s * 0.12], [-s * 0.05, s * 0.48, side * s * 0.22]);
      if (o.ears === 'long') part(head, geometries.sphere, color, [s * 0.18, s * 0.9, s * 0.25], [-s * 0.1, s * 0.75, side * s * 0.16], [side * 0.15, 0, 0]);
      if (o.ears === 'big') part(head, geometries.sphere, color, [s * 0.08, s * 0.9, s * 0.8], [-s * 0.15, s * 0.05, side * s * 0.5]);
      if (o.horns) part(head, geometries.cone, 'beyaz', [s * 0.12, s * 0.5, s * 0.12], [-s * 0.2, s * 0.55, side * s * 0.2], [side * 0.2, 0, 0.6]);
      if (o.tusks) part(head, geometries.cone, 'beyaz', [s * 0.08, s * 0.45, s * 0.08], [s * 0.45, -s * 0.35, side * s * 0.2], [0, 0, -2]);
    }
    const trunk = o.trunk ? tentacle(head, [s * 0.42, -s * 0.15, 0], [0, 0, 0.3], 3, 0.42, s * 0.28, color) : null;

    const legs = [];
    for (const x of [o.len * 0.3, -o.len * 0.3]) {
      for (const side of [1, -1]) legs.push(tentacle(root, [x, -0.45 + o.leg, side * o.w * 0.3], [0, 0, 0], 1, o.leg, o.legThick, color));
    }
    // Diagonal legs step together: front-left with back-right.
    [legs[2], legs[3]] = [legs[3], legs[2]];

    let tail = null;
    const tailBase = [-o.len * 0.47, bodyY + o.h * 0.1, 0];
    if (o.tail === 'thin') tail = tentacle(root, tailBase, [0, 0, -1.15], 3, o.tailLen ?? 0.4, 0.04, color);
    if (o.tail === 'thick') tail = tentacle(root, tailBase, [0, 0, -Math.PI / 2 + 0.15], 3, o.tailLen ?? 0.5, o.h * 0.7, color);
    if (o.tail === 'bushy' || o.tail === 'ball') {
      const pivot = new THREE.Group();
      pivot.position.set(...tailBase);
      root.add(pivot);
      if (o.tail === 'bushy') part(pivot, geometries.sphere, color, [0.38, 0.13, 0.13], [-0.17, 0.03, 0], [0, 0, 0.3]);
      else part(pivot, geometries.sphere, 'beyaz', [0.12, 0.12, 0.12], [-0.03, 0.03, 0]);
      tail = [pivot];
    }

    const wings = o.wings ? [1, -1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.05, bodyY + o.h * 0.35, side * o.w * 0.25);
      root.add(pivot);
      part(pivot, geometries.cone, dark, [0.45, 0.75, 0.03], [0, 0, side * 0.37], [side * Math.PI / 2, 0, 0]);
      return pivot;
    }) : [];

    return {
      root,
      animate(t) {
        walk(legs, t, o.walk, 0.45);
        if (tail) tail[0].rotation.y = Math.sin(t * 3) * 0.3;
        if (trunk) sway(trunk, t, 2, 0.25);
        wings.forEach((wing, i) => (wing.rotation.x = (i === 0 ? 1 : -1) * Math.sin(t * 3) * 0.4));
      },
    };
  }

  function trex(color) {
    const root = new THREE.Group();
    part(root, geometries.sphere, color, [0.55, 0.32, 0.3], [-0.02, 0.02, 0], [0, 0, 0.25]);
    const head = new THREE.Group();
    head.position.set(0.36, 0.26, 0);
    root.add(head);
    part(head, geometries.sphere, color, [0.34, 0.2, 0.2]);
    part(head, geometries.sphere, color, [0.28, 0.08, 0.17], [0.03, -0.1, 0]);
    for (const side of [1, -1]) {
      for (let i = 0; i < 5; i++) {
        part(head, geometries.cone, 'beyaz', [0.025, 0.04, 0.025], [0.13 - i * 0.04, -0.06, side * 0.07], [Math.PI, 0, 0]);
      }
    }
    eyes(head, 0.06, 0.05, 0.08, 0.06);
    for (const side of [1, -1]) tentacle(root, [0.2, -0.02, side * 0.12], [0, 0, 0.8], 2, 0.13, 0.04, color);
    const legs = [1, -1].map((side) => {
      part(root, geometries.sphere, color, [0.22, 0.3, 0.12], [-0.05, -0.1, side * 0.14]);
      const leg = tentacle(root, [-0.05, -0.15, side * 0.14], [0, 0, 0], 1, 0.3, 0.08, color);
      part(leg[0], geometries.box, color, [0.14, 0.04, 0.07], [0.04, -0.3, 0]);
      return leg;
    });
    const tail = tentacle(root, [-0.27, 0.02, 0], [0, 0, -Math.PI / 2 + 0.2], 3, 0.45, 0.18, color);
    return {
      root,
      animate(t) {
        walk(legs, t, 6, 0.4);
        tail[0].rotation.y = Math.sin(t * 2) * 0.25;
        head.rotation.z = Math.sin(t * 1.5) * 0.08;
      },
    };
  }

  const builders = {
    besin: food,
    bakteri: bacterium,
    amip: amoeba,
    supiresi: waterFlea,
    karides: shrimp,
    palyaco: (c) => fish(c, { height: 0.5, stripes: [0.18, -0.12], dorsal: 0.15, eye: 0.1 }),
    denizanasi: jellyfish,
    ahtapot: (c) => cephalopod(c, { head: 1, tentacles: 8, segments: 2, length: 0.6, thickness: 0.08 }),
    ton: (c) => fish(c, { height: 0.35, belly: '#dfe6e9', dorsal: 0.15, finColor: 'sarı', eye: 0.07 }),
    yunus: (c) => fish(c, { height: 0.32, belly: '#dfe6e9', dorsal: 0.22, beak: true, eye: 0.05, wag: 5 }),
    kopekbaligi: (c) => fish(c, { height: 0.3, belly: 'beyaz', dorsal: 0.3, pectoral: true, teeth: 5, eye: 0.05, wag: 6 }),
    megalodon: (c) => fish(c, { height: 0.36, belly: '#c8ccd0', dorsal: 0.34, pectoral: true, teeth: 7, eye: 0.045, wag: 5 }),
    balina: (c) => fish(c, { height: 0.2, belly: '#a9cce3', dorsal: 0.05, pectoral: true, eye: 0.03, tail: 0.35, wag: 2 }),
    kraken: (c) => cephalopod(c, {
      head: 1.2, tentacles: 10, segments: 3, length: 0.85, thickness: 0.1,
      eyeball: '#ffd32a', eyeballOptions: { emissive: '#ffb000', emissiveIntensity: 0.8 },
    }),

    karinca: ant,
    orumcek: spider,
    kurbaga: frog,
    fare: (c) => quadruped(c, { len: 0.5, h: 0.3, w: 0.3, leg: 0.12, legThick: 0.06, head: 0.26, snout: 0.15, ears: 'round', tail: 'thin', walk: 14 }),
    tavsan: (c) => quadruped(c, { len: 0.5, h: 0.38, w: 0.35, leg: 0.14, legThick: 0.08, head: 0.3, snout: 0.08, ears: 'long', tail: 'ball', walk: 10 }),
    tilki: (c) => quadruped(c, { len: 0.6, h: 0.26, w: 0.24, leg: 0.28, legThick: 0.06, head: 0.24, snout: 0.18, ears: 'pointy', tail: 'bushy', walk: 10 }),
    kurt: (c) => quadruped(c, { len: 0.62, h: 0.3, w: 0.26, leg: 0.3, legThick: 0.07, head: 0.26, snout: 0.2, ears: 'pointy', tail: 'bushy', walk: 9 }),
    ayi: (c) => quadruped(c, { len: 0.62, h: 0.42, w: 0.4, leg: 0.22, legThick: 0.14, head: 0.3, snout: 0.14, ears: 'round', tail: 'ball', walk: 6 }),
    timsah: (c) => quadruped(c, { len: 0.55, h: 0.16, w: 0.26, leg: 0.1, legThick: 0.07, head: 0.16, snout: 0.4, tail: 'thick', tailLen: 0.55, walk: 8 }),
    fil: (c) => quadruped(c, { len: 0.6, h: 0.45, w: 0.42, leg: 0.38, legThick: 0.16, head: 0.32, ears: 'big', trunk: true, tusks: true, tail: 'thin', tailLen: 0.2, walk: 4 }),
    trex,
    ejderha: (c) => quadruped(c, {
      len: 0.55, h: 0.32, w: 0.3, leg: 0.25, legThick: 0.1, head: 0.22, snout: 0.14, neck: 0.18,
      tail: 'thick', tailLen: 0.55, horns: true, wings: true, glowEyes: true, walk: 7,
    }),
  };

  function build(shape, color) {
    return (builders[shape] ?? builders.palyaco)(color);
  }

  // Standing diver facing the camera, waving in panic.
  function buildDiver() {
    const root = new THREE.Group();
    const suit = 'sarı';
    part(root, geometries.sphere, suit, [0.3, 0.42, 0.22], [0, 0.05, 0]);
    part(root, geometries.sphere, '#f0c8a0', [0.2, 0.2, 0.2], [0, 0.36, 0]);
    part(root, geometries.sphere, '#74b9ff', [0.15, 0.1, 0.06], [0, 0.37, 0.09], undefined, { metalness: 0.3, roughness: 0.1 });
    part(root, geometries.cylinder, 'gri', [0.1, 0.3, 0.1], [0, 0.1, -0.14]);
    const arms = [1, -1].map((side) => tentacle(root, [side * 0.17, 0.2, 0], [0, 0, side * 0.4], 1, 0.3, 0.07, suit));
    const legs = [1, -1].map((side) => {
      const [pivot] = tentacle(root, [side * 0.07, -0.15, 0], [0, 0, side * 0.1], 1, 0.35, 0.08, suit);
      part(pivot, geometries.box, 'siyah', [0.09, 0.03, 0.2], [0, -0.36, 0.06]);
      return pivot;
    });
    return {
      root,
      animate(t) {
        arms.forEach(([arm], i) => {
          const side = i === 0 ? 1 : -1;
          arm.rotation.z = side * (1.6 + Math.sin(t * 8 + i) * 0.6);
        });
        legs.forEach((leg, i) => {
          leg.rotation.x = Math.sin(t * 6 + i * Math.PI) * 0.4;
        });
      },
    };
  }

  // Shark cage with a diver inside, hanging on a rope `ropeLength` long above the cage's top.
  function buildCage(ropeLength) {
    const root = new THREE.Group();
    const metal = 'beyaz';
    const metalOptions = { metalness: 0.7, roughness: 0.35 };
    const bars = [];
    const bar = (scale, position) => bars.push(part(root, geometries.cylinder, metal, scale, position, undefined, metalOptions));
    const beam = (scale, position) => bars.push(part(root, geometries.box, metal, scale, position, undefined, metalOptions));

    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) {
      bar([0.03, 1, 0.03], [x, 0, 0.5]);
      bar([0.03, 1, 0.03], [x, 0, -0.5]);
    }
    for (const z of [-0.25, 0, 0.25]) {
      bar([0.03, 1, 0.03], [-0.5, 0, z]);
      bar([0.03, 1, 0.03], [0.5, 0, z]);
    }
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) beam([1.04, 0.05, 0.05], [0, y, z]);
      for (const x of [-0.5, 0.5]) beam([0.05, 0.05, 1.04], [x, y, 0]);
    }
    part(root, geometries.cylinder, '#d6c69a', [0.015, ropeLength, 0.015], [0, 0.5 + ropeLength / 2, 0]);

    const diver = buildDiver();
    diver.root.scale.setScalar(0.62);
    diver.root.position.y = -0.12;
    root.add(diver.root);

    return {
      root,
      bars,
      diver,
      animate(t) {
        if (diver.root.parent === root) diver.animate(t);
      },
    };
  }

  // Research ship floating on the water surface. Rescued divers stand on its deck.
  function buildShip() {
    const root = new THREE.Group();
    const hull = new THREE.Group();
    root.add(hull);
    part(hull, geometries.box, 'beyaz', [0.8, 0.16, 0.25], [-0.05, 0, 0]);
    part(hull, geometries.box, 'kırmızı', [0.81, 0.04, 0.26], [-0.05, -0.06, 0]);
    part(hull, geometries.cone, 'beyaz', [0.25, 0.2, 0.16], [0.44, 0, 0], [0, 0, -Math.PI / 2]);
    part(hull, geometries.box, '#dfe6e9', [0.25, 0.14, 0.18], [-0.2, 0.15, 0]);
    part(hull, geometries.box, '#74b9ff', [0.2, 0.04, 0.19], [-0.2, 0.17, 0]);
    part(hull, geometries.cylinder, 'gri', [0.02, 0.35, 0.02], [0.1, 0.25, 0]);
    // Crane arm the cage rope hangs from, above the ship's center.
    part(hull, geometries.box, 'turuncu', [0.2, 0.025, 0.025], [0.02, 0.4, 0]);

    let passengers = 0;
    return {
      root,
      addPassenger() {
        const diver = buildDiver();
        diver.root.scale.setScalar(0.12);
        diver.root.position.set(0.3 - passengers * 0.08, 0.14, 0.05);
        hull.add(diver.root);
        passengers++;
      },
      animate(t) {
        hull.rotation.z = Math.sin(t * 1.2) * 0.04;
      },
    };
  }

  return { build, buildDiver, buildCage, buildShip };
})();
