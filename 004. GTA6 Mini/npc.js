window.Game = window.Game || {};

Game.NPC = {
  list: [],
  fallen: [],
  gangs: [
    { name: 'Los Carnales', color: 0xff2200, minX: -160, maxX: -80, minZ: -160, maxZ: -80 },
    { name: 'Vice Lords',   color: 0x0033ff, minX:   60, maxX: 160, minZ:  -80, maxZ:  80 },
    { name: 'Beach Crew',   color: 0x00cc44, minX:  100, maxX: 180, minZ:  60, maxZ: 180 }
  ],
  _maxPeds: 24,
  _spawnTimer: 0,
  _pedTypes: [
    { name:'출근자',   shirt: 0x334455, pants: 0x222233, speed: 3.5, behavior: 'commute' },
    { name:'조거',     shirt: 0xff6633, pants: 0x222222, speed: 6.0, behavior: 'jog' },
    { name:'관광객',   shirt: 0xffee00, pants: 0x334499, speed: 2.5, behavior: 'tourist' },
    { name:'서퍼',     shirt: 0x00ccff, pants: 0xff8800, speed: 4.0, behavior: 'surfer' },
    { name:'벤치휴식', shirt: 0x888888, pants: 0x444444, speed: 0.5, behavior: 'bench' },
    { name:'갱단순찰', shirt: 0xff0000, pants: 0x111111, speed: 3.0, behavior: 'gang' },
    { name:'노점상',   shirt: 0xddbb00, pants: 0x665522, speed: 1.0, behavior: 'vendor' },
    { name:'응급구조원',shirt: 0xffffff, pants: 0x2255ff, speed: 5.0, behavior: 'ems' },
    { name:'불량배', shirt: 0x111111, pants: 0x550000, speed: 5.2, behavior: 'gang' },
    { name:'할머니', shirt: 0xddddcc, pants: 0x7777aa, speed: 2.0, behavior: 'elder' },
    { name:'학생', shirt: 0x88ccff, pants: 0x222288, speed: 4.8, behavior: 'student' },
    { name:'양아치', shirt: 0x222222, pants: 0x992233, speed: 5.6, behavior: 'bully' },
    { name:'술취한 시민', shirt: 0x6655aa, pants: 0x333333, speed: 1.8, behavior: 'drunk' },
    { name:'야구방망이 무장', shirt: 0xffaa22, pants: 0x333333, speed: 4.2, behavior: 'bat' },
    { name:'권총 보유 시민', shirt: 0x3344aa, pants: 0x111111, speed: 4.0, behavior: 'gun' },
    { name:'경찰관', shirt: 0x1d4ed8, pants: 0x0f172a, speed: 5.0, behavior: 'cop' },
    { name:'소방관', shirt: 0xff2200, pants: 0x332211, speed: 4.8, behavior: 'fire' }
  ],

  init() {
    for (const npc of this.list) Game.Pool.dispose(npc.mesh);
    for (const c of this.fallen) Game.Pool.dispose(c.mesh);
    this.list = []; this.fallen = []; this._spawnTimer = 0;
    const count = Game.Config ? (Game.Config.maxPeds || this._maxPeds) : this._maxPeds;
    for (let i = 0; i < count; i++) this._spawnOne();
  },

  _spawnOne(forcedPos) {
    const P = Game.Pool;
    const type = Game.Util.pick(this._pedTypes);
    const shirtColor = type.behavior === 'gang' ? Game.Util.pick(this.gangs).color : type.shirt;

    const mesh = Game.Player ? Game.Player.createHumanoid(shirtColor, type.pants, false) :
      (() => { const g = new THREE.Group(); return g; })();
    if (!mesh) return;
    if (type.behavior === 'gun') {
      const gun = new THREE.Mesh(P.box(0.12,0.12,0.55),P.lambert(0x111111)); gun.position.set(0.42,1.05,-0.3); mesh.add(gun);
    }
    if (type.behavior === 'bat') {
      const bat = new THREE.Mesh(P.cyl(0.07,0.11,1.2,6),P.lambert(0xcaa472)); bat.position.set(0.55,0.9,-0.2); bat.rotation.z=0.8; mesh.add(bat);
    }
    if (type.behavior === 'cop') {
      const helmet=new THREE.Mesh(P.sphere(.34,12),P.lambert(0x10254a));helmet.scale.y=.55;helmet.position.set(0,2.02,-.02);mesh.add(helmet);
      const badge=new THREE.Mesh(P.box(.18,.22,.06),P.basic(0xffdc63));badge.position.set(.38,1.2,-.22);mesh.add(badge);
      for(const x of [-.16,.16]){const visor=new THREE.Mesh(P.box(.22,.055,.04),P.basic(0x050505));visor.position.set(x,1.73,-.29);mesh.add(visor);}
      const holster=new THREE.Mesh(P.box(.18,.32,.12),P.lambert(0x111111));holster.position.set(.48,.85,.05);mesh.add(holster);
    }

    let x = 0, z = 0;
    if (forcedPos) { x = forcedPos.x + (Math.random() - 0.5) * 20; z = forcedPos.z + (Math.random() - 0.5) * 20; }
    else {
      for (let t = 0; t < 30; t++) {
        const tx = (Math.random() - 0.5) * 320, tz = (Math.random() - 0.5) * 320;
        const pp = Game.Player && Game.Player.pos ? Game.Player.pos : { x: 0, z: 0 };
        if (Math.hypot(tx - pp.x, tz - pp.z) > 20 && !Game.World.checkCollision(tx, tz, 1.2).hit) { x = tx; z = tz; break; }
      }
    }

    mesh.position.set(x, 0, z);
    Game.World.scene.add(mesh);

    // Check gang territory
    let gang = null;
    for (const gg of this.gangs) {
      if (x >= gg.minX && x <= gg.maxX && z >= gg.minZ && z <= gg.maxZ) { gang = gg; break; }
    }

    this.list.push({
      mesh, pos: mesh.position, rotY: Math.random() * Math.PI * 2,
      hp: 40, maxHp: 40, speed: type.speed, behavior: type.behavior,
      gang, panicTimer: 0, turnTimer: 1 + Math.random() * 3,
      reportTimer: 0, state: 'idle', // 'idle'|'walk'|'flee'|'attack'|'report'
      type: type.name, _waitTimer: 0
    });
  },

  spawnAround(pos) { this._spawnOne(pos); },

  update(dt) {
    for (let i=this.fallen.length-1;i>=0;i--) {
      const c=this.fallen[i]; c.life-=dt;
      c.pos.y=Math.max(0,c.pos.y-dt*0.8);
      if(c.life<=0){Game.Pool.dispose(c.mesh);this.fallen.splice(i,1);}
    }
    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      this._spawnTimer = 2;
      const max = Game.Config ? (Game.Config.maxPeds || this._maxPeds) : this._maxPeds;
      if (this.list.length < max) this._spawnOne();
    }

    const pp = Game.Player && Game.Player.pos ? Game.Player.pos : null;
    const wanted = Game.State ? Game.State.wanted : 0;

    for (let i = 0; i < this.list.length; i++) {
      const npc = this.list[i];
      if (!npc || !npc.mesh) continue;

      // Cull distant
      if (pp && Math.hypot(npc.pos.x - pp.x, npc.pos.z - pp.z) > 180) {
        const idx = this.list.indexOf(npc);
        if (idx >= 0) { Game.Pool.dispose(npc.mesh); this.list.splice(idx, 1); i--; }
        continue;
      }

      // State machine
      const distToPlayer = pp ? Math.hypot(npc.pos.x - pp.x, npc.pos.z - pp.z) : 999;

      if (npc.panicTimer > 0) {
        npc.panicTimer -= dt;
        npc.state = 'flee';
      } else if (npc.behavior === 'gang' && npc.gang && pp && distToPlayer < 20) {
        npc.state = 'attack';
      } else if (npc.behavior === 'bench') {
        npc.state = 'idle';
        npc._waitTimer += dt;
      } else if (npc.behavior === 'drunk') {
        npc.state = 'walk';
        npc.rotY += Math.sin(performance.now() * 0.002 + i) * dt * 1.8;
      } else if (npc.behavior === 'elder') {
        npc.state = 'walk';
        npc.turnTimer -= dt * 0.5;
      } else if (['gun','bat','bully','cop'].includes(npc.behavior) && pp && distToPlayer < 18) {
        npc.state = npc.behavior === 'cop' ? 'report' : 'attack';
      } else {
        npc.state = 'walk';
        npc.turnTimer -= dt;
        if (npc.turnTimer <= 0) { npc.turnTimer = 2 + Math.random() * 4; npc.rotY += (Math.random() - 0.5) * 2.5; }
        if (npc.behavior === 'tourist' && Math.random() < dt * 0.1) { npc._waitTimer = 1; }
      }

      if (npc.behavior === 'gang' && Game.Police) {
        for (const cop of Game.Police.units) {
          if (Math.hypot(npc.pos.x-cop.pos.x,npc.pos.z-cop.pos.z)<18) {
            npc.state='attack';
            npc._fightTarget=cop;
            break;
          }
        }
      }

      let spd = 0;
      if (npc.state === 'flee') { npc.rotY = pp ? Math.atan2(npc.pos.x - pp.x, npc.pos.z - pp.z) + Math.PI : npc.rotY; spd = npc.speed * 1.4; }
      else if (npc._fightTarget && npc._fightTarget.hp>0) {
        const target=npc._fightTarget, dx=target.pos.x-npc.pos.x,dz=target.pos.z-npc.pos.z, d=Math.hypot(dx,dz);
        npc.rotY=Math.atan2(dx,dz); spd=d>4?npc.speed:0;
        if(d<2.2 && npc.reportTimer<=0){npc.reportTimer=1.2;Game.Police.damageUnit(target,3,'gang');}
      }
      else if (npc.state === 'attack' && pp) {
        npc.rotY = Math.atan2(pp.x - npc.pos.x, pp.z - npc.pos.z);
        spd = distToPlayer > 5 ? npc.speed : 0;
        if (['gun','cop'].includes(npc.behavior) && distToPlayer < 16 && npc.reportTimer <= 0) {
          npc.reportTimer = 1.8;
          if (Game.Player && Game.State) Game.Player.damage(npc.behavior === 'cop' ? 1 : 3, npc.behavior);
        }
        // Report to police
        if (npc.reportTimer <= 0 && wanted === 0) { npc.reportTimer = 10; if (Game.Police) Game.Police.addWanted(1); }
      }
      else if (npc.state === 'walk' && npc._waitTimer <= 0) { spd = npc.speed; }
      else if (npc._waitTimer > 0) { npc._waitTimer -= dt; }

      if (spd > 0) {
        const nx = npc.pos.x - Math.sin(npc.rotY) * spd * dt;
        const nz = npc.pos.z - Math.cos(npc.rotY) * spd * dt;
        const col = Game.World.checkCollision(nx, nz, 0.6);
        if (col.hit) npc.rotY += Math.PI * 0.6;
        npc.pos.x = col.x; npc.pos.z = col.z;
      }

      if (npc.reportTimer > 0) npc.reportTimer -= dt;
      npc.mesh.rotation.y = npc.rotY;
      const limbs=npc.mesh.userData.walkLimbs;
      if(limbs){
        npc.animTime=(npc.animTime||0)+dt*(spd>0?8:2);
        const swing=spd>0?Math.sin(npc.animTime)*Math.min(0.7,spd*0.1):0;
        limbs.arms[0].rotation.x=swing;limbs.arms[1].rotation.x=-swing;
        limbs.legs[0].rotation.x=-swing;limbs.legs[1].rotation.x=swing;
      }
    }
  },

  damage(npc, n, source) {
    if (!npc) return;
    npc.hp -= n;
    if (npc.hp <= 0) {
      const idx = this.list.indexOf(npc);
      if (idx >= 0) {
        npc.mesh.rotation.z = Math.PI / 2;
        npc.mesh.position.y = 0.45;
        this.fallen.push({mesh:npc.mesh,pos:npc.mesh.position,life:30});
        this.list.splice(idx, 1);
        if (source === 'player' && Game.Police) Game.Police.addWanted(1);
        if (Game.Player) Game.Player.respawnQueue.push(5);
        Game.Events.emit('kill', { victim: npc, by: source });
      }
    } else {
      npc.panicTimer = 5 + Math.random() * 3;
    }
  },

  alertCrime(type, pos) {
    for (const npc of this.list) {
      if (Math.hypot(npc.pos.x - pos.x, npc.pos.z - pos.z) < 30) npc.panicTimer = Math.max(npc.panicTimer, 8);
    }
    Game.Events.emit('crime', { type, pos });
  }
};

// END OF FILE
