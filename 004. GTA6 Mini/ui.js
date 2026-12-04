window.Game = window.Game || {};

Game.UI = {
  _lastStars: -1, _minimapCtx: null, _mapOpen: false, _pauseOpen: false,
  _toastTimer: 0, _subtitleTimer: 0, _phoneTimer: 0, _zoneTitleTimer: 0,
  _wheelOpen: false, _cutsceneOn: false,

  init() {
    this._lastStars = -1; this._mapOpen = false; this._pauseOpen = false;
    this._wheelOpen = false; this._cutsceneOn = false;
    const canvas = document.getElementById('gameCanvas');
    if (canvas) canvas.classList.remove('gray');
    const els = ['wastedScreen', 'bustedScreen', 'pauseMenu', 'fullMap', 'phoneUI', 'subtitleBox', 'zoneTitle', 'letterbox'];
    for (const id of els) { const el = document.getElementById(id); if (el) el.classList.add('hidden'); }
    this._buildMinimap();
  },

  reset() { this.init(); },

  _buildMinimap() {
    const c = document.getElementById('minimap');
    if (c) this._minimapCtx = c.getContext('2d');
  },

  updateHUD() {
    const st = Game.State;
    const hpEl = document.getElementById('hpBar'), armorEl = document.getElementById('armorBar');
    const starsEl = document.getElementById('wantedStars'), weaponEl = document.getElementById('weaponInfo'), ammoEl = document.getElementById('ammoInfo');
    const vehicleKillsEl = document.getElementById('vehicleKillCount'), humanKillsEl = document.getElementById('humanKillCount');
    const timeEl = document.getElementById('timeDisplay');

    if (hpEl) hpEl.style.width = Math.max(0, (st.hp / st.maxHp) * 100) + '%';
    if (armorEl) armorEl.style.width = Math.max(0, Math.min(100, st.armor)) + '%';
    if (vehicleKillsEl) vehicleKillsEl.textContent = String(st.kills ? st.kills.vehicles : 0);
    if (humanKillsEl) humanKillsEl.textContent = String(st.kills ? st.kills.humans : 0);

    if (timeEl && st.time) {
      const h = Math.floor(st.time.hour), m = Math.floor((st.time.hour % 1) * 60);
      timeEl.textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    }

    const w = Math.floor(st.wanted);
    if (starsEl && this._lastStars !== w) {
      this._lastStars = w;
      let html = '';
      for (let i = 1; i <= 7; i++) html += '<span class="' + (i <= w ? 'star-on' : 'star-off') + '">★</span>';
      starsEl.innerHTML = html;
    }

    if (st.inVehicle && weaponEl) {
      weaponEl.textContent = st.inVehicle.type === 'tank' ? '전차 포격'
        : st.inVehicle.type === 'firetruck' ? '물대포' : '차량 공격 없음';
    } else if (weaponEl && Game.Weapons) {
      weaponEl.textContent = Game.Weapons.defs[Game.Weapons.current] ? Game.Weapons.defs[Game.Weapons.current].name : '';
    }
    if (ammoEl && st.inVehicle) {
      ammoEl.textContent = '';
    } else if (ammoEl && Game.Weapons && st.ammo) {
      const clipKey = Game.Weapons.current + '_clip';
      const def = Game.Weapons.defs[Game.Weapons.current];
      if (def && def.ammo === -1) ammoEl.textContent = '∞';
      else ammoEl.textContent = (st.ammo[clipKey] || 0) + '/' + (st.ammo[Game.Weapons.current] || 0);
    }

    // Vehicle enter/exit prompt
    const prompt = document.getElementById('prompt');
    if (prompt) {
      let mode = 0;
      if (!st.isGameOver) {
        if (st.insideBuilding) mode = 4;
        else if (st.inVehicle) mode = 2;
        else if (Game.World && Game.World.buildingEntrances && Game.Player && Game.Player.pos) {
          for (const e of Game.World.buildingEntrances) {
            if (Math.hypot(Game.Player.pos.x - e.out.x, Game.Player.pos.z - e.out.z) < 4.5) { mode = 4; break; }
          }
        }
        else if (Game.Vehicle && Game.Player && Game.Player.pos && Game.Vehicle.getNearest(Game.Player.pos, 4.5)) mode = 1;
      }
      const texts = { 1: 'G : 차량 탑승', 2: 'G : 하차', 4: 'G : 건물 입·출입' };
      prompt.classList.toggle('hidden', mode === 0);
      if (mode > 0) prompt.textContent = texts[mode] || '';
    }

    this.drawMinimap();
  },

  drawMinimap() {
    const ctx = this._minimapCtx;
    const c = document.getElementById('minimap');
    if (!ctx || !c || !Game.Player || !Game.Player.pos) return;
    const W2 = c.width, H2 = c.height, sc = 0.85;
    const px = Game.Player.pos.x, pz = Game.Player.pos.z;
    ctx.fillStyle = '#0f0a1e'; ctx.fillRect(0, 0, W2, H2);
    ctx.save(); ctx.translate(W2 / 2, H2 / 2);

    // Beach & ocean
    ctx.fillStyle = '#6b5a47'; ctx.fillRect((110 - px) * sc, (-420 - pz) * sc, 70 * sc, 840 * sc);
    ctx.fillStyle = '#0077b6'; ctx.fillRect((180 - px) * sc, (-420 - pz) * sc, 220 * sc, 840 * sc);

    // Roads
    ctx.fillStyle = '#3b3656';
    const rw = Game.World.roadWidth * sc;
    for (const x of Game.World.roadsX) ctx.fillRect((x - px) * sc - rw / 2, -H2, rw, H2 * 2);
    for (const z2 of Game.World.roadsZ) ctx.fillRect(-W2, (z2 - pz) * sc - rw / 2, W2 * 2, rw);

    // Buildings
    ctx.fillStyle = '#17132b';
    for (const col of Game.World.colliders) {
      if (col.maxX - col.minX > 100) continue;
      const rx = (col.minX - px) * sc, rz = (col.minZ - pz) * sc;
      const rw2 = (col.maxX - col.minX) * sc, rd = (col.maxZ - col.minZ) * sc;
      if (rx + rw2 > -W2 && rx < W2 && rz + rd > -H2 && rz < H2) ctx.fillRect(rx, rz, rw2, rd);
    }

    // Police
    if (Game.Police && Game.Police.units) {
      ctx.fillStyle = Math.floor(performance.now() / 150) % 2 === 0 ? '#ef4444' : '#3b82f6';
      for (const cop of Game.Police.units) {
        ctx.beginPath(); ctx.arc((cop.pos.x - px) * sc, (cop.pos.z - pz) * sc, cop.isCar ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Vehicles
    ctx.fillStyle = '#00f0ff';
    if (Game.Vehicle) for (const v of Game.Vehicle.list) {
      if (v === Game.State.inVehicle || v.wrecked) continue;
      ctx.fillRect((v.pos.x - px) * sc - 2, (v.pos.z - pz) * sc - 2, 4, 4);
    }

    // Mission markers
    if (Game.Missions) for (const m of Game.Missions._markers) {
      ctx.fillStyle = m.type === 'mission' ? '#ffaa00' : '#00ffaa';
      ctx.beginPath(); ctx.arc((m.pos.x - px) * sc, (m.pos.z - pz) * sc, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Player arrow
    ctx.rotate(-Game.Player.rotY);
    ctx.fillStyle = '#ffbe0b'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  },

  openMap() {
    this._mapOpen = !this._mapOpen;
    const el = document.getElementById('fullMap');
    if (el) el.classList.toggle('hidden', !this._mapOpen);
  },

  toast(text, kind) {
    const el = document.getElementById('toastMsg');
    if (!el) return;
    el.textContent = text;
    el.className = 'toast-box toast-' + (kind || 'info');
    el.classList.remove('hidden');
    this._toastTimer = 2.5;
  },

  subtitle(text, sec) {
    const el = document.getElementById('subtitleBox');
    if (!el) return;
    el.textContent = text; el.classList.remove('hidden');
    this._subtitleTimer = sec || 3;
  },

  cutscene(on) {
    this._cutsceneOn = on;
    const el = document.getElementById('letterbox');
    if (el) el.classList.toggle('hidden', !on);
  },

  showWasted() {
    const canvas = document.getElementById('gameCanvas');
    if (canvas) canvas.classList.add('gray');
    const el = document.getElementById('wastedScreen');
    if (el) el.classList.remove('hidden');
  },

  showBusted() {
    const el = document.getElementById('bustedScreen');
    if (el) el.classList.remove('hidden');
  },

  showPause() {
    this._pauseOpen = !this._pauseOpen;
    const el = document.getElementById('pauseMenu');
    if (el) el.classList.toggle('hidden', !this._pauseOpen);
    if (Game.State) Game.State.paused = this._pauseOpen;
  },

  zoneTitle(name) {
    const el = document.getElementById('zoneTitle');
    if (!el) return;
    el.textContent = name; el.classList.remove('hidden');
    this._zoneTitleTimer = 3;
  },

  phone(contact, text) {
    const el = document.getElementById('phoneUI');
    const nameEl = document.getElementById('phoneContact'), msgEl = document.getElementById('phoneMsg');
    if (!el) return;
    if (nameEl) nameEl.textContent = contact;
    if (msgEl) msgEl.textContent = text;
    el.classList.remove('hidden');
    this._phoneTimer = 5;
  },

  flashDamage() {
    const el = document.getElementById('dmgFlash');
    if (!el) return;
    el.classList.add('on'); void el.offsetWidth;
    requestAnimationFrame(() => el.classList.remove('on'));
  },

  _updateTimers(dt) {
    if (this._toastTimer > 0) { this._toastTimer -= dt; if (this._toastTimer <= 0) { const el = document.getElementById('toastMsg'); if (el) el.classList.add('hidden'); } }
    if (this._subtitleTimer > 0) { this._subtitleTimer -= dt; if (this._subtitleTimer <= 0) { const el = document.getElementById('subtitleBox'); if (el) el.classList.add('hidden'); } }
    if (this._phoneTimer > 0) { this._phoneTimer -= dt; if (this._phoneTimer <= 0) { const el = document.getElementById('phoneUI'); if (el) el.classList.add('hidden'); } }
    if (this._zoneTitleTimer > 0) { this._zoneTitleTimer -= dt; if (this._zoneTitleTimer <= 0) { const el = document.getElementById('zoneTitle'); if (el) el.classList.add('hidden'); } }
  },

  update(dt) {
    this._updateTimers(dt);
    // Zone detection
    if (Game.Player && Game.World && Game.State.started) {
      const zone = Game.World.getZone(Game.Player.pos.x, Game.Player.pos.z);
      if (zone !== this._lastZone) { this._lastZone = zone; if (zone !== 'Unknown') this.zoneTitle(zone); }
    }
  }
};

// END OF FILE
