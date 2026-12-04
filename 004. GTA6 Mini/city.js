window.Game = window.Game || {};

// city.js: 7개 지역 도시 생성
(function buildCity() {
  const _ready = [];
  const _init = function() {
    if (!Game.World || !Game.World.scene) { setTimeout(_init, 100); return; }
    _buildAllZones();
  };

  function _buildAllZones() {
    const W = Game.World, P = Game.Pool, S = W.scene;
    // 7개 지역 등록
    const zones = [
      { name: '네온 다운타운',    minX: -170, maxX: -40,  minZ: -170, maxZ:  -40 },
      { name: '해변 산책로',      minX:   80, maxX:  185, minZ: -100, maxZ:   60 },
      { name: '마리나',           minX:   80, maxX:  185, minZ:   60, maxZ:  200 },
      { name: '항만/산업지구',    minX:   40, maxX:  160, minZ:  100, maxZ:  200 },
      { name: '주택가/골프장',    minX: -170, maxX:  -40, minZ:   40, maxZ:  200 },
      { name: '늪지/습지',        minX: -200, maxX: -100, minZ: -200, maxZ: -100 },
      { name: '외곽 고속도로',    minX:  -50, maxX:  160, minZ: -200, maxZ: -100 }
    ];
    for (const z of zones) W.zones.push(z);

    _buildDowntown(S, P, W);
    _buildBeach(S, P, W);
    _buildMarina(S, P, W);
    _buildPort(S, P, W);
    _buildSuburbs(S, P, W);
    _buildSwamp(S, P, W);
    _buildHighway(S, P, W);
    _buildBridge(S, P, W);
    _buildSignals(S, P, W);
    _buildLandmarks(S, P, W);
  }

  function _neonSign(S, P, x, y, z, text, color) {
    const tex = P.canvasTex(128, 32, (ctx2, w, h) => {
      ctx2.fillStyle = '#' + color.toString(16).padStart(6, '0');
      ctx2.fillRect(0, 0, w, h);
      ctx2.fillStyle = '#ffffff';
      ctx2.font = 'bold 20px Arial';
      ctx2.textAlign = 'center';
      ctx2.fillText(text, w / 2, h * 0.7);
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, fog: false });
    const mesh = new THREE.Mesh(P.box(4, 1, 0.1), mat);
    mesh.position.set(x, y, z);
    S.add(mesh);
  }

  function _buildLandmarks(S, P, W) {
    // Lake, stadium, school, fire station, police station and railway
    const tower = new THREE.Group();
    for(let floor=0;floor<6;floor++){
      const slab=new THREE.Mesh(P.box(24,0.5,30),P.lambert(0x7c8791));slab.position.set(-18, floor*4, -30-floor*0.1);tower.add(slab);
      for(const side of [-12,12]){const wall=new THREE.Mesh(P.box(0.35,3.5,30),P.lambert(0x394654));wall.position.set(-18+side,floor*4+2,-30-floor*0.1);tower.add(wall);}
      for(let x=-8;x<=8;x+=8){const ramp=new THREE.Mesh(P.box(5,0.18,29),P.lambert(floor%2?0x59636d:0x4a5560));ramp.position.set(-18+x,floor*4+0.35,-30-floor*0.1);ramp.rotation.z=(floor%2?-0.12:0.12);tower.add(ramp);}
    }
    S.add(tower); tower.position.set(0,0,0);
    for(let floor=0;floor<6;floor++)W.colliders.push({minX:-30,maxX:-6,minZ:-45-floor*0.1,maxZ:-15-floor*0.1});
    const elevator=new THREE.Mesh(P.box(3.8,8,3.8),P.lambert(0x99aabd));elevator.position.set(-18,4,-12);S.add(elevator);
    for(let floor=0;floor<6;floor++){
      W.buildingEntrances.push({name:'주차타워 '+(floor+1)+'층',floorIndex:floor,out:{x:-18,z:-14,y:floor*4},inside:{x:-18,z:-30,y:floor*4}});
    }
    const lake = new THREE.Mesh(P.box(46,0.05,34),P.lambert(0x087ea4)); lake.position.set(70,0.04,-170); lake.rotation.y=0.1; S.add(lake);
    const island = new THREE.Mesh(P.box(10,0.3,8),P.lambert(0x5f7f43)); island.position.set(78,0.2,-170); S.add(island);

    const stadium = new THREE.Mesh(P.cyl(24,24,8,32),P.lambert(0x556677)); stadium.position.set(-155,4,100); S.add(stadium);
    const field = new THREE.Mesh(P.box(28,0.08,42),P.lambert(0x2d8a2d)); field.position.set(-155,8.2,100); S.add(field);
    for(let i=-2;i<=2;i++){const line=new THREE.Mesh(P.box(28,0.03,0.25),P.basic(0xffffff));line.position.set(-155,8.28,100+i*7);S.add(line);}
    W.colliders.push({minX:-179,maxX:-131,minZ:76,maxZ:124});

    const school = new THREE.Mesh(P.box(32,9,18),P.lambert(0xd5b98c)); school.position.set(-105,4.5,145); S.add(school);
    const schoolRoof = new THREE.Mesh(P.box(34,1,20),P.lambert(0x885544)); schoolRoof.position.set(-105,9.5,145); S.add(schoolRoof);
    W.colliders.push({minX:-121,maxX:-89,minZ:136,maxZ:154});
    W.buildingEntrances.push({name:'고등학교',out:{x:-105,z:132},inside:{x:-105,z:145}});

    const fire = new THREE.Mesh(P.box(24,7,16),P.lambert(0xbb1f1f)); fire.position.set(105,3.5,-75); S.add(fire);
    for(let i=-2;i<=2;i+=2){const door=new THREE.Mesh(P.box(5,5,0.25),P.lambert(0xeeeeee));door.position.set(105+i,2.5,-82.7);S.add(door);}
    W.colliders.push({minX:93,maxX:117,minZ:-83,maxZ:-67});
    W.buildingEntrances.push({name:'소방서',out:{x:105,z:-64},inside:{x:105,z:-75}});

    const police = new THREE.Mesh(P.box(26,10,18),P.lambert(0x1a315b)); police.position.set(-55,5,-160); S.add(police);
    const sign = new THREE.Mesh(P.box(12,1.2,0.25),P.basic(0x00aaff)); sign.position.set(-55,8,-169.1); S.add(sign);
    W.colliders.push({minX:-68,maxX:-42,minZ:-169,maxZ:-151});
    W.buildingEntrances.push({name:'경찰서',out:{x:-55,z:-148},inside:{x:-55,z:-160}});

    for(let z=-200;z<210;z+=14){
      const rail1=new THREE.Mesh(P.box(0.18,0.12,10),P.lambert(0x777777));rail1.position.set(20,0.14,z);S.add(rail1);
      const rail2=new THREE.Mesh(P.box(0.18,0.12,10),P.lambert(0x777777));rail2.position.set(26,0.14,z);S.add(rail2);
      const sleeper=new THREE.Mesh(P.box(8,0.08,0.25),P.lambert(0x4b351f));sleeper.position.set(23,0.12,z);S.add(sleeper);
    }
  }

  function _buildDowntown(S, P, W) {
    const neonColors = [0xff2a85, 0x00f0ff, 0xffbe0b, 0x8338ec, 0x3a86ff];
    const bodyColors = [0x222035, 0x2a2540, 0x1c1a30];
    let idx = 0;
    for (let bx = -150; bx <= -50; bx += 48) {
      for (let bz = -150; bz <= -50; bz += 48) {
        const w = 24 + (Math.abs(bx * 7 + bz) % 8);
        const d = 24 + (Math.abs(bz * 5 + bx) % 8);
        const h = 20 + (Math.abs(bx + bz * 3) % 50);
        const neon = neonColors[idx % neonColors.length];
        const building = new THREE.Mesh(P.box(w, h, d), P.lambert(bodyColors[idx % bodyColors.length]));
        building.position.set(bx, h / 2, bz); S.add(building);
        const trim = new THREE.Mesh(P.box(w + 0.5, 1.4, d + 0.5), P.basic(neon));
        trim.position.set(bx, h - 1.5, bz); S.add(trim);
        const signMesh = new THREE.Mesh(P.box(w + 0.3, 0.8, d + 0.3), P.basic(neonColors[(idx + 2) % neonColors.length]));
        signMesh.position.set(bx, 4.5, bz); S.add(signMesh);
        W.colliders.push({ minX: bx - w / 2, maxX: bx + w / 2, minZ: bz - d / 2, maxZ: bz + d / 2 });
        // Windows (InstancedMesh)
        const winCount = Math.floor(h / 4) * Math.floor(w / 4);
        const winIM = new THREE.InstancedMesh(P.box(1, 0.8, 0.05), P.basic(Math.random() < 0.5 ? 0xffeeaa : 0x001133), Math.min(winCount, 60));
        const dummy = new THREE.Object3D();
        for (let wi = 0; wi < Math.min(winCount, 60); wi++) {
          dummy.position.set(bx + (Math.random() - 0.5) * (w - 2), 3 + Math.random() * (h - 6), bz + d / 2 + 0.1);
          dummy.updateMatrix(); winIM.setMatrixAt(wi, dummy.matrix);
        }
        winIM.instanceMatrix.needsUpdate = true; S.add(winIM);
        // Neon sign
        _neonSign(S, P, bx, h + 1.5, bz - d / 2 - 0.1, 'OPEN', neon);
        idx++;
      }
    }
    // Enterable downtown club / safe building
    for (let i = W.colliders.length - 1; i >= 0; i--) {
      const c = W.colliders[i];
      if (c.minX >= -118 && c.maxX <= -86 && c.minZ >= -118 && c.maxZ <= -86) W.colliders.splice(i, 1);
    }
    const floor = new THREE.Mesh(P.box(28, 0.2, 28), P.lambert(0x24142f));
    floor.position.set(-102, 0.12, -102); S.add(floor);
    for (const sx of [-14, 14]) {
      const wall = new THREE.Mesh(P.box(0.5, 12, 28), P.lambert(0x31264a));
      wall.position.set(-102 + sx, 6, -102); S.add(wall);
    }
    for (const sz of [-14, 14]) {
      const wall = new THREE.Mesh(P.box(28, 12, 0.5), P.lambert(0x31264a));
      wall.position.set(-102, 6, -102 + sz); S.add(wall);
    }
    const bar = new THREE.Mesh(P.box(12, 1.8, 2), P.lambert(0x553344));
    bar.position.set(-102, 1.1, -112); S.add(bar);
    const neon = new THREE.Mesh(P.box(10, 0.18, 0.18), P.basic(0x00f0ff));
    neon.position.set(-102, 3.5, -115.8); S.add(neon);
    const door = new THREE.Mesh(P.box(4.2, 5.5, 0.35), P.lambert(0x6d284d));
    door.position.set(-102, 2.75, -88.1); S.add(door);
    W.buildingEntrances.push({
      name: '네온 클럽',
      out: { x: -102, z: -84 },
      inside: { x: -102, z: -102 }
    });
    // Traffic lights
    for (const x of [-100, -60]) for (const z of [-100, -60]) {
      const pole = new THREE.Mesh(P.cyl(0.08, 0.08, 4, 5), P.lambert(0x333333));
      pole.position.set(x + 7, 2, z + 7); S.add(pole);
      const red  = new THREE.Mesh(P.sphere(0.3, 6), P.basic(0xff2200)); red.position.set(x + 7, 4.3, z + 7); S.add(red);
      const grn  = new THREE.Mesh(P.sphere(0.3, 6), P.basic(0x006600)); grn.position.set(x + 7, 3.5, z + 7); S.add(grn);
      W.colliders.push({ minX: x + 6.7, maxX: x + 7.3, minZ: z + 6.7, maxZ: z + 7.3 });
    }
    // Street lamps
    for (let lx = -150; lx <= -50; lx += 24) {
      const lamp = new THREE.Mesh(P.cyl(0.08, 0.1, 5, 5), P.lambert(0x445566)); lamp.position.set(lx, 2.5, -50); S.add(lamp);
      const head = new THREE.Mesh(P.box(1.5, 0.3, 0.3), P.basic(0xffeecc)); head.position.set(lx, 5.2, -50); S.add(head);
    }
  }

  function _buildBeach(S, P, W) {
    for (let pz = -100; pz <= 60; pz += 24) {
      _spawnPalmTree(S, P, W, 115 + (Math.abs(pz) % 12), pz);
    }
    // Beach umbrellas
    for (let uz = -80; uz <= 40; uz += 18) {
      const pole = new THREE.Mesh(P.cyl(0.08, 0.08, 2.5, 5), P.lambert(0xdddddd)); pole.position.set(135, 1.25, uz); S.add(pole);
      const top  = new THREE.Mesh(P.cyl(2.5, 0, 0.8, 8), P.lambert(Math.random() < 0.5 ? 0xff3366 : 0x3399ff)); top.position.set(135, 2.9, uz); S.add(top);
    }
    // Volleyball net
    const net = new THREE.Mesh(P.box(0.05, 1.5, 8), P.basic(0xffffff)); net.position.set(140, 0.75, -40); S.add(net);
    // Jump ramp
    const ramp = new THREE.Mesh(P.box(5, 0.8, 8), P.lambert(0x665533)); ramp.position.set(130, 0.4, 20); ramp.rotation.x = 0.15; S.add(ramp);
  }

  function _buildMarina(S, P, W) {
    // Pier
    const pier = new THREE.Mesh(P.box(5, 0.3, 40), P.lambert(0x8b6914)); pier.position.set(160, 0.15, 130); S.add(pier);
    // Yachts
    for (let i = 0; i < 3; i++) {
      const hull = new THREE.Mesh(P.box(3, 0.8, 8), P.lambert(0xeeeeff)); hull.position.set(168, 0.4, 100 + i * 25); S.add(hull);
      const mast = new THREE.Mesh(P.cyl(0.1, 0.1, 10, 5), P.lambert(0xcccccc)); mast.position.set(168, 5, 100 + i * 25); S.add(mast);
      W.colliders.push({ minX: 165, maxX: 171, minZ: 96 + i * 25, maxZ: 104 + i * 25 });
    }
    // Warehouse
    const wh = new THREE.Mesh(P.box(20, 8, 15), P.lambert(0x445566)); wh.position.set(140, 4, 160); S.add(wh);
    W.colliders.push({ minX: 130, maxX: 150, minZ: 152, maxZ: 168 });
  }

  function _buildPort(S, P, W) {
    // Containers (InstancedMesh)
    const contGeo = P.box(3, 2.5, 6);
    const colors = [0xdd2211, 0x2244cc, 0x33aa33, 0x996600];
    for (let ci = 0; ci < 20; ci++) {
      const col = colors[ci % colors.length];
      const cont = new THREE.Mesh(contGeo, P.lambert(col));
      const cx = 70 + (ci % 5) * 10, cz = 120 + Math.floor(ci / 5) * 12;
      cont.position.set(cx, 1.25, cz); S.add(cont);
      W.colliders.push({ minX: cx - 1.6, maxX: cx + 1.6, minZ: cz - 3.1, maxZ: cz + 3.1 });
    }
    // Crane
    const craneBase = new THREE.Mesh(P.box(3, 12, 3), P.lambert(0xddaa00)); craneBase.position.set(110, 6, 140); S.add(craneBase);
    const craneArm  = new THREE.Mesh(P.box(20, 1, 1.5), P.lambert(0xddaa00)); craneArm.position.set(100, 12.5, 140); S.add(craneArm);
    W.colliders.push({ minX: 108, maxX: 112, minZ: 138, maxZ: 142 });
  }

  function _buildSuburbs(S, P, W) {
    // Mixed suburban silhouettes with walkable private yards.
    let houseIndex=0;
    for (let hx = -150; hx <= -60; hx += 36) {
      for (let hz = 50; hz <= 170; hz += 36) {
        const style=houseIndex++%5, wallColor=[0xddccbb,0xc6d4d8,0xe5bd91,0x9ca7b5,0xf0dfc0][style];
        const wallMat=P.lambert(wallColor), roofMat=P.lambert(style===1?0x46525c:0x885544);
        let w=14,d=12,h=4;
        if(style===0){
          const house=new THREE.Mesh(P.box(w,h,d),wallMat);house.position.set(hx,h/2,hz);S.add(house);
          const roof=new THREE.Mesh(P.cone(9,4,4),roofMat);roof.position.set(hx,6,hz);roof.rotation.y=Math.PI/4;S.add(roof);
        }else if(style===1){
          w=d=13;h=7;
          const house=new THREE.Mesh(P.cyl(6.5,6.5,h,12),wallMat);house.position.set(hx,h/2,hz);S.add(house);
          const roof=new THREE.Mesh(P.cone(7,3,12),roofMat);roof.position.set(hx,8,hz);S.add(roof);
          const turret=new THREE.Mesh(P.cyl(2.4,2.4,5,10),P.lambert(0x687987));turret.position.set(hx,12,hz);S.add(turret);
        }else if(style===2){
          h=3.5;
          const house=new THREE.Mesh(P.box(w,h,d),wallMat);house.position.set(hx,h/2,hz);S.add(house);
          const roof=new THREE.Mesh(P.cone(9,6,3),roofMat);roof.position.set(hx,6,hz);roof.rotation.y=Math.PI/2;S.add(roof);
          const porch=new THREE.Mesh(P.box(4,2,3),P.lambert(0xb58a61));porch.position.set(hx+8,1,hz);S.add(porch);
        }else if(style===3){
          w=16;d=14;h=5;
          const house=new THREE.Mesh(P.box(12,h,12),wallMat);house.position.set(hx-2.5,h/2,hz);S.add(house);
          const wing=new THREE.Mesh(P.box(8,3,8),P.lambert(0x7d8893));wing.position.set(hx+6,1.5,hz+4);S.add(wing);
          const roof=new THREE.Mesh(P.box(13,1.2,13),roofMat);roof.position.set(hx-2.5,5.6,hz);S.add(roof);
        }else{
          w=14;d=10;h=3.2;
          const house=new THREE.Mesh(P.box(w,h,d),wallMat);house.position.set(hx,h/2,hz);S.add(house);
          const roof=new THREE.Mesh(P.box(15,1.5,11),roofMat);roof.position.set(hx,4.8,hz);S.add(roof);
          const yard=new THREE.Mesh(P.box(12,0.06,10),P.lambert(0x3e9b46));yard.position.set(hx+9,0.04,hz+3);S.add(yard);
          const pool=new THREE.Mesh(P.cyl(2.6,2.6,0.18,20),P.lambert(0x0088ff));pool.position.set(hx+11,0.12,hz+3);S.add(pool);
          W.buildingEntrances.push({name:'수영장이 있는 집',out:{x:hx+7,z:hz+1},inside:{x:hx+10,y:0.1,z:hz+5}});
        }
        W.colliders.push({ minX:hx-w/2, maxX:hx+w/2, minZ:hz-d/2, maxZ:hz+d/2 });
        if(style!==4){
          const pool=new THREE.Mesh(P.box(5,0.3,4),P.lambert(0x0088ff));pool.position.set(hx+8,0.15,hz-8);S.add(pool);
        }
      }
    }
    // Golf lawn
    const lawn = new THREE.Mesh(P.box(60, 0.05, 50), P.lambert(0x2d8a2d)); lawn.position.set(-110, 0.03, 120); S.add(lawn);
  }

  function _buildSwamp(S, P, W) {
    // Fog patch via extra fog mesh
    const fogPlane = new THREE.Mesh(P.box(140, 2, 140), new THREE.MeshBasicMaterial({ color: 0x336633, transparent: true, opacity: 0.18, fog: false }));
    fogPlane.position.set(-170, 1, -170); Game.World.scene.add(fogPlane);
    // Swamp trees
    for (let i = 0; i < 20; i++) {
      const tx = -200 + Math.random() * 100, tz = -200 + Math.random() * 100;
      const trunk = new THREE.Mesh(P.cyl(0.4, 0.6, 7, 6), P.lambert(0x4d3a1a)); trunk.position.set(tx, 3.5, tz); S.add(trunk);
      const crown = new THREE.Mesh(P.sphere(3.5, 7), P.lambert(0x224422)); crown.position.set(tx, 8.5, tz); S.add(crown);
      W.colliders.push({ minX: tx - 1, maxX: tx + 1, minZ: tz - 1, maxZ: tz + 1 });
    }
    // Wood bridge
    const bridge = new THREE.Mesh(P.box(4, 0.3, 30), P.lambert(0x7a5c2e)); bridge.position.set(-155, 0.15, -155); S.add(bridge);
  }

  function _buildHighway(S, P, W) {
    // Elevated highway section
    const pillar1 = new THREE.Mesh(P.box(2, 6, 2), P.lambert(0x667788)); pillar1.position.set(-20, 3, -150); S.add(pillar1);
    const pillar2 = new THREE.Mesh(P.box(2, 6, 2), P.lambert(0x667788)); pillar2.position.set(60, 3, -150); S.add(pillar2);
    const elevated = new THREE.Mesh(P.box(100, 1, 12), P.lambert(0x445566)); elevated.position.set(20, 6.5, -150); S.add(elevated);
    // Checkpoint collectible hint
    const col = new THREE.Mesh(P.sphere(1, 8), P.basic(0xffdd00)); col.position.set(0, 7.5, -150); S.add(col);
    // Tunnel (simple box cutout suggestion)
    const tunnelL = new THREE.Mesh(P.box(3, 6, 20), P.lambert(0x333333)); tunnelL.position.set(-15, 3, -120); S.add(tunnelL);
    const tunnelR = new THREE.Mesh(P.box(3, 6, 20), P.lambert(0x333333)); tunnelR.position.set(15, 3, -120); S.add(tunnelR);
    W.colliders.push({ minX: -17, maxX: -12, minZ: -130, maxZ: -110 });
    W.colliders.push({ minX: 12, maxX: 17, minZ: -130, maxZ: -110 });
  }

  function _buildBridge(S, P, W) {
    // Bridge over water
    const bridge = new THREE.Mesh(P.box(14, 1, 60), P.lambert(0x556677)); bridge.position.set(170, 0.5, 0); S.add(bridge);
    const railL = new THREE.Mesh(P.box(0.4, 1.5, 60), P.lambert(0x445566)); railL.position.set(163, 1.5, 0); S.add(railL);
    const railR = new THREE.Mesh(P.box(0.4, 1.5, 60), P.lambert(0x445566)); railR.position.set(177, 1.5, 0); S.add(railR);
    // Remove ocean collision in bridge area
    for (let i = Game.World.colliders.length - 1; i >= 0; i--) {
      const c = Game.World.colliders[i];
      if (c.minX === 185 && c.maxX === 450) { Game.World.colliders.splice(i, 1); break; }
    }
    Game.World.colliders.push({ minX: 185, maxX: 450, minZ: -450, maxZ: -32 });
    Game.World.colliders.push({ minX: 185, maxX: 450, minZ: 32, maxZ: 450 });
  }

  function _buildSignals(S, P, W) {
    // Sparse traffic lights at major intersections
    for (const x of [-10, 40]) for (const z of [-10, 40]) {
      const pole = new THREE.Mesh(P.cyl(0.08, 0.08, 4, 5), P.lambert(0x333333)); pole.position.set(x + 8, 2, z + 8); S.add(pole);
      const r = new THREE.Mesh(P.sphere(0.28, 5), P.basic(0xff2200)); r.position.set(x + 8, 4.3, z + 8); S.add(r);
      const g = new THREE.Mesh(P.sphere(0.28, 5), P.basic(0x006600)); g.position.set(x + 8, 3.5, z + 8); S.add(g);
    }
  }

  function _spawnPalmTree(S, P, W, x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(P.cyl(0.35, 0.55, 9, 6), P.lambert(0x6f4e37)); trunk.position.y = 4.5; trunk.rotation.z = 0.08; g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.Mesh(P.box(3.8, 0.25, 1.1), P.lambert(0x2ec4b6));
      const ang = (i * Math.PI * 2) / 5;
      leaf.position.set(Math.cos(ang) * 1.6 - 0.3, 8.8, Math.sin(ang) * 1.6);
      leaf.rotation.y = -ang; leaf.rotation.z = -0.35; g.add(leaf);
    }
    g.position.set(x, 0, z); S.add(g);
    W.colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8 });
  }

  // Delay until world is ready
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _init);
  else _init();

  Game.City = { rebuild: _buildAllZones };
})();

// END OF FILE
