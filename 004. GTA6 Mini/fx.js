window.Game = window.Game || {};

Game.FX = {
  _particles: [],
  _skidmarks: [],
  _shakeAmt: 0,
  _slowmoTimer: 0,
  _slowmoScale: 1,
  _maxParticles: 240,

  muzzle(pos, dir) {
    if (!Game.World || !Game.World.scene) return;
    if (this._particles.length >= this._maxParticles) return;
    const mesh = new THREE.Mesh(Game.Pool.sphere(0.18, 4), Game.Pool.basic(0xffdd55));
    mesh.position.set(pos.x + (dir ? dir.x * 0.8 : 0), pos.y, pos.z + (dir ? dir.z * 0.8 : 0));
    Game.World.scene.add(mesh);
    this._particles.push({ mesh, life: 0.08, maxLife: 0.08, type: 'muzzle', vx: 0, vy: 0, vz: 0 });
  },

  meleeSwing(pos, dir, isBat) {
    if (!Game.World || !Game.World.scene) return;
    const mat = new THREE.MeshBasicMaterial({ color:isBat?0xffbe0b:0x9bf6ff, transparent:true, opacity:0.95 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(isBat?1.8:1.35, isBat?0.12:0.2, 6, 18, Math.PI), mat);
    mesh.rotation.x=Math.PI/2;
    mesh.rotation.y=Math.atan2(dir.x,dir.z);
    mesh.position.set(pos.x+dir.x*1.1,pos.y,pos.z+dir.z*1.1);
    Game.World.scene.add(mesh);
    this._particles.push({mesh,mat,life:0.32,maxLife:0.32,type:'melee'});
  },

  spark(pos, normal) {
    if (!Game.World || !Game.World.scene) return;
    for (let i = 0; i < 4; i++) {
      if (this._particles.length >= this._maxParticles) break;
      const mesh = new THREE.Mesh(Game.Pool.sphere(0.07, 3), Game.Pool.basic(0xffaa00));
      mesh.position.set(pos.x, pos.y + 0.2, pos.z);
      Game.World.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      this._particles.push({ mesh, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, type: 'spark',
        vx: Math.cos(a) * 3, vy: 4 + Math.random() * 3, vz: Math.sin(a) * 3 });
    }
  },

  explosion(pos, power) {
    if (!Game.World || !Game.World.scene) return;
    const p = power || 1;
    const mat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.92 });
    const mesh = new THREE.Mesh(Game.Pool.sphere(1, 10), mat);
    mesh.position.set(pos.x, pos.y || 1, pos.z);
    Game.World.scene.add(mesh);
    this._particles.push({ mesh, mat, life: 0.7, maxLife: 0.7, type: 'explosion', scale: p * 3.5, vx: 0, vy: 0, vz: 0 });
    // Smoke rings
    for (let i = 0; i < 5; i++) {
      if (this._particles.length >= this._maxParticles) break;
      const sm = new THREE.Mesh(Game.Pool.sphere(0.5, 6), new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.5 }));
      sm.position.set(pos.x + (Math.random() - 0.5) * 2, (pos.y || 1) + i * 1.5, pos.z + (Math.random() - 0.5) * 2);
      Game.World.scene.add(sm);
      this._particles.push({ mesh: sm, mat: sm.material, life: 2 + Math.random(), maxLife: 3, type: 'smoke',
        vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random(), vz: (Math.random() - 0.5) * 2 });
    }
    this.shake(p * 0.3);
    if (Game.Audio) Game.Audio.playExplosion(Math.min(1, p / 3));
  },

  smoke(pos, scale, duration) {
    if (!Game.World || !Game.World.scene) return;
    if (this._particles.length >= this._maxParticles) return;
    const size = scale || 1, life = duration || 1.5, isCloud = life > 3;
    const mesh = new THREE.Mesh(Game.Pool.sphere(0.55, 5), new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: isCloud ? 0.32 : 0.5 }));
    mesh.position.set(pos.x + (Math.random() - 0.5) * (isCloud ? 2 : 1), (pos.y || 1) + 0.5, pos.z + (Math.random() - 0.5) * (isCloud ? 2 : 1));
    mesh.scale.setScalar(size);
    Game.World.scene.add(mesh);
    this._particles.push({ mesh, mat: mesh.material, life, maxLife: life, baseScale:size, type: 'smoke',
      vx: (Math.random() - 0.5) * (isCloud ? 0.2 : 1), vy: isCloud ? 0.12 : 1.5 + Math.random(), vz: (Math.random() - 0.5) * (isCloud ? 0.2 : 1) });
  },

  flame(pos, dir) {
    if (!Game.World || !Game.World.scene) return;
    for (let i=0;i<18;i++) {
      if(this._particles.length>=this._maxParticles)break;
      const d=0.6+i*1.95;
      const spread=(Math.random()-0.5)*(0.6+i*0.12);
      const dx=dir?dir.x:0,dz=dir?dir.z:-1,sideX=-dz,sideZ=dx;
      const mesh=new THREE.Mesh(Game.Pool.cone(0.18+i*0.035,0.75,7),new THREE.MeshBasicMaterial({color:i<5?0xffdd44:0xff5317,transparent:true,opacity:.88}));
      mesh.position.set(pos.x+dx*d+sideX*spread,pos.y+(Math.random()-0.2)*.3,pos.z+dz*d+sideZ*spread);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dx,0,dz).normalize()); Game.World.scene.add(mesh);
      this._particles.push({mesh,mat:mesh.material,life:.35+Math.random()*.18,maxLife:.5,type:'flame',vx:dir?dir.x*5:0,vy:.5,vz:dir?dir.z*5:0});
    }
  },

  splash(pos) {
    if (!Game.World || !Game.World.scene) return;
    for (let i = 0; i < 6; i++) {
      if (this._particles.length >= this._maxParticles) break;
      const mesh = new THREE.Mesh(Game.Pool.sphere(0.12, 4), Game.Pool.basic(0x00aaff));
      mesh.position.set(pos.x, 0.1, pos.z);
      Game.World.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      this._particles.push({ mesh, life: 0.6, maxLife: 0.6, type: 'splash',
        vx: Math.cos(a) * 2, vy: 2 + Math.random() * 2, vz: Math.sin(a) * 2 });
    }
  },

  skid(pos, rot) {
    if (this._skidmarks.length > 60) {
      const old = this._skidmarks.shift();
      if (old && old.parent) Game.Pool.dispose(old);
    }
    const mesh = new THREE.Mesh(Game.Pool.box(1.4, 0.02, 0.6), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.5 }));
    mesh.position.set(pos.x, 0.03, pos.z);
    mesh.rotation.y = rot || 0;
    Game.World.scene.add(mesh);
    this._skidmarks.push(mesh);
  },

  shake(amount) {
    this._shakeAmt = Math.max(this._shakeAmt, amount);
  },

  slowmo(scale, duration) {
    this._slowmoScale = scale;
    this._slowmoTimer = duration;
  },

  update(dt) {
    // Camera shake
    if (this._shakeAmt > 0.001 && Game.World && Game.World.camera) {
      const cam = Game.World.camera;
      cam.position.x += (Math.random() - 0.5) * this._shakeAmt;
      cam.position.y += (Math.random() - 0.5) * this._shakeAmt;
      this._shakeAmt *= Math.pow(0.08, dt);
    }

    // Slowmo timer
    if (this._slowmoTimer > 0) {
      this._slowmoTimer -= dt;
      if (this._slowmoTimer <= 0) this._slowmoScale = 1;
    }

    // Particles
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.life -= dt;
      const frac = Math.max(0, p.life / p.maxLife);

      if (p.type === 'explosion') {
        const s = 1 + (1 - frac) * (p.scale || 3);
        p.mesh.scale.set(s, s, s);
        if (p.mat) p.mat.opacity = frac * 0.9;
      } else if (p.type === 'smoke') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mat) p.mat.opacity = frac * (p.maxLife > 3 ? 0.32 : 0.5);
        const s = (p.baseScale || 1) * (1 + (1 - frac) * 0.7);
        p.mesh.scale.set(s, s, s);
      } else if (p.type === 'melee') {
        p.mesh.rotation.z += dt * 3;
        if (p.mat) p.mat.opacity = frac * 0.95;
      } else if (p.type === 'flame') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(.7 + frac * .8);
        if (p.mat) p.mat.opacity = frac * .88;
      } else if (p.type === 'spark' || p.type === 'splash') {
        p.vx *= Math.pow(0.5, dt); p.vz *= Math.pow(0.5, dt);
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; p.vy = 0; }
      }

      if (p.life <= 0) {
        if (p.mat && p.mat !== Game.Pool._m['l' + p.mat.color]) { p.mat.dispose(); }
        Game.Pool.dispose(p.mesh);
        this._particles.splice(i, 1);
      }
    }

    // Fade old skidmarks
    for (let i = this._skidmarks.length - 1; i >= 0; i--) {
      const m = this._skidmarks[i];
      if (m.material && m.material.opacity > 0.01) {
        m.material.opacity -= dt * 0.03;
      } else if (m.material && m.material.opacity <= 0.01) {
        Game.Pool.dispose(m);
        this._skidmarks.splice(i, 1);
      }
    }
  }
};

// END OF FILE
