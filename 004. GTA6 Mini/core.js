window.Game = window.Game || {};

/* ===== Game.Util ===== */
Game.Util = {
  wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; },
  angDiff(target, cur) { return this.wrap(target - cur); },
  clamp(v, a, b) { return Math.max(a, Math.min(b, v)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  nearest(arr, v) { let best = arr[0], bd = Infinity; for (const r of arr) { const d = Math.abs(r - v); if (d < bd) { bd = d; best = r; } } return best; },
  rand(min, max) { return min + Math.random() * (max - min); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  noise2D(x, y) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = x * x * x * (x * (x * 6 - 15) + 10);
    const v = y * y * y * (y * (y * 6 - 15) + 10);
    const h = (X + Y * 57) & 0xff;
    const a = ((h * 1664525 + 1013904223) & 0xffffffff) / 0x80000000 - 1;
    const b2 = (((h + 1) * 1664525 + 1013904223) & 0xffffffff) / 0x80000000 - 1;
    const c = (((h + 57) * 1664525 + 1013904223) & 0xffffffff) / 0x80000000 - 1;
    const d = (((h + 58) * 1664525 + 1013904223) & 0xffffffff) / 0x80000000 - 1;
    return this.lerp(this.lerp(a, b2, u), this.lerp(c, d, u), v);
  },
  segCircle(ax, az, bx, bz, cx, cz, r) {
    const dx = bx - ax, dz = bz - az;
    const ex = ax - cx, ez = az - cz;
    const a2 = dx * dx + dz * dz;
    const b2 = 2 * (ex * dx + ez * dz);
    const c2 = ex * ex + ez * ez - r * r;
    const disc = b2 * b2 - 4 * a2 * c2;
    if (disc < 0) return false;
    const t = (-b2 - Math.sqrt(disc)) / (2 * a2);
    return t >= 0 && t <= 1;
  },
  aabbCircle(minX, minZ, maxX, maxZ, cx, cz, r) {
    const nx = Math.max(minX, Math.min(cx, maxX));
    const nz = Math.max(minZ, Math.min(cz, maxZ));
    return (cx - nx) * (cx - nx) + (cz - nz) * (cz - nz) < r * r;
  }
};

/* ===== Game.Pool ===== */
Game.Pool = {
  _g: {}, _m: {},
  _mark(o) { o.userData = o.userData || {}; o.userData.shared = true; return o; },
  box(w, h, d) { const k = 'b' + w + '_' + h + '_' + d; return this._g[k] || (this._g[k] = this._mark(new THREE.BoxGeometry(w, h, d))); },
  sphere(r, s) { const k = 's' + r + '_' + s; return this._g[k] || (this._g[k] = this._mark(new THREE.SphereGeometry(r, s || 8, s || 8))); },
  cyl(rt, rb, h, s) { const k = 'c' + rt + '_' + rb + '_' + h + '_' + s; return this._g[k] || (this._g[k] = this._mark(new THREE.CylinderGeometry(rt, rb, h, s || 8))); },
  cone(r, h, s) { const k = 'co' + r + '_' + h + '_' + s; return this._g[k] || (this._g[k] = this._mark(new THREE.ConeGeometry(r, h, s || 8))); },
  wheel() {
    if (!this._g.wheel) { const g = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10); g.rotateZ(Math.PI / 2); this._g.wheel = this._mark(g); }
    return this._g.wheel;
  },
  lambert(c, opts) {
    const k = 'l' + c + (opts ? JSON.stringify(opts) : '');
    return this._m[k] || (this._m[k] = this._mark(new THREE.MeshLambertMaterial(Object.assign({ color: c }, opts || {}))));
  },
  basic(c, opts) {
    const k = 'x' + c + (opts ? JSON.stringify(opts) : '');
    return this._m[k] || (this._m[k] = this._mark(new THREE.MeshBasicMaterial(Object.assign({ color: c }, opts || {}))));
  },
  canvasTex(w, h, drawFn) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    drawFn(cv.getContext('2d'), w, h);
    return new THREE.CanvasTexture(cv);
  },
  disposeTree(obj) {
    if (!obj) return;
    obj.traverse(o => {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) { if (!(m.userData && m.userData.shared)) { if (m.map) m.map.dispose(); m.dispose(); } }
      }
    });
  },
  dispose(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    this.disposeTree(obj);
  }
};

/* ===== Game.Events ===== */
Game.Events = (function() {
  const _map = {};
  return {
    on(name, fn) { (_map[name] = _map[name] || []).push(fn); },
    off(name, fn) { if (_map[name]) _map[name] = _map[name].filter(f => f !== fn); },
    emit(name, data) { if (_map[name]) for (const f of _map[name].slice()) { try { f(data); } catch(e) { console.error('Event error', name, e); } } }
  };
})();

/* ===== Object Pool Helpers ===== */
Game.ObjectPool = function(createFn, resetFn, maxSize) {
  const free = [], active = [];
  return {
    get() {
      let o = free.pop();
      if (!o) o = createFn();
      if (resetFn) resetFn(o);
      active.push(o);
      return o;
    },
    release(o) {
      const idx = active.indexOf(o);
      if (idx >= 0) active.splice(idx, 1);
      if (free.length < (maxSize || 64)) free.push(o);
    },
    releaseAll() { while (active.length > 0) this.release(active[0]); },
    getActive() { return active; },
    size() { return active.length; }
  };
};

// END OF FILE
