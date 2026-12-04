(() => {
  const THREE = window.THREE;
  const { regions } = window.GameRegions;
  const MAX_FEATHERS = 12;
  const SPACING = 260;
  const WATER_LEVEL = -1.7;
  const MODES = {
    'glass-harbor': 'delivery', 'sun-dunes': 'forage', 'pine-whisper': 'fireflies',
    'mirror-lake': 'fishing', 'cloud-capital': 'rings', 'lantern-market': 'delivery',
    'moon-magic': 'runes', 'golden-canyon': 'dig', 'sky-garden': 'rings',
    'crystal-caverns': 'crystals', 'sun-beach': 'surf', 'mosaic-arts': 'mosaic',
    'grand-stadium': 'sport', 'golden-hospital': 'care', 'star-observatory': 'stars',
    'old-ruins': 'runes', 'bamboo-retreat': 'garden', 'lighthouse-coast': 'signal',
    'festival-city': 'parade', 'night-bazaar': 'performance', 'meadow-farms': 'harvest',
    'music-lane': 'music', 'glacier-peak': 'rescue', 'river-delta': 'canoe',
    'crystal-greenhouse': 'garden', 'rainbow-cliffs': 'photo', 'deep-earth': 'crystals',
    'marble-museum': 'gallery', 'whisper-marsh': 'wildlife', 'brass-theatre': 'theatre'
  };
  const PALETTES = {
    harbor: ['#e5c494', '#8eaf91'], beach: ['#f0d091', '#d2bc87'], forest: ['#88ae76', '#71926d'],
    lake: ['#86bbad', '#719d81'], city: ['#a8c9d2', '#8ab3ae'], market: ['#dcb276', '#9c9b68'],
    magic: ['#ad9bc5', '#778e80'], canyon: ['#d8a567', '#bd805e'], sky: ['#bddeeb', '#8eafae'],
    cave: ['#888bb4', '#676e89'], arts: ['#dca5ac', '#8bb09c'], stadium: ['#9ec582', '#7da879'],
    hospital: ['#afd0bc', '#90b59a'], observatory: ['#7e94be', '#798da0'], ruins: ['#c5ad7f', '#919875'],
    bamboo: ['#9ab883', '#759d74'], lighthouse: ['#d7ad89', '#a8a17c'], festival: ['#e0a38c', '#9eb38d'],
    night: ['#887fb1', '#788a94'], farm: ['#d1bd78', '#93a56d'], music: ['#c597ad', '#7d9d89'],
    glacier: ['#d9e7e5', '#92bac4'], delta: ['#86bdb0', '#779c84'], garden: ['#9dc694', '#7ca482'],
    cliffs: ['#d4a080', '#b57c69'], museum: ['#d9c8a9', '#a5b3a0'], marsh: ['#8aaa8e', '#718f7e'],
    theatre: ['#d3a078', '#927f76']
  };
  const TREES = {
    harbor: 17, beach: 9, forest: 90, lake: 31, city: 10, market: 8, magic: 34,
    canyon: 8, sky: 15, cave: 6, arts: 12, stadium: 13, hospital: 19, observatory: 8,
    ruins: 38, bamboo: 70, lighthouse: 20, festival: 22, night: 18, farm: 55, music: 13,
    glacier: 8, delta: 32, garden: 24, cliffs: 12, museum: 14, marsh: 41, theatre: 12
  };
  const TREES_WITH_TOWERS = new Set(['city', 'market', 'arts', 'stadium', 'hospital', 'festival', 'night', 'music', 'museum', 'theatre']);
  const INTERIOR_COLORS = {
    post: '#b98765', treehouse: '#729274', boathouse: '#72a9ae', tower: '#739eae',
    shop: '#d49b5b', library: '#927caf', mine: '#916b4e', balloon: '#78aab4',
    cavern: '#746c9e', 'surf-shop': '#d58a70', gallery: '#a88582', stadium: '#689864',
    hospital: '#91bca5', observatory: '#66769f', temple: '#a08c64', onsen: '#a97770',
    lighthouse: '#d0a47b', theatre: '#b97e63', 'night-shop': '#8679ad', barn: '#bd9a65',
    'music-hall': '#997397', lodge: '#8ca7b7', 'canoe-house': '#70a49e',
    greenhouse: '#82ae80', studio: '#b17e7c', museum: '#a79880',
    'deep-cave': '#666f9b', 'field-station': '#769781', opera: '#bd8b69'
  };

  let colliders = [];
  function addCircle(x, z, r, top, extra = {}) {
    const c = { type: 'circle', x, z, r, top, ...extra };
    colliders.push(c);
    return c;
  }
  function addRect(minX, maxX, minZ, maxZ, top, extra = {}) {
    const c = { type: 'box', minX, maxX, minZ, maxZ, top, ...extra };
    colliders.push(c);
    return c;
  }
  // 위치(pos)가 장애물 안으로 들어가면 바깥으로 밀어내고, 닿았는지 반환
  function collide(pos, y, radius = .45) {
    let hit = false;
    for (const c of colliders) {
      if (c.disabled || y >= c.top - .15) continue;
      if (c.type === 'box') {
        if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) continue;
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = radius - d;
          pos.x += dx / d * push;
          pos.z += dz / d * push;
        } else {
          const l = pos.x - c.minX, r = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z;
          const m = Math.min(l, r, t, b);
          if (m === l) pos.x = c.minX - radius;
          else if (m === r) pos.x = c.maxX + radius;
          else if (m === t) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
        hit = true;
      } else {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const min = c.r + radius;
        if (dx > min || dx < -min || dz > min || dz < -min) continue;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || .001;
        const push = min - d;
        pos.x += (d2 > 1e-6 ? dx / d : 1) * push;
        pos.z += (d2 > 1e-6 ? dz / d : 0) * push;
        hit = true;
      }
    }
    return hit;
  }

  function seeded(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function smoothstep(a, b, value) {
    const t = THREE.MathUtils.clamp((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function nearestRegion(x, z) {
    let nearest = null;
    let best = Infinity;
    for (const region of regions) {
      const dx = x - region.centerX;
      const dz = z - region.centerZ;
      const distance = dx * dx + dz * dz;
      if (distance < best) {
        nearest = region;
        best = distance;
      }
    }
    return { region: nearest, distance: Math.sqrt(best) };
  }

  function heightAt(x, z) {
    const { region, distance } = nearestRegion(x, z);
    if (!region || distance >= region.size) return WATER_LEVEL;
    const nx = (x - region.centerX) / region.size;
    const nz = (z - region.centerZ) / region.size;
    const radius = Math.hypot(nx, nz);
    const coast = 1 - smoothstep(.77, 1, radius);
    const rough = Math.sin(x * .079 + z * .031) * .85 + Math.cos(z * .061 - x * .044) * .63;
    const ridge = Math.max(0, 1 - Math.abs(nx + .24) * 1.6) * Math.max(0, -nz) * 8;
    let base = 2.4;
    if (['forest', 'ruins', 'bamboo', 'farm', 'marsh'].includes(region.biome)) base = 5.3;
    if (['canyon', 'cliffs', 'glacier', 'observatory', 'sky'].includes(region.biome)) base = 13;
    if (region.biome === 'glacier') base = 19;
    if (region.biome === 'city' || region.biome === 'market' || region.biome === 'hospital' || region.biome === 'stadium' || region.biome === 'arts' || region.biome === 'music' || region.biome === 'theatre') base = 2.7;
    if (region.biome === 'cave') base = 3.8;
    if (region.biome === 'lake' || region.biome === 'delta') base = 3.2;
    if (region.biome === 'sky') base = 17;
    if (region.biome === 'magic') base = 6.4;
    let shape = rough + ridge + Math.sin(nx * 11) * Math.cos(nz * 9) * 1.6;
    if (region.biome === 'city' || region.biome === 'market' || region.biome === 'hospital' || region.biome === 'stadium' || region.biome === 'arts' || region.biome === 'music' || region.biome === 'theatre') shape *= .28;
    if (region.biome === 'beach') shape = rough * .45 + Math.sin(nx * 8 + nz * 5) * 1.1;
    if (region.biome === 'glacier' || region.biome === 'cliffs' || region.biome === 'canyon') shape += Math.max(0, Math.sin(nx * 8 + nz * 4)) * 9;
    const interiorHeight = base + shape;
    return WATER_LEVEL + (interiorHeight - WATER_LEVEL) * coast;
  }

  function regionPoint(region, x, z, lift = 0) {
    return new THREE.Vector3(region.centerX + x, heightAt(region.centerX + x, region.centerZ + z) + lift, region.centerZ + z);
  }

  function mesh(scene, geometry, material, position, rotationY = 0) {
    const object = new THREE.Mesh(geometry, material);
    object.position.copy(position);
    object.rotation.y = rotationY;
    object.castShadow = true;
    object.receiveShadow = true;
    scene.add(object);
    return object;
  }

  function addBox(scene, x, y, z, sx, sy, sz, color, options = {}) {
    const material = options.material || new THREE.MeshStandardMaterial({
      color, roughness: options.roughness ?? .86, metalness: options.metalness ?? 0,
      flatShading: options.flatShading ?? true, transparent: options.transparent ?? false, opacity: options.opacity ?? 1
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
    box.position.set(x, y + sy / 2, z);
    box.castShadow = true;
    box.receiveShadow = true;
    scene.add(box);
    return box;
  }

  function makeBuilding(scene, region, x, z, width, depth, floors, color, rng, style = 'building') {
    const ground = heightAt(x, z);
    const height = floors * 3.3;
    const group = new THREE.Group();
    group.position.set(x, ground, z);
    const wallMaterial = new THREE.MeshStandardMaterial({ color, roughness: .8, flatShading: true });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMaterial);
    wall.position.y = height / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    const trimColor = new THREE.MeshStandardMaterial({ color: style === 'hospital' ? '#f5f0dc' : '#654f49', roughness: .8 });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(width + .7, .28, depth + .7), trimColor);
    trim.position.y = height;
    trim.castShadow = true;
    group.add(trim);

    const windowGeometry = new THREE.BoxGeometry(Math.max(.48, width / 10), 1.06, .12);
    const windowMaterial = new THREE.MeshStandardMaterial({ color: '#b9e8e8', emissive: '#759eaa', emissiveIntensity: .12, roughness: .27, metalness: .14 });
    const across = Math.max(2, Math.floor(width / 3.2));
    const windows = new THREE.InstancedMesh(windowGeometry, windowMaterial, across * floors);
    const transform = new THREE.Object3D();
    let windowIndex = 0;
    for (let floor = 0; floor < floors; floor++) {
      for (let row = 0; row < across; row++) {
        const px = -width / 2 + (row + .5) * width / across;
        transform.position.set(px, 2 + floor * 3.3, depth / 2 + .08);
        transform.rotation.set(0, 0, 0);
        transform.scale.set(1, .9 + rng() * .2, 1);
        transform.updateMatrix();
        windows.setMatrixAt(windowIndex++, transform.matrix);
      }
    }
    group.add(windows);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, .2), new THREE.MeshStandardMaterial({ color: '#5d4c43', roughness: .9 }));
    door.position.set(0, 1.4, depth / 2 + .12);
    group.add(door);
    if (style === 'hospital') {
      addBox(group, -width * .24, height + 1.1, depth / 2 + .35, 1.1, 2.8, .2, '#fff7e8');
      addBox(group, -width * .24, height + 1.75, depth / 2 + .48, 3.1, .72, .24, '#bd665a');
      addBox(group, -width * .24, height + 1.75, depth / 2 + .5, .76, 3.2, .28, '#bd665a');
    }
    if (style === 'gallery' || style === 'museum') {
      const roof = mesh(group, new THREE.ConeGeometry(width * .65, 3, 5), new THREE.MeshStandardMaterial({ color: '#d9bb8f', flatShading: true }), new THREE.Vector3(0, height + 1, 0));
      roof.rotation.z = Math.PI;
    }
    if (style === 'magic') {
      const roof = mesh(group, new THREE.ConeGeometry(width * .65, 5, 7), new THREE.MeshStandardMaterial({ color: '#785e9a', flatShading: true }), new THREE.Vector3(0, height + 2.2, 0));
      roof.rotation.z = Math.PI;
    }
    scene.add(group);
    const collider = addRect(x - width / 2 - .15, x + width / 2 + .15, z - depth / 2 - .15, z + depth / 2 + .15, ground + height + .5);
    group.userData = { kind: 'building', regionId: region.id, interior: region.interior, label: region.landmark, floors, width, depth, collider };
    return group;
  }

  function makeNpc(scene, region, x, z, rng, crowd = false) {
    const group = new THREE.Group();
    const hue = crowd ? ['#d39b72', '#7c9fa0', '#bd8a9a', '#8d9f71'][Math.floor(rng() * 4)] : region.color;
    const fur = new THREE.MeshStandardMaterial({ color: hue, roughness: .88, flatShading: true });
    const cream = new THREE.MeshStandardMaterial({ color: '#f0d8bd', roughness: .9, flatShading: true });
    const body = mesh(group, new THREE.CapsuleGeometry(crowd ? .34 : .42, crowd ? .48 : .56, 4, 7), fur, new THREE.Vector3(0, .72, 0));
    body.position.y = .72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(crowd ? .31 : .38, 12, 9), cream);
    head.position.set(0, 1.38, .2);
    group.add(head);
    const ears = new THREE.Mesh(new THREE.ConeGeometry(.15, .46, 6), fur);
    const leftEar = ears.clone();
    leftEar.position.set(-.22, 1.73, .15);
    ears.position.set(.22, 1.73, .15);
    group.add(leftEar, ears);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#2c332e' });
    const eyeA = new THREE.Mesh(new THREE.SphereGeometry(.038, 7, 5), eyeMaterial);
    eyeA.position.set(-.12, 1.43, .535);
    const eyeB = eyeA.clone();
    eyeB.position.x = .12;
    group.add(eyeA, eyeB);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.06, 7, 5), new THREE.MeshStandardMaterial({ color: '#875d50', flatShading: true }));
    nose.position.set(0, 1.31, .56);
    group.add(nose);
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(.52, .12, .46), new THREE.MeshStandardMaterial({ color: crowd ? '#e5c67f' : '#ffd47c', roughness: .8, flatShading: true }));
    scarf.position.set(0, 1.02, .02);
    group.add(scarf);
    group.position.copy(regionPoint(region, x, z));
    group.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
    group.userData = {
      kind: crowd ? 'crowd' : 'npc', regionId: region.id, name: crowd ? '' : region.npc,
      animal: crowd ? '🐾' : region.animal, region, wanderSeed: rng() * 10
    };
    scene.add(group);
    addCircle(group.position.x, group.position.z, .55, group.position.y + 1.9);
    return group;
  }

  function makeCollectible(scene, region, x, z, index) {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: index % 2 ? '#f4df9a' : region.color, emissive: region.color,
      emissiveIntensity: .24, roughness: .34, metalness: .12, flatShading: true
    });
    const shape = index % 3 === 0
      ? new THREE.IcosahedronGeometry(.52, 1)
      : index % 3 === 1 ? new THREE.OctahedronGeometry(.55, 0) : new THREE.TorusKnotGeometry(.34, .12, 32, 5, 2, 3);
    const item = new THREE.Mesh(shape, material);
    item.scale.y = index % 3 === 2 ? .72 : 1;
    item.castShadow = true;
    group.add(item);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(.78, .025, 5, 18),
      new THREE.MeshBasicMaterial({ color: '#fff2bd', transparent: true, opacity: .7 })
    );
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
    group.position.copy(regionPoint(region, x, z, .95));
    group.userData = { kind: 'collectible', regionId: region.id, itemName: region.collect, index, collected: false };
    scene.add(group);
    return group;
  }

  function makeDock(scene, region) {
    const x = region.centerX + 82;
    const z = region.centerZ + 10;
    const y = heightAt(x, z);
    const wood = new THREE.MeshStandardMaterial({ color: '#88654e', roughness: .9, flatShading: true });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(19, .45, 7), wood);
    deck.position.set(x, y + .5, z);
    deck.receiveShadow = true;
    scene.add(deck);
    for (let i = 0; i < 6; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .24, 2.4, 6), wood);
      post.position.set(x - 8 + i * 3.2, y + .1, z);
      post.castShadow = true;
      scene.add(post);
    }
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4, 3.5, .28), new THREE.MeshStandardMaterial({ color: '#d8ad69', flatShading: true }));
    sign.position.set(x, y + 3, z - 2);
    scene.add(sign);
    const beacon = new THREE.PointLight('#ffe09a', 1.6, 12, 2);
    beacon.position.set(x, y + 5.5, z);
    scene.add(beacon);
    const dock = new THREE.Group();
    dock.position.set(x, y, z);
    dock.userData = { kind: 'dock', regionId: region.id, region };
    scene.add(dock);
    return dock;
  }

  function makeActivity(scene, region) {
    const x = region.centerX - 28;
    const z = region.centerZ - 15;
    const y = heightAt(x, z);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.35, 1.1, 7), new THREE.MeshStandardMaterial({ color: '#766b59', roughness: .82, flatShading: true }));
    pedestal.position.set(x, y + .5, z);
    pedestal.castShadow = true;
    scene.add(pedestal);
    addCircle(x, z, 1.5, y + 1.2);
    const glyph = new THREE.Mesh(new THREE.OctahedronGeometry(.9, 1), new THREE.MeshStandardMaterial({ color: region.color, emissive: region.color, emissiveIntensity: .7, roughness: .32, flatShading: true }));
    glyph.position.set(x, y + 2.1, z);
    scene.add(glyph);
    const light = new THREE.PointLight(region.color, 2.2, 15, 2);
    light.position.set(x, y + 3, z);
    scene.add(light);
    const activity = new THREE.Group();
    activity.position.set(x, y, z);
    activity.userData = { kind: 'activity', regionId: region.id, region };
    scene.add(activity);
    return activity;
  }

  function makeLandmark(scene, region, rng) {
    const x = region.centerX;
    const z = region.centerZ;
    const y = heightAt(x, z);
    const color = region.color;
    const rockMat = new THREE.MeshStandardMaterial({ color: '#918c7e', flatShading: true, roughness: .94 });
    if (region.biome === 'forest' || region.biome === 'bamboo') {
      for (let i = 0; i < 5; i++) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1 - i * .12, 1.6 - i * .16, 5, 7), new THREE.MeshStandardMaterial({ color: '#795b43', flatShading: true }));
        trunk.position.set(x - 2 + i, y + 5, z - 4);
        trunk.castShadow = true;
        scene.add(trunk);
        addCircle(x - 2 + i, z - 4, 1.5 - i * .15, y + 9);
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5 - i * .3, 1), new THREE.MeshStandardMaterial({ color: i % 2 ? '#83a873' : '#739568', flatShading: true }));
        crown.position.set(x - 2 + i, y + 10, z - 4);
        crown.scale.y = 1.3;
        crown.castShadow = true;
        scene.add(crown);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(34, .55, 2.8), new THREE.MeshStandardMaterial({ color: '#a48058', flatShading: true }));
      bridge.position.set(x + 1, y + 11, z - 2);
      scene.add(bridge);
    } else if (['city', 'market', 'arts', 'music', 'night', 'festival', 'hospital', 'theatre', 'museum'].includes(region.biome)) {
      for (let i = 0; i < (region.biome === 'city' ? 13 : 7); i++) {
        const angle = i * Math.PI * 2 / (region.biome === 'city' ? 13 : 7);
        const radius = 23 + rng() * 16;
        const bx = x + Math.cos(angle) * radius;
        const bz = z + Math.sin(angle) * radius;
        const floors = 2 + Math.floor(rng() * (region.biome === 'city' ? 9 : 3));
        makeBuilding(scene, region, bx, bz, 8 + rng() * 6, 7 + rng() * 5, floors, ['#d89d77', '#8ea8aa', '#d8bd8c', '#bd8da0', '#87a98a'][Math.floor(rng() * 5)], rng, region.biome);
      }
      if (region.biome === 'market' || region.biome === 'festival' || region.biome === 'night') {
        for (let i = 0; i < 7; i++) {
          const sx = x - 24 + i * 8;
          const sz = z + 25;
          addBox(scene, sx, heightAt(sx, sz), sz, 5, 2.5, 4, ['#d86954', '#efc34f', '#658e88', '#8d75a9'][i % 4]);
          const awning = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.2, 4), new THREE.MeshStandardMaterial({ color: ['#e96e55', '#f4cb60', '#69a69a'][i % 3], flatShading: true }));
          awning.position.set(sx, heightAt(sx, sz) + 3.5, sz);
          awning.rotation.y = Math.PI / 4;
          scene.add(awning);
          addRect(sx - 2.5, sx + 2.5, sz - 2, sz + 2, heightAt(sx, sz) + 2.5);
        }
      }
    } else if (region.biome === 'stadium') {
      const field = new THREE.Mesh(new THREE.CylinderGeometry(34, 39, 2.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#648e63', side: THREE.DoubleSide, flatShading: true }));
      field.position.set(x, y + 1.4, z);
      scene.add(field);
      const fieldFloor = new THREE.Mesh(new THREE.CircleGeometry(30, 32), new THREE.MeshStandardMaterial({ color: '#82b773', flatShading: true }));
      fieldFloor.rotation.x = -Math.PI / 2;
      fieldFloor.position.set(x, y + 2.6, z);
      scene.add(fieldFloor);
      for (let row = 0; row < 3; row++) {
        const stand = new THREE.Mesh(new THREE.TorusGeometry(39 + row * 2.8, 1.65, 5, 24), new THREE.MeshStandardMaterial({ color: row % 2 ? '#cd8e74' : '#d4b784', flatShading: true }));
        stand.rotation.x = Math.PI / 2;
        stand.position.set(x, y + 3.5 + row * 2.1, z);
        scene.add(stand);
      }
    } else if (region.biome === 'canyon' || region.biome === 'cliffs') {
      const left = mesh(scene, new THREE.DodecahedronGeometry(15, 1), rockMat, new THREE.Vector3(x - 24, y + 6, z - 5));
      left.scale.set(.65, 1.1, .9);
      addCircle(x - 24, z - 5, 10, y + 20);
      const right = mesh(scene, new THREE.DodecahedronGeometry(17, 1), new THREE.MeshStandardMaterial({ color: '#ae7c64', flatShading: true }), new THREE.Vector3(x + 24, y + 7, z - 4));
      right.scale.set(.7, 1.2, 1);
      addCircle(x + 24, z - 4, 11, y + 22);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(52, 1, 4), new THREE.MeshStandardMaterial({ color: '#8b735d', flatShading: true }));
      bridge.position.set(x, y + 17, z - 3);
      scene.add(bridge);
    } else if (region.biome === 'lake' || region.biome === 'delta') {
      for (let i = 0; i < 15; i++) {
        const angle = i / 15 * Math.PI * 2;
        const px = x + Math.cos(angle) * (18 + rng() * 25);
        const pz = z + Math.sin(angle) * (18 + rng() * 25);
        const lily = new THREE.Mesh(new THREE.CircleGeometry(1.5 + rng(), 8), new THREE.MeshStandardMaterial({ color: '#6f9d79', side: THREE.DoubleSide, flatShading: true }));
        lily.rotation.x = -Math.PI / 2;
        lily.position.set(px, Math.max(WATER_LEVEL + .1, heightAt(px, pz) + .08), pz);
        scene.add(lily);
      }
    } else if (region.biome === 'glacier') {
      for (let i = 0; i < 18; i++) {
        const angle = i * 2.4;
        const radius = 24 + rng() * 46;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(5 + rng() * 5, 12 + rng() * 22, 6, 1), new THREE.MeshStandardMaterial({ color: ['#d7e5e2', '#b3d2db', '#f2eee0'][i % 3], roughness: .76, flatShading: true }));
        peak.position.set(x + Math.cos(angle) * radius, y + 6 + peak.geometry.parameters.height / 2, z + Math.sin(angle) * radius);
        peak.castShadow = true;
        scene.add(peak);
        const peakRadius = peak.geometry.parameters.radius;
        if (Math.hypot(peak.position.x - (x + 17), peak.position.z - (z - 19)) < peakRadius + 9) peak.visible = false;
        else addCircle(peak.position.x, peak.position.z, peakRadius * .72, y + 45);
      }
    } else if (region.biome === 'sky') {
      for (let i = 0; i < 8; i++) {
        const cloudIsland = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + rng() * 8, 1), new THREE.MeshStandardMaterial({ color: '#c4e3e7', roughness: .8, flatShading: true }));
        cloudIsland.position.set(x - 45 + rng() * 90, y + 20 + rng() * 36, z - 45 + rng() * 90);
        cloudIsland.scale.y = .48;
        cloudIsland.castShadow = true;
        scene.add(cloudIsland);
      }
    } else if (region.biome === 'lighthouse') {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 6, 28, 12), new THREE.MeshStandardMaterial({ color: '#f0e2c4', roughness: .75, flatShading: true }));
      tower.position.set(x, y + 14, z);
      tower.castShadow = true;
      scene.add(tower);
      addCircle(x, z, 6, y + 30);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5, 5, 12), new THREE.MeshStandardMaterial({ color: '#c8594d', flatShading: true }));
      roof.position.set(x, y + 30, z);
      scene.add(roof);
      const glow = new THREE.PointLight('#fff0ab', 5, 100, 1.4);
      glow.position.set(x, y + 29, z);
      scene.add(glow);
    } else if (region.biome === 'farm') {
      for (let i = 0; i < 3; i++) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .55, 18, 7), new THREE.MeshStandardMaterial({ color: '#88664b', flatShading: true }));
        pole.position.set(x - 30 + i * 30, y + 9, z - 20);
        scene.add(pole);
        const blades = new THREE.Mesh(new THREE.BoxGeometry(1, 25, 1), new THREE.MeshStandardMaterial({ color: '#f2e7cb', flatShading: true }));
        blades.position.set(x - 30 + i * 30, y + 17, z - 20);
        scene.add(blades);
        addCircle(x - 30 + i * 30, z - 20, .9, y + 18);
      }
    } else {
      const landmark = new THREE.Mesh(new THREE.DodecahedronGeometry(11, 1), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .08, roughness: .82, flatShading: true }));
      landmark.position.set(x, y + 8, z);
      landmark.castShadow = true;
      scene.add(landmark);
      addCircle(x, z, 9.5, y + 19);
      for (let i = 0; i < 5; i++) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.2, 5 + rng() * 5, 6), new THREE.MeshStandardMaterial({ color: '#c4b59a', flatShading: true }));
        const a = i * Math.PI * 2 / 5;
        pillar.position.set(x + Math.cos(a) * 20, y + 3, z + Math.sin(a) * 20);
        pillar.castShadow = true;
        scene.add(pillar);
        addCircle(pillar.position.x, pillar.position.z, 1.3, y + 9);
      }
    }
  }

  function makeLookout(scene, region) {
    const p = regionPoint(region, 14, 40);
    const group = new THREE.Group();
    group.position.copy(p);
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6a4f', roughness: .9, flatShading: true });
    const brass = new THREE.MeshStandardMaterial({ color: '#d2a95c', roughness: .35, metalness: .5, flatShading: true });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, .5, 10), wood);
    base.position.y = .25;
    group.add(base);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 2.6, 5), wood);
      leg.position.set(Math.cos(a) * .6, 1.6, Math.sin(a) * .6);
      leg.rotation.set(Math.sin(a) * .22, 0, -Math.cos(a) * .22);
      group.add(leg);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, 1.9, 8), brass);
    tube.position.set(0, 3.1, -.25);
    tube.rotation.x = Math.PI / 2 - .35;
    group.add(tube);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.16, 4.2, .16), wood);
    post.position.set(1.6, 2.1, 1.2);
    group.add(post);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .06), new THREE.MeshStandardMaterial({ color: '#e0745a', flatShading: true }));
    flag.position.set(2.2, 3.8, 1.2);
    group.add(flag);
    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.userData = { kind: 'lookout', regionId: region.id };
    scene.add(group);
    addCircle(p.x, p.z, 1.2, p.y + 3);
    return group;
  }

  function makeInterior(scene, region) {
    const centerX = region.centerX - 18;
    const centerZ = region.centerZ;
    const baseY = heightAt(centerX, centerZ) + .05;
    const group = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: INTERIOR_COLORS[region.interior] || '#c7a77e', roughness: .87, flatShading: true });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#b8956a', roughness: .95, flatShading: true });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(25, 4, 18), floorMat);
    floor.position.set(centerX, baseY - 1.65, centerZ);
    group.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(25, 8, .8), wallMat);
    back.position.set(centerX, baseY + 4, centerZ - 9);
    group.add(back);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(.8, 8, 18), wallMat);
      wall.position.set(centerX + side * 12.5, baseY + 4, centerZ);
      group.add(wall);
    }
    const counter = new THREE.Mesh(new THREE.BoxGeometry(9, 2.2, 1.6), new THREE.MeshStandardMaterial({ color: '#7b5642', flatShading: true }));
    counter.position.set(centerX, baseY + 1.3, centerZ - 5);
    group.add(counter);
    for (let i = 0; i < 5; i++) {
      const object = new THREE.Mesh(
        region.interior === 'gallery' || region.interior === 'museum' ? new THREE.BoxGeometry(2.2, 2.8, .16) : new THREE.IcosahedronGeometry(.8 + (i % 2) * .45, 1),
        new THREE.MeshStandardMaterial({ color: ['#e5b966', '#79b5aa', '#d98974', '#9596c7', '#9fbf81'][i], emissive: region.interior === 'cavern' ? '#394a88' : '#000000', emissiveIntensity: .22, flatShading: true })
      );
      object.position.set(centerX - 8 + i * 4, baseY + 2.2 + (i % 2) * 1.2, centerZ - 7);
      group.add(object);
    }
    const lamps = new THREE.PointLight(region.color, 2.2, 30, 2);
    lamps.position.set(centerX, baseY + 6, centerZ);
    group.add(lamps);
    group.visible = false;
    scene.add(group);

    const exit = new THREE.Group();
    exit.position.set(centerX, baseY, centerZ + 6.5);
    exit.visible = false;
    exit.userData = { kind: 'exit', regionId: region.id };
    scene.add(exit);
    return { group, exit, centerX, centerZ, baseY };
  }

  function createWorld(scene) {
    colliders.length = 0;
    scene.background = new THREE.Color('#a9c5d2');
    scene.fog = new THREE.Fog('#b9cbc2', 185, 660);
    const waterGeometry = new THREE.PlaneGeometry(2600, 2600, 72, 72);
    const waterMaterial = new THREE.MeshStandardMaterial({ color: '#428fa5', roughness: .3, metalness: .11, transparent: true, opacity: .96 });
    const water = new THREE.Mesh(waterGeometry, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER_LEVEL;
    water.userData.waveBase = waterGeometry.attributes.position.array.slice();
    water.receiveShadow = true;
    scene.add(water);

    const treeInstances = [];
    const leafInstances = [];
    const rockInstances = [];
    const flowerInstances = [];
    const props = [];
    const npcs = [];
    const terrains = [];
    const buildings = [];
    const interiors = new Map();
    const rng = seeded(847621);
    const regionCenterLights = [];

    for (let regionIndex = 0; regionIndex < regions.length; regionIndex++) {
      const region = regions[regionIndex];
      region.activityType = MODES[region.id] || 'explore';
      region.landmarkPosition = regionPoint(region, 0, 0);
      const resolution = 38;
      const span = 2.18;
      const positions = [];
      const colors = [];
      const indices = [];
      const base = PALETTES[region.biome] || PALETTES.forest;
      const palette = base.map(value => new THREE.Color(value));
      const color = new THREE.Color();
      for (let iz = 0; iz <= resolution; iz++) {
        const z = region.centerZ - region.size * span / 2 + iz * region.size * span / resolution;
        for (let ix = 0; ix <= resolution; ix++) {
          const x = region.centerX - region.size * span / 2 + ix * region.size * span / resolution;
          const y = heightAt(x, z);
          positions.push(x, y, z);
          const dist = Math.hypot(x - region.centerX, z - region.centerZ);
          const paletteIndex = dist > region.size * .72 ? 0 : y > 14 ? 1 : 0;
          color.copy(palette[paletteIndex]);
          color.multiplyScalar(.94 + (Math.sin(ix * 11.3 + iz * 4.7) + 1) * .03);
          colors.push(color.r, color.g, color.b);
          if (ix < resolution && iz < resolution) {
            const a = iz * (resolution + 1) + ix;
            const b = a + 1;
            const c = a + resolution + 1;
            const d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, flatShading: true }));
      terrain.receiveShadow = true;
      terrain.userData.regionId = region.id;
      scene.add(terrain);
      terrains.push(terrain);

      const localRng = seeded(166 + regionIndex * 7159);
      const treeCount = TREES[region.biome] || 22;
      const canopyColors = {
        forest: ['#457d58', '#618f5e', '#83a766', '#9aaf72'],
        beach: ['#658c5b', '#93a26c'], city: ['#568a6c', '#85a780'],
        magic: ['#82749b', '#9a85ae', '#789d8a'], glacier: ['#b2d3d5', '#dce6db'],
        canyon: ['#758e60', '#ab9765'], farm: ['#99ad5e', '#c4b66b'],
        night: ['#4d677e', '#867ba5'], garden: ['#5a9a70', '#96bb76']
      }[region.biome] || ['#638e68', '#8eaa6c', '#b3aa72'];
      for (let i = 0; i < treeCount; i++) {
        const angle = localRng() * Math.PI * 2;
        const radius = 24 + Math.sqrt(localRng()) * 67;
        const x = region.centerX + Math.cos(angle) * radius;
        const z = region.centerZ + Math.sin(angle) * radius;
        if (TREES_WITH_TOWERS.has(region.biome) && Math.hypot(x - region.centerX, z - region.centerZ) < 54) continue;
        const y = heightAt(x, z);
        if (y <= WATER_LEVEL + 2) continue;
        const scale = .68 + localRng() * 1.12;
        treeInstances.push({ x, y, z, scale, color: new THREE.Color('#805a43').multiplyScalar(.86 + localRng() * .24) });
        addCircle(x, z, .38 * scale + .12, y + 2.8 * scale);
        leafInstances.push({
          x, y: y + 2.25 * scale, z, scale: scale * (.76 + localRng() * .34),
          color: new THREE.Color(canopyColors[Math.floor(localRng() * canopyColors.length)])
        });
      }
      for (let i = 0; i < 25; i++) {
        const angle = localRng() * Math.PI * 2;
        const radius = 15 + localRng() * 90;
        const x = region.centerX + Math.cos(angle) * radius;
        const z = region.centerZ + Math.sin(angle) * radius;
        if (heightAt(x, z) > WATER_LEVEL + .3) {
          const scale = .45 + localRng() * 1.8;
          rockInstances.push({ x, y: heightAt(x, z) + scale * .35, z, scale, color: new THREE.Color(regionIndex % 4 === 0 ? '#aaa597' : '#837e74') });
          addCircle(x, z, scale * .85, heightAt(x, z) + scale * 1.2);
        }
      }
      for (let i = 0; i < 125; i++) {
        const angle = localRng() * Math.PI * 2;
        const radius = 12 + localRng() * 90;
        const x = region.centerX + Math.cos(angle) * radius;
        const z = region.centerZ + Math.sin(angle) * radius;
        if (heightAt(x, z) > WATER_LEVEL + 1 && !TREES_WITH_TOWERS.has(region.biome)) {
          flowerInstances.push({ x, y: heightAt(x, z) + .32, z, scale: .5 + localRng() * 1.2, color: new THREE.Color(['#f3d16b', '#e88f9b', '#d7e6a1', '#c9b7e0'][Math.floor(localRng() * 4)]) });
        }
      }

      makeLandmark(scene, region, localRng);
      if (region.interior) {
        const building = makeBuilding(
          scene, region, region.centerX - 18, region.centerZ, 26, 19,
          ['tower', 'hospital', 'observatory'].includes(region.interior) ? 5 : 2,
          INTERIOR_COLORS[region.interior] || region.color, localRng,
          region.biome
        );
        buildings.push(building);
        region.building = building;
        interiors.set(region.id, makeInterior(scene, region));
      }

      const mainNpc = makeNpc(scene, region, 19, 21, localRng);
      mainNpc.userData.questId = region.id;
      mainNpc.userData.character = region.character;
      mainNpc.userData.greeting = `${region.character} ${region.detail}`;
      npcs.push(mainNpc);
      for (let i = 0; i < 6; i++) {
        const crowdRegion = ['harbor', 'city', 'market', 'arts', 'stadium', 'hospital', 'festival', 'music', 'night', 'theatre'].includes(region.biome);
        if (!crowdRegion || localRng() > .78) continue;
        const angle = localRng() * Math.PI * 2;
        const radius = 10 + localRng() * 43;
        npcs.push(makeNpc(scene, region, Math.cos(angle) * radius, Math.sin(angle) * radius, localRng, true));
      }

      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI * 2 / 6 + regionIndex * .17;
        const radius = 44 + (i % 2) * 15;
        const item = makeCollectible(scene, region, Math.cos(angle) * radius, Math.sin(angle) * radius, i);
        props.push(item);
      }
      props.push(makeActivity(scene, region));
      props.push(makeDock(scene, region));
      const centerLight = new THREE.PointLight(region.color, 1.3, 42, 2);
      centerLight.position.set(region.centerX - 28, heightAt(region.centerX - 28, region.centerZ - 15) + 4, region.centerZ - 15);
      scene.add(centerLight);
      regionCenterLights.push(centerLight);
    }

    function createInstanced(instances, geometry, material) {
      const collection = new THREE.InstancedMesh(geometry, material, instances.length);
      const transform = new THREE.Object3D();
      for (let i = 0; i < instances.length; i++) {
        const instance = instances[i];
        transform.position.set(instance.x, instance.y, instance.z);
        transform.rotation.set(0, (i * 2.39) % (Math.PI * 2), 0);
        transform.scale.set(instance.scale, instance.scale, instance.scale);
        transform.updateMatrix();
        collection.setMatrixAt(i, transform.matrix);
        collection.setColorAt(i, instance.color);
      }
      collection.instanceMatrix.needsUpdate = true;
      if (collection.instanceColor) collection.instanceColor.needsUpdate = true;
      collection.castShadow = true;
      collection.receiveShadow = true;
      scene.add(collection);
      return collection;
    }

    createInstanced(treeInstances, new THREE.CylinderGeometry(.14, .3, 2.8, 7), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .96, flatShading: true }));
    createInstanced(leafInstances, new THREE.IcosahedronGeometry(1.8, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .94, flatShading: true }));
    createInstanced(rockInstances, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }));
    createInstanced(flowerInstances, new THREE.ConeGeometry(.14, .6, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .8, flatShading: true }));

    const lookout = makeLookout(scene, regions.find(item => item.id === 'glass-harbor'));
    props.push(lookout);
    const docks = props.filter(object => object.userData.kind === 'dock');
    const checkpointRings = [];
    for (const region of regions.filter(item => item.activityType === 'rings' || item.activityType === 'canoe')) {
      for (let i = 0; i < 3; i++) {
        const angle = -.8 + i * .82;
        const x = Math.cos(angle) * (37 + i * 9);
        const z = Math.sin(angle) * (37 + i * 9);
        const point = regionPoint(region, x, z, 2.4 + i * .5);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.7, .17, 7, 20),
          new THREE.MeshStandardMaterial({ color: '#ffe693', emissive: '#edbe56', emissiveIntensity: .64, roughness: .28, flatShading: true })
        );
        ring.position.copy(point);
        ring.rotation.x = Math.PI / 2;
        ring.userData = { kind: 'checkpoint', regionId: region.id, index: i };
        scene.add(ring);
        props.push(ring);
        checkpointRings.push(ring);
      }
    }

    const cloudGeometry = new THREE.IcosahedronGeometry(6.5, 1);
    const cloudMaterial = new THREE.MeshStandardMaterial({ color: '#fff4df', transparent: true, opacity: .75, roughness: 1, flatShading: true, depthWrite: false });
    const clouds = [];
    for (let i = 0; i < 55; i++) {
      const cloud = new THREE.Group();
      const count = 3 + Math.floor(rng() * 4);
      for (let j = 0; j < count; j++) {
        const puff = new THREE.Mesh(cloudGeometry, cloudMaterial);
        puff.position.set(j * 7 - count * 3, rng() * 2, rng() * 3);
        puff.scale.set(.8 + rng() * .5, .32 + rng() * .2, .65 + rng() * .4);
        cloud.add(puff);
      }
      cloud.position.set((rng() - .5) * 1500, 35 + rng() * 110, (rng() - .5) * 1800);
      cloud.userData.drift = .8 + rng() * 1.6;
      clouds.push(cloud);
      scene.add(cloud);
    }

    const summitRegion = regions.find(region => region.id === 'glacier-peak');
    const summit = regionPoint(summitRegion, 17, -19);
    const summitRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, .21, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#fff3bc', emissive: '#ffc95f', emissiveIntensity: 1, roughness: .22, metalness: .18 })
    );
    summitRing.position.copy(summit);
    summitRing.y += .18;
    summitRing.rotation.x = Math.PI / 2;
    scene.add(summitRing);
    const summitBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(.35, 3.1, 46, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffe39b', transparent: true, opacity: .19, side: THREE.DoubleSide, depthWrite: false })
    );
    summitBeam.position.set(summit.x, summit.y + 24, summit.z);
    scene.add(summitBeam);
    const summitGlow = new THREE.PointLight('#ffda82', 8, 88, 1.7);
    summitGlow.position.copy(summit).add(new THREE.Vector3(0, 5, 0));
    scene.add(summitGlow);

    const weatherParticles = new THREE.BufferGeometry();
    const weatherCount = 1800;
    const weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      weatherPositions[i * 3] = (rng() - .5) * 150;
      weatherPositions[i * 3 + 1] = rng() * 65;
      weatherPositions[i * 3 + 2] = (rng() - .5) * 150;
    }
    weatherParticles.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
    const weather = new THREE.Points(weatherParticles, new THREE.PointsMaterial({ color: '#eaf7ff', size: .22, transparent: true, opacity: 0, sizeAttenuation: true }));
    scene.add(weather);

    const findRegionById = id => regions.find(region => region.id === id);
    const findRegionAt = (x, z) => nearestRegion(x, z).region;
    const findRegionUnderfoot = (x, z) => {
      const { region, distance } = nearestRegion(x, z);
      return distance <= region.size ? region : null;
    };
    return {
      props, npcs, regions, terrains, buildings, interiors, docks, clouds, weather, weatherParticles,
      regionCenterLights, summit, summitRing, summitBeam, summitGlow, water, checkpointRings,
      startRegion: findRegionById('glass-harbor'), findRegionById, findRegionAt, findRegionUnderfoot,
      heightAt, spacing: SPACING, waterLevel: WATER_LEVEL, colliders, collide, lookout,
      bounds: {
        minX: Math.min(...regions.map(r => r.centerX - r.size)), maxX: Math.max(...regions.map(r => r.centerX + r.size)),
        minZ: Math.min(...regions.map(r => r.centerZ - r.size)), maxZ: Math.max(...regions.map(r => r.centerZ + r.size))
      }
    };
  }

  window.GameWorld = { createWorld, heightAt, MAX_FEATHERS, regions, spacing: SPACING, waterLevel: WATER_LEVEL };
})();
