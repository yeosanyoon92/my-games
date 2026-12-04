(() => {
const THREE = window.THREE;
const { MAX_FEATHERS } = window.GameWorld;

function createPlayer(scene, world) {
  const { heightAt, waterLevel, bounds } = world;
  const group = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: '#809c9a', flatShading: true });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.36, .42, 3, 7), coat);
  body.position.y = .59;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 9, 7), new THREE.MeshStandardMaterial({ color: '#d9b795', flatShading: true }));
  head.position.set(0, 1.05, .16);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.105, .25, 5), new THREE.MeshStandardMaterial({ color: '#d69a58', flatShading: true }));
  beak.position.set(0, .99, .42);
  beak.rotation.x = Math.PI / 2;
  const wingMaterial = new THREE.MeshStandardMaterial({ color: '#efdbab', flatShading: true, side: THREE.DoubleSide });
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(.68, .08, .3), wingMaterial);
  const rightWing = leftWing.clone();
  leftWing.position.set(-.52, .78, -.03);
  rightWing.position.set(.52, .78, -.03);
  const eyesMat = new THREE.MeshBasicMaterial({ color: '#40372e' });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.028, 5, 4), eyesMat);
  const eye2 = eye.clone();
  eye.position.set(-.1, 1.08, .405);
  eye2.position.set(.1, 1.08, .405);
  group.add(body, head, beak, leftWing, rightWing, eye, eye2);
  const start = world.startRegion;
  const sx = start.centerX;
  const sz = start.centerZ + 32;
  group.position.set(sx, heightAt(sx, sz), sz);
  group.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
  scene.add(group);

  // 상승기류가 있는 지형(절벽·설산·하늘섬)
  const UPDRAFT = new Set(['glacier', 'cliffs', 'canyon', 'sky', 'observatory']);

  return {
    group, leftWing, rightWing, velocity: new THREE.Vector3(), grounded: true,
    featherCount: 2, airUses: 0, gliding: false, diving: false, climbCooldown: 0,
    swimming: false, interior: null,
    coins: 0, cameraYaw: 0, cameraPitch: .24,
    position: group.position,
    canUseAirMove() { return this.airUses < Math.min(Math.floor(this.featherCount), MAX_FEATHERS); },
    addFeather(amount = 1) { this.featherCount = Math.min(MAX_FEATHERS, this.featherCount + amount); },
    teleport(x, z) {
      this.interior = null;
      this.position.set(x, heightAt(x, z), z);
      this.velocity.set(0, 0, 0);
      this.grounded = true;
      this.gliding = false;
      this.diving = false;
      world.collide(this.position, this.position.y, .5);
      this.position.y = heightAt(this.position.x, this.position.z);
    },
    enterInterior(room) {
      this.interior = room;
      this.position.set(room.cx, room.floorY, room.cz + 5.2);
      this.velocity.set(0, 0, 0);
      this.grounded = true;
    },
    exitInterior(x, z) {
      this.interior = null;
      this.teleport(x, z);
    },
    floorHere() {
      return this.interior ? this.interior.floorY : heightAt(this.position.x, this.position.z);
    },
    update(dt, input, camera, onLand) {
      const room = this.interior;
      const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
      const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
      const move = forward.multiplyScalar(input.forward).add(right.multiplyScalar(input.right));
      if (move.lengthSq() > 1) move.normalize();
      const inWater = !room && this.grounded && heightAt(this.position.x, this.position.z) <= waterLevel + .35;
      if (inWater !== this.swimming) {
        this.swimming = inWater;
        if (inWater) onLand('첨벙! 헤엄쳐서 가까운 섬으로 가 봐요');
      }
      const speed = room ? 6 : inWater ? 4.2 : this.gliding ? 11.5 : 8.5;
      const blend = this.grounded ? 13 : 2.8;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, move.x * speed, blend, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, move.z * speed, blend, dt);

      if (room) {
        let nx = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, room.cx - 11.6, room.cx + 11.6);
        let nz = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, room.cz - 8.2, room.cz + 8.8);
        if (Math.abs(nx - room.cx) < 5.2 && nz < room.cz - 3.9) nz = room.cz - 3.9; // 카운터
        this.position.x = nx;
        this.position.z = nz;
      } else {
        const nextX = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, bounds.minX, bounds.maxX);
        const nextZ = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, bounds.minZ, bounds.maxZ);
        const currentFloor = heightAt(this.position.x, this.position.z);
        const nextFloor = heightAt(nextX, nextZ);
        if (this.grounded && nextFloor <= waterLevel + .35 && currentFloor > waterLevel + 1) {
          // 육지에서 바다로 걸어 들어가지 못하게 막음
          this.velocity.x *= .08;
          this.velocity.z *= .08;
        } else if (this.grounded && nextFloor > currentFloor + .85) {
          if (input.forward > .2 && this.featherCount >= 1 && this.climbCooldown <= 0) {
            this.featherCount--;
            this.climbCooldown = .55;
            this.position.x = nextX;
            this.position.z = nextZ;
            this.position.y = nextFloor;
            this.velocity.y = 0;
            onLand('절벽을 올랐어요! 황금 깃털 -1');
          } else {
            this.velocity.x *= .08;
            this.velocity.z *= .08;
          }
        } else {
          this.position.x = nextX;
          this.position.z = nextZ;
        }
        // 나무·바위·건물·NPC 등 지형지물 충돌
        world.collide(this.position, this.position.y, .45);
      }

      this.climbCooldown = Math.max(0, this.climbCooldown - dt);
      if (input.jumpPressed) {
        if (this.grounded) {
          this.velocity.y = 8.8;
          this.grounded = false;
          this.airUses = 0;
          input.jumpPressed = false;
        } else if (this.canUseAirMove()) {
          this.airUses++;
          this.featherCount -= 1;
          this.velocity.y = 7.3;
          this.gliding = false;
          this.diving = false;
          input.jumpPressed = false;
          onLand('날개짓!');
        }
      }
      this.gliding = !this.grounded && input.glide && this.velocity.y < 2;
      this.diving = !this.grounded && input.dive && !this.gliding;
      if (!this.grounded) {
        if (this.diving) this.velocity.y = Math.max(-13, this.velocity.y - 20 * dt);
        else if (this.gliding) {
          this.velocity.y = Math.max(-1.65, this.velocity.y - 1.4 * dt);
          const here = room ? null : world.findRegionAt(this.position.x, this.position.z);
          if (here && UPDRAFT.has(here.biome)) this.velocity.y = Math.min(3.2, this.velocity.y + 6.5 * dt); // 상승기류
        } else this.velocity.y -= 20 * dt;
        this.position.y += this.velocity.y * dt;
      }
      const floor = this.floorHere();
      if (this.position.y <= floor) {
        const wasAirborne = !this.grounded;
        const wasDiving = this.diving;
        this.position.y = floor;
        this.velocity.y = 0;
        this.grounded = true;
        this.gliding = false;
        this.diving = false;
        this.airUses = 0;
        this.featherCount = Math.min(MAX_FEATHERS, this.featherCount + dt * 2.2);
        if (wasAirborne) onLand(wasDiving ? '착지!' : '');
      } else if (this.grounded && this.position.y > floor + .6 && !room) {
        // 낭떠러지 끝에서 발을 헛디딘 경우: 낙하 시작
        this.grounded = false;
      } else if (this.grounded) {
        // 완만한 내리막은 지면에 붙어서 걷기
        this.position.y = floor;
      }
      const moving = Math.hypot(this.velocity.x, this.velocity.z) > .25;
      if (moving) this.group.rotation.y = Math.atan2(this.velocity.x, this.velocity.z);
      const wingOpen = this.gliding ? 1.2 : this.grounded ? .1 : .55;
      this.leftWing.rotation.z = THREE.MathUtils.damp(this.leftWing.rotation.z, wingOpen, 7, dt);
      this.rightWing.rotation.z = THREE.MathUtils.damp(this.rightWing.rotation.z, -wingOpen, 7, dt);
      return moving;
    }
  };
}

window.GamePlayer = { createPlayer };
})();
