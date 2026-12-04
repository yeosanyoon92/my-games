window.Game = window.Game || {};

Game.Weapons = {
  defs: {
    fist:    { name:'주먹',       ammo:-1, maxAmmo:-1, fireRate:0.6,  damage:15, range:2.5,  type:'melee',   spread:0 },
    bat:     { name:'야구배트',   ammo:-1, maxAmmo:-1, fireRate:0.5,  damage:35, range:3.0,  type:'melee',   spread:0 },
    pistol:  { name:'권총',       ammo:12, maxAmmo:60, fireRate:0.28, damage:22, range:40,   type:'ranged',  spread:0.04 },
    smg:     { name:'소총/기관단총',ammo:30,maxAmmo:120,fireRate:0.11,damage:22,range:48,type:'ranged',spread:0.055 },
    shotgun: { name:'산탄총',     ammo:6,  maxAmmo:30, fireRate:0.85, damage:60, range:54,   type:'ranged',  spread:0.25 },
    grenade: { name:'수류탄',     ammo:4,  maxAmmo:12, fireRate:1.0,  damage:80, range:8,    type:'throw',   spread:0 },
    molotov: { name:'화염병',     ammo:4,  maxAmmo:12, fireRate:1.0,  damage:40, range:6,    type:'throw',   spread:0 },
    rocket:  { name:'바주카포',   ammo:3,  maxAmmo:12, fireRate:2.0,  damage:260,range:120, blastRadius:8, type:'rocket',  spread:0 },
    flamethrower:{name:'화염방사기',ammo:200,maxAmmo:600,fireRate:0.06,damage:18,range:36,type:'ranged',spread:0.12},
    smoke:   { name:'연막탄',     ammo:6,  maxAmmo:30, fireRate:1.2,  damage:0, range:10,   type:'throw',   spread:0 },
    mine:    { name:'지뢰',       ammo:8,  maxAmmo:24, fireRate:1.5,  damage:180,range:7,throwDistance:18,type:'throw',spread:0 }
  },
  current: 'pistol',
  _reloadTimer: 0,
  _reloading: false,
  _comboTimer: 0,
  _comboHits: 0,

  switchTo(id) {
    if (!this.defs[id]) return;
    const st = Game.State;
    if (!st) return;
    this.current = id;
    st.weapon = id;
    this._reloading = false; this._reloadTimer = 0;
    if (Game.Input) {
      Game.Input.mouseShoot = false;
      Game.Input.touchShoot = false;
      Game.Input.shoot = false;
    }
    if (Game.UI) Game.UI.updateHUD();
  },

  addAmmo(id, n) {
    const st = Game.State;
    if (!st || !st.ammo) return;
    const def = this.defs[id];
    if (!def || def.ammo === -1) return;
    if (!st.ammo[id]) st.ammo[id] = def.ammo;
    const current = st.ammo[id] || 0;
    st.ammo[id] = Math.min(Math.max(def.maxAmmo, current), current + n);
  },

  fillAmmo() {
    const st = Game.State;
    if (!st) return;
    if (!st.ammo) st.ammo = {};
    for (const [id, def] of Object.entries(this.defs)) {
      if (def.ammo <= 0) continue;
      st.ammo[id + '_clip'] = Math.max(def.ammo, st.ammo[id + '_clip'] || 0);
      st.ammo[id] = Math.max(def.maxAmmo, st.ammo[id] || 0);
    }
    this._reloading = false;
    this._reloadTimer = 0;
    if (Game.UI) Game.UI.updateHUD();
  },

  reload() {
    const st = Game.State;
    const def = this.defs[this.current];
    if (!def || def.ammo === -1 || this._reloading) return;
    if (!st.ammo || !st.ammo[this.current + '_clip']) return;
    this._reloading = true;
    this._reloadTimer = this.current === 'shotgun' ? 2.0 : 1.2;
    if (Game.Audio) Game.Audio.playUI('click');
  },

  fire(owner, origin, dir) {
    const st = Game.State;
    const def = this.defs[this.current];
    if (!def || !origin) return false;

    // Melee
    if (def.type === 'melee') {
      this._comboHits++; this._comboTimer = 0.8;
      const comboDmg = def.damage * (this._comboHits >= 3 ? 2 : 1);
      let hit = false;
      if (Game.FX) Game.FX.meleeSwing(origin, dir, this.current === 'bat');
      // Check NPCs
      if (Game.NPC) {
        for (const npc of Game.NPC.list) {
          if (Math.hypot(npc.pos.x - origin.x, npc.pos.z - origin.z) < def.range) {
            Game.NPC.damage(npc, comboDmg, owner);
            hit = true; break;
          }
        }
      }
      if (Game.Audio) Game.Audio.playUI('click');
      if (Game.FX) Game.FX.muzzle(origin, dir);
      return hit;
    }

    // Check ammo
    const clipKey = this.current + '_clip';
    if (!st.ammo) st.ammo = {};
    if (st.ammo[clipKey] === undefined) st.ammo[clipKey] = def.ammo;
    if (st.ammo[clipKey] <= 0) { this.reload(); return false; }

    if (this._reloading) return false;
    st.ammo[clipKey]--;

    if (Game.Audio) Game.Audio.playShot(this.current, 1);
    if (Game.FX) Game.FX.muzzle(origin, dir);
    if (this.current === 'flamethrower') {
      for (let i=1;i<=9;i++) {
        const d=i*3.8;
        const pos={x:origin.x+dir.x*d,y:1.15,z:origin.z+dir.z*d};
        if (i%2===0 && Game.FX) Game.FX.spark(pos,{x:0,y:1,z:0});
        if (Game.FX) Game.FX.smoke(pos);
      }
      if (Game.FX) Game.FX.flame(origin,dir);
    }

    const spread = def.spread;
    const shotCount = def.type === 'ranged' && this.current === 'shotgun' ? 6 : 1;

    for (let s = 0; s < shotCount; s++) {
      const dx = dir.x + (Math.random() - 0.5) * spread;
      const dz = dir.z + (Math.random() - 0.5) * spread;
      const len = Math.hypot(dx, dz) || 1;
      this._castBullet(origin, { x: dx / len, z: dz / len }, def, owner);
    }

    // Throw weapons
    if (def.type === 'throw' || def.type === 'rocket') {
      this._throwProjectile(origin, dir, def);
    }

    if (Game.State.stats) Game.State.stats.shooting = Math.min(100, (Game.State.stats.shooting || 0) + 0.1);
    return true;
  },

  _castBullet(origin, dir, def, owner) {
    if (!Game.World) return;
    const maxDist = def.range;
    const stepSize = 0.8;
    const steps = Math.ceil(maxDist / stepSize);

    for (let i = 1; i <= steps; i++) {
      const t = i * stepSize;
      const x = origin.x + dir.x * t;
      const z = origin.z + dir.z * t;
      const y = (origin.y || 1.2) - t * t * 0.01;

      if (Game.World.checkCollision(x, z, 0.12).hit) {
        if (Game.FX) Game.FX.spark({ x, y: y > 0 ? y : 0.1, z });
        this._addTracer(origin, dir, t);
        return;
      }

      // NPC hit
      if (Game.NPC) {
        for (let j = Game.NPC.list.length - 1; j >= 0; j--) {
          const npc = Game.NPC.list[j];
          if (Math.hypot(x - npc.pos.x, z - npc.pos.z) < 0.9) {
            const isHead = y > 1.4;
            Game.NPC.damage(npc, def.damage * (isHead ? 2.5 : 1), owner);
            if (isHead && Game.FX) Game.FX.slowmo(0.3, 0.6);
            if (Game.FX) Game.FX.spark({ x, y: y > 0 ? y : 0.1, z });
            if (Game.Police && owner === 'player') Game.Police.addWanted(1);
            this._addTracer(origin, dir, t);
            return;
          }
        }
      }
      // Police hit
      if (Game.Police) {
        for (const cop of Game.Police.units) {
          const r = cop.isCar ? 2.2 : 1;
          if (Math.hypot(x - cop.pos.x, z - cop.pos.z) < r) {
            Game.Police.damageUnit(cop, def.damage, owner);
            if (Game.FX) Game.FX.spark({ x, y: 0.5, z });
            this._addTracer(origin, dir, t);
            return;
          }
        }
      }
      // Vehicle hit
      if (Game.Vehicle) {
        for (const v of Game.Vehicle.list) {
          if (v === Game.State.inVehicle) continue;
          if (Game.Vehicle.pointInCar(v, x, z, 0.1)) {
            Game.Vehicle.damage(v, def.damage * 0.6, 'player', 'body');
            if (Game.FX) Game.FX.spark({ x, y: 0.6, z });
            this._addTracer(origin, dir, t);
            return;
          }
        }
      }
    }
    this._addTracer(origin, dir, maxDist);
  },

  _addTracer(origin, dir, distance) {
    if (!Game.World || !Game.World.scene || distance <= 0) return;
    this._tracers = this._tracers || [];
    if (this._tracers.length >= 80) {
      const old = this._tracers.shift();
      Game.Pool.dispose(old.mesh);
    }
    const colors = { pistol:0xffd43b, smg:0x36f1cd, shotgun:0xff3b30, flamethrower:0xff7b18 };
    const color = colors[this.current] || 0xffbe0b;
    const mesh = new THREE.Group();
    if (this.current === 'pistol') {
      const tip=new THREE.Mesh(Game.Pool.cone(0.22,0.9,8),Game.Pool.basic(color));
      tip.rotation.x=-Math.PI/2;tip.position.z=-0.42;mesh.add(tip);
      const casing=new THREE.Mesh(Game.Pool.cyl(0.17,0.17,0.32,8),Game.Pool.basic(0xff9f1c));
      casing.rotation.x=Math.PI/2;casing.position.z=0.16;mesh.add(casing);
    } else if (this.current === 'smg') {
      for(let i=0;i<3;i++){
        const bead=new THREE.Mesh(Game.Pool.sphere(0.23,8),Game.Pool.basic(color));
        bead.position.set((i-1)*0.22,0,-0.65+i*0.38);mesh.add(bead);
      }
      const streak=new THREE.Mesh(Game.Pool.cyl(0.1,0.1,1.5,7),Game.Pool.basic(0xd8fff8));
      streak.rotation.x=Math.PI/2;streak.position.z=-0.55;mesh.add(streak);
    } else if (this.current === 'shotgun') {
      const slug=new THREE.Mesh(Game.Pool.cyl(0.38,0.26,1.05,8),Game.Pool.basic(color));
      slug.rotation.x=Math.PI/2;slug.position.z=-0.2;mesh.add(slug);
      for(const x of [-0.28,0.28]){
        const pellet=new THREE.Mesh(Game.Pool.sphere(0.2,7),Game.Pool.basic(0xffc857));
        pellet.position.set(x,0,-0.62);mesh.add(pellet);
      }
    } else if (this.current === 'flamethrower') {
      const flame=new THREE.Mesh(Game.Pool.cone(0.46,2.4,9),Game.Pool.basic(color));
      flame.rotation.x=-Math.PI/2;flame.position.z=-0.9;mesh.add(flame);
      const ember=new THREE.Mesh(Game.Pool.sphere(0.28,8),Game.Pool.basic(0xffe66d));
      ember.position.z=0.35;mesh.add(ember);
    } else {
      const streak = new THREE.Mesh(Game.Pool.cyl(0.25, 0.25, 2.4, 8), Game.Pool.basic(color));
      streak.rotation.x = Math.PI / 2;
      streak.position.z = -0.7;
      mesh.add(streak);
      const core = new THREE.Mesh(Game.Pool.sphere(0.6, 10), Game.Pool.basic(color));
      core.position.z = 0.5;
      mesh.add(core);
    }
    mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    mesh.position.set(origin.x, origin.y || 1.2, origin.z);
    Game.World.scene.add(mesh);
    this._tracers.push({
      mesh,
      dir: { x: dir.x, z: dir.z },
      speed: 40,
      startY: origin.y || 1.2,
      distance,
      travelled: 0
    });
  },

  _throwProjectile(origin, dir, def, weaponId, ownerVehicle) {
    if (!Game.World || !Game.World.scene) return;
    const projectileId = weaponId || this.current;
    const color = projectileId === 'smoke' ? 0x777777 : (def.type === 'rocket' ? 0xff4400 : 0x444411);
    let mesh;
    let beacon = null;
    if (def.type === 'rocket') {
      mesh = new THREE.Group();
      const shell = new THREE.Mesh(Game.Pool.cyl(0.7,0.7,2.4,10),Game.Pool.lambert(0x30343a)); mesh.add(shell);
      const nose = new THREE.Mesh(Game.Pool.cone(0.7,1,10),Game.Pool.lambert(0xdd2200)); nose.position.z=-1.6; nose.rotation.x=-Math.PI/2; mesh.add(nose);
      const fins = new THREE.Mesh(Game.Pool.box(2,0.18,0.8),Game.Pool.lambert(0x888888)); fins.position.z=.9; mesh.add(fins);
    } else if (projectileId === 'mine') {
      mesh = new THREE.Group();
      const plate=new THREE.Mesh(Game.Pool.cyl(0.8,0.8,.3,12),Game.Pool.lambert(0x252525));mesh.add(plate);
      beacon = new THREE.Mesh(Game.Pool.sphere(.24,8),Game.Pool.basic(0xff2200)); beacon.position.y=.22; mesh.add(beacon);
      for(const x of [-0.48,0.48]){
        const sensor=new THREE.Mesh(Game.Pool.box(.12,.22,.12),Game.Pool.lambert(0x8c8c8c));
        sensor.position.set(x,.22,0);mesh.add(sensor);
      }
    } else if (projectileId === 'molotov') {
      mesh=new THREE.Group();
      const bottleMat=new THREE.MeshPhongMaterial({color:0x315c32,transparent:true,opacity:0.88,shininess:85});
      const body=new THREE.Mesh(Game.Pool.cyl(.34,.42,1.0,12),bottleMat);body.position.y=-.12;mesh.add(body);
      const shoulder=new THREE.Mesh(Game.Pool.cone(.34,.3,12),new THREE.MeshPhongMaterial({color:0x315c32,transparent:true,opacity:.88}));
      shoulder.position.y=.53;mesh.add(shoulder);
      const neck=new THREE.Mesh(Game.Pool.cyl(.13,.15,.28,10),Game.Pool.lambert(0x315c32));neck.position.y=.78;mesh.add(neck);
      const rag=new THREE.Mesh(Game.Pool.cone(.12,.65,7),Game.Pool.basic(0xff7a18));rag.position.set(0,1.1,-.05);rag.rotation.x=-.45;mesh.add(rag);
      const flame=new THREE.Mesh(Game.Pool.sphere(.16,8),Game.Pool.basic(0xffdd55));flame.position.set(0,1.35,-.12);mesh.add(flame);
    } else if (projectileId === 'grenade') {
      mesh=new THREE.Group();
      const casing=new THREE.Mesh(Game.Pool.sphere(.43,8),Game.Pool.lambert(0x596b39));mesh.add(casing);
      const band=new THREE.Mesh(Game.Pool.cyl(.44,.44,.12,10),Game.Pool.lambert(0x252a22));band.position.y=.12;mesh.add(band);
      const neck=new THREE.Mesh(Game.Pool.cyl(.13,.13,.22,8),Game.Pool.lambert(0xa6a27d));neck.position.y=.43;mesh.add(neck);
      const pin=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,6,12),Game.Pool.lambert(0xc8c8bd));pin.position.set(.22,.38,0);mesh.add(pin);
    } else if (projectileId === 'smoke') {
      mesh=new THREE.Group();
      const can=new THREE.Mesh(Game.Pool.cyl(.32,.32,.85,10),Game.Pool.lambert(0x56606a));mesh.add(can);
      for(const y of [-.22,.22]){
        const band=new THREE.Mesh(Game.Pool.cyl(.34,.34,.08,10),Game.Pool.lambert(0xcbd1d7));band.position.y=y;mesh.add(band);
      }
    } else {
      mesh = new THREE.Mesh(Game.Pool.sphere(projectileId==='smoke'?0.9:0.75,12),Game.Pool.basic(color));
    }
    mesh.position.set(origin.x, origin.y || 1.2, origin.z);
    Game.World.scene.add(mesh);
    const speed = def.type === 'rocket' ? 48 : 20;
    const proj = {
      mesh, pos: mesh.position,       dir: { x: dir.x, z: dir.z },
      speed, throwDistance: projectileId === 'mine' ? (def.throwDistance || 18) : Infinity,
      travelled:0, life: projectileId === 'mine' ? Infinity : def.type === 'rocket' ? def.range / speed : 5,
      def, weaponId:projectileId, beacon, armed: false,
      vy: def.type === 'throw' ? 10 : 0, ownerVehicle, exploded: false
    };
    if (def.type === 'rocket') mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    this._projectiles = this._projectiles || [];
    this._projectiles.push(proj);
  },

  update(dt) {
    if (this._reloading) {
      this._reloadTimer -= dt;
      if (this._reloadTimer <= 0) {
        this._reloading = false;
        const st = Game.State;
        if (st && st.ammo) {
          const def = this.defs[this.current];
          if (def) {
            const clipKey = this.current + '_clip';
            const rsvKey = this.current;
            const need = def.ammo - (st.ammo[clipKey] || 0);
            const avail = st.ammo[rsvKey] || 0;
            const refill = Math.min(need, avail);
            st.ammo[clipKey] = (st.ammo[clipKey] || 0) + refill;
            st.ammo[rsvKey] = avail - refill;
          }
        }
      }
    }
    if (this._comboTimer > 0) { this._comboTimer -= dt; if (this._comboTimer <= 0) this._comboHits = 0; }

    // Projectiles
    if (this._projectiles) {
      for (let i = this._projectiles.length - 1; i >= 0; i--) {
        const p = this._projectiles[i];
        const isMine = p.weaponId === 'mine';
        const isThrown = p.def.type === 'throw';
        if (p.life !== Infinity) p.life -= dt;
        if (isMine && p.armed) {
          p.pos.y = 0.12;
          p.mesh.rotation.y += dt * 1.5;
          if (p.beacon) p.beacon.visible = Math.sin(performance.now() * 0.008) > -0.2;
        } else {
          if (!isMine || p.travelled < p.throwDistance) {
            const step=p.speed*dt;
            p.pos.x += p.dir.x * step;
            p.pos.z += p.dir.z * step;
            p.travelled += step;
          }
          if (isThrown) { p.vy -= 18 * dt; p.pos.y += p.vy * dt; }
        }

        const groundY = Game.World && Game.World.getGroundY ? Game.World.getGroundY(p.pos.x, p.pos.z) : 0;
        const landed = isThrown && p.pos.y <= groundY + 0.12;
        if (landed) p.pos.y = groundY + 0.12;
        const worldHit = Game.World && Game.World.checkCollision(p.pos.x, p.pos.z, 0.3).hit && (!isThrown || landed);
        if (isMine && !p.armed && (p.pos.y <= 0.1 || worldHit)) {
          p.pos.y = 0.12;
          p.vy = 0;
          p.armed = true;
          continue;
        }
        if (p.pos.y < groundY + 0.1) p.pos.y = groundY + 0.1;

        let vehicleHit = false, npcHit = false, mineHit = false;
        if (Game.Vehicle) vehicleHit = Game.Vehicle.list.some(v => v !== p.ownerVehicle && !v.wrecked && Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < (p.weaponId === 'rocket' ? 2.2 : 1.4));
        if (Game.NPC) npcHit = Game.NPC.list.some(n => Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) < 1.1);
        if (isMine && p.armed) {
          const playerHit = !Game.State.inVehicle && Game.Player && Math.hypot(Game.Player.pos.x - p.pos.x, Game.Player.pos.z - p.pos.z) < 1;
          const policeHit = Game.Police && Game.Police.units.some(u => !u.isCar && Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z) < 1);
          mineHit = playerHit || npcHit || policeHit;
        }
        const hit = isMine ? mineHit : worldHit || vehicleHit || npcHit || landed || p.life <= 0;
        if (hit && !p.exploded) {
          p.exploded = true;
          if (p.weaponId === 'smoke' && Game.Police) {
            Game.State.wantedTimer = 0;
            Game.Police.searchZone = { x: p.pos.x, z: p.pos.z, radius:100, hidden: true, life: 24 };
            for (let s = 0; s < 72; s++) if (Game.FX) Game.FX.smoke({ x: p.pos.x + (Math.random()-0.5)*110, y: 1+Math.random()*10, z: p.pos.z + (Math.random()-0.5)*110 }, 10, 24);
          }
          const range = p.def.blastRadius || p.def.range;
          if (Game.FX && p.weaponId !== 'smoke') Game.FX.explosion({ x: p.pos.x, y: p.pos.y, z: p.pos.z }, range / 4);
          // Area damage
          if (Game.NPC) for (const npc of Game.NPC.list) if (Math.hypot(npc.pos.x - p.pos.x, npc.pos.z - p.pos.z) < range) Game.NPC.damage(npc, p.def.damage, 'player');
          if (Game.Police) for (const cop of Game.Police.units) if (Math.hypot(cop.pos.x - p.pos.x, cop.pos.z - p.pos.z) < range) Game.Police.damageUnit(cop, p.def.damage, 'player');
          if (Game.Vehicle) for (const v of Game.Vehicle.list) if (v !== p.ownerVehicle && Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < range) Game.Vehicle.damage(v, p.def.damage, 'player', 'body');
          if (Game.Player && Math.hypot(Game.Player.pos.x - p.pos.x, Game.Player.pos.z - p.pos.z) < range) Game.Player.damage(p.def.damage * 0.5, 'explosion');
          Game.Pool.dispose(p.mesh);
          this._projectiles.splice(i, 1);
        }
      }
    }

    if (this._tracers) {
      for (let i = this._tracers.length - 1; i >= 0; i--) {
        const tracer = this._tracers[i];
        const step = Math.min(tracer.speed * dt, tracer.distance - tracer.travelled);
        tracer.mesh.position.x += tracer.dir.x * step;
        tracer.mesh.position.z += tracer.dir.z * step;
        tracer.travelled += step;
        tracer.mesh.position.y = Math.max(0.1, tracer.startY - tracer.travelled * tracer.travelled * 0.01);
        if (tracer.travelled >= tracer.distance) {
          Game.Pool.dispose(tracer.mesh);
          this._tracers.splice(i, 1);
        }
      }
    }
  }
};

// END OF FILE
