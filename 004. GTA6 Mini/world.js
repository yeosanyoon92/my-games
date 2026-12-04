window.Game = window.Game || {};

Game.World = {
  scene: null, camera: null, renderer: null,
  colliders: [], zones: [], buildingEntrances: [], roadGraph: { nodes: [], edges: [] },
  mapSize: 400,
  roadsX: [-160, -110, -60, -10, 40, 90, 140],
  roadsZ: [-160, -110, -60, -10, 40, 90, 140, 190],
  roadWidth: 14,
  skyGroup: null, sunMesh: null, moonMesh: null, starsMesh: null,
  ambLight: null, sunLight: null, hemiLight: null,
  _fogColors: { dawn: 0xffa07a, day: 0x87ceeb, dusk: 0xff5e62, night: 0x0a0520 },
  _skyTop: { dawn: 0x2c1654, day: 0x1a6fa8, dusk: 0x2c1654, night: 0x020210 },
  _skyHorizon: { dawn: 0xffa07a, day: 0x87ceeb, dusk: 0xff5e62, night: 0x0a0520 },
  _weatherEffects: null, _rainParticles: null, _lightningTimer: 0,
  _chunkSize: 80, _activeChunks: new Set(), _chunkData: {},
  _tmpV3: null,

  init() {
    this.colliders = []; this.zones = []; this.buildingEntrances = [];
    const canvas = document.getElementById('gameCanvas');
    if (this.scene) Game.Pool.disposeTree(this.scene);

    if (!this.renderer) {
      if (THREE.ColorManagement) THREE.ColorManagement.enabled = false;
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      else if ('outputEncoding' in this.renderer) this.renderer.outputEncoding = THREE.LinearEncoding;
      if ('useLegacyLights' in this.renderer) this.renderer.useLegacyLights = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = false;
      window.addEventListener('resize', () => {
        if (!this.camera || !this.renderer) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });
    }

    this._tmpV3 = new THREE.Vector3();
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xff5e62, 0.004);
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 600);
    this.camera.position.set(0, 12, 20);

    this.hemiLight = new THREE.HemisphereLight(0xff758c, 0x1b1035, 0.9);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xffb703, 1.2);
    this.sunLight.position.set(120, 90, -140);
    this.scene.add(this.sunLight);
    this.ambLight = new THREE.AmbientLight(0x111122, 0.3);
    this.scene.add(this.ambLight);

    this._buildSky();
    this._buildGround();

    // Set initial time
    const st = Game.State;
    if (st && st.time) this.setTime(st.time.hour);
    else this.setTime(18);

    if (st && st.weather) this.setWeather(st.weather.type);
    else this.setWeather('clear');
  },

  _buildSky() {
    this.skyGroup = new THREE.Group();
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { topColor: { value: new THREE.Color(0x2c1654) }, horizonColor: { value: new THREE.Color(0xff5e62) } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vDir; void main() { float t = clamp(vDir.y*1.8,0.0,1.0); t=pow(t,0.65); gl_FragColor=vec4(mix(horizonColor,topColor,t),1.0); }'
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), skyMat);
    sky.renderOrder = -2; this.skyGroup.add(sky);
    this._skyMat = skyMat;

    // Sun
    const sunG = new THREE.Group();
    sunG.add(new THREE.Mesh(new THREE.CircleGeometry(45, 32), new THREE.MeshBasicMaterial({ color: 0xff7a59, fog: false })));
    sunG.add(new THREE.Mesh(new THREE.CircleGeometry(28, 32), new THREE.MeshBasicMaterial({ color: 0xffe28a, fog: false })));
    sunG.position.set(140, 60, -260); sunG.renderOrder = -1;
    this.sunMesh = sunG; this.skyGroup.add(sunG);

    // Moon
    const moonG = new THREE.Group();
    moonG.add(new THREE.Mesh(new THREE.CircleGeometry(18, 24), new THREE.MeshBasicMaterial({ color: 0xd0d8e8, fog: false })));
    moonG.position.set(-120, 80, -260); moonG.renderOrder = -1; moonG.visible = false;
    this.moonMesh = moonG; this.skyGroup.add(moonG);

    // Stars (instanced)
    const starsGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
      const theta = Math.random() * Math.PI * 2, phi = Math.acos(Math.random() * 2 - 1);
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * 490;
      starPos[i * 3 + 1] = Math.abs(Math.sin(phi) * Math.sin(theta)) * 490;
      starPos[i * 3 + 2] = Math.cos(phi) * 490;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsMesh = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, fog: false }));
    this.starsMesh.renderOrder = -1; this.starsMesh.visible = false;
    this.skyGroup.add(this.starsMesh);

    this.scene.add(this.skyGroup);
  },

  _buildGround() {
    const P = Game.Pool, S = this.scene;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(this.mapSize * 2.5, this.mapSize * 2.5), P.lambert(0x1f1a30));
    ground.rotation.x = -Math.PI / 2; S.add(ground);

    // Ocean
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(220, 820), P.lambert(0x0077b6));
    ocean.rotation.x = -Math.PI / 2; ocean.position.set(310, 0.02, 20); S.add(ocean);

    // Beach
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(70, 820), P.lambert(0xe6ccb2));
    beach.rotation.x = -Math.PI / 2; beach.position.set(165, 0.04, 20); S.add(beach);

    // Swamp (northwest)
    const swamp = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), P.lambert(0x2d4a1e));
    swamp.rotation.x = -Math.PI / 2; swamp.position.set(-220, 0.03, -220); S.add(swamp);

    // Roads
    const roadMat = P.lambert(0x2b2a3d);
    const lineMat = P.basic(0xffbe0b);
    const rwHalf = this.roadWidth / 2;

    for (const x of this.roadsX) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(this.roadWidth, 820), roadMat);
      road.rotation.x = -Math.PI / 2; road.position.set(x, 0.06, 0); S.add(road);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 820), lineMat);
      line.rotation.x = -Math.PI / 2; line.position.set(x, 0.11, 0); S.add(line);
    }
    for (const z of this.roadsZ) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(380, this.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2; road.position.set(-10, 0.06, z); S.add(road);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(380, 0.4), lineMat);
      line.rotation.x = -Math.PI / 2; line.position.set(-10, 0.11, z); S.add(line);
    }

    // Detailed lane markings: dashed, solid, turn pockets and crosswalks
    const white = P.basic(0xf4f4e8), yellow = P.basic(0xffc400);
    for (const x of this.roadsX) {
      for (let z = -205; z < 215; z += 8) {
        const dash = new THREE.Mesh(P.box(0.18, 0.015, 3.8), white);
        dash.position.set(x - 4.2, 0.13, z); S.add(dash);
        const dash2 = new THREE.Mesh(P.box(0.18, 0.015, 3.8), white);
        dash2.position.set(x + 4.2, 0.13, z); S.add(dash2);
      }
      const solid = new THREE.Mesh(P.box(0.12,0.015,820),yellow);
      solid.position.set(x,0.13,0); S.add(solid);
    }
    for (const z of this.roadsZ) {
      for (let x = -185; x < 155; x += 8) {
        const dash = new THREE.Mesh(P.box(3.8,0.015,0.18),white);
        dash.position.set(x,z-4.2,0); S.add(dash);
      }
    }
    for (const x of this.roadsX) for (const z of this.roadsZ) {
      for (let i=-5;i<=5;i+=2) {
        const stripeH=new THREE.Mesh(P.box(0.6,0.02,5.5),white);
        stripeH.position.set(x+i*0.9,0.14,z-7.2);S.add(stripeH);
        const stripeV=new THREE.Mesh(P.box(5.5,0.02,0.6),white);
        stripeV.position.set(x-7.2,0.14,z+i*0.9);S.add(stripeV);
      }
      const stopZ=new THREE.Mesh(P.box(10,0.02,0.35),P.basic(0xffffff));
      stopZ.position.set(x,0.15,z-8.5);S.add(stopZ);
    }

    // Map bounds colliders
    this.colliders.push({ minX: 185, maxX: 450, minZ: -450, maxZ: 450 });   // ocean
    this.colliders.push({ minX: -450, maxX: -200, minZ: -450, maxZ: 450 }); // west
    this.colliders.push({ minX: -450, maxX: 450, minZ: -220, maxZ: -450 }); // north
    this.colliders.push({ minX: -450, maxX: 450, minZ: 220, maxZ: 450 });   // south

    this._buildRoadGraph();
  },

  _buildRoadGraph() {
    const nodes = [];
    for (const x of this.roadsX) for (const z of this.roadsZ) nodes.push({ x, z, id: nodes.length });
    this.roadGraph.nodes = nodes;
  },

  setTime(hour) {
    const st = Game.State;
    if (st && st.time) st.time.hour = hour;
    const h = ((hour % 24) + 24) % 24;
    let phase; // 0=dawn 1=day 2=dusk 3=night
    if (h >= 5 && h < 8) phase = 'dawn';
    else if (h >= 8 && h < 17) phase = 'day';
    else if (h >= 17 && h < 21) phase = 'dusk';
    else phase = 'night';

    const fog = this._fogColors[phase];
    const top = this._skyTop[phase];
    const hor = this._skyHorizon[phase];

    if (this.scene.fog) this.scene.fog.color.setHex(fog);
    if (this._skyMat) {
      this._skyMat.uniforms.topColor.value.setHex(top);
      this._skyMat.uniforms.horizonColor.value.setHex(hor);
    }

    const isNight = phase === 'night';
    const isDusk = phase === 'dusk';
    if (this.sunMesh) this.sunMesh.visible = !isNight;
    if (this.moonMesh) this.moonMesh.visible = isNight;
    if (this.starsMesh) this.starsMesh.visible = isNight;
    if (this.sunLight) {
      this.sunLight.intensity = isNight ? 0.6 : (isDusk ? 0.85 : 1.2);
      this.sunLight.color.setHex(isDusk ? 0xff7700 : 0xffb703);
    }
    if (this.hemiLight) this.hemiLight.intensity = isNight ? 0.45 : 0.9;
    if (this.ambLight) this.ambLight.intensity = isNight ? 0.75 : 0.3;
  },

  setWeather(type) {
    const st = Game.State;
    if (st && st.weather) st.weather.type = type;
    const fogDensity = { clear: 0.004, cloudy: 0.006, rain: 0.008, storm: 0.012, fog: 0.015 };
    if (this.scene.fog) this.scene.fog.density = fogDensity[type] || 0.004;
    if (Game.Audio && Game.Audio.ctx) {
      const intensity = { clear: 0, cloudy: 0, rain: 0.5, storm: 1, fog: 0.1 };
      Game.Audio.playRain(intensity[type] || 0);
    }
    this._currentWeather = type;
  },

  update(dt) {
    if (this.skyGroup && this.camera) this.skyGroup.position.copy(this.camera.position);

    // Day/Night cycle
    const st = Game.State;
    if (st && st.time && st.started) {
      st.time.hour = (st.time.hour + dt * st.time.speed / 3600) % 24;
      if (Math.floor(st.time.hour * 10) % 10 === 0) this.setTime(st.time.hour);
    }

    // Lightning
    if (this._currentWeather === 'storm') {
      this._lightningTimer -= dt;
      if (this._lightningTimer <= 0) {
        this._lightningTimer = 4 + Math.random() * 8;
        if (this.ambLight) {
          const prevInt = this.ambLight.intensity;
          this.ambLight.intensity = 2.5;
          setTimeout(() => { if (this.ambLight) this.ambLight.intensity = prevInt; }, 80);
          if (Game.Audio) Game.Audio.playThunder();
        }
      }
    }
  },

  checkCollision(x, z, radius) {
    let nx = x, nz = z, hit = false;
    const r2 = radius * radius;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (nx < c.minX - radius || nx > c.maxX + radius || nz < c.minZ - radius || nz > c.maxZ + radius) continue;
      const cx = Math.max(c.minX, Math.min(nx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(nz, c.maxZ));
      const dx = nx - cx, dz = nz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r2) {
        hit = true;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); nx += (dx / d) * (radius - d); nz += (dz / d) * (radius - d); }
        else { const l = nx - c.minX, r = c.maxX - nx, t = nz - c.minZ, b = c.maxZ - nz; const m = Math.min(l, r, t, b);
          if (m === l) nx = c.minX - radius; else if (m === r) nx = c.maxX + radius;
          else if (m === t) nz = c.minZ - radius; else nz = c.maxZ + radius; }
      }
    }
    return { x: nx, z: nz, hit };
  },

  getGroundY(x, z) {
    if (x >= -32 && x <= -4 && z >= -46 && z <= -14) {
      const rampProgress = Game.Util.clamp((z + 46) / 32, 0, 1);
      return 4 * rampProgress;
    }
    if (x >= -170 && x <= -130 && z >= -190 && z <= -145) {
      const dx=(x+150)/20,dz=(z+167.5)/22.5;
      const radial=Math.sqrt(dx*dx+dz*dz);
      return Math.max(0,(1-Math.min(1,radial))*8);
    }
    if (x >= 90 && x <= 150 && z >= -20 && z <= 40) return 3 + Math.sin(x*.08)*.8;
    return 0;
  },

  getZone(x, z) {
    for (const z2 of this.zones) if (Game.Util.aabbCircle(z2.minX, z2.minZ, z2.maxX, z2.maxZ, x, z, 1)) return z2.name;
    return 'Unknown';
  },

  isWater(x, z) { return x > 185; },

  raycast(from, dir, maxDist) {
    // Simple ray vs collider test
    const steps = Math.ceil(maxDist / 2);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps * maxDist;
      const x = from.x + dir.x * t, z = from.z + dir.z * t;
      if (this.checkCollision(x, z, 0.1).hit) return t;
    }
    return maxDist;
  }
};

// END OF FILE
