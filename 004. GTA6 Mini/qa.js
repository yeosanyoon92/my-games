window.Game = window.Game || {};

Game.QA = {
  _fpsSamples: [],
  _fpsTimer: 0,
  _fpsDisplay: null,
  _errorLog: {},
  _qualityTimer: 0,

  run() {
    const required = [
      ['Game.Config',   ['quality', 'volume', 'sensitivity', 'drawDistance', 'maxPeds', 'maxTraffic']],
      ['Game.Events',   ['on', 'off', 'emit']],
      ['Game.Save',     ['load', 'save', 'data']],
      ['Game.State',    ['hp', 'maxHp', 'armor', 'kills', 'wanted', 'wantedTimer', 'policeDefeats', 'inVehicle', 'isGameOver', 'started', 'weapon', 'ammo', 'stats', 'time', 'weather', 'insideBuilding']],
      ['Game.Util',     ['wrap', 'angDiff', 'clamp', 'lerp', 'nearest', 'rand', 'pick', 'noise2D', 'segCircle', 'aabbCircle']],
      ['Game.Pool',     ['box', 'sphere', 'cyl', 'cone', 'wheel', 'lambert', 'basic', 'canvasTex', 'dispose', 'disposeTree']],
      ['Game.Input',    ['forward', 'right', 'shoot', 'space', 'poll', 'consumeEnter', 'reset', 'neutral']],
      ['Game.Audio',    ['init', 'playShot', 'playExplosion', 'playEngine', 'playSiren', 'playPickup', 'playCrash', 'playRain', 'playThunder', 'playUI', 'setRadio', 'update', 'stopAll']],
      ['Game.World',    ['scene', 'camera', 'renderer', 'colliders', 'zones', 'roadGraph', 'init', 'update', 'checkCollision', 'getGroundY', 'getZone', 'isWater', 'raycast', 'setTime', 'setWeather']],
      ['Game.FX',       ['muzzle', 'meleeSwing', 'spark', 'explosion', 'smoke', 'splash', 'skid', 'shake', 'slowmo', 'update']],
      ['Game.Weapons',  ['defs', 'current', 'fire', 'reload', 'switchTo', 'update', 'addAmmo', 'fillAmmo']],
      ['Game.Player',   ['mesh', 'pos', 'rotY', 'state', 'init', 'update', 'damage', 'respawn', 'spawnPickup']],
      ['Game.NPC',      ['list', 'gangs', 'init', 'update', 'damage', 'spawnAround', 'alertCrime']],
      ['Game.Vehicle',  ['list', 'types', 'init', 'update', 'spawn', 'getNearest', 'pushOut', 'pointInCar', 'damage', 'enter', 'exit']],
      ['Game.Police',   ['units', 'init', 'update', 'addWanted', 'clearWanted', 'damageUnit', 'damagePlayer', 'roadblocks', 'searchZone']],
      ['Game.Missions', ['defs', 'active', 'init', 'update', 'start', 'fail', 'complete', 'markers', 'onEvent']],
      ['Game.UI',       ['init', 'updateHUD', 'drawMinimap', 'openMap', 'toast', 'subtitle', 'cutscene', 'showWasted', 'showBusted', 'showPause', 'zoneTitle', 'phone']]
    ];

    let ok = 0, fail = 0;
    for (const [path, keys] of required) {
      const parts = path.split('.'); let obj = window;
      for (const p of parts) obj = obj && obj[p];
      for (const key of keys) {
        if (obj && obj[key] !== undefined) ok++;
        else { console.warn('[QA] MISSING:', path + '.' + key); fail++; }
      }
    }
    console.log('[QA] API check:', ok, 'OK,', fail, 'MISSING');
    return { ok, fail };
  },

  _buildFPSDisplay() {
    if (document.getElementById('fpsCounter')) return;
    const el = document.createElement('div');
    el.id = 'fpsCounter';
    Object.assign(el.style, {
      position: 'fixed', top: '4px', left: '50%', transform: 'translateX(-50%)',
      color: '#0f0', background: 'rgba(0,0,0,0.5)', padding: '2px 8px',
      fontFamily: 'monospace', fontSize: '12px', zIndex: 9999, borderRadius: '4px'
    });
    document.body.appendChild(el);
    this._fpsDisplay = el;
  },

  _autoQuality(fps) {
    if (!Game.Config) return;
    this._qualityTimer += 1;
    if (this._qualityTimer < 60) return; // check every 60 frames
    this._qualityTimer = 0;
    if (fps < 25 && Game.Config.quality !== 'low') {
      Game.Config.quality = 'low';
      Game.Config.maxPeds = 10; Game.Config.maxTraffic = 6;
      console.log('[QA] Quality -> low (fps=' + fps.toFixed(1) + ')');
    } else if (fps > 50 && Game.Config.quality === 'low') {
      Game.Config.quality = 'med';
      Game.Config.maxPeds = 20; Game.Config.maxTraffic = 12;
      console.log('[QA] Quality -> med (fps=' + fps.toFixed(1) + ')');
    }
  },

  update(dt, now) {
    this._fpsSamples.push(1 / Math.max(dt, 0.001));
    if (this._fpsSamples.length > 60) this._fpsSamples.shift();
    this._fpsTimer += dt;
    if (this._fpsTimer >= 1) {
      this._fpsTimer = 0;
      const avg = this._fpsSamples.reduce((a, b) => a + b, 0) / this._fpsSamples.length;
      if (this._fpsDisplay) {
        const objs = Game.World && Game.World.scene ? Game.World.scene.children.length : 0;
        this._fpsDisplay.textContent = avg.toFixed(0) + ' FPS | Objects: ' + objs;
        this._fpsDisplay.style.color = avg < 25 ? '#f00' : avg < 40 ? '#ff0' : '#0f0';
      }
      this._autoQuality(avg);
    }
  },

  patchMainLoop() {
    // Safe module updater with error isolation
    window.Game._safeUpdate = function(name, fn, dt) {
      try { fn(dt); } catch(e) {
        if (!Game.QA._errorLog[name]) { Game.QA._errorLog[name] = true; console.error('[Module error]', name, e); }
      }
    };
  },

  init() {
    this._buildFPSDisplay();
    this.patchMainLoop();

    // Run API check after a short delay
    setTimeout(() => this.run(), 500);
  }
};

// END OF FILE
