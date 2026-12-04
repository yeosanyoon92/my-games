window.Game = window.Game || {};

Game.Missions = {
  defs: {
    tutorial: {
      name: '튜토리얼: 첫 임무', steps: [
        { type: 'move',    pos: { x: 20, z: 20 },   radius: 5, text: '마커로 이동하세요' },
        { type: 'vehicle', pos: { x: 15, z: 15 },   text: '차량에 탑승하세요 (G)' },
        { type: 'move',    pos: { x: -60, z: -20 }, radius: 8, text: '목적지로 운전하세요' }
      ],
      reward: { ammo: { pistol: 20 } }
    },
    carjack: {
      name: '카체이스', steps: [
        { type: 'kill',   count: 3, text: '경찰 차량 3대를 처치하세요' },
        { type: 'escape', wanted: 0, text: '수배를 해제하세요' }
      ],
    },
    heist: {
      name: '은행 강도', steps: [
        { type: 'move',    pos: { x: -30, z: 50 }, radius: 6, text: '은행으로 이동' },
        { type: 'kill',    count: 5, text: '경비원 처치 (5명)' },
        { type: 'move',    pos: { x: 60, z: -40 }, radius: 8, text: '도주하세요' },
        { type: 'escape',  wanted: 0, text: '수배 해제' }
      ],
    },
    port_battle: {
      name: '항만 총격전', steps: [
        { type: 'move',  pos: { x: 110, z: 100 }, radius: 10, text: '항만으로 이동' },
        { type: 'kill',  count: 8, text: '적 처치 (8명)' },
        { type: 'move',  pos: { x: 50,  z: 50  }, radius: 8,  text: '탈출 지점으로 이동' }
      ],
      reward: { ammo: { smg: 60 } }
    },
    final: {
      name: '최종 대결', steps: [
        { type: 'move',  pos: { x: 0, z: -150 }, radius: 12, text: '결전 장소로 이동' },
        { type: 'kill',  count: 15, text: '모든 적을 처치 (15명)' },
        { type: 'survive', duration: 60, text: '60초 버텨라' }
      ],
      reward: { unlock: 'ending' }
    }
  },

  // Sub-activities
  subDefs: {
    taxi: { name: '택시 운행', text: '승객을 목적지까지 태우세요' },
    delivery: { name: '배달',    text: '소포를 배달하세요' },
    race: { name: '스트리트 레이스', text: '체크포인트를 통과하여 1등으로 완주' },
    vigilante: { name: '자경단', text: '범죄 신고를 처리하세요' },
    stunt: { name: '스턴트 점프', text: '점프대에서 도약!' },
    boat_race: { name: '보트 레이스', text: '수상 레이스 완주' },
    collectibles: { name: '수집품', text: '숨겨진 아이템 수집' },
    hunt: { name: '사냥',  text: '늪지의 악어를 처치하세요' }
  },

  active: null,
  _stepIdx: 0,
  _killCount: 0,
  _surviveTimer: 0,
  _missionTimer: 0,
  _markers: [],
  _failReason: null,
  _nextMissionId: null,
  _nextMissionTimer: 0,

  init() {
    this.active = null; this._stepIdx = 0; this._killCount = 0; this._surviveTimer = 0;
    this._nextMissionId = null; this._nextMissionTimer = 0;
    for (const m of this._markers) Game.Pool.dispose(m.mesh);
    this._markers = [];
    // Listen for kills
    Game.Events.on('kill', data => { if (this.active) this._onKill(data); });
    // Spawn sub-activity markers
    this._spawnSubMarkers();
  },

  _spawnSubMarkers() {
    const positions = [
      { x: 5, z: 5, sub: 'taxi' }, { x: 60, z: 30, sub: 'race' },
      { x: -80, z: -80, sub: 'hunt' }, { x: 130, z: 70, sub: 'boat_race' }
    ];
    for (const p of positions) {
      const mesh = new THREE.Mesh(Game.Pool.cyl(1.5, 1.5, 0.3, 12), Game.Pool.basic(0x00ffaa));
      mesh.position.set(p.x, 0.1, p.z);
      Game.World.scene.add(mesh);
      this._markers.push({ mesh, pos: p, type: 'sub', sub: p.sub });
    }
  },

  start(id) {
    if (this.active) return;
    const def = this.defs[id]; if (!def) return;
    this.active = { id, def, step: 0 }; this._stepIdx = 0; this._killCount = 0; this._surviveTimer = 0; this._missionTimer = 0;
    const step = def.steps[0];
    if (Game.UI) { Game.UI.subtitle(def.name, 3); Game.UI.toast(step.text, 'mission'); }
    this._placeMarker(step);
    Game.Events.emit('missionStart', { id });
  },

  fail(reason) {
    if (!this.active) return;
    this._failReason = reason || 'MISSION FAILED';
    if (Game.UI) Game.UI.toast('임무 실패: ' + this._failReason, 'warn');
    this._clearMarkers(); this.active = null;
    Game.Events.emit('missionFail', { reason: this._failReason });
  },

  complete() {
    if (!this.active) return;
    const id = this.active.id;
    const def = this.active.def;
    if (def.reward) {
      if (def.reward.ammo && Game.Weapons) for (const [id, n] of Object.entries(def.reward.ammo)) Game.Weapons.addAmmo(id, n);
      if (def.reward.unlock && Game.Save) { Game.Save.data.unlocks = Game.Save.data.unlocks || {}; Game.Save.data.unlocks[def.reward.unlock] = true; }
    }
    if (Game.UI) { Game.UI.toast('임무 완료!', 'info'); Game.UI.subtitle(def.name + ' - 완료!', 4); }
    this._clearMarkers(); this.active = null;
    if (Game.Save) Game.Save.save();
    Game.Events.emit('missionDone', { id });
    const sequence = ['tutorial', 'carjack', 'heist', 'port_battle', 'final'];
    const idx = sequence.indexOf(id);
    if (idx >= 0 && idx + 1 < sequence.length) {
      this._nextMissionId = sequence[idx + 1];
      this._nextMissionTimer = 6;
      if (Game.UI) Game.UI.phone('LEONIDA 선교장', '잠시 쉬어도 좋아. 다음 임무를 준비해 둘게.');
    }
  },

  _placeMarker(step) {
    this._clearMarkers();
    if (!step || !step.pos) return;
    const mesh = new THREE.Mesh(Game.Pool.cyl(2, 2, 0.4, 16), Game.Pool.basic(0xffaa00));
    mesh.position.set(step.pos.x, 0.1, step.pos.z);
    Game.World.scene.add(mesh);
    this._markers.push({ mesh, pos: step.pos, type: 'mission' });
  },

  _clearMarkers() { for (const m of this._markers.filter(m => m.type === 'mission')) Game.Pool.dispose(m.mesh); this._markers = this._markers.filter(m => m.type !== 'mission'); },

  _onKill(data) {
    if (!this.active) return;
    const step = this.active.def.steps[this._stepIdx];
    if (step && step.type === 'kill') { this._killCount++; if (Game.UI) Game.UI.toast(this._killCount + '/' + step.count + ' 처치', 'info'); }
  },

  _advanceStep() {
    this._stepIdx++;
    if (this._stepIdx >= this.active.def.steps.length) { this.complete(); return; }
    const step = this.active.def.steps[this._stepIdx];
    this._killCount = 0; this._surviveTimer = 0;
    if (Game.UI) Game.UI.toast(step.text, 'mission');
    this._placeMarker(step);
  },

  update(dt) {
    if (!this.active) {
      if (this._nextMissionTimer > 0) {
        this._nextMissionTimer -= dt;
        if (this._nextMissionTimer <= 0 && this._nextMissionId) {
          const next = this._nextMissionId;
          this._nextMissionId = null;
          this.start(next);
        }
      }
      // Check sub-activity triggers
      if (Game.Player) {
        for (const m of this._markers.filter(m => m.type === 'sub')) {
          if (Math.hypot(Game.Player.pos.x - m.pos.x, Game.Player.pos.z - m.pos.z) < 3) {
            if (Game.UI) Game.UI.toast(this.subDefs[m.sub] ? this.subDefs[m.sub].text : m.sub, 'info');
          }
        }
      }
      // Auto-start tutorial
      if (Game.State.started && !Game.Save.data.tutorialDone) { Game.Save.data.tutorialDone = true; this.start('tutorial'); }
      return;
    }

    this._missionTimer += dt;
    const step = this.active.def.steps[this._stepIdx];
    if (!step) return;
    const pp = Game.Player && Game.Player.pos;

    if (step.type === 'move' && pp) {
      const dist = Math.hypot(pp.x - step.pos.x, pp.z - step.pos.z);
      if (dist < (step.radius || 5)) this._advanceStep();
    } else if (step.type === 'vehicle' && Game.State.inVehicle) {
      this._advanceStep();
    } else if (step.type === 'vehicle_type' && Game.State.inVehicle && Game.State.inVehicle.type === step.vtype) {
      this._advanceStep();
    } else if (step.type === 'kill') {
      if (this._killCount >= step.count) this._advanceStep();
    } else if (step.type === 'escape') {
      if (Game.State.wanted <= (step.wanted || 0)) this._advanceStep();
    } else if (step.type === 'survive') {
      this._surviveTimer += dt;
      if (Game.UI) Game.UI.toast(Math.ceil(step.duration - this._surviveTimer) + 's 남음', 'warn');
      if (this._surviveTimer >= step.duration) this._advanceStep();
    }

    // Rotate markers
    for (const m of this._markers) if (m.mesh) m.mesh.rotation.y += dt * 1.5;
  },

  markers: [],
  onEvent(name, data) { Game.Events.emit(name, data); }
};

// END OF FILE
