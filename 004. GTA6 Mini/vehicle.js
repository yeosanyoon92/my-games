window.Game = window.Game || {};

Game.Vehicle = {
  list: [], fx: [], crashCd: 0,
  types: {
    sedan:   { w:2.2, h:0.9, l:4.4, mass:100, maxSpeed:34, accel:24, turn:2.3, hp:100, color:0xffbe0b },
    sports:  { w:2.2, h:0.75,l:4.4, mass:80,  maxSpeed:46, accel:34, turn:2.7, hp:80,  color:0xff2a85 },
    suv:     { w:2.4, h:1.1, l:4.8, mass:140, maxSpeed:30, accel:20, turn:2.0, hp:140, color:0x334455 },
    pickup:  { w:2.4, h:1.0, l:5.0, mass:130, maxSpeed:28, accel:18, turn:1.9, hp:130, color:0x665522 },
    bus:     { w:2.8, h:1.8, l:9.0, mass:300, maxSpeed:22, accel:12, turn:1.5, hp:300, color:0xffcc00 },
    taxi:    { w:2.2, h:0.9, l:4.4, mass:100, maxSpeed:30, accel:22, turn:2.2, hp:90,  color:0xffdd00 },
    moto:    { w:0.8, h:0.9, l:2.2, mass:40,  maxSpeed:50, accel:40, turn:3.5, hp:50,  color:0x222222 },
    boat:    { w:2.2, h:0.6, l:5.0, mass:120, maxSpeed:28, accel:18, turn:2.0, hp:100, color:0x0055aa },
    jetski:  { w:1.2, h:0.5, l:2.8, mass:60,  maxSpeed:36, accel:28, turn:3.0, hp:60,  color:0x00aaff },
    police:  { w:2.2, h:0.9, l:4.4, mass:100, maxSpeed:38, accel:28, turn:2.5, hp:120, color:0x1a1a3a },
    swat:    { w:2.6, h:1.4, l:5.5, mass:200, maxSpeed:28, accel:18, turn:1.8, hp:250, color:0x222233 },
    firetruck:{ w:3.0, h:2.2, l:8.5, mass:260, maxSpeed:24, accel:14, turn:1.4, hp:280, color:0xdd2200 },
    ambulance:{ w:2.6, h:2.0, l:6.2, mass:180, maxSpeed:32, accel:20, turn:1.9, hp:180, color:0xffffff },
    tank:    { w:3.4, h:2.2, l:7.2, mass:500, maxSpeed:18, accel:10, turn:1.2, hp:1000, color:0x4b5a32 },
    train:   { w:3.2, h:3.2, l:18,  mass:1200,maxSpeed:26, accel:8, turn:0.2, hp:800, color:0x445566 },
    bike:    { w:0.8, h:0.9, l:2.2, mass:40,  maxSpeed:58, accel:44, turn:3.8, hp:55,  color:0x222222 },
    scooter: { w:0.7, h:0.8, l:1.8, mass:30,  maxSpeed:38, accel:32, turn:4.0, hp:40,  color:0xffcc00 },
    limousine:{w:2.4,h:1.0,l:7.2,mass:180,maxSpeed:35,accel:20,turn:1.8,hp:150,color:0x111111},
    supercar:{w:2.1,h:0.7,l:4.6,mass:75,maxSpeed:68,accel:46,turn:3.0,hp:85,color:0x00ccff},
    camper:{w:2.7,h:2.4,l:7.0,mass:220,maxSpeed:24,accel:14,turn:1.7,hp:220,color:0xffeecc},
    horse:{w:1.2,h:2.0,l:3.0,mass:150,maxSpeed:20,accel:16,turn:2.8,hp:200,color:0x7a4a2a}
  },

  _CFG: ['sedan','sports','suv','pickup','taxi','bus','moto','bike','scooter','limousine','supercar','camper','ambulance','firetruck'],

  init() {
    for (const v of this.list) Game.Pool.dispose(v.mesh);
    this.list = []; this.fx = []; this.crashCd = 0;
    this.spawn('sports', 3.5, -5, 0, { parked: true });
    this.spawn('sedan',  -3.5, 12, Math.PI, { parked: true });
    this.spawn('taxi',   8, 8, Math.PI / 2, { parked: true });
    this._spawnTank();
    this._spawnTrain();
    for (let i = 0; i < 12; i++) this._spawnTraffic(this._CFG[i % this._CFG.length]);
  },

  _spawnTank() {
    const tank = this.spawn('tank', -25, 145, Math.PI / 2, { parked: false });
    tank.cruise = 10; tank.isTank = true;
  },

  _spawnTrain() {
    if (this.train) Game.Pool.dispose(this.train.mesh);
    const P = Game.Pool;
    const train = new THREE.Group();
    const carColors = [0xb9c4c8,0x31506a,0xb9c4c8,0x31506a];
    for (let i = 0; i < 7; i++) {
      const car = new THREE.Mesh(P.box(3.2,3.2,14),P.lambert(carColors[i%carColors.length]));
      car.position.z = i * 14; train.add(car);
      const roof = new THREE.Mesh(P.box(2.6,0.35,12),P.lambert(0x222a32)); roof.position.set(0,1.75,i*14); train.add(roof);
      for (const x of [-1.35,1.35]) for (let dz=-4;dz<=4;dz+=4) {
        const window = new THREE.Mesh(P.box(0.06,0.9,2),P.basic(i%2?0x65b9d8:0xffe09a)); window.position.set(x,0.55,i*14+dz); train.add(window);
      }
      for (const x of [-1.45,1.45]) for (let dz=-5;dz<=5;dz+=10) {
        const wheel = new THREE.Mesh(P.cyl(0.5,0.5,0.25,12),P.lambert(0x111111)); wheel.position.set(x,-1.25,i*14+dz); wheel.rotation.z=Math.PI/2; train.add(wheel);
      }
    }
    train.position.set(23,2,-200); Game.World.scene.add(train);
    this.train = { mesh:train, pos:train.position, progress:0, speed:7.5, route:'rect' };
  },

  _buildMesh(type, isPolice) {
    const P = Game.Pool, cfg = this.types[type] || this.types.sedan;
    const g = new THREE.Group();
    const col = isPolice ? 0x0f172a : cfg.color;

    if (type === 'moto') {
      const frame = new THREE.Mesh(P.box(0.4, 0.5, 2.0), P.lambert(col)); frame.position.y = 0.6; g.add(frame);
      const front = new THREE.Mesh(P.cyl(0.3, 0.3, 0.2, 12), P.lambert(0x111111)); front.position.set(0, 0.3, -1.0); front.rotation.z = Math.PI / 2; g.add(front);
      const rear  = new THREE.Mesh(P.cyl(0.3, 0.3, 0.2, 12), P.lambert(0x111111)); rear.position.set(0, 0.3, 1.0); rear.rotation.z = Math.PI / 2; g.add(rear);
      for(const z of [-1,1]){
        const hub=new THREE.Mesh(P.cyl(.12,.12,.23,10),P.basic(0xb8c3cc));hub.position.set(0,.3,z);hub.rotation.z=Math.PI/2;g.add(hub);
      }
      const seat=new THREE.Mesh(P.box(.48,.16,.72),P.lambert(0x171717));seat.position.set(0,.9,.16);g.add(seat);
      const bar=new THREE.Mesh(P.cyl(.055,.055,.9,8),P.lambert(0x777777));bar.position.set(0,1.05,-.8);bar.rotation.z=Math.PI/2;g.add(bar);
      const lamp=new THREE.Mesh(P.sphere(.18,10),P.basic(0xfff0a8));lamp.position.set(0,.76,-1.02);g.add(lamp);
    } else if (type === 'boat' || type === 'jetski') {
      const hull = new THREE.Mesh(P.box(cfg.w, 0.5, cfg.l), P.lambert(col)); hull.position.y = 0.25; g.add(hull);
      const deck = new THREE.Mesh(P.box(cfg.w - 0.4, 0.3, cfg.l - 1), P.lambert(0xddddcc)); deck.position.y = 0.6; g.add(deck);
      const windshield=new THREE.Mesh(P.box(cfg.w*.72,.55,.08),P.basic(0x72d9ed,{transparent:true,opacity:.55}));
      windshield.position.set(0,1.02,-.35);windshield.rotation.x=-.12;g.add(windshield);
      if(type==='boat'){
        for(const z of [-1.4,0,1.4]){
          const seat=new THREE.Mesh(P.box(cfg.w*.58,.18,.55),P.lambert(0x243b53));seat.position.set(0,.82,z);g.add(seat);
        }
        for(const x of [-cfg.w*.42,cfg.w*.42]){
          const rail=new THREE.Mesh(P.cyl(.035,.035,cfg.l-1,6),P.lambert(0xb9c2c8));rail.rotation.x=Math.PI/2;rail.position.set(x,.85,0);g.add(rail);
        }
      }
    } else if (type === 'tank') {
      const hull = new THREE.Mesh(P.box(3.4,1.2,6.2),P.lambert(0x4b5a32)); hull.position.y=1.1; g.add(hull);
      for (const x of [-1.75,1.75]) {
        for (let z=-2.2;z<=2.2;z+=1.1) {
          const track=new THREE.Mesh(P.cyl(0.72,0.72,0.45,16),P.lambert(0x151515)); track.position.set(x,0.72,z); track.rotation.z=Math.PI/2; g.add(track);
        }
      }
      const turret=new THREE.Mesh(P.cyl(1.25,1.45,1.1,16),P.lambert(0x596642));turret.position.y=2.25;g.add(turret);
      const barrel=new THREE.Mesh(P.cyl(0.16,0.16,4.8,12),P.lambert(0x252525));barrel.position.set(0,2.35,-3.8);barrel.rotation.x=Math.PI/2;g.add(barrel);
    } else if (type === 'firetruck' || type === 'swat') {
      const body = new THREE.Mesh(P.box(cfg.w, cfg.h, cfg.l), P.lambert(type==='firetruck'?0xcc1d1d:0x20283a)); body.position.y=1.1; g.add(body);
      for(let z=-cfg.l/2+1;z<=cfg.l/2-1;z+=1.8){
        const window=new THREE.Mesh(P.box(cfg.w+0.03,0.65,0.8),P.basic(type==='firetruck'?0x8ad4ff:0x466b8a));window.position.set(0,1.75,z);g.add(window);
      }
      if(type==='firetruck'){
        const ladder=new THREE.Mesh(P.box(0.18,0.12,7.8),P.lambert(0xd6d6c4));ladder.position.set(0,2.45,0);g.add(ladder);
        for(let z=-3;z<=3;z+=1.5){const rung=new THREE.Mesh(P.box(2.1,0.08,0.08),P.lambert(0xe1e1d2));rung.position.set(0,2.45,z);g.add(rung);}
        const tank=new THREE.Mesh(P.cyl(.75,.75,2.5,12),P.lambert(0xb7b7aa));tank.rotation.x=Math.PI/2;tank.position.set(0,2.05,.5);g.add(tank);
        for(const x of [-1.58,1.58]){
          for(const z of [-2.7,2.7]){
            const tire=new THREE.Mesh(P.wheel(),P.lambert(0x111111));tire.position.set(x,.5,z);g.add(tire);
            const hub=new THREE.Mesh(P.cyl(.22,.22,.35,12),P.basic(0xc3c7c9));hub.rotation.z=Math.PI/2;hub.position.set(x*1.03,.5,z);g.add(hub);
          }
          const mirror=new THREE.Mesh(P.box(.38,.1,.24),P.basic(0x88d9f0));mirror.position.set(x*1.08,2.05,-3.35);g.add(mirror);
        }
        for(const x of [-.65,.65]){
          const beacon=new THREE.Mesh(P.cyl(.18,.18,.22,10),P.basic(x<0?0xff3322:0x2277ff));beacon.position.set(x,2.35,-2.8);g.add(beacon);
        }
      } else {
        for(const x of [-0.55,0.55]){const light=new THREE.Mesh(P.box(0.7,0.22,0.28),P.basic(x<0?0xff1111:0x2266ff));light.position.set(x,2.35,-0.2);g.add(light);}
        for(let z=-2;z<=2;z+=1.2){const armor=new THREE.Mesh(P.box(cfg.w+0.12,0.8,0.22),P.lambert(0x111827));armor.position.set(0,1.25,z);g.add(armor);}
        for(const x of [-1.42,1.42])for(const z of [-1.7,1.7]){
          const tire=new THREE.Mesh(P.wheel(),P.lambert(0x101010));tire.position.set(x,.52,z);g.add(tire);
        }
      }
    } else {
      const body = new THREE.Mesh(P.box(cfg.w, type === 'bus' ? 1.8 : (type === 'suv' ? 1.1 : 0.9), cfg.l), P.lambert(col));
      body.position.y = 0.68; g.add(body);
      const cabH = type === 'bus' ? 1.5 : (type === 'suv' ? 0.9 : 0.68);
      const cabL = type === 'bus' ? 7.0 : (type === 'suv' ? 2.8 : 2.4);
      const cabin = new THREE.Mesh(P.box(cfg.w - 0.3, cabH, cabL), P.lambert(isPolice ? 0xffffff : 0x111827));
      cabin.position.set(0, body.position.y + cabH / 2 + 0.3, 0); g.add(cabin);
      for (const side of [-1,1]) {
        const doorLine=new THREE.Mesh(P.box(.018,cabH*.75,.018),P.basic(isPolice?0x0b1b39:0x334155));
        doorLine.position.set(side*(cfg.w/2+.012),body.position.y+cabH*.45,0);g.add(doorLine);
        const handle=new THREE.Mesh(P.box(.05,.08,.32),P.lambert(0x111111));handle.position.set(side*(cfg.w/2+.04),1.18,-.45);g.add(handle);
      }
      const grille=new THREE.Mesh(P.box(cfg.w*.58,.32,.08),P.lambert(0x090909));grille.position.set(0,.68,-cfg.l/2-.04);g.add(grille);

      for (const sx of [-cfg.w / 2 + 0.1, cfg.w / 2 - 0.1]) {
        const hl = new THREE.Mesh(P.box(0.1, 0.2, 0.45), P.basic(0x00f0ff)); hl.position.set(sx, 0.7, -cfg.l / 2 + 0.1); g.add(hl);
        const tl = new THREE.Mesh(P.box(0.1, 0.2, 0.5), P.basic(0xff2a85)); tl.position.set(sx, 0.7, cfg.l / 2 - 0.1); g.add(tl);
      }
      if (isPolice) {
        const rLight = new THREE.Mesh(P.box(0.65, 0.22, 0.35), P.basic(0xff1111));
        rLight.position.set(-0.4, cabin.position.y + cabH / 2 + 0.1, 0.1); g.add(rLight);
        const bLight = new THREE.Mesh(P.box(0.65, 0.22, 0.35), P.basic(0x001144));
        bLight.position.set(0.4, cabin.position.y + cabH / 2 + 0.1, 0.1); g.add(bLight);
        g.userData.rLight = rLight; g.userData.bLight = bLight;
      }
      const wR = cfg.w / 2 + 0.12;
      for (const wx of [-wR, wR]) for (const wz of [-cfg.l * 0.3, cfg.l * 0.3]) {
        const w = new THREE.Mesh(P.wheel(), P.lambert(0x09090b)); w.position.set(wx, 0.42, wz); g.add(w);
        const hub=new THREE.Mesh(P.cyl(.19,.19,.34,12),P.basic(0xb6c1ca));hub.rotation.z=Math.PI/2;hub.position.set(wx*1.025,.42,wz);g.add(hub);
      }
      const glass=P.basic(0x79c8df,{transparent:true,opacity:.48});
      const windshield=new THREE.Mesh(P.box(cfg.w*.72,Math.max(.3,cabH*.56),.07),glass);
      windshield.position.set(0,cabin.position.y,-cabL*.27);g.add(windshield);
      const rearGlass=new THREE.Mesh(P.box(cfg.w*.68,Math.max(.28,cabH*.48),.06),glass);
      rearGlass.position.set(0,cabin.position.y,cabL*.3);g.add(rearGlass);
      for(const side of [-1,1]){
        const mirror=new THREE.Mesh(P.box(.28,.11,.34),P.basic(0x8ddbef));
        mirror.position.set(side*(cfg.w*.52),cabin.position.y+.08,-cabL*.34);g.add(mirror);
        const mirrorArm=new THREE.Mesh(P.box(.16,.06,.24),P.lambert(0x262b30));
        mirrorArm.position.set(side*(cfg.w*.48),cabin.position.y+.01,-cabL*.31);g.add(mirrorArm);
      }
      for(let x=-cfg.w*.22;x<=cfg.w*.22;x+=cfg.w*.22){
        const slat=new THREE.Mesh(P.box(.06,.06,.04),P.lambert(0x69727b));
        slat.position.set(x,.68,-cfg.l/2-.07);g.add(slat);
      }
    }
    return g;
  },

  spawn(type, x, z, rotY, opts) {
    const o = opts || {}, cfg = this.types[type] || this.types.sedan;
    const isPolice = type === 'police' || type === 'swat';
    const mesh = this._buildMesh(type, isPolice);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    Game.World.scene.add(mesh);
    const v = {
      mesh, pos: mesh.position, rotY: rotY || 0, speed: 0,
      steer: 0, driftAngle: 0, maxSpeed: cfg.maxSpeed, accel: cfg.accel, turn: cfg.turn,
      type, isPolice, hp: cfg.hp, maxHp: cfg.hp, wrecked: false, wreckTimer: 0,
      idle: o.parked ? 1e9 : 0, cruise: 10 + Math.random() * 5, turnTarget: null,
      turnCd: 0, blockedT: 0, pass: 0, hitCd: 0, smokeTimer: 0,
      damage_body: 0, damage_glass: 0, tire_fl: 0, tire_fr: 0, tire_rl: 0, tire_rr: 0,
      radio: 0, occupied: o.parked ? false : true, emptyTimer: o.parked ? -1 : 60, ejectionTimer: 0, specialCd: 0
    };
    this.list.push(v);
    return v;
  },

  _spawnTraffic(type) {
    const W = Game.World, pp = Game.Player && Game.Player.pos ? Game.Player.pos : { x: 0, z: 0 };
    for (let t = 0; t < 40; t++) {
      const horiz = Math.random() < 0.5, dir = Math.random() < 0.5 ? 1 : -1;
      const rotY = horiz ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
      let x, z;
      if (horiz) { const r = Game.Util.pick(W.roadsZ); x = -180 + Math.random() * 320; z = r + dir * 3.5; }
      else { const r = Game.Util.pick(W.roadsX); x = r + dir * 3.5; z = -180 + Math.random() * 360; }
      if (Math.hypot(x - pp.x, z - pp.z) < 30) continue;
      let ok = true;
      for (const o of this.list) if (Math.hypot(o.pos.x - x, o.pos.z - z) < 9) { ok = false; break; }
      if (!ok || W.checkCollision(x, z, 2).hit) continue;
      return this.spawn(type, x, z, rotY);
    }
    return null;
  },

  enter(v) {
    Game.State.inVehicle = v;
    v.idle = 0; v.turnTarget = null; v.emptyTimer = 0;
    if (v.occupied && Game.NPC) {
      const mesh = Game.Player.createHumanoid(0x556677,0x222233,false);
      const side = v.pos.x + Math.cos(v.rotY)*2.8;
      const sideZ = v.pos.z - Math.sin(v.rotY)*2.8;
      mesh.position.set(side,1.4,sideZ); mesh.rotation.z=-1.2;
      Game.World.scene.add(mesh);
      this.ejections = this.ejections || [];
      this.ejections.push({mesh,pos:mesh.position,life:30});
      if (Game.Audio) Game.Audio.playCrash(4);
    }
    v.occupied = true;
    if (Game.Player) Game.Player.mesh.visible = false;
    if (v.radio !== undefined && Game.Audio) Game.Audio.setRadio(v.radio || 0);
    Game.Events.emit('enterVehicle', { vehicle: v });
  },

  exit() {
    const v = Game.State.inVehicle; if (!v) return;
    Game.State.inVehicle = null;
    v.idle = 20; v.steer = 0; v.occupied = false; v.emptyTimer = 60;
    const sin = Math.sin(v.rotY), cos = Math.cos(v.rotY);
    const cands = [[cos, -sin, 2.6], [-cos, sin, 2.6], [sin, cos, 3.8], [-sin, -cos, 3.8]];
    let px = v.pos.x, pz = v.pos.z;
    for (const c of cands) {
      const x = v.pos.x + c[0] * c[2], z = v.pos.z + c[1] * c[2];
      if (Game.World.checkCollision(x, z, 0.7).hit) continue;
      if (this.pushOut(x, z, 0.7).hit) continue;
      px = x; pz = z; break;
    }
    if (Game.Player) { Game.Player.pos.set(px, 0, pz); Game.Player.mesh.visible = true; Game.Player.mesh.position.copy(Game.Player.pos); }
    Game.Events.emit('exitVehicle', { vehicle: v });
  },

  getNearest(pos, maxDist) {
    let best = null, bd = maxDist;
    for (const v of this.list) { if (v.wrecked) continue; const d = Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z); if (d < bd) { bd = d; best = v; } }
    return best;
  },

  _toLocal(v, x, z) {
    const c = Math.cos(v.rotY), s = Math.sin(v.rotY);
    return { lx: (x - v.pos.x) * c - (z - v.pos.z) * s, lz: (x - v.pos.x) * s + (z - v.pos.z) * c, c, s };
  },

  pointInCar(v, x, z, pad) {
    const cfg = this.types[v.type] || this.types.sedan;
    const l = this._toLocal(v, x, z);
    return Math.abs(l.lx) < cfg.w / 2 + pad && Math.abs(l.lz) < cfg.l / 2 + pad;
  },

  pushOut(x, z, r) {
    let nx = x, nz = z, hit = false;
    for (const v of this.list) {
      if (v === Game.State.inVehicle) continue;
      const cfg = this.types[v.type] || this.types.sedan;
      if (Math.abs(v.pos.x - nx) > cfg.l || Math.abs(v.pos.z - nz) > cfg.l) continue;
      const l = this._toLocal(v, nx, nz);
      const hw = cfg.w / 2, hl = cfg.l / 2;
      const cx = Math.max(-hw, Math.min(hw, l.lx)), cz = Math.max(-hl, Math.min(hl, l.lz));
      let dx = l.lx - cx, dz = l.lz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        hit = true;
        let px, pz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); px = (dx / d) * (r - d); pz = (dz / d) * (r - d); }
        else { px = l.lx >= 0 ? (hw + r - l.lx) : -(hw + r + l.lx); pz = 0; }
        nx += px * l.c + pz * l.s; nz += -px * l.s + pz * l.c;
      }
    }
    return { x: nx, z: nz, hit };
  },

  update(dt, input) {
    const pc = Game.State.inVehicle;
    if (this.train) {
      this.train.progress = (this.train.progress + dt * this.train.speed) % 1600;
      const p = this.train.progress;
      const leg = 400;
      if (p < leg) { this.train.pos.x = 23; this.train.pos.z = -200 + p; this.train.mesh.rotation.y = 0; }
      else if (p < leg * 2) { this.train.pos.x = 23 + (p-leg); this.train.pos.z = 190; this.train.mesh.rotation.y = -Math.PI/2; }
      else if (p < leg * 3) { this.train.pos.x = 423; this.train.pos.z = 190 - (p-leg*2); this.train.mesh.rotation.y = Math.PI; }
      else { this.train.pos.x = 23 + (leg*4-p); this.train.pos.z = -200; this.train.mesh.rotation.y = Math.PI/2; }
    }
    if (this.crashCd > 0) this.crashCd -= dt;
    if (Game.Audio && pc) Game.Audio.playEngine(pc.type, pc.speed / pc.maxSpeed);
    else if (Game.Audio) Game.Audio.playEngine('', 0);

    for (let i = 0; i < this.list.length; i++) {
      const v = this.list[i];
      if (v.wrecked) continue;
      if (!v.occupied && v.emptyTimer > 0) {
        v.emptyTimer -= dt;
        v.speed *= Math.pow(0.05,dt);
      }
      if (v.hitCd > 0) v.hitCd -= dt;
      if (v === pc) this._updatePlayer(v, dt, input);
      else if ((v.occupied || v.emptyTimer < 0) && !v.isPoliceUnit) this._updateAI(v, dt);
      if (v.isTank) {
        for (let j = this.list.length - 1; j >= 0; j--) {
          const other = this.list[j];
          if (other === v || other.wrecked) continue;
          if (Math.hypot(v.pos.x-other.pos.x,v.pos.z-other.pos.z) < 5.2) {
            this._wreck(other, false);
            if (Game.FX) Game.FX.explosion({x:other.pos.x,y:1,z:other.pos.z},2);
          }
        }
      }

      // Smoke when damaged
      if (v.hp < v.maxHp * 0.4 && Game.FX && Math.random() < dt * 3) Game.FX.smoke({ x: v.pos.x, y: 1.5, z: v.pos.z });

      // Ped vs car
      if (Math.abs(v.speed) > 6 && Game.NPC) {
        for (let j = Game.NPC.list.length - 1; j >= 0; j--) {
          const npc = Game.NPC.list[j];
          if (Math.hypot(v.pos.x - npc.pos.x, v.pos.z - npc.pos.z) < 2.2) {
            Game.NPC.damage(npc, 80, v === pc ? 'player' : 'traffic');
            if (v === pc && Game.Audio) Game.Audio.playCrash(v.speed);
          }
        }
      }

      // Player car vs police
      if (v === pc && Math.abs(v.speed) > 10 && Game.Police) {
        for (const cop of Game.Police.units) {
          if (cop.hitCd > 0) continue;
          if (Math.hypot(v.pos.x - cop.pos.x, v.pos.z - cop.pos.z) < (cop.isCar ? 3.4 : 2.2)) {
            cop.hitCd = 0.6;
            const dmg = Math.abs(v.speed) * 1.4;
            v.speed *= 0.65; if (Game.Audio) Game.Audio.playCrash(dmg);
            this.damage(v, 4, 'collision', 'body');
            Game.Police.damageUnit(cop, dmg, 'player');
          }
        }
      }
    }

    this._resolveCarCols(pc);
    this._updateWrecks(dt);
    this._updateFx(dt);
  },

  _updatePlayer(v, dt, input) {
    if (v.specialCd > 0) v.specialCd -= dt;
    if (input.shoot && v.specialCd <= 0 && (v.type === 'tank' || v.type === 'firetruck')) {
      v.specialCd = v.type === 'tank' ? 3 : 0.12;
      const dir={x:-Math.sin(v.rotY),z:-Math.cos(v.rotY)};
      if (v.type === 'tank' && Game.Weapons) {
        const def=Game.Weapons.defs.rocket;
        const origin={x:v.pos.x+dir.x*4.8,y:2.8,z:v.pos.z+dir.z*4.8};
        Game.Weapons._throwProjectile(origin,dir,def,'rocket',v);
        if(Game.Audio)Game.Audio.playShot('rocket',1);
      }
      if (v.type === 'firetruck' && Game.FX) {
        for(let i=0;i<18;i++)Game.FX.splash({x:v.pos.x+dir.x*(i*1.95+6)+(Math.random()-.5)*2.4,y:1.2,z:v.pos.z+dir.z*(i*1.95+6)+(Math.random()-.5)*2.4});
        if(Game.Audio)Game.Audio.playUI('click');
      }
    }
    if (v.type === 'boat' || v.type === 'jetski') {
      if (input.forward > 0) v.speed += v.accel * input.forward * dt;
      else v.speed *= Math.pow(0.2, dt);
      v.speed = Game.Util.clamp(v.speed, -v.maxSpeed * 0.3, v.maxSpeed);
      if (Math.abs(v.speed) > 1) v.rotY -= input.right * v.turn * Math.sign(v.speed) * dt;
      v.pos.x -= Math.sin(v.rotY) * v.speed * dt; v.pos.z -= Math.cos(v.rotY) * v.speed * dt;
      v.pos.y = 0; v.mesh.position.copy(v.pos); v.mesh.rotation.y = v.rotY;
      if (Game.FX && Math.abs(v.speed) > 3 && Math.random() < dt * 4) Game.FX.splash(v.pos);
      return;
    }

    if (input.forward > 0) v.speed += v.accel * (input.sprint ? 1.8 : 1) * input.forward * dt;
    else if (input.forward < 0) v.speed += v.accel * (input.sprint ? 1.8 : 1) * input.forward * dt;
    else v.speed *= Math.pow(0.18, dt);
    const drifting = input.space && Math.abs(v.speed) > 12;
    if (input.space) v.speed *= Math.pow(0.25, dt);
    v.speed = Math.max(-v.maxSpeed * (input.sprint ? 1.8 : 1), Math.min(v.maxSpeed * (input.sprint ? 1.8 : 1), v.speed));
    if (Math.abs(v.speed) > 1.2) {
      const sf = drifting ? v.turn * 1.4 : v.turn;
      v.rotY -= input.right * sf * Math.sign(v.speed) * dt;
    }
    v.rotY = Game.Util.wrap(v.rotY);
    const td = drifting ? -input.right * 0.35 : 0;
    v.driftAngle += (td - v.driftAngle) * Math.min(1, dt * 8);
    if (drifting && Game.FX) Game.FX.skid(v.pos, v.rotY);
    if (this._moveCar(v, dt)) { if (Math.abs(v.speed) > 12 && Game.Audio) Game.Audio.playCrash(v.speed); this.damage(v, (Math.abs(v.speed) - 10) * 0.7, 'collision', 'body'); v.speed *= -0.35; }
    if (Game.State.stats) Game.State.stats.driving = Math.min(100, (Game.State.stats.driving || 0) + dt * 0.05);
  },

  _moveCar(v, dt) {
    const a = v.rotY + (v.driftAngle || 0) * 0.5;
    const nx = v.pos.x - Math.sin(a) * v.speed * dt;
    const nz = v.pos.z - Math.cos(a) * v.speed * dt;
    const col = Game.World.checkCollision(nx, nz, 1.85);
    v.pos.x = col.x; v.pos.z = col.z;
    v.mesh.rotation.y = v.rotY + (v.driftAngle || 0);
    return col.hit;
  },

  _updateAI(v, dt) {
    const W = Game.World, U = Game.Util, HP = Math.PI / 2;
    if (v.turnCd > 0) v.turnCd -= dt;
    if (v.pass > 0) v.pass -= dt;
    if (v.idle > 0) { if (v.idle < 1e8) v.idle -= dt; v.speed *= Math.pow(0.08, dt); v.steer = 0; this._moveCar(v, dt); return; }

    const base0 = Math.round(v.rotY / HP) * HP;
    const target = v.turnTarget !== null ? v.turnTarget : base0;
    const diff = U.angDiff(target, v.rotY);
    if (Math.abs(diff) < 0.02) { v.rotY = U.wrap(target); v.turnTarget = null; v.steer = 0; }
    else { const s = Math.sign(diff); v.rotY = U.wrap(v.rotY + s * Math.min(Math.abs(diff), 3.2 * dt)); v.steer = -s; }

    const base = Math.round(v.rotY / HP) * HP;
    const horiz = Math.abs(Math.sin(base)) > 0.5;
    const aligned = v.turnTarget === null && Math.abs(U.angDiff(base, v.rotY)) < 0.05;
    if (aligned) {
      if (horiz) { const r = U.nearest(W.roadsZ, v.pos.z); v.pos.z += U.clamp((r - Math.sin(base) * 3.5 - v.pos.z) * Math.min(1, dt * 2), -3 * dt, 3 * dt); }
      else { const r = U.nearest(W.roadsX, v.pos.x); v.pos.x += U.clamp((r + Math.cos(base) * 3.5 - v.pos.x) * Math.min(1, dt * 2), -3 * dt, 3 * dt); }
      if (v.turnCd <= 0) {
        const along = horiz ? v.pos.x : v.pos.z;
        const r = U.nearest(horiz ? W.roadsX : W.roadsZ, along);
        if (Math.abs(along - r) < 1.2) {
          const xc = horiz ? r : U.nearest(W.roadsX, v.pos.x);
          const zc = horiz ? U.nearest(W.roadsZ, v.pos.z) : r;
          this._chooseTurn(v, base, xc, zc); v.turnCd = 2.5;
        }
      }
    }
    let desired = v.cruise;
    if (v.turnTarget !== null) desired = Math.min(desired, 8);
    const look = 7 + v.speed * 0.45;
    const fx = -Math.sin(v.rotY), fz = -Math.cos(v.rotY);
    const ahead = (ox, oz, lat) => { const dx = ox - v.pos.x, dz = oz - v.pos.z; const a2 = dx * fx + dz * fz; return a2 > 0 && a2 < look && Math.abs(-dx * fz + dz * fx) < lat; };
    let block = false, carBlock = false;
    const pl = Game.Player;
    if (pl && !Game.State.inVehicle && ahead(pl.pos.x, pl.pos.z, 1.8)) block = true;
    if (!block && v.pass <= 0) for (const o of this.list) if (o !== v && ahead(o.pos.x, o.pos.z, 2.4)) { carBlock = true; break; }
    if (block || carBlock) { desired = 0; if (carBlock) { v.blockedT += dt; if (v.blockedT > 4) { v.pass = 3; v.blockedT = 0; } } } else { v.blockedT = 0; }
    v.speed += (desired - v.speed) * Math.min(1, dt * (desired < v.speed ? 4.5 : 2));
    if (this._moveCar(v, dt)) { v.speed *= 0.3; if (v.turnTarget === null) v.turnTarget = U.wrap(base + Math.PI); }
  },

  _chooseTurn(v, base, xc, zc) {
    const U = Game.Util, HP = Math.PI / 2;
    const valid = h => { const nx = xc + Math.round(-Math.sin(h)) * 50; const nz = zc + Math.round(-Math.cos(h)) * 50; return nx >= -185 && nx <= 155 && nz >= -185 && nz <= 205; };
    const opts = [{ h: base, w: 0.55 }, { h: U.wrap(base + HP), w: 0.22 }, { h: U.wrap(base - HP), w: 0.22 }].filter(o => valid(o.h));
    if (!opts.length) return;
    let total = 0; for (const o of opts) total += o.w;
    let r = Math.random() * total, pick = opts[0];
    for (const o of opts) { r -= o.w; if (r <= 0) { pick = o; break; } }
    if (Math.abs(U.angDiff(pick.h, base)) > 0.1) v.turnTarget = pick.h;
  },

  _resolveCarCols(pc) {
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (a.wrecked) continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]; if (b.wrecked) continue;
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz);
        if (d >= 3.8 || d < 0.001) continue;
        const nx = dx / d, nz = dz / d, push = 3.8 - d;
        const fa = a === pc ? 0.25 : 0.5, fb = b === pc ? 0.25 : 0.5;
        a.pos.x += nx * push * fa; a.pos.z += nz * push * fa;
        b.pos.x -= nx * push * fb; b.pos.z -= nz * push * fb;
        for (const c of [a, b]) { const col = Game.World.checkCollision(c.pos.x, c.pos.z, 1.85); c.pos.x = col.x; c.pos.z = col.z; }
        if (a === pc || b === pc) {
          const other = a === pc ? b : a;
          const rel = Math.abs(pc.speed - other.speed);
          if (rel > 9 && this.crashCd <= 0) { this.crashCd = 0.25; if (Game.Audio) Game.Audio.playCrash(rel); other.idle = 0; pc.speed *= 0.75; this.damage(other, rel * 0.9, 'player', 'body'); if (!pc.wrecked) this.damage(pc, rel * 0.35, 'collision', 'body'); }
        } else { a.speed *= 0.9; b.speed *= 0.9; }
      }
    }
  },

  damage(v, amount, source, part) {
    if (v.wrecked || amount <= 0) return;
    v.hp -= amount;
    if (part) v['damage_' + part] = Math.min(1, (v['damage_' + part] || 0) + amount / v.maxHp);
    Game.Events.emit('vehicleDamage', { vehicle: v, amount, source, part });
    if (v.hp <= 0) this._wreck(v, source === 'player');
  },

  _wreck(v, byPlayer) {
    v.wrecked = true; v.hp = 0; v.speed = 0; v.wreckTimer = 30;
    v.mesh.traverse(o => { if (o.isMesh) o.material = Game.Pool.lambert(0x141414); });
    if (Game.FX) Game.FX.explosion({ x: v.pos.x, y: 1.2, z: v.pos.z }, 2);
    if (v.isPoliceUnit && Game.Police && !v._policeCounted) {
      v._policeCounted = true;
      Game.Police._recordPoliceDefeat();
      const idx = Game.Police.units.findIndex(u => u.vehicle === v);
      if (idx >= 0) Game.Police.units.splice(idx, 1);
    }
    if (Game.State.inVehicle === v) { this.exit(); if (Game.Police) Game.Police.addWanted(1); }
    if (byPlayer && Game.Police) Game.Police.addWanted(1);
    Game.Events.emit('vehicleWrecked', { vehicle: v, byPlayer });
  },

  _updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt;
      f.mesh.scale.set(1 + f.t * 10, 1 + f.t * 10, 1 + f.t * 10);
      if (f.mat) f.mat.opacity = Math.max(0, 0.9 - f.t * 1.6);
      if (f.t > 0.6) { if (f.mat) f.mat.dispose(); Game.Pool.dispose(f.mesh); this.fx.splice(i, 1); }
    }
  },

  _updateWrecks(dt) {
    if (this.ejections) {
      for (let i=this.ejections.length-1;i>=0;i--) {
        const e=this.ejections[i]; e.life-=dt;
        if (e.pos.y>0) e.pos.y=Math.max(0,e.pos.y-dt*5);
        if (e.life<=0) { Game.Pool.dispose(e.mesh); this.ejections.splice(i,1); }
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i];
      if (v.wrecked) {
        v.wreckTimer -= dt;
        if (v.wreckTimer <= 0) { Game.Pool.dispose(v.mesh); this.list.splice(i, 1); this._spawnTraffic(Game.Util.pick(this._CFG)); }
      } else if (!v.occupied && v.emptyTimer > -1 && v.emptyTimer <= 0 && v !== Game.State.inVehicle) {
        Game.Pool.dispose(v.mesh); this.list.splice(i,1);
      }
    }
  }
};

// END OF FILE
