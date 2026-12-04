window.Game = window.Game || {};

Game.Police = {
  units: [], roadblocks: [], searchZone: null,
  _flashTimer: 0, _flashRed: true, _clearTimer: 0, _spawnTimer: 0,
  _mats: null, _searchRadius: 0,
  _meteorTimer: 0, _meteors: [], _arrestTimer: 0,

  init() {
    for (const c of this.units) Game.Pool.dispose(c.mesh);
    this.units = []; this.roadblocks = []; this.searchZone = null;
    this._flashTimer = 0; this._flashRed = true; this._clearTimer = 0; this._spawnTimer = 0;
    for (const meteor of this._meteors) Game.Pool.dispose(meteor.mesh);
    this._meteors = []; this._meteorTimer = 0;
    this._arrestTimer = 0;
  },

  _m() {
    if (!this._mats) {
      const P = Game.Pool;
      this._mats = { rOn: P.basic(0xff1111), rOff: P.basic(0x440000), bOn: P.basic(0x1188ff), bOff: P.basic(0x001144) };
    }
    return this._mats;
  },

  addWanted(n) {
    if (Game.State.isGameOver) return;
    const defeats = Game.State.policeDefeats || 0;
    const maxWanted = defeats >= 50 ? 7 : defeats >= 10 ? 6 : 5;
    Game.State.wanted = Math.min(maxWanted, Game.State.wanted + n);
    Game.State.wantedTimer = 60;
    if (n > 0) Game.Events.emit('crime', { type: 'wanted', level: Game.State.wanted });
  },

  clearWanted() { Game.State.wanted = 0; Game.State.wantedTimer = 0; this._removeAll(); },

  _recordPoliceDefeat() {
    Game.State.policeDefeats = (Game.State.policeDefeats || 0) + 1;
    return Game.State.policeDefeats;
  },

  _removeAll() {
    for (const c of this.units) {
      if (c.vehicle && Game.Vehicle) {
        const idx = Game.Vehicle.list.indexOf(c.vehicle);
        if (idx >= 0) Game.Vehicle.list.splice(idx, 1);
      }
      Game.Pool.dispose(c.mesh);
    }
    this.units = [];
  },

  _findSpawn(minD, maxD, r) {
    const p = Game.Player.pos, W = Game.World, U = Game.Util;
    for (let t = 0; t < 30; t++) {
      const ang = Math.random() * Math.PI * 2, dist = minD + Math.random() * (maxD - minD);
      let x = p.x + Math.cos(ang) * dist, z = p.z + Math.sin(ang) * dist;
      const rx = U.nearest(W.roadsX, x), rz = U.nearest(W.roadsZ, z);
      const off = Math.random() < 0.5 ? 3.5 : -3.5;
      if (Math.abs(x - rx) < Math.abs(z - rz)) x = rx + off; else z = rz + off;
      if (x < -190 || x > 155 || z < -190 || z > 215) continue;
      if (W.checkCollision(x, z, r).hit) continue;
      if (Math.hypot(x - p.x, z - p.z) < minD * 0.8) continue;
      return { x, z };
    }
    return null;
  },

  _spawnCar(isSwat) {
    const s = this._findSpawn(50, 85, 2.2); if (!s) return;
    const type = isSwat ? 'swat' : 'police';
    const vehicle = Game.Vehicle ? Game.Vehicle.spawn(type, s.x, s.z, 0, { parked: false }) : null;
    if (!vehicle) return;
    vehicle.isPoliceUnit = true;
    const mesh = vehicle.mesh;
    const p = Game.Player.pos;
    const unit = { mesh, pos: mesh.position, vehicle, rotY: Math.atan2(s.x - p.x, s.z - p.z), speed: 0,
      hp: 55 + Game.State.wanted * 8, isCar: true, isSwat, shootCd: 2.2, hitCd: 0, type };
    this.units.push(unit);
    return unit;
  },

  _spawnFoot() {
    const s = this._findSpawn(32, 55, 0.8); if (!s) return;
    const mesh = Game.Player ? Game.Player.createHumanoid(0x1d4ed8, 0x0f172a, true) : null;
    if (!mesh) return;
    mesh.position.set(s.x, 0, s.z); Game.World.scene.add(mesh);
    const p = Game.Player.pos;
    const unit = { mesh, pos: mesh.position, rotY: Math.atan2(s.x - p.x, s.z - p.z), speed: 0,
      hp: 24 + Game.State.wanted * 3, isCar: false, shootCd: 2.2 + Math.random(), hitCd: 0 };
    this.units.push(unit);
    return unit;
  },

  _spawnTank() {
    if (!Game.Vehicle) return;
    const s = this._findSpawn(50, 85, 2.5); if (!s) return;
    const vehicle = Game.Vehicle.spawn('tank', s.x, s.z, 0, { parked:false });
    if (!vehicle) return;
    vehicle.isPolice = true; vehicle.isPoliceUnit = true; vehicle.isPoliceTank = true;
    this.units.push({ mesh:vehicle.mesh, pos:vehicle.pos, vehicle, rotY:0, speed:0,
      hp:500, isCar:true, isTank:true, shootCd:3.5, hitCd:0 });
  },

  _spawnRoadblock(w) {
    if (w < 3) return;
    const s = this._findSpawn(55, 90, 2); if (!s) return;
    // Two cars as barrier
    for (let i = -1; i <= 1; i += 2) {
      const mesh = Game.Vehicle ? Game.Vehicle._buildMesh('police', true) : null;
      if (!mesh) continue;
      mesh.position.set(s.x + i * 3, 0, s.z); mesh.rotation.y = Math.PI / 2;
      Game.World.scene.add(mesh);
      const col = { minX: s.x + i * 3 - 2.3, maxX: s.x + i * 3 + 2.3, minZ: s.z - 1.2, maxZ: s.z + 1.2 };
      Game.World.colliders.push(col);
      this.roadblocks.push({ mesh, col });
    }
  },

  hasLOS(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, dist = Math.hypot(dx, dz);
    const steps = Math.ceil(dist / 2.5);
    for (let i = 1; i < steps; i++) { const t = i / steps; if (Game.World.checkCollision(ax + dx * t, az + dz * t, 0.1).hit) return false; }
    return true;
  },

  _pickHead(cop, desired, look, r) {
    for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
      const a = desired + o;
      if (!Game.World.checkCollision(cop.pos.x - Math.sin(a) * look, cop.pos.z - Math.cos(a) * look, r).hit) return a;
    }
    return desired + Math.PI;
  },

  damageUnit(u, n, source) {
    u.hp -= n;
    if (Game.State.wanted > 0) Game.State.wantedTimer = 60;
    if (u.hp <= 0) {
      const idx = this.units.indexOf(u);
      if (idx >= 0) this.units.splice(idx, 1);
      if (u.vehicle && Game.Vehicle) {
        const vehicleIdx = Game.Vehicle.list.indexOf(u.vehicle);
        if (vehicleIdx >= 0) {
          u.vehicle.wrecked = true; u.vehicle.wreckTimer = 8; u.vehicle._policeCounted = true;
          Game.Events.emit('vehicleWrecked', { vehicle:u.vehicle, byPlayer:source==='player' });
        }
      }
      Game.Pool.dispose(u.mesh);
      if (Game.Player) Game.Player.spawnPickup(u.pos.x, u.pos.z, 'armor');
      if (!u._policeCounted) {
        u._policeCounted = true;
        this._recordPoliceDefeat();
      }
      if (source === 'player') this.addWanted(1);
      Game.Events.emit('kill', { victim: u, by: source || 'player' });
    }
  },

  damagePlayer(n, source) {
    if (Game.Player) Game.Player.damage(n, source || 'police');
  },

  _updateMeteors(dt, active) {
    if (!active) {
      for (const meteor of this._meteors) Game.Pool.dispose(meteor.mesh);
      this._meteors = [];
      this._meteorTimer = 0;
      return;
    }

    this._meteorTimer -= dt;
    if (this._meteorTimer <= 0 && Game.Player && Game.World && Game.World.scene) {
      this._meteorTimer = 4 + Math.random() * 2;
      const p = Game.Player.pos, x = p.x + (Math.random() - 0.5) * 55, z = p.z + (Math.random() - 0.5) * 55;
      const mesh = new THREE.Group();
      const core = new THREE.Mesh(Game.Pool.sphere(1.05, 10), Game.Pool.basic(0xff6a00));
      const tail = new THREE.Mesh(Game.Pool.cone(0.65, 5, 8), Game.Pool.basic(0xffcf33));
      tail.position.y = 2.4; tail.rotation.x = Math.PI;
      mesh.add(core); mesh.add(tail); mesh.position.set(x, 58, z);
      Game.World.scene.add(mesh);
      this._meteors.push({ mesh, pos:mesh.position, vx:(p.x-x)*0.08, vz:(p.z-z)*0.08, speed:30 });
    }

    for (let i=this._meteors.length-1;i>=0;i--) {
      const meteor=this._meteors[i];
      meteor.pos.x+=meteor.vx*dt; meteor.pos.z+=meteor.vz*dt; meteor.pos.y-=meteor.speed*dt;
      const ground=Game.World.getGroundY?Game.World.getGroundY(meteor.pos.x,meteor.pos.z):0;
      if(meteor.pos.y>ground)continue;
      const pos={x:meteor.pos.x,y:ground+0.5,z:meteor.pos.z};
      if(Game.FX)Game.FX.explosion(pos,4);
      if(Game.Player&&Math.hypot(Game.Player.pos.x-pos.x,Game.Player.pos.z-pos.z)<6)Game.Player.damage(70,'meteor');
      if(Game.NPC)for(const npc of Game.NPC.list.slice())if(Math.hypot(npc.pos.x-pos.x,npc.pos.z-pos.z)<6)Game.NPC.damage(npc,120,'meteor');
      for(const cop of this.units.slice())if(Math.hypot(cop.pos.x-pos.x,cop.pos.z-pos.z)<6)this.damageUnit(cop,120,'meteor');
      if(Game.Vehicle)for(const v of Game.Vehicle.list)if(!v.wrecked&&Math.hypot(v.pos.x-pos.x,v.pos.z-pos.z)<6)Game.Vehicle.damage(v,180,'police','body');
      Game.Pool.dispose(meteor.mesh);this._meteors.splice(i,1);
    }
  },

  update(dt) {
    const St = Game.State, U = Game.Util, w = Math.floor(St.wanted);
    if (this.searchZone && this.searchZone.hidden) {
      this.searchZone.life -= dt;
      if (this.searchZone.life <= 0) this.searchZone = null;
      St.wantedTimer = Math.max(St.wantedTimer, 8);
    }

    if (St.wanted > 0) {
      St.wantedTimer -= dt;
      if (St.wantedTimer <= 0) { this.clearWanted(); }
    }

    if (Game.Audio) Game.Audio.playSiren(w > 0, dt);
    this._updateMeteors(dt, w >= 6 && !St.isGameOver);

    // Flash lights
    this._flashTimer += dt;
    if (this._flashTimer > 0.14) { this._flashTimer = 0; this._flashRed = !this._flashRed; }
    const m = this._m();

    // Spawn & dispatch based on wanted level
    if (w > 0) {
      this._clearTimer = 8;
      if (!St.isGameOver) {
        let cars = 0, foot = 0, tanks = 0;
        for (const c of this.units) { if (c.isTank) tanks++; else if (c.isCar) cars++; else foot++; }
        // Level-based caps
        const maxCars = Math.min(w, 5), maxFoot = Math.min(1 + w, 7);
        this._spawnTimer -= dt;
        if (this._spawnTimer <= 0) {
          this._spawnTimer = Math.max(1.2, 5 - w * 0.6);
          if (w >= 3 && this.roadblocks.length < 2) this._spawnRoadblock(w);
          if (w >= 7 && tanks < 1) this._spawnTank();
          if (cars < maxCars) this._spawnCar(w >= 3);
          else if (foot < maxFoot) this._spawnFoot();
        }
      }
    } else if (this.units.length > 0) {
      this._clearTimer -= dt;
      if (this._clearTimer <= 0) this._removeAll();
    }

    if (!Game.Player || !Game.Player.pos) return;
    const tp = Game.Player.pos;
    const nearbyOfficers = !St.inVehicle && w > 0
      ? this.units.filter(unit => !unit.isCar && Math.hypot(unit.pos.x-tp.x,unit.pos.z-tp.z)<2.8).length
      : 0;
    if (nearbyOfficers >= 3) {
      this._arrestTimer += dt;
      if (this._arrestTimer >= 2 && !St.isGameOver) {
        this._arrestTimer = 0;
        Game.Events.emit('arrested', { officers:nearbyOfficers });
        Game.Player.respawn('busted');
      }
    } else this._arrestTimer = 0;

    // Search zone (hide & seek)
    if (w > 0 && this._searchRadius <= 0) this._searchRadius = 60;
    if (this._searchRadius > 0) {
      this._searchRadius -= dt * 2;
      if (this._searchRadius <= 0) { this._searchRadius = 0; }
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const cop = this.units[i]; if (!cop) continue;
      if (cop.hitCd > 0) cop.hitCd -= dt;

      // Flash light
      if (cop.isCar && cop.mesh.userData.rLight) {
        cop.mesh.userData.rLight.material = this._flashRed ? m.rOn : m.rOff;
        cop.mesh.userData.bLight.material = this._flashRed ? m.bOff : m.bOn;
      }

      const dx = tp.x - cop.pos.x, dz = tp.z - cop.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 160) {
        Game.Pool.dispose(cop.mesh);
        if(cop.vehicle&&Game.Vehicle){const vi=Game.Vehicle.list.indexOf(cop.vehicle);if(vi>=0)Game.Vehicle.list.splice(vi,1);}
        this.units.splice(i, 1); continue;
      }
      if (w === 0 || St.isGameOver) { cop.speed *= Math.pow(0.2, dt); continue; }

      const smokeZone = this.searchZone && this.searchZone.hidden && Math.hypot(tp.x-this.searchZone.x, tp.z-this.searchZone.z) < this.searchZone.radius;
      if (smokeZone) {
        const sx=this.searchZone.x-cop.pos.x, sz=this.searchZone.z-cop.pos.z, sd=Math.hypot(sx,sz);
        if (sd > this.searchZone.radius * 0.4) {
          cop.rotY=Math.atan2(-sx,-sz);
          const pace=cop.isCar?10:4;
          cop.pos.x += -Math.sin(cop.rotY)*pace*dt;
          cop.pos.z += -Math.cos(cop.rotY)*pace*dt;
          cop.speed=pace;
        } else cop.speed=0;
        cop.mesh.rotation.y=cop.rotY;
        continue;
      }

      const desired = Math.atan2(-dx, -dz);

      if (cop.isTank) {
        cop.rotY=U.wrap(cop.rotY+Math.sign(U.angDiff(desired,cop.rotY))*Math.min(Math.abs(U.angDiff(desired,cop.rotY)),1.6*dt));
        if(dist>15) {
          const nx=cop.pos.x-Math.sin(cop.rotY)*7*dt, nz=cop.pos.z-Math.cos(cop.rotY)*7*dt;
          const col=Game.World.checkCollision(nx,nz,1.95);
          cop.pos.x=col.x;cop.pos.z=col.z;
        }
        cop.mesh.rotation.y=cop.rotY;
        cop.shootCd-=dt;
        if(dist<100 && cop.shootCd<=0 && Game.Weapons) {
          cop.shootCd=4;
          const dir={x:-Math.sin(cop.rotY),z:-Math.cos(cop.rotY)};
          Game.Weapons._throwProjectile({x:cop.pos.x+dir.x*4.8,y:2.8,z:cop.pos.z+dir.z*4.8},dir,Game.Weapons.defs.rocket,'rocket',cop.vehicle);
          if(Game.Audio)Game.Audio.playShot('rocket',0.8);
        }
        continue;
      }

      if (cop.isCar) {
        const head = this._pickHead(cop, desired, 10, 2.1);
        const diff = U.angDiff(head, cop.rotY);
        cop.rotY = U.wrap(cop.rotY + Math.sign(diff) * Math.min(Math.abs(diff), 3 * dt));
        const chaseMax = 18 + w * 1.4; if (dist > 10) cop.speed += (chaseMax - cop.speed) * Math.min(1, dt * 2.2); else cop.speed *= Math.pow(0.2, dt);
        const col = Game.World.checkCollision(cop.pos.x - Math.sin(cop.rotY) * cop.speed * dt, cop.pos.z - Math.cos(cop.rotY) * cop.speed * dt, 1.95);
        if (col.hit) cop.speed *= 0.5; cop.pos.x = col.x; cop.pos.z = col.z; cop.mesh.rotation.y = cop.rotY;
        if (dist < 3.6 && cop.hitCd <= 0) { cop.hitCd = 1.4; if (Game.Audio) Game.Audio.playCrash(10); this.damagePlayer(3 + w); if (St.inVehicle && Game.Vehicle) Game.Vehicle.damage(St.inVehicle, 3, 'police', 'body'); cop.speed = -5; }
      } else {
        const head = this._pickHead(cop, desired, 2.6, 0.9);
        const diff = U.angDiff(head, cop.rotY);
        cop.rotY = U.wrap(cop.rotY + Math.sign(diff) * Math.min(Math.abs(diff), 8 * dt));
        const rs = 5.5 + w * 0.35, target = dist > 10 ? rs : 0;
        cop.speed += (target - cop.speed) * Math.min(1, dt * 5);
        const col = Game.World.checkCollision(cop.pos.x - Math.sin(cop.rotY) * cop.speed * dt, cop.pos.z - Math.cos(cop.rotY) * cop.speed * dt, 0.75);
        cop.pos.x = col.x; cop.pos.z = col.z;
        cop.mesh.rotation.y = U.wrap(Math.atan2(-dx, -dz));
      }

      // Shoot
      cop.shootCd -= dt;
      const range = cop.isCar ? 36 : 30;
      if (dist < range && cop.shootCd <= 0 && this.hasLOS(cop.pos.x, cop.pos.z, tp.x, tp.z)) {
        cop.shootCd = Math.max(0.6, 2 - w * 0.22) + Math.random() * 0.3;
        if (Game.Audio) Game.Audio.playShot('pistol', 0.5);
        if (Math.random() < 0.12 + w * 0.025) {
          let vehicleHit = null;
          const samples = Math.max(1, Math.ceil(dist / 1.5));
          for (let step=1;step<=samples&&!vehicleHit;step++) {
            const t=step/samples, x=cop.pos.x+dx*t, z=cop.pos.z+dz*t;
            for(const vehicle of Game.Vehicle.list) {
              if(vehicle===cop.vehicle||vehicle.wrecked)continue;
              if(Game.Vehicle.pointInCar(vehicle,x,z,0.65)){vehicleHit=vehicle;break;}
            }
          }
          if (vehicleHit) Game.Vehicle.damage(vehicleHit, 14 + w * 3, 'police', 'body');
          else this.damagePlayer(2 + w * 0.4, 'police');
        }
      }
    }

    // Separation
    for (let i = 0; i < this.units.length; i++) {
      const a = this.units[i];
      for (let j = i + 1; j < this.units.length; j++) {
        const b = this.units[j];
        const r = (a.isCar || b.isCar) ? 3.2 : 1.2;
        const dx2 = a.pos.x - b.pos.x, dz2 = a.pos.z - b.pos.z, d = Math.hypot(dx2, dz2);
        if (d < r && d > 0.001) { const push = (r - d) * 0.5; a.pos.x += (dx2 / d) * push; a.pos.z += (dz2 / d) * push; b.pos.x -= (dx2 / d) * push; b.pos.z -= (dz2 / d) * push; }
      }
    }
  }
};

// END OF FILE
