import * as THREE from '../vendor/three.module.js';
import { PaperHero } from './hero.mjs';
import { LEVELS } from './levels.mjs';
import { createClueProp, createLevelDecor } from './assets3d.mjs';
import { createPaperNPC } from './npc3d.mjs';

// Presentation only: every collision position comes from physics.mjs.
// Orthographic world units are logical screen pixels, with +Y pointing up.
const W = 1280, H = 720;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, speed, dt) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-speed * dt));
function rng(seed = 7161) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function basic(color, options = {}) { return new THREE.MeshBasicMaterial({ color, ...options }); }
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const result = new THREE.Mesh(geometry, material); result.position.set(x, y, z); return result;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.12, 'rgba(255,255,255,.8)');
  grad.addColorStop(.35, 'rgba(255,255,255,.15)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
function labelTexture(text, color = '#c4ebe6', size = 24) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const ctx = c.getContext('2d'); ctx.font = `600 ${size}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 48);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
}

export class SpaceScene {
  constructor(canvas, game) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x08131d); this.renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, .1, 4000);
    this.camera.position.set(W / 2, H / 2, 1000);
    this.cameraX = 0; this.cameraY = 0; this.shake = 0; this.width = game.width || 5050;
    this.lastGameTime = -1; this.lastPlayerX = game.player.x;
    this.resources = []; this.layers = []; this.floaters = []; this.beacons = [];
    this.particles = []; this.lastDust = -1; this.lastDash = -1;
    this.glow = glowTexture(); this.resources.push(this.glow);
    this.loader = new THREE.TextureLoader();
    this.scene.add(new THREE.AmbientLight(0xb9d9e5, 1.4));
    const sun = new THREE.DirectionalLight(0xffe8ba, 2.4); sun.position.set(-300, 800, 900); this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x65cfc8, 1.0); fill.position.set(800, 100, 600); this.scene.add(fill);
    this.hero = new PaperHero(); this.scene.add(this.hero.root);
    this.hero.root.position.z = 50;
    this.shadow = mesh(new THREE.CircleGeometry(1, 32), basic(0x081a24, { transparent: true, opacity: .35, depthWrite: false }), 0, 0, 39);
    this.shadow.scale.set(32, 6, 1); this.scene.add(this.shadow);
    this.slash = mesh(new THREE.RingGeometry(36, 41, 40, 1, -.95, 2.1), basic(0xffeaa2, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 80);
    this.scene.add(this.slash);
    this.dashLines = new THREE.Group(); this.scene.add(this.dashLines);
    for (let i = 0; i < 5; i++) {
      const line = mesh(new THREE.PlaneGeometry(1, 1), basic(i % 2 ? 0xffcf7c : 0xb0fff0, { transparent: true, depthWrite: false }), 0, 0, 42);
      this.dashLines.add(line);
    }
    this.makeParticleSystem();
    this.setLevel(game);
    this.resize();
  }

  setLevel(game) {
    this.npc?.dispose();
    if (this.world) {
      this.scene.remove(this.world);
      const geometries = new Set(), materials = new Set();
      this.world.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
      });
      geometries.forEach(geometry => geometry.dispose());
      const textures = new Set(this.resources.filter(resource => resource !== this.glow));
      materials.forEach(material => {
        for (const value of Object.values(material)) if (value?.isTexture && value !== this.glow) textures.add(value);
        material.dispose();
      });
      textures.forEach(texture => texture.dispose()); this.world.clear();
    }
    this.resources = [this.glow]; this.layers = []; this.floaters = []; this.beacons = [];
    this.particles.length = 0; this.cameraX = 0; this.shake = 0;
    this.lastGameTime = -1; this.lastPlayerX = game.player.x;
    this.levelIndex = game.levelIndex || 0; this.level = LEVELS[this.levelIndex] || LEVELS[0];
    this.theme = this.level.theme; this.palette = this.level.palette;
    this.width = game.width || 5050;
    this.cameraX = clamp(game.player.x - W * .36, 0, this.width - W);
    this.cameraY = clamp((this.hero.height || 132) + 110 - game.player.y - game.player.h, 0, 240);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.starLayers = []; this.clouds = []; this.birds = []; this.fogBanks = []; this.animatedRings = [];
    this.planet = null; this.weather = null; this.weatherPositions = null; this.weatherSeeds = null;
    this.makeSky(); this.makeTheme(); this.makeHorizon();
    this.platforms = game.platforms.map((p, i) => this.makePlatform(p, i));
    this.stars = game.stars.map((s, i) => this.makeStar(s, i));
    this.enemies = game.enemies.map(e => this.makeEnemy(e)); this.makeGate(game.gate);
    // Static vegetation stays on land; moving ferries carry their own arrows/beacons.
    this.decor = createLevelDecor(this.theme, game.platforms.filter(platform => platform.kind !== 'moving')); this.world.add(this.decor.group);
    this.clue = game.clue ? createClueProp(game.clue, this.glow) : null;
    this.clueHint = null;
    if (this.clue) {
      const floorY = H - (game.platforms[game.clue.platformId]?.y ?? game.clue.y);
      this.clue.group.position.set(game.clue.x, floorY, 35); this.world.add(this.clue.group);
      const map = labelTexture('E 查看', '#fff1bd', 28); this.resources.push(map);
      this.clueHint = mesh(new THREE.PlaneGeometry(150, 30), basic(0xffffff, { map, transparent: true, depthWrite: false }), game.clue.x, floorY + 164, 95);
      this.clueHint.visible = false; this.world.add(this.clueHint);
    }
    this.npc = null; this.npcHint = null;
    if (game.npc) {
      this.npc = createPaperNPC(game.npc, this.levelIndex, this.glow);
      this.npc.group.position.set(game.npc.x, H - game.npc.y, 44); this.world.add(this.npc.group);
      this.npcHint = new THREE.Group(); this.npcHint.position.set(game.npc.x, H - game.npc.y + 164, 95);
      this.npcHint.add(mesh(new THREE.PlaneGeometry(248, 32), basic(0x10232d, { transparent: true, opacity: .88, depthWrite: false })));
      const map = labelTexture(`E 交谈 · ${game.npc.name}`, '#fff0c4', 32); this.resources.push(map);
      this.npcHint.add(mesh(new THREE.PlaneGeometry(248, 46), basic(0xffffff, { map, transparent: true, depthWrite: false }), 0, 0, 1));
      this.npcHint.visible = false; this.world.add(this.npcHint);
    }
    this.hazardVisuals = new Map(); this.hazardLayer = new THREE.Group(); this.world.add(this.hazardLayer);
    for (const hazard of (game.hazards || []).slice(0, 20)) this.makeHazard(hazard.id);
    this.makeRift();
  }

  attachLayer(object, factor, baseX = object.position.x) {
    this.world.add(object); this.layers.push({ object, factor, baseX }); return object;
  }

  makeTheme() {
    const theme = this.theme;
    if (theme === 'space') { this.makeStars(); this.makePlanet(); this.makeWreckage(); return; }
    if (theme === 'dawn' || theme === 'clear' || theme === 'sunset') {
      const sunset = theme === 'sunset', dawn = theme === 'dawn';
      const color = sunset ? 0xffc18b : dawn ? 0xffe1b6 : 0xfff4c9;
      const celestial = new THREE.Group(); celestial.position.set(sunset ? 1000 : 1010, sunset ? 350 : dawn ? 325 : 590, -1420);
      celestial.add(mesh(new THREE.CircleGeometry(sunset ? 135 : dawn ? 105 : 56, 72), basic(color)));
      celestial.add(mesh(new THREE.PlaneGeometry(sunset ? 750 : 610, sunset ? 750 : 610), basic(color, { map: this.glow, transparent: true, opacity: dawn ? .3 : .15, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -5));
      this.attachLayer(celestial, .045);
      this.makeClouds(dawn ? '#edb2af' : sunset ? '#b77d8c' : '#e9f6f4', theme === 'clear' ? 11 : 7);
      if (sunset) this.makeMountains();
      if (theme === 'clear') this.makeKites();
      this.makeBirds(sunset ? 12 : 6);
    } else if (theme === 'rain') {
      this.makeMoon(true); this.makeCity(); this.makeClouds('#344760', 7); this.makeWeather('rain');
    } else if (theme === 'mist') {
      this.makeForest(false); this.makeFog();
    } else if (theme === 'snow') {
      this.makeStars(); this.makeMoon(false); this.makeForest(true); this.makeWeather('snow');
    } else if (theme === 'dream') {
      this.makeStars(); this.makeDream(); this.makeClouds('#8d74b9', 6);
    }
  }

  makeClouds(color, count) {
    const rand = rng(141 + this.levelIndex * 19);
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group(), x = 50 + i * 670, y = 430 + rand() * 190;
      group.position.set(x, y, -1320 + i % 3 * 65);
      const material = basic(color, { transparent: true, opacity: this.theme === 'clear' ? .8 : .5, depthWrite: false });
      const wide = 170 + rand() * 120;
      const base = mesh(new THREE.CircleGeometry(1, 40), material); base.scale.set(wide, 27 + rand() * 14, 1); group.add(base);
      for (let j = 0; j < 5; j++) {
        const puff = mesh(new THREE.CircleGeometry(1, 32), material, -wide * .67 + j * wide * .33, 13 + rand() * 22, 1 + j * .1);
        puff.scale.set(35 + rand() * 24, 27 + rand() * 20, 1); group.add(puff);
      }
      this.attachLayer(group, .08 + rand() * .07); this.clouds.push({ group, y, phase: rand() * 6 });
    }
  }

  makeMoon(crescent) {
    const group = new THREE.Group(); group.position.set(1010, 550, -1430);
    let geometry;
    if (crescent) {
      const s = new THREE.Shape(); s.moveTo(33, 76); s.bezierCurveTo(-95, 76, -95, -76, 33, -76); s.bezierCurveTo(-39, -45, -39, 45, 33, 76); geometry = new THREE.ShapeGeometry(s, 40);
    } else geometry = new THREE.CircleGeometry(88, 64);
    group.add(mesh(geometry, basic(crescent ? 0xcdd8e7 : 0xd7e9e7)));
    group.add(mesh(new THREE.PlaneGeometry(440, 440), basic(0xb6def0, { map: this.glow, transparent: true, opacity: .12, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -1));
    if (!crescent) {
      const rand = rng(688);
      for (let i = 0; i < 9; i++) { const crater = mesh(new THREE.CircleGeometry(5 + rand() * 13, 16), basic(0xa6bbc7, { transparent: true, opacity: .24 }), (rand() - .5) * 105, (rand() - .5) * 105, 1); group.add(crater); }
    }
    this.attachLayer(group, .055);
  }

  makeCity() {
    const rand = rng(838);
    for (let layer = 0; layer < 2; layer++) {
      const group = new THREE.Group(), color = layer ? 0x1d3047 : 0x293b56;
      for (let i = 0; i < 31; i++) {
        const x = i * 170 - 100, width = 75 + rand() * 75, height = 70 + rand() * (layer ? 160 : 240), y = 135 + height / 2;
        group.add(mesh(new THREE.PlaneGeometry(width, height), basic(color), x, y, -1050 + layer * 170));
        if (i % 3 === 0) group.add(mesh(new THREE.PlaneGeometry(3, 35), basic(color), x, y + height / 2 + 17, -1050 + layer * 170));
        for (let row = 0; row < Math.floor(height / 32); row++) for (let col = 0; col < 3; col++) {
          if (rand() > .62) group.add(mesh(new THREE.PlaneGeometry(7, 12), basic(0xcbab78, { transparent: true, opacity: layer ? .37 : .2 }), x - width * .28 + col * width * .28, 155 + row * 28, -1048 + layer * 170));
        }
      }
      this.attachLayer(group, .19 + layer * .13);
    }
  }

  makeForest(snow) {
    const rand = rng(snow ? 789 : 777);
    for (let layer = 0; layer < 3; layer++) {
      const group = new THREE.Group();
      const color = snow ? [0x294b66, 0x213e55, 0x1a334c][layer] : [0x78968c, 0x53796e, 0x355f55][layer];
      for (let i = 0; i < 20; i++) {
        const x = -100 + i * 310 + rand() * 140, base = 115 + rand() * 38, height = 170 + rand() * 170, z = -1000 + layer * 140;
        group.add(mesh(new THREE.PlaneGeometry(8 + layer * 2, height), basic(color), x, base + height / 2, z));
        for (let k = 0; k < 3; k++) {
          const shape = new THREE.Shape(), y = base + height * (.25 + k * .23), half = height * (.31 - k * .05);
          shape.moveTo(x - half, y); shape.lineTo(x, y + height * .48); shape.lineTo(x + half, y); shape.closePath();
          group.add(mesh(new THREE.ShapeGeometry(shape), basic(color), 0, 0, z + 1));
          if (snow && layer === 2 && k === 2) {
            const cap = new THREE.Shape(); cap.moveTo(x - half * .40, y + height * .29); cap.lineTo(x, y + height * .48); cap.lineTo(x + half * .40, y + height * .29); cap.closePath();
            group.add(mesh(new THREE.ShapeGeometry(cap), basic(0x91b0bf), 0, 0, z + 2));
          }
        }
      }
      this.attachLayer(group, .16 + layer * .11);
    }
  }

  makeFog() {
    for (let i = 0; i < 5; i++) {
      const bank = mesh(new THREE.PlaneGeometry(2700, 300 + i * 35), basic(this.palette.haze, { map: this.glow, transparent: true, opacity: .32 + i * .035, depthWrite: false }), 650 + i * 130, 145 + i * 67, -870 + i * 160);
      this.attachLayer(bank, .05 + i * .07); this.fogBanks.push({ bank, y: bank.position.y, phase: i });
    }
  }

  makeMountains() {
    const rand = rng(443);
    for (let layer = 0; layer < 2; layer++) {
      const s = new THREE.Shape(); s.moveTo(-400, 100);
      for (let x = -400; x < this.width + 1600; x += 180) s.lineTo(x, 180 + rand() * 210 - layer * 65);
      s.lineTo(this.width + 1600, 50); s.lineTo(-400, 50); s.closePath();
      this.attachLayer(mesh(new THREE.ShapeGeometry(s), basic(layer ? 0x72516f : 0x9b687f), 0, 0, -1160 + layer * 160), .15 + layer * .12);
    }
  }

  makeBirds(count) {
    const rand = rng(343);
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const bird = new THREE.Group(), x = 400 + i * 160, y = 440 + rand() * 95;
      for (const side of [-1, 1]) {
        const wing = mesh(new THREE.PlaneGeometry(14, 2), basic(0x3b4253), side * 6, 0, -1100); wing.rotation.z = side * .35; bird.add(wing);
      }
      bird.position.set(x, y, 0); group.add(bird); this.birds.push({ bird, x, y, phase: rand() * 6 });
    }
    this.attachLayer(group, .24);
  }

  makeKites() {
    for (let i = 0; i < 5; i++) {
      const group = new THREE.Group(), x = 700 + i * 800, y = 400 + i % 2 * 90;
      group.position.set(x, y, -800);
      const face = new THREE.Shape(); face.moveTo(0, 37); face.lineTo(25, 3); face.lineTo(0, -34); face.lineTo(-25, 3); face.closePath();
      group.add(mesh(new THREE.ShapeGeometry(face), basic(i % 2 ? 0xe9dfb7 : 0xb7e5da)));
      const fold = new THREE.Shape(); fold.moveTo(0, 37); fold.lineTo(25, 3); fold.lineTo(0, -34); fold.closePath();
      group.add(mesh(new THREE.ShapeGeometry(fold), basic(i % 2 ? 0xd0b783 : 0x70b5bd), 0, 0, 1));
      const points = []; for (let k = 0; k < 12; k++) points.push(new THREE.Vector3(Math.sin(k * .6) * 7, -34 - k * 8, 0));
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0xe1efe2, transparent: true, opacity: .55 })));
      this.attachLayer(group, .24); this.floaters.push({ object: group, y, seed: i });
    }
  }

  makeDream() {
    const group = new THREE.Group(); group.position.set(1010, 470, -1300);
    for (let i = 0; i < 4; i++) {
      const ring = mesh(new THREE.TorusGeometry(140 + i * 18, 2 + i, 6, 96), basic(i % 2 ? 0xbba3ef : 0xf4bacb, { transparent: true, opacity: .58 }));
      ring.rotation.set(i * .32, i * .23, i * .45); group.add(ring); this.animatedRings.push({ ring, index: i });
    }
    group.add(mesh(new THREE.PlaneGeometry(600, 600), basic(0xaa80ec, { map: this.glow, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -30));
    this.attachLayer(group, .05);
    for (let i = 0; i < 7; i++) {
      const arch = new THREE.Group(); const x = 450 + i * 650, y = 275 + i % 3 * 65;
      arch.position.set(x, y, -650 - i % 2 * 80); arch.rotation.z = (i % 2 ? -1 : 1) * .15;
      const material = new THREE.MeshStandardMaterial({ color: i % 2 ? 0x7c70ad : 0xa581b3, roughness: .9 });
      arch.add(mesh(new THREE.TorusGeometry(55, 9, 4, 36, Math.PI), material));
      arch.add(mesh(new THREE.BoxGeometry(18, 86, 20), material, -55, -43));
      arch.add(mesh(new THREE.BoxGeometry(18, 110, 20), material, 55, -55));
      arch.add(mesh(new THREE.BoxGeometry(155, 9, 35), material, 0, -110));
      const impossible = mesh(new THREE.BoxGeometry(8, 150, 12), basic(0xd9a8dc), 0, -25, 26); impossible.rotation.z = -.85; arch.add(impossible);
      this.attachLayer(arch, .3); this.floaters.push({ object: arch, y, seed: i * 2 });
    }
  }

  makeWeather(kind) {
    const rand = rng(kind === 'rain' ? 213 : 927), count = kind === 'rain' ? 185 : 230;
    this.weatherSeeds = Array.from({ length: count }, () => ({ x: rand() * 1500 - 100, y: rand() * 900 - 100, speed: kind === 'rain' ? 430 + rand() * 210 : 22 + rand() * 40, phase: rand() * Math.PI * 2 }));
    this.weatherPositions = new Float32Array(count * (kind === 'rain' ? 6 : 3));
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    this.weather = kind === 'rain' ? new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xaecddd, transparent: true, opacity: .3, depthWrite: false })) : new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe1f4ff, size: 4.4, transparent: true, opacity: .7, depthWrite: false, sizeAttenuation: false }));
    this.weather.frustumCulled = false; this.world.add(this.weather);
  }

  makeRift() {
    this.riftGroup = new THREE.Group(); this.riftGroup.visible = false;
    this.riftGroup.add(mesh(new THREE.CircleGeometry(88, 64), basic(0x090719), 0, 0, 70));
    for (let i = 0; i < 5; i++) {
      const ring = mesh(new THREE.TorusGeometry(90 + i * 13, 1.5 + i * .35, 5, 80, Math.PI * 1.68), basic(i % 2 ? 0xd5a6ff : 0x7ed9ed, { transparent: true, opacity: .75 - i * .1 }), 0, 0, 72 + i);
      ring.rotation.z = i * 1.2; this.riftGroup.add(ring);
    }
    this.world.add(this.riftGroup);
  }

  makeSky() {
    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, top: { value: new THREE.Color(this.palette.skyTop) }, bottom: { value: new THREE.Color(this.palette.skyBottom) }, haze: { value: new THREE.Color(this.palette.haze) } }, depthWrite: false, depthTest: false,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time;uniform vec3 top;uniform vec3 bottom;uniform vec3 haze;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec2 uv=vUv;vec3 base=mix(bottom,top,smoothstep(0.,1.,uv.y));
      float a=exp(-pow((uv.y-.35-.16*sin(uv.x*3.4+time*.015))/.23,2.));
      float b=exp(-pow(length((uv-vec2(.76,.67))*vec2(1.,1.45))/.5,2.));
      base=mix(base,haze,.16*a+.12*b);
      base+=(h(floor(gl_FragCoord.xy))-.5)*.005;gl_FragColor=vec4(base,1.);
      #include <colorspace_fragment>
      }`
    });
    this.sky = mesh(new THREE.PlaneGeometry(1500, 850), material, 640, 360, -1900);
    this.sky.renderOrder = -1000; this.world.add(this.sky);
  }

  makeStars() {
    const rand = rng(916); this.starLayers = [];
    for (let layer = 0; layer < 3; layer++) {
      const positions = [], colors = [], count = 160 + layer * 60;
      for (let i = 0; i < count; i++) {
        positions.push(rand() * (this.width + 1500) - 500, 100 + rand() * 650, -1600 + layer * 130);
        const c = new THREE.Color(i % 7 === 0 ? '#e5c992' : '#99c8c7');
        c.multiplyScalar(.45 + rand() * .55); colors.push(c.r, c.g, c.b);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const points = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 1.5 + layer * .65, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: .8, depthWrite: false }));
      this.world.add(points); this.layers.push({ object: points, factor: .035 + layer * .045 }); this.starLayers.push(points);
    }
    // Sparse larger cross-shaped stars make the field feel illustrated rather than noisy.
    const group = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const x = rand() * (this.width + 1000), y = 280 + rand() * 410;
      const color = basic(0xc6e3d5, { transparent: true, opacity: .58, depthWrite: false });
      group.add(mesh(new THREE.PlaneGeometry(1.2, 8), color, x, y, -1150));
      group.add(mesh(new THREE.PlaneGeometry(8, 1.2), color, x, y, -1150));
    }
    this.layers.push({ object: group, factor: .09 }); this.world.add(group);
  }

  makePlanet() {
    const group = new THREE.Group(); group.position.set(990, 510, -1040);
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d'), rand = rng(95);
    ctx.fillStyle = '#52786c'; ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 52; i++) {
      const y = i * 5, tones = ['#466e64', '#5e8271', '#779281', '#4d756a', '#88a18a'];
      ctx.fillStyle = tones[i % tones.length]; ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 8) ctx.lineTo(x, y + Math.sin(x * .018 + i) * 3 + rand() * 2);
      ctx.lineTo(512, y + 9); ctx.lineTo(0, y + 9); ctx.fill();
    }
    for (let i = 0; i < 9000; i++) { ctx.fillStyle = i % 2 ? 'rgba(238,235,204,.05)' : 'rgba(11,40,38,.07)'; ctx.fillRect(rand() * 512, rand() * 256, 1, 1); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; this.resources.push(map);
    this.planet = mesh(new THREE.SphereGeometry(225, 64, 40), new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }), 0, 0, 0);
    this.planet.rotation.z = -.23; group.add(this.planet);
    const atmosphere = mesh(new THREE.PlaneGeometry(670, 670), basic(0x70d4c7, { map: this.glow, transparent: true, opacity: .14, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, -245); group.add(atmosphere);
    this.rings = new THREE.Group(); this.rings.rotation.set(1.13, .12, -.27);
    for (let i = 0; i < 4; i++) {
      const ring = mesh(new THREE.TorusGeometry(286 + i * 13, i === 1 ? 4 : 1.25, 6, 144), basic(i === 1 ? 0x87998a : 0xaab5a0, { transparent: true, opacity: i === 1 ? .45 : .22 })); this.rings.add(ring);
    }
    group.add(this.rings); this.world.add(group); this.layers.push({ object: group, factor: .045, baseX: 990 });
    // A small moon keeps the silhouette rich when the main planet scrolls out of focus.
    const moon = mesh(new THREE.SphereGeometry(39, 24, 20), new THREE.MeshStandardMaterial({ color: 0xc1b397, roughness: 1 }), 400, 590, -980);
    this.world.add(moon); this.layers.push({ object: moon, factor: .11, baseX: 400 });
  }

  makeHorizon() {
    const rand = rng(771);
    for (let k = 0; k < 4; k++) {
      const shape = new THREE.Shape(); shape.moveTo(-1500, -250);
      for (let x = -1500; x <= this.width + 1800; x += 110) shape.lineTo(x, 80 + k * 23 + rand() * (65 + k * 17));
      shape.lineTo(this.width + 1800, -250); shape.closePath();
      const color = new THREE.Color(this.palette.ground).lerp(new THREE.Color(this.palette.haze), .38 - k * .075);
      const range = mesh(new THREE.ShapeGeometry(shape), basic(color, { transparent: true, opacity: .82 }), 0, -k * 37, -820 + k * 170);
      this.world.add(range); this.layers.push({ object: range, factor: .15 + k * .13 });
    }
    // Floating distant fragments and suspended warm windows.
    const group = new THREE.Group();
    for (let i = 0; i < 34; i++) {
      const x = 60 + i * 170, y = 160 + rand() * 170, w = 25 + rand() * 80;
      const fragment = mesh(new THREE.DodecahedronGeometry(w * .3, 0), new THREE.MeshStandardMaterial({ color: this.palette.ground, roughness: 1 }), x, y, -420);
      fragment.scale.y = .6; fragment.rotation.set(rand(), rand(), rand()); group.add(fragment);
      if (i % 4 === 0) group.add(mesh(new THREE.PlaneGeometry(4, 10), basic(0xd9ab66), x, y + 8, -390));
    }
    this.world.add(group); this.layers.push({ object: group, factor: .42 });
  }

  imagePlane(name, w, h, opacity = 1) {
    const map = this.loader.load(`PNG/Default/${name}`); map.colorSpace = THREE.SRGBColorSpace; this.resources.push(map);
    return mesh(new THREE.PlaneGeometry(w, h), basic(0xffffff, { map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  }

  makeWreckage() {
    const items = [
      ['station_C.png', 1660, 440, 200, 200, .36, .18],
      ['satellite_C.png', 660, 385, 92, 92, .44, .25],
      ['ship_E.png', 240, 482, 80, 80, .48, .15],
      ['station_B.png', 3300, 530, 175, 175, .38, .2],
      ['satellite_B.png', 2700, 320, 100, 100, .5, .33],
      ['ship_H.png', 4220, 510, 95, 95, .5, .22]
    ];
    items.forEach(([name, x, y, w, h, opacity, factor], i) => {
      const sprite = this.imagePlane(name, w, h, opacity); sprite.position.set(x, y, -450 - i * 30); sprite.rotation.z = (i % 2 ? -.12 : .2);
      this.world.add(sprite); this.layers.push({ object: sprite, factor, baseX: x }); this.floaters.push({ object: sprite, y, seed: i });
    });
  }

  makePlatform(p, index) {
    const group = new THREE.Group(); group.position.set(p.x, H - p.y, 0);
    const rand = rng(index * 99 + 4), depth = p.kind === 'moving' ? 36 : index === 0 ? 150 : 82 + rand() * 38;
    const outline = new THREE.Shape(); outline.moveTo(0, -8); outline.lineTo(p.w, -8); outline.lineTo(p.w - 7, -36);
    for (let x = p.w; x >= 0; x -= 32) outline.lineTo(x, -depth + rand() * 40);
    outline.lineTo(0, -8); outline.closePath();
    const island = mesh(new THREE.ExtrudeGeometry(outline, { depth: 28, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 2, bevelThickness: 2 }), [new THREE.MeshStandardMaterial({ color: this.palette.ground, roughness: 1 }), new THREE.MeshStandardMaterial({ color: new THREE.Color(this.palette.ground).multiplyScalar(.55), roughness: 1 })], 0, 0, -18);
    group.add(island);
    // The upper surface starts EXACTLY at p.y. No decorative lip moves the collider.
    group.add(mesh(new THREE.BoxGeometry(p.w, 8, 34), new THREE.MeshStandardMaterial({ color: this.palette.edge, roughness: .8 }), p.w / 2, -4, 6));
    group.add(mesh(new THREE.PlaneGeometry(p.w - 5, 3), basic(this.palette.edge), p.w / 2, -9, 26));
    group.add(mesh(new THREE.PlaneGeometry(p.w - 14, 11), basic(this.palette.edge, { transparent: true, opacity: .15, depthWrite: false }), p.w / 2, -16, 27));
    if (p.kind === 'ice') {
      group.add(mesh(new THREE.PlaneGeometry(p.w - 12, 21), basic(0xa1dfee, { transparent: true, opacity: .52 }), p.w / 2, -23, 28));
      for (let i = 20; i < p.w - 20; i += 56) {
        const sheen = mesh(new THREE.PlaneGeometry(23, 1.6), basic(0xe5fbff, { transparent: true, opacity: .8 }), i, -20, 29); sheen.rotation.z = .48; group.add(sheen);
      }
    }
    if (p.kind === 'moving') {
      const amplitude = p.motion?.amplitude || 0, center = (p.baseX ?? p.x) + p.w / 2, railY = H - (p.baseY ?? p.y) - 23;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(center - amplitude, railY, -35), new THREE.Vector3(center + amplitude, railY, -35)]), new THREE.LineDashedMaterial({ color: this.palette.edge, transparent: true, opacity: .5, dashSize: 9, gapSize: 8 }));
      line.computeLineDistances(); this.world.add(line);
      for (const x of [center - amplitude, center + amplitude]) this.world.add(mesh(new THREE.RingGeometry(4, 6, 24), basic(this.palette.edge, { transparent: true, opacity: .6 }), x, railY, -34));
      group.userData.motionArrows = [];
      for (const direction of [-1, 1]) {
        const arrowShape = new THREE.Shape(); arrowShape.moveTo(-8, -5); arrowShape.lineTo(2, -5); arrowShape.lineTo(2, -10); arrowShape.lineTo(13, 0); arrowShape.lineTo(2, 10); arrowShape.lineTo(2, 5); arrowShape.lineTo(-8, 5); arrowShape.closePath();
        const arrow = mesh(new THREE.ShapeGeometry(arrowShape), basic(0xc6f1d3, { transparent: true, opacity: .7 }), p.w / 2 + direction * 22, -24, 30); arrow.scale.x = direction; group.add(arrow); group.userData.motionArrows.push({ arrow, direction });
      }
    }
    for (let i = 0; i < p.w / 30; i++) {
      const chip = mesh(new THREE.PlaneGeometry(12 + rand() * 35, 2), basic(i % 3 ? 0x42565a : 0x80958c, { transparent: true, opacity: .5 }), 15 + i * 29, -30 - rand() * (depth - 40), 15); chip.rotation.z = (rand() - .5) * .3; group.add(chip);
    }
    // Warm hazard beacons help players judge the two edges of every jump.
    for (const x of [14, p.w - 14]) {
      group.add(mesh(new THREE.BoxGeometry(4, 22, 4), basic(0x6b756a), x, 11, 13));
      group.add(mesh(new THREE.BoxGeometry(7, 6, 5), basic(0xf3c078), x, 23, 14));
      group.add(mesh(new THREE.PlaneGeometry(40, 40), basic(0xffc56d, { map: this.glow, transparent: true, opacity: .36, blending: THREE.AdditiveBlending, depthWrite: false }), x, 24, 30));
    }
    if (index > 0) {
      const sign = mesh(new THREE.PlaneGeometry(160, 30), basic(0xffffff, { map: labelTexture(String(index + 1).padStart(2, '0'), '#8aa89d', 26), transparent: true, depthWrite: false }), p.w / 2, -36, 29); group.add(sign); this.resources.push(sign.material.map);
    }
    if (index === 0 || p.checkpoint) {
      const beacon = new THREE.Group(); beacon.position.set(55, 0, 15);
      beacon.add(mesh(new THREE.BoxGeometry(3, 60, 4), basic(0x9cb1a4), 0, 30));
      const flag = mesh(new THREE.PlaneGeometry(34, 20), basic(0x739b93), 18, 50, 1); beacon.add(flag);
      const light = mesh(new THREE.PlaneGeometry(48, 48), basic(0x8debd2, { map: this.glow, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 62, 2); beacon.add(light);
      group.add(beacon); this.beacons.push({ flag, light, index });
    }
    group.userData.homeX = p.x; group.userData.homeY = H - p.y;
    this.world.add(group); return group;
  }

  makeStar(s, i) {
    const group = new THREE.Group(); group.position.set(s.x, H - s.y, 52);
    const shine = mesh(new THREE.PlaneGeometry(72, 72), basic(this.palette.accent, { map: this.glow, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false })); group.add(shine);
    const kind = this.level.shape, star = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: this.palette.accent, roughness: .7, emissive: new THREE.Color(this.palette.accent).multiplyScalar(.15), emissiveIntensity: .5 });
    const shape = new THREE.Shape();
    if (kind === 'diamond') { shape.moveTo(0, 17); shape.lineTo(11, 0); shape.lineTo(0, -16); shape.lineTo(-11, 0); }
    else if (kind === 'drop') { shape.moveTo(0, 19); shape.bezierCurveTo(4, 9, 13, 0, 12, -7); shape.bezierCurveTo(11, -19, -11, -19, -12, -7); shape.bezierCurveTo(-13, 0, -4, 9, 0, 19); }
    else if (kind === 'crescent') { shape.moveTo(8, 15); shape.bezierCurveTo(-21, 15, -21, -15, 8, -15); shape.bezierCurveTo(-7, -9, -7, 9, 8, 15); }
    else if (kind === 'flower6') {
      for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2, r = 10.5 + 3.7 * Math.cos(a * 6); if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    } else if (kind === 'snowflake') {
      for (let k = 0; k < 12; k++) { const a = Math.PI / 2 + k * Math.PI / 6, r = k % 2 ? 3.8 : 17; if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        for (const side of [-1, 1]) { const branch = mesh(new THREE.BoxGeometry(2, 7, 3), material, Math.sin(a) * 10 + Math.cos(a) * side * 2, Math.cos(a) * 10 - Math.sin(a) * side * 2, 2); branch.rotation.z = -a + side * .65; star.add(branch); }
      }
    } else {
      const points = kind === 'sun8' ? 8 : 5;
      for (let k = 0; k < points * 2; k++) { const a = Math.PI / 2 + k * Math.PI / points, r = k % 2 ? (points === 8 ? 8 : 6) : 15; if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      if (kind === 'hollowstar') {
        const hole = new THREE.Path();
        for (let k = 9; k >= 0; k--) { const a = Math.PI / 2 + k * Math.PI / 5, r = (k % 2 ? 6 : 15) * .49; if (k === 9) hole.moveTo(Math.cos(a) * r, Math.sin(a) * r); else hole.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        hole.closePath(); shape.holes.push(hole);
      }
    }
    shape.closePath();
    const outline = mesh(new THREE.ShapeGeometry(shape), basic(new THREE.Color(this.palette.ground).multiplyScalar(.55)), 0, 0, -3); outline.scale.setScalar(1.12); star.add(outline);
    star.add(mesh(new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: true, bevelSize: .6, bevelThickness: .6, bevelSegments: 1, steps: 1 }), material));
    if (kind === 'flower6' || kind === 'sun8') star.add(mesh(new THREE.CircleGeometry(kind === 'sun8' ? 5 : 3, 20), basic(0xfff0c8), 0, 0, 4));
    if (kind === 'diamond') { const line = mesh(new THREE.PlaneGeometry(1.3, 23), basic(0xffffff, { transparent: true, opacity: .6 }), -2, 0, 5); line.rotation.z = -.5; star.add(line); }
    group.add(star); this.world.add(group); return { group, star, shine, y: H - s.y, phase: i * 1.91 };
  }

  makeEnemy(e) {
    const group = new THREE.Group(); const body = this.imagePlane('enemy_C.png', 52, 52); body.position.set(0, 23, 3); group.add(body);
    const shadow = mesh(new THREE.CircleGeometry(1, 24), basic(0x091f29, { transparent: true, opacity: .4, depthWrite: false }), 0, 1, 2); shadow.scale.set(24, 5, 1); group.add(shadow);
    const eye = mesh(new THREE.PlaneGeometry(35, 35), basic(0xff6855, { map: this.glow, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 30, 6); group.add(eye);
    const healthBack = mesh(new THREE.PlaneGeometry(32, 3), basic(0x25353c), 0, 57, 4); group.add(healthBack);
    const health = mesh(new THREE.PlaneGeometry(32, 3), basic(0xe28d6c), 0, 57, 5); group.add(health);
    this.world.add(group); return { group, body, eye, health };
  }

  makeGate(gate) {
    const group = new THREE.Group(); group.position.set(gate.x, H - gate.y + 78, 16); this.gateGroup = group;
    this.gateOuter = mesh(new THREE.TorusGeometry(66, 5, 8, 64), new THREE.MeshStandardMaterial({ color: 0x9abdb0, roughness: .55 })); group.add(this.gateOuter);
    this.gateInner = mesh(new THREE.TorusGeometry(55, 1.5, 5, 72), basic(0x6de1cd, { transparent: true, opacity: .65 })); group.add(this.gateInner);
    this.gateGlow = mesh(new THREE.PlaneGeometry(190, 190), basic(0x6de1cd, { map: this.glow, transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, -2); group.add(this.gateGlow);
    this.gateMarks = new THREE.Group();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const mark = mesh(new THREE.BoxGeometry(4, 11, 5), basic(0xc6d9b5), Math.sin(a) * 66, Math.cos(a) * 66, 4); mark.rotation.z = -a; this.gateMarks.add(mark); }
    group.add(this.gateMarks);
    group.add(mesh(new THREE.BoxGeometry(156, 12, 30), new THREE.MeshStandardMaterial({ color: 0x728b82, roughness: .8 }), 0, -72));
    const station = this.imagePlane('station_B.png', 70, 70, .9); station.position.set(0, -8, -6); group.add(station);
    const label = mesh(new THREE.PlaneGeometry(225, 42), basic(0xffffff, { map: labelTexture(`${this.level.name} 星 门  /  9 ${this.level.symbol || '✦'}`, this.palette.edge, 26), transparent: true, depthWrite: false }), 0, 103, 0); group.add(label); this.resources.push(label.material.map);
    this.world.add(group);
  }

  makeHazard(id) {
    if (this.hazardVisuals.has(id)) return this.hazardVisuals.get(id);
    if (this.hazardVisuals.size >= 20) return null;
    const group = new THREE.Group(); group.name = `danger-rain-${id}`; group.visible = false;
    const ring = mesh(new THREE.RingGeometry(.83, 1, 40), basic(0xffbb83, { transparent: true, opacity: .7, depthWrite: false }), 0, 2, 88); group.add(ring);
    const beam = mesh(new THREE.PlaneGeometry(3, 740), basic(0xffbc85, { transparent: true, opacity: .12, depthWrite: false }), 0, 370, 20); group.add(beam);
    const marker = new THREE.Group(); marker.position.set(0, 35, 89); group.add(marker);
    const triangle = new THREE.Shape(); triangle.moveTo(0, 12); triangle.lineTo(12, -9); triangle.lineTo(-12, -9); triangle.closePath();
    marker.add(mesh(new THREE.ShapeGeometry(triangle), basic(0xffb573, { transparent: true, opacity: .9 })));
    marker.add(mesh(new THREE.PlaneGeometry(2.5, 7), basic(0x4b2e29), 0, 1, .1));
    marker.add(mesh(new THREE.CircleGeometry(1.35, 12), basic(0x4b2e29), 0, -5, .1));
    const drop = new THREE.Group(); drop.position.z = 86; group.add(drop);
    const shape = new THREE.Shape(); shape.moveTo(0, 1.8); shape.bezierCurveTo(.35, .9, 1.1, .1, 1, -.5); shape.bezierCurveTo(.9, -1.35, -.9, -1.35, -1, -.5); shape.bezierCurveTo(-1.1, .1, -.35, .9, 0, 1.8); shape.closePath();
    const shapeGeometry = new THREE.ShapeGeometry(shape, 24);
    drop.add(mesh(shapeGeometry, basic(0xffefcc)));
    const core = mesh(shapeGeometry, basic(0xf29a59), 0, -.03, .2); core.scale.set(.80, .85, 1); drop.add(core);
    drop.add(mesh(new THREE.CircleGeometry(.17, 16), basic(0xfff9e5), -.25, .10, .3));
    const tail = mesh(new THREE.PlaneGeometry(4, 64), basic(0xffd6a7, { transparent: true, opacity: .45, depthWrite: false }), 0, 45, 84); group.add(tail);
    const splash = new THREE.Group(); splash.position.set(0, 3, 90); group.add(splash);
    const splashRing = mesh(new THREE.RingGeometry(.83, 1, 32), basic(0xffd5a1, { transparent: true, opacity: .7, depthWrite: false })); splash.add(splashRing);
    const splashPoints = [];
    for (let i = 0; i < 7; i++) { const a = .22 + i * (Math.PI - .44) / 6; splashPoints.push(new THREE.Vector3(Math.cos(a) * .5, Math.sin(a) * .5, 0), new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); }
    splash.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(splashPoints), new THREE.LineBasicMaterial({ color: 0xffe6c6, transparent: true, opacity: .85 })));
    this.hazardLayer.add(group);
    const visual = { group, ring, beam, marker, drop, tail, splash }; this.hazardVisuals.set(id, visual); return visual;
  }

  updateHazards(game, time) {
    this.hazardVisuals.forEach(visual => { visual.group.visible = false; });
    const visible = (game.hazards || []).filter(hazard => hazard.active !== false && Math.abs(hazard.x - (this.cameraX + W / 2)) < W / 2 + 110).slice(0, 20);
    for (const hazard of visible) {
      const visual = this.makeHazard(hazard.id); if (!visual) continue;
      const radius = hazard.r || 17, progress = clamp(hazard.progress || 0, 0, 1);
      visual.group.visible = true; visual.group.position.set(hazard.x, H - hazard.targetY, 0);
      visual.ring.visible = hazard.phase !== 'splash'; visual.beam.visible = hazard.phase === 'warning'; visual.marker.visible = hazard.phase === 'warning';
      visual.ring.scale.set((radius + 17) * (1 + Math.sin(time * 13) * .06), (radius + 17) * .23, 1);
      visual.ring.material.opacity = hazard.phase === 'warning' ? .42 + progress * .45 : .45;
      visual.marker.scale.setScalar(.9 + Math.sin(time * 11) * .09);
      visual.beam.material.opacity = .06 + progress * .1;
      visual.drop.visible = hazard.phase === 'fall'; visual.tail.visible = hazard.phase === 'fall';
      visual.drop.position.y = hazard.targetY - hazard.y; visual.drop.scale.set(radius, radius, 1);
      visual.tail.position.y = visual.drop.position.y + radius * 2 + 24;
      visual.splash.visible = hazard.phase === 'splash';
      visual.splash.scale.set((radius + 16) * (.7 + progress * 1.1), (radius + 8) * (.4 + progress * .7), 1);
      visual.splash.children.forEach(object => { object.material.opacity = (1 - progress) * .8; });
    }
  }

  makeParticleSystem() {
    const geometry = new THREE.BufferGeometry(); this.particlePositions = new Float32Array(256 * 3); this.particleColors = new Float32Array(256 * 3);
    geometry.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3)); geometry.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3)); geometry.setDrawRange(0, 0);
    this.particleMesh = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 9, map: this.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false }));
    this.particleMesh.frustumCulled = false; this.scene.add(this.particleMesh);
  }

  burst(x, y, type, count = 16) {
    const rand = rng(Math.round(x * 17 + y * 31 + this.lastGameTime * 147));
    const palette = type === 'hit' ? 0xf68766 : type === 'collect' ? 0xffd28b : 0xa3dfd4;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, speed = (30 + rand() * 120) * (type === 'dash' ? .5 : 1);
      this.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 30, age: 0, life: .3 + rand() * .55, color: new THREE.Color(palette) });
    }
    if (this.particles.length > 256) this.particles.splice(0, this.particles.length - 256);
  }

  resize() {
    const canvas = this.renderer.domElement, width = canvas.clientWidth || W, height = canvas.clientHeight || H;
    this.renderer.setSize(width, height, false);
    const fit = Math.min(width / W, height / H);
    this.viewport = { x: (width - W * fit) / 2, y: (height - H * fit) / 2, w: W * fit, h: H * fit };
  }

  render(game, { dt = 1 / 60, time = 0, mode = 'play', rift = 0 } = {}) {
    if ((game.levelIndex || 0) !== this.levelIndex) this.setLevel(game);
    dt = clamp(dt, 0, .05); const p = game.player;
    // A reset is a deliberate camera return, not a long backward flight.
    if (game.time < this.lastGameTime || Math.abs(p.x - this.lastPlayerX) > 500) {
      this.cameraX = clamp(p.x - W * .36, 0, this.width - W); this.particles.length = 0; this.shake = 0;
      this.cameraY = clamp((this.hero.height || 132) + 110 - p.y - p.h, 0, 240);
    }
    this.lastPlayerX = p.x;
    const target = mode === 'menu' ? 0 : clamp(p.x - W * .36 + clamp(p.vx || 0, -360, 360) * .18, 0, this.width - W);
    this.cameraX = damp(this.cameraX, target, mode === 'demo' ? 4 : 6, dt);
    // High stairways need headroom for the full-height original PNG and double jumps.
    const highTarget = mode === 'menu' ? 0 : clamp((this.hero.height || 132) + 110 - p.y - p.h, 0, 240);
    this.cameraY = damp(this.cameraY, highTarget, 9, dt);
    if (game.time !== this.lastGameTime) {
      this.lastGameTime = game.time;
      for (const event of game.events || []) {
        const x = event.x ?? p.x + p.w / 2, y = H - (event.y ?? p.y + p.h);
        if (['jump', 'land', 'dash', 'collect', 'hit', 'checkpoint', 'win'].includes(event.type)) this.burst(x, y, event.type, event.type === 'win' ? 55 : event.type === 'collect' ? 22 : 12);
        if (event.type === 'hit') this.shake = 8;
        if (event.type === 'land') this.shake = Math.max(this.shake, 2.0);
        if (event.type === 'win') this.shake = 4;
      }
    }
    if (p.on && Math.abs(p.vx) > 100 && time - this.lastDust > .095) { this.burst(p.x + p.w / 2, H - p.y - p.h + 3, 'land', 2); this.lastDust = time; }
    if (p.dashTime > 0 && time - this.lastDash > .035) { this.burst(p.x + p.w / 2 - p.face * 20, H - p.y - p.h / 2, 'dash', 3); this.lastDash = time; }
    this.shake = Math.max(0, this.shake - 22 * dt);
    this.camera.position.set(this.cameraX + W / 2 + Math.sin(time * 94) * this.shake, H / 2 + this.cameraY + Math.cos(time * 73) * this.shake * .5, 1000);
    this.sky.position.set(this.cameraX + W / 2, H / 2 + this.cameraY, -1900); this.sky.material.uniforms.time.value = time;
    this.layers.forEach(layer => { layer.object.position.x = (layer.baseX || 0) + this.cameraX * (1 - layer.factor); });
    this.starLayers.forEach((layer, i) => { layer.material.opacity = .64 + Math.sin(time * .37 + i) * .11; });
    if (this.planet) this.planet.rotation.y = time * .009;
    this.floaters.forEach(f => { f.object.position.y = f.y + Math.sin(time * .29 + f.seed) * 7; f.object.rotation.z = Math.sin(time * .12 + f.seed) * .1; });
    this.clouds.forEach(c => { c.group.position.y = c.y + Math.sin(time * .08 + c.phase) * 8; });
    this.fogBanks.forEach(f => { f.bank.position.y = f.y + Math.sin(time * .17 + f.phase) * 17; f.bank.material.opacity = .29 + Math.sin(time * .1 + f.phase) * .06; });
    this.birds.forEach(b => {
      b.bird.position.set(b.x + Math.sin(time * .09 + b.phase) * 60, b.y + Math.sin(time * .35 + b.phase) * 13, 0);
      b.bird.children.forEach((wing, i) => { wing.rotation.z = (i ? 1 : -1) * (.25 + Math.sin(time * 4 + b.phase) * .2); });
    });
    this.animatedRings.forEach(({ ring, index }) => { ring.rotation.y = time * (.06 + index * .018) + index * .23; ring.rotation.z = time * .035 + index * .45; });
    this.decor?.update(time);
    if (this.npc && game.npc) {
      this.npc.group.position.set(game.npc.x, H - game.npc.y, 44);
      const near = Math.hypot(p.x + p.w / 2 - game.npc.x, p.y + p.h - game.npc.y) <= 120;
      this.npc.update(time, near);
      this.npcHint.position.set(game.npc.x, H - game.npc.y + 164, 95);
      this.npcHint.visible = near && this.npc.loaded && mode !== 'rift' && mode !== 'menu';
    }
    if (this.clue && game.clue) {
      const near = Math.hypot(p.x + p.w / 2 - game.clue.x, p.y + p.h / 2 - game.clue.y) < 110;
      this.clue.update(time, game.clue.got, near); this.clueHint.visible = near && !game.clue.got && mode !== 'rift';
    }
    if (this.weather) {
      const rain = this.theme === 'rain';
      this.weatherSeeds.forEach((seed, i) => {
        const y = this.cameraY + ((seed.y - time * seed.speed) % 900 + 900) % 900 - 90;
        const x = this.cameraX + (rain ? ((seed.x + time * seed.speed * .23) % 1500) : seed.x + Math.sin(time * .9 + seed.phase) * 28);
        if (rain) this.weatherPositions.set([x, y, 100, x - 6, y + 24, 100], i * 6); else this.weatherPositions.set([x, y, 100], i * 3);
      });
      this.weather.geometry.attributes.position.needsUpdate = true;
    }
    this.updateHazards(game, time);
    const rupture = mode === 'rift' ? clamp(rift, 0, 1) : 0;
    this.riftGroup.visible = rupture > 0;
    if (rupture > 0) {
      this.riftGroup.position.set(p.x + p.w / 2, 105, 0); this.riftGroup.rotation.z = -time * 1.2;
      this.riftGroup.scale.set(.4 + rupture * 2.2, .18 + rupture * .6, 1);
    }
    this.platforms.forEach((platform, i) => {
      const q = game.platforms[i]; if (!q) { platform.visible = false; return; }
      const sign = i % 2 ? -1 : 1; platform.position.x = q.x + sign * rupture * 55;
      platform.position.y = H - q.y - rupture * (25 + i * 7); platform.rotation.z = sign * rupture * .09;
      for (const { arrow, direction } of platform.userData.motionArrows || []) arrow.material.opacity = Math.sign(q.dx || 0) === direction ? .95 : .28;
    });
    this.hero.root.position.set(p.x + p.w / 2, H - p.y - p.h, 50);
    this.hero.update(p, time, dt);
    this.shadow.position.set(p.x + p.w / 2, H - p.y - p.h + 2, 35); this.shadow.visible = !!p.on;
    this.slash.position.set(p.x + p.w / 2 + p.face * 15, H - p.y - p.h + 61, 80);
    this.slash.scale.x = p.face || 1; this.slash.material.opacity = p.slash > 0 ? .85 : 0;
    this.slash.rotation.z = p.slash > 0 ? (p.face || 1) * Math.sin(time * 40) * .3 : 0;
    this.dashLines.visible = p.dashTime > 0;
    this.dashLines.children.forEach((line, i) => {
      line.position.set(p.x + p.w / 2 - p.face * (42 + i * 8), H - p.y - 10 - i * 12, 42);
      line.scale.set(38 + (i % 3) * 15, i % 2 ? 2 : 1, 1); line.material.opacity = .22 + (i % 2) * .18;
    });
    this.stars.forEach((star, i) => {
      const collectible = game.stars[i];
      star.group.visible = !!collectible && !collectible.got;
      if (collectible) star.group.position.set(collectible.x, H - collectible.y + Math.sin(time * 2.3 + star.phase) * 5, 52);
      star.star.rotation.y = Math.sin(time * .85 + star.phase) * .35; star.star.rotation.z = Math.sin(time * 1.1 + star.phase) * .09;
      star.shine.scale.setScalar(.9 + Math.sin(time * 2 + star.phase) * .13);
    });
    this.enemies.forEach((enemy, i) => {
      const e = game.enemies[i]; enemy.group.visible = !e.dead;
      enemy.group.position.set(e.x + (e.w || 52) / 2, H - e.y - (e.h || 44), 34);
      enemy.body.position.y = 25 + Math.sin(time * 5 + i) * 2; enemy.body.rotation.z = Math.sin(time * 3 + i) * .045;
      enemy.health.scale.x = clamp((e.hp || 0) / 2, 0, 1); enemy.health.position.x = -(1 - enemy.health.scale.x) * 16;
      enemy.eye.material.opacity = .2 + Math.sin(time * 4 + i) * .1;
    });
    const checkpointIndex = game.checkpoint?.index || 0;
    this.beacons.forEach(beacon => {
      const active = checkpointIndex >= beacon.index; beacon.flag.material.color.set(active ? 0x93e9c6 : 0x667f7b); beacon.light.material.opacity = active ? .45 : .06;
      beacon.flag.rotation.y = Math.sin(time * 2 + beacon.index) * .15;
    });
    const gateOpen = p.stars >= 9 && (!game.npc || game.npc.talked);
    this.gateGlow.material.opacity = gateOpen ? .5 + Math.sin(time * 2) * .12 : .12;
    this.gateInner.material.color.set(gateOpen ? 0xb0ffe3 : 0x4d827a);
    this.gateInner.rotation.z = time * (gateOpen ? .5 : .12); this.gateMarks.rotation.z = -time * .09;
    this.gateOuter.scale.setScalar(1 + (gateOpen ? Math.sin(time * 1.8) * .014 : 0));
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i]; particle.age += dt;
      if (particle.age >= particle.life) { this.particles.splice(i, 1); continue; }
      particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vy -= 130 * dt;
    }
    this.particles.forEach((particle, i) => {
      const opacity = 1 - particle.age / particle.life;
      this.particlePositions.set([particle.x, particle.y, 85], i * 3);
      this.particleColors.set([particle.color.r * opacity, particle.color.g * opacity, particle.color.b * opacity], i * 3);
    });
    this.particleMesh.geometry.setDrawRange(0, this.particles.length);
    this.particleMesh.geometry.attributes.position.needsUpdate = true; this.particleMesh.geometry.attributes.color.needsUpdate = true;
    this.renderer.setScissorTest(false); this.renderer.clear();
    const v = this.viewport; this.renderer.setViewport(v.x, v.y, v.w, v.h); this.renderer.setScissor(v.x, v.y, v.w, v.h); this.renderer.setScissorTest(true);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.npc?.dispose();
    this.hero.dispose?.();
    this.scene.traverse(object => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach(material => material.dispose()); else object.material?.dispose();
    });
    this.resources.forEach(resource => resource.dispose()); this.renderer.dispose();
  }
}
