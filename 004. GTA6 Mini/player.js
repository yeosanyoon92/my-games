window.Game = window.Game || {};

Game.Player = {
  mesh: null, pos: null, rotY: 0, velY: 0, onGround: true,
  shootCd: 0, bullets: [], pickups: [],
  respawnQueue: [], _camTarget: null,
  state: 'walk', // 'walk'|'swim'|'climb'|'drive'|'dead'
  _aimMode: false, _aimYaw: 0,
  _tmpV3A: null, _tmpV3B: null,
  _swingTimer: 0, _batMesh: null,

  init() {
    this.pos = new THREE.Vector3(0, 0, 0);
    this.rotY = 0; this.velY = 0; this.onGround = true;
    this.shootCd = 0; this.bullets = []; this.pickups = [];
    this.respawnQueue = []; this.state = 'walk';
    this._swingTimer=0;
    this._aimMode = false; this._aimYaw = 0;
    this._camTarget = new THREE.Vector3();
    this._tmpV3A = new THREE.Vector3(); this._tmpV3B = new THREE.Vector3();

    if (this.mesh) Game.Pool.dispose(this.mesh);
    this.mesh = this._createHumanoid(0xff2a85, 0x00f0ff, true);
    this.mesh.position.copy(this.pos);
    Game.World.scene.add(this.mesh);
    this._snapCamera();
    this._spawnPickupsInit();
    if (Game.State) {
      Game.State.ammo = {
        fist:Infinity,bat:Infinity,
        pistol_clip:600,pistol:3000,smg_clip:1200,smg:6000,shotgun_clip:240,shotgun:1200,
        grenade:400,molotov:400,
        grenade_clip:40,molotov_clip:40,rocket_clip:30,rocket:200,
        flamethrower_clip:2000,flamethrower:4000,smoke_clip:60,smoke:300,mine_clip:80,mine:240
      };
      Game.State.armor = 25;
    }
  },

  _createHumanoid(shirtColor, pantsColor, hasWeapon) {
    const P = Game.Pool;
    const g = new THREE.Group();
    const head = new THREE.Mesh(P.box(0.56, 0.56, 0.56), P.lambert(0xf1c27d)); head.position.y = 1.65; g.add(head);
    const hair = new THREE.Mesh(P.box(0.58,0.14,0.58),P.lambert(0x20120d)); hair.position.set(0,1.99,-0.01); g.add(hair);
    for(const x of [-0.16,0.16]){const eye=new THREE.Mesh(P.sphere(0.025,8),P.basic(0x172033));eye.position.set(x,1.72,-0.286);g.add(eye);}
    const nose=new THREE.Mesh(P.box(0.08,0.09,0.08),P.lambert(0xc99067));nose.position.set(0,1.58,-0.31);g.add(nose);
    const body = new THREE.Mesh(P.box(0.76, 0.86, 0.4), P.lambert(shirtColor)); body.position.y = 0.95; g.add(body);
    const collar=new THREE.Mesh(P.box(0.48,0.10,0.42),P.basic(0x182b44));collar.position.set(0,1.39,-0.02);g.add(collar);
    const belt=new THREE.Mesh(P.box(0.78,0.08,0.42),P.lambert(0x101010));belt.position.set(0,0.55,0);g.add(belt);
    const limbs={arms:[],legs:[]};
    for(let i=0;i<2;i++){
      const x=i===0?-0.22:0.22;
      const arm=new THREE.Group();arm.position.set(x,1.3,-0.02);
      const sleeve=new THREE.Mesh(P.box(0.18,0.72,0.18),P.lambert(shirtColor));sleeve.position.y=-0.3;arm.add(sleeve);g.add(arm);limbs.arms.push(arm);
      const shoulder=new THREE.Mesh(P.sphere(0.12,8),P.lambert(shirtColor));shoulder.position.set(0,0.02,0);arm.add(shoulder);
      const cuff=new THREE.Mesh(P.cyl(0.105,0.105,0.12,8),P.lambert(shirtColor));cuff.position.y=-0.63;arm.add(cuff);
      const palm=new THREE.Mesh(P.box(0.2,0.19,0.13),P.lambert(0xf1c27d));palm.position.set(0,-0.78,-0.025);arm.add(palm);
      for(let f=0;f<4;f++){
        const finger=new THREE.Mesh(P.box(0.045,0.14,0.065),P.lambert(0xf1c27d));
        finger.position.set((f-1.5)*0.047,-0.93,-0.055);arm.add(finger);
      }
      const thumb=new THREE.Mesh(P.box(0.065,0.11,0.07),P.lambert(0xf1c27d));thumb.position.set(i===0?0.12:-0.12,-0.82,-0.015);thumb.rotation.z=i===0?-.3:.3;arm.add(thumb);
      const leg=new THREE.Group();leg.position.set(x,0.55,0);
      const trouser=new THREE.Mesh(P.box(0.28,0.56,0.34),P.lambert(pantsColor));trouser.position.y=-0.28;leg.add(trouser);
      const shoe=new THREE.Mesh(P.box(0.28,0.16,0.48),P.lambert(0xeeeeee));shoe.position.set(0,-0.55,-0.08);leg.add(shoe);
      g.add(leg);limbs.legs.push(leg);
    }
    g.userData.walkLimbs=limbs;
    if (hasWeapon) {
      const isBat=Game.Weapons&&Game.Weapons.current==='bat';
      const gun = isBat ? new THREE.Mesh(P.cyl(.06,.09,1.18,8),P.lambert(0xcaa472)) : new THREE.Mesh(P.box(0.14,0.16,0.56),P.lambert(0x111111));
      gun.position.set(isBat?.55:.46,isBat?.82:1.1,isBat?-.18:-.36); if(isBat)gun.rotation.z=.72;g.add(gun);
    }
    return g;
  },

  _spawnPickupsInit() {
    // Scatter some health/armor pickups in the world
    const types = ['health', 'armor', 'ammo', 'medkit', 'ammoFull'];
    for (let i = 0; i < 20; i++) {
      const t = types[i % types.length];
      const x = (Math.random() - 0.5) * 160, z = (Math.random() - 0.5) * 160;
      this.spawnPickup(x, z, t);
    }
  },

  update(dt, input) {
    if (this.shootCd > 0) this.shootCd -= dt;
    if (this._swingTimer>0) {
      this._swingTimer-=dt;
      this.mesh.rotation.z=Math.sin((1-this._swingTimer/.6)*Math.PI)*.24;
    } else this.mesh.rotation.z*=Math.pow(.08,dt);

    if (input.consumeEnter && input.consumeEnter() && !Game.State.isGameOver) this._toggleVehicle();
    if (input.elevatorKey && Game.State.insideBuilding) this._changeElevatorFloor(1);
    input.elevatorKey = false;
    if (input.mapToggle && Game.UI) Game.UI.openMap();

    const v = Game.State.inVehicle;
    if (v) {
      this.state = 'drive';
      this.pos.set(v.pos.x, 0, v.pos.z);
      this.rotY = v.rotY;
      this.mesh.position.copy(this.pos);
      this.mesh.visible = false;
    } else {
      this.mesh.visible = true;
      if (Game.World.isWater(this.pos.x, this.pos.z)) {
        this.state = 'swim';
        this._swim(dt, input);
      } else {
        this.state = 'walk';
        this._walk(dt, input);
      }
    }
    const limbs=this.mesh.userData.walkLimbs, moving=!v&&Math.abs(input.forward)>0.05;
    if(limbs){
      const swing=moving?Math.sin(performance.now()*0.012)*(input.sprint?0.75:0.48):0;
      limbs.arms[0].rotation.x=swing;limbs.arms[1].rotation.x=-swing;
      limbs.legs[0].rotation.x=-swing;limbs.legs[1].rotation.x=swing;
    }

    if (input.shoot && !Game.State.inVehicle && this.shootCd <= 0 && !Game.State.isGameOver && this.state !== 'dead') {
      const def = Game.Weapons && Game.Weapons.defs[Game.Weapons.current];
      this.shootCd = def ? def.fireRate : 0.25;
      if (def && def.type === 'melee') this._swingTimer=def.fireRate;
      const dir = { x: -Math.sin(this.rotY), z: -Math.cos(this.rotY) };
      if (Game.Weapons) Game.Weapons.fire('player', { x: this.pos.x, y: 1.2, z: this.pos.z }, dir);
      else this._legacyFire(dir);
      // Stat growth
      if (Game.State.stats) Game.State.stats.shooting = Math.min(100, (Game.State.stats.shooting || 0) + 0.05);
    }

    if (input.weaponNext && Game.Weapons) {
      const keys = Object.keys(Game.Weapons.defs);
      const idx = keys.indexOf(Game.Weapons.current);
      Game.Weapons.switchTo(keys[(idx + 1) % keys.length]);
    }
    if (input.weaponPrev && Game.Weapons) {
      const keys = Object.keys(Game.Weapons.defs);
      const idx = keys.indexOf(Game.Weapons.current);
      Game.Weapons.switchTo(keys[(idx - 1 + keys.length) % keys.length]);
    }

    this._updatePickups(dt);
    this._updateRespawn(dt);
    this._updateCamera(dt);
    if (Game.Weapons) Game.Weapons.update(dt);
  },

  _walk(dt, input) {
    const sprint = input.sprint ? 2.35 : 1;
    const moveSpeed = 15.5 * sprint;
    const turnSpeed = 3.2;
    if (Math.abs(input.right) > 0.05) this.rotY -= input.right * turnSpeed * dt;
    if (Math.abs(input.forward) > 0.05) {
      const dx = -Math.sin(this.rotY), dz = -Math.cos(this.rotY);
      let nx = this.pos.x + dx * input.forward * moveSpeed * dt;
      let nz = this.pos.z + dz * input.forward * moveSpeed * dt;
      const col = Game.World.checkCollision(nx, nz, 0.7);
      nx = col.x; nz = col.z;
      if (Game.Vehicle) { const pc = Game.Vehicle.pushOut(nx, nz, 0.6); nx = pc.x; nz = pc.z; }
      this.pos.x = nx; this.pos.z = nz;
      // Stamina usage
      if (sprint > 1 && Game.State.stats) Game.State.stats.stamina = Math.min(100, (Game.State.stats.stamina || 0) + dt * 0.5);
    }
    if (input.space && this.onGround) { this.velY = 16.5; this.onGround = false; }
    if (!this.onGround) {
      this.velY -= 22 * dt; this.pos.y += this.velY * dt;
      const groundY = Game.World && Game.World.getGroundY ? Game.World.getGroundY(this.pos.x, this.pos.z) : 0;
      const floorY = Game.State.insideBuilding ? this.floorIndex * 4 : groundY;
      if (this.pos.y <= floorY) { this.pos.y = floorY; this.velY = 0; this.onGround = true; }
    }
    else if (!Game.State.insideBuilding && Game.World) {
      const terrainY=Game.World.getGroundY(this.pos.x,this.pos.z);
      if (terrainY>this.pos.y) this.pos.y=terrainY;
    }
    if (this.onGround && !Game.State.insideBuilding && Game.World) this.pos.y = Game.World.getGroundY(this.pos.x, this.pos.z);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.rotY;
    if (Game.State.stats) Game.State.stats.health = Math.min(100, (Game.State.stats.health || 50) + dt * 0.01);
  },

  _swim(dt, input) {
    const moveSpeed = 5;
    if (Math.abs(input.right) > 0.05) this.rotY -= input.right * 2 * dt;
    if (Math.abs(input.forward) > 0.05) {
      this.pos.x -= Math.sin(this.rotY) * input.forward * moveSpeed * dt;
      this.pos.z -= Math.cos(this.rotY) * input.forward * moveSpeed * dt;
    }
    this.pos.y = 0;
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.rotY;
    if (Game.State.hp > 0) Game.State.hp -= dt * 0.025; // Extremely slow drowning
    if (Game.FX && Math.random() < dt * 3) Game.FX.splash(this.pos);
  },

  _toggleVehicle() {
    if (Game.State.insideBuilding) {
      this._exitBuilding();
      return;
    }
    if (Game.World && Game.World.buildingEntrances) {
      let nearest = null, bd = 4.5;
      for (const e of Game.World.buildingEntrances) {
        const d = Math.hypot(this.pos.x - e.out.x, this.pos.z - e.out.z);
        if (d < bd) { bd = d; nearest = e; }
      }
      if (nearest) { this._enterBuilding(nearest); return; }
    }
    if (Game.State.inVehicle) { this._exitVehicle(); return; }
    if (!Game.Vehicle) return;
    const nearest = Game.Vehicle.getNearest(this.pos, 4.5);
    if (nearest) {
      Game.Vehicle.enter(nearest);
      if (nearest.isPolice && Game.Police) Game.Police.addWanted(2);
    }
  },

  _exitVehicle() {
    if (Game.Vehicle) Game.Vehicle.exit();
    this.onGround = true; this.velY = 0;
    this.mesh.visible = true;
  },

  _enterBuilding(entry) {
    if (!entry || !entry.inside) return;
    Game.State.insideBuilding = true;
    this.pos.set(entry.inside.x, entry.inside.y || 0, entry.inside.z);
    this.mesh.position.copy(this.pos);
    if (Game.UI) Game.UI.zoneTitle(entry.name || '건물 내부');
    this.floorIndex = entry.floorIndex || 0;
  },

  _exitBuilding() {
    const entry = Game.World && Game.World.buildingEntrances
      ? Game.World.buildingEntrances.find(e => e.inside && Math.hypot(this.pos.x - e.inside.x, this.pos.z - e.inside.z) < 12)
      : null;
    const exit = entry ? entry.out : { x: this.pos.x, z: this.pos.z };
    Game.State.insideBuilding = false;
    this.pos.set(exit.x, exit.y || 0, exit.z);
    this.mesh.position.copy(this.pos);
  },

  _changeElevatorFloor(direction) {
    this.floorIndex = Game.Util.clamp((this.floorIndex || 0) + direction, 0, 5);
    this.pos.y = this.floorIndex * 4;
    this.mesh.position.copy(this.pos);
    if (Game.UI) Game.UI.zoneTitle((this.floorIndex + 1) + '층');
  },

  _legacyFire(dir) {
    if (Game.Audio) Game.Audio.playShot('pistol', 1);
    const bMesh = new THREE.Mesh(Game.Pool.sphere(0.65, 10), Game.Pool.basic(0xffbe0b));
    bMesh.position.set(this.pos.x + dir.x * 1.1, this.pos.y + 1.25, this.pos.z + dir.z * 1.1);
    Game.World.scene.add(bMesh);
    this.bullets.push({ mesh: bMesh, pos: bMesh.position, vx: dir.x * 20, vz: dir.z * 20, life: 0.9 });
    if (Game.NPC) for (const npc of Game.NPC.list) if (npc.pos.distanceTo(this.pos) < 28) npc.panicTimer = 5;
  },

  spawnPickup(x, z, type) {
    const colors = { health: 0xff4444, armor: 0x00f0ff, ammo: 0xffbe0b, medkit: 0xffffff, ammoFull: 0xa855f7 };
    const mesh = new THREE.Group();
    const base = new THREE.Mesh(Game.Pool.box(type === 'medkit' ? 0.9 : 0.65, type === 'medkit' ? 0.65 : 0.35, type === 'medkit' ? 0.55 : 0.45), Game.Pool.basic(colors[type] || 0xffffff));
    mesh.add(base);
    if (type === 'medkit') {
      const crossA = new THREE.Mesh(Game.Pool.box(0.62, 0.12, 0.58), Game.Pool.basic(0xff2222)); crossA.position.y = 0.08; mesh.add(crossA);
      const crossB = new THREE.Mesh(Game.Pool.box(0.12, 0.12, 0.58), Game.Pool.basic(0xff2222)); crossB.position.y = 0.09; mesh.add(crossB);
    }
    if (type === 'ammoFull') {
      const mark = new THREE.Mesh(Game.Pool.box(0.12,0.5,0.12),Game.Pool.basic(0xffffff));
      const cross = new THREE.Mesh(Game.Pool.box(0.5,0.12,0.12),Game.Pool.basic(0xffffff));
      mark.position.y=0.24;cross.position.y=0.24;mesh.add(mark,cross);
    }
    mesh.position.set(x, 0.5, z);
    Game.World.scene.add(mesh);
    this.pickups.push({ mesh, pos: mesh.position, type });
  },

  _updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      item.mesh.rotation.y += 2.8 * dt;
      if (Math.hypot(this.pos.x - item.pos.x, this.pos.z - item.pos.z) < 2.2) {
        if (item.type === 'health') {
          Game.State.hp = Math.min(Game.State.maxHp, Game.State.hp + 30);
        } else if (item.type === 'armor') {
          Game.State.armor = Math.min(100, Game.State.armor + 25);
        } else if (item.type === 'ammo') {
          if (Game.Weapons) for (const id of ['pistol', 'smg']) Game.Weapons.addAmmo(id, 15);
        } else if (item.type === 'ammoFull') {
          if (Game.Weapons) Game.Weapons.fillAmmo();
          if (Game.UI) Game.UI.toast('탄약 전체 충전!', 'info');
        } else if (item.type === 'medkit') {
          Game.State.hp = Game.State.maxHp;
          if (Game.UI) Game.UI.toast('구급상자: 체력 완전 회복', 'info');
        }
        if (Game.Audio) Game.Audio.playPickup();
        if (Game.FX) Game.FX.muzzle(item.pos, { x: 0, z: 0 });
        Game.Pool.dispose(item.mesh);
        this.pickups.splice(i, 1);
      }
    }
  },

  _updateRespawn(dt) {
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      this.respawnQueue[i] -= dt;
      if (this.respawnQueue[i] <= 0) {
        this.respawnQueue.splice(i, 1);
        if (Game.NPC) Game.NPC.spawnAround(this.pos);
      }
    }
  },

  damage(n, source) {
    if (Game.State.isGameOver) return;
    if (Game.State.inVehicle) return;
    if (Game.UI) Game.UI.flashDamage ? Game.UI.flashDamage() : null;
    if (Game.State.armor > 0) { const a = Math.min(Game.State.armor, n * 0.25); Game.State.armor -= a; n -= a * 0.1; }
    Game.State.hp -= n * 0.12;
    if (Game.State.hp <= 0) {
      Game.State.hp = 0;
      this.respawn('wasted');
    }
  },

  respawn(type) {
    Game.State.isGameOver = true;
    Game.State.failType = type || 'wasted';
    if (Game.Audio) { Game.Audio.stopAll(); }
    if (Game.FX) Game.FX.slowmo(0.25, 2);
    setTimeout(() => {
      if (Game.UI) {
        if (type === 'wasted') Game.UI.showWasted();
        else if (type === 'busted') Game.UI.showBusted();
      }
    }, 1200);
  },

  createHumanoid(shirtColor, pantsColor, hasWeapon) {
    return this._createHumanoid(shirtColor, pantsColor, hasWeapon);
  },

  _snapCamera() {
    const cam = Game.World.camera; if (!cam) return;
    cam.position.set(this.pos.x + Math.sin(this.rotY) * 8.5, this.pos.y + 4.2, this.pos.z + Math.cos(this.rotY) * 8.5);
    cam.lookAt(this.pos.x - Math.sin(this.rotY) * 6, this.pos.y + 1.6, this.pos.z - Math.cos(this.rotY) * 6);
  },

  _updateCamera(dt) {
    const cam = Game.World.camera;
    const inCar = !!Game.State.inVehicle;
    const dist = inCar ? 13.5 : 8.5, height = inCar ? 5.8 : 4.2;
    let tx = this.pos.x + Math.sin(this.rotY) * dist;
    let tz = this.pos.z + Math.cos(this.rotY) * dist;
    const cc = Game.World.checkCollision(tx, tz, 1.0);
    tx = cc.x; tz = cc.z;
    this._camTarget.set(tx, this.pos.y + height, tz);
    cam.position.lerp(this._camTarget, Math.min(1, dt * 8));
    cam.lookAt(this.pos.x - Math.sin(this.rotY) * 6, this.pos.y + 1.6, this.pos.z - Math.cos(this.rotY) * 6);
  }
};

// END OF FILE
