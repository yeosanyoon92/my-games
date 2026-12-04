window.Game = window.Game || {};

Game.Missions = {
  defs: {
    tutorial: {
      name: '?由ъ: 泥??Т', steps: [
        { type: 'move',    pos: { x: 20, z: 20 },   radius: 5, text: '留濡????? },
        { type: 'vehicle', pos: { x: 15, z: 15 },   text: '李⑤??????(G)' },
        { type: 'move',    pos: { x: -60, z: -20 }, radius: 8, text: '紐⑹吏濡????? }
      ],
      reward: { ammo: { pistol: 20 } }
    },
    carjack: {
      name: '移?', steps: [
        { type: 'kill',   count: 3, text: '寃 李⑤ 3?瑜?泥??? },
        { type: 'escape', wanted: 0, text: '?瑜????? }
      ],
    },
    heist: {
      name: '???媛', steps: [
        { type: 'move',    pos: { x: -30, z: 50 }, radius: 6, text: '??濡??' },
        { type: 'kill',    count: 5, text: '寃??泥 (5紐?' },
        { type: 'move',    pos: { x: 60, z: -40 }, radius: 8, text: '?＜??? },
        { type: 'escape',  wanted: 0, text: '? ?' }
      ],
    },
    port_battle: {
      name: '?? 珥??, steps: [
        { type: 'move',  pos: { x: 110, z: 100 }, radius: 10, text: '??? ?' },
        { type: 'kill',  count: 8, text: '??泥 (8紐?' },
        { type: 'move',  pos: { x: 50,  z: 50  }, radius: 8,  text: '? 吏?濡??' }
      ],
      reward: { ammo: { smg: 60 } }
    },
    final: {
      name: '理 ?寃?, steps: [
        { type: 'move',  pos: { x: 0, z: -150 }, radius: 12, text: '寃 ?μ濡??' },
        { type: 'kill',  count: 15, text: '紐⑤ ? 泥 (15紐?' },
        { type: 'survive', duration: 60, text: '60珥?踰?? }
      ],
      reward: { unlock: 'ending' }
    }
  },

  // Sub-activities
  subDefs: {
    taxi: { name: '? ?', text: '???紐⑹吏源? ??' },
    delivery: { name: '諛',    text: '?瑜?諛??? },
    race: { name: '?ㅽ由ы ???, text: '泥?ъ?? ?? 1?濡??＜' },
    vigilante: { name: '???, text: '踰 ?瑜?泥━??? },
    stunt: { name: '?ㅽ???', text: '??? ?!' },
    boat_race: { name: '蹂 ???, text: '? ????＜' },
    collectibles: { name: '???, text: '?④吏?????' },
    hunt: { name: '?щ',  text: '?れ????瑜?泥??? }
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
    if (Game.UI) Game.UI.toast('?Т ?ㅽ: ' + this._failReason, 'warn');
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
    if (Game.UI) { Game.UI.toast('?Т ?!', 'info'); Game.UI.subtitle(def.name + ' - ?!', 4); }
    this._clearMarkers(); this.active = null;
    if (Game.Save) Game.Save.save();
    Game.Events.emit('missionDone', { id });
    const sequence = ['tutorial', 'carjack', 'heist', 'port_battle', 'final'];
    const idx = sequence.indexOf(id);
    if (idx >= 0 && idx + 1 < sequence.length) {
      this._nextMissionId = sequence[idx + 1];
      this._nextMissionTimer = 6;
      if (Game.UI) Game.UI.phone('LEONIDA ???, '? ?ъ??醫. ?ㅼ ?Т瑜?以鍮 ?.');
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
    if (step && step.type === 'kill') { this._killCount++; if (Game.UI) Game.UI.toast(this._killCount + '/' + step.count + ' 泥', 'info'); }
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
      if (Game.UI) Game.UI.toast(Math.ceil(step.duration - this._surviveTimer) + 's ?⑥', 'warn');
      if (this._surviveTimer >= step.duration) this._advanceStep();
    }

    // Rotate markers
    for (const m of this._markers) if (m.mesh) m.mesh.rotation.y += dt * 1.5;
  },

  markers: [],
  onEvent(name, data) { Game.Events.emit(name, data); }
};

// END OF FILE

