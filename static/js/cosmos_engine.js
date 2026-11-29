// static/js/cosmos_engine.js
// Three.js WebGL dual-galaxy morphing engine with 2D Canvas fallback.

import {
  PARTICLE_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  NEBULA_VERTEX_SHADER,
  NEBULA_FRAGMENT_SHADER,
  STARFIELD_VERTEX_SHADER,
  STARFIELD_FRAGMENT_SHADER,
} from "/static/js/shaders.js";

function createSeededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleGaussian(rng) {
  const u1 = Math.max(1e-6, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function hasWebGLSupport() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

export class CosmosEngine {
  constructor(state, callbacks) {
    this.state = state;
    this.callbacks = callbacks;
  }

  async start() {
    if (!hasWebGLSupport()) {
      this._runFallback2D();
      return;
    }

    let THREE;
    try {
      THREE = await import(
        "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"
      );
    } catch {
      this._runFallback2D();
      return;
    }

    try {
      this._initThreeScene(THREE);
    } catch {
      this._runFallback2D();
    }
  }

  _runFallback2D() {
    const fallbackWrap = document.getElementById("fallback-backdrop");
    const fallbackImg1 = document.getElementById("fallback-img-1");
    const fallbackImg2 = document.getElementById("fallback-img-2");
    const fallbackCanvas = document.getElementById("fallback-canvas");

    this.state.webglActive = false;
    this.callbacks.onRendererMode("fallback", this.state.particleCount);
    fallbackWrap.classList.remove("hidden");

    const ctx = fallbackCanvas.getContext("2d");
    const stars = Array.from({ length: 180 }, (_, idx) => ({
      angle: (idx * 137.5 * Math.PI) / 180,
      radius: 0.08 + ((idx * 19) % 100) / 110,
      size: 0.8 + (idx % 4) * 0.55,
      color:
        idx % 3 === 0
          ? "rgba(56,189,248,0.85)"
          : idx % 3 === 1
          ? "rgba(139,92,246,0.85)"
          : "rgba(34,211,238,0.85)",
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fallbackCanvas.width = window.innerWidth * dpr;
      fallbackCanvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let time = 0;
    const render2D = () => {
      const diff = this.state.targetMorph - this.state.effectiveMorph;
      if (this.state.reducedMotion) {
        this.state.effectiveMorph = this.state.targetMorph;
      } else {
        this.state.effectiveMorph += diff * 0.08;
        time += 0.008;
      }
      const m = this.state.effectiveMorph;
      fallbackImg1.style.opacity = String((1 - m) * 0.78);
      fallbackImg2.style.opacity = String(m * 0.82);

      const w = window.innerWidth;
      const h = window.innerHeight;
      const motion = this.state.reducedMotion ? 0 : 1;
      const cx = w * 0.5 + this.state.pointer.x * 16 * motion;
      const cy = h * 0.5 - this.state.pointer.y * 12 * motion;
      const maxR = Math.min(w, h) * 0.44;

      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const spiralA = s.angle + s.radius * 3.8 + time * (1 - m * 0.5);
        const sx = cx + Math.cos(spiralA) * s.radius * maxR;
        const sy = cy + Math.sin(spiralA) * s.radius * maxR * 0.58;
        const rx = cx + Math.cos(s.angle + time * 0.4) * s.radius * maxR * 0.9;
        const ry = cy + Math.sin(s.angle + time * 0.4) * s.radius * maxR * 0.75;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx + (rx - sx) * m, sy + (ry - sy) * m, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      this.callbacks.onMorphUpdate(Math.round(m * 100));
      requestAnimationFrame(render2D);
    };

    this.callbacks.onReady();
    requestAnimationFrame(render2D);
  }

  _initThreeScene(THREE) {
    const container = document.getElementById("nova-viewport");
    const cores = navigator.hardwareConcurrency || 4;
    const count = window.innerWidth < 768 || cores <= 4 ? 28000 : 52000;
    this.state.particleCount = count;
    this.state.webglActive = true;
    this.callbacks.onRendererMode("active", count);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#03040a");

    const camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      180
    );
    camera.position.set(0.6, 4.1, 11.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, cores <= 4 ? 1.5 : 2)
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.prepend(renderer.domElement);

    // Background Starfield
    const sfRng = createSeededRng(717171);
    const sfGeo = new THREE.BufferGeometry();
    const sfCount = 2400;
    const sfPos = new Float32Array(sfCount * 3);
    const sfCol = new Float32Array(sfCount * 3);
    const sfSize = new Float32Array(sfCount);
    const sfPhase = new Float32Array(sfCount);
    const sfPalette = ["#e0f2fe", "#bfdbfe", "#ddd6fe", "#ffffff", "#a5f3fc"].map(
      (c) => new THREE.Color(c)
    );

    for (let i = 0; i < sfCount; i++) {
      const i3 = i * 3;
      const r = 24 + sfRng() * 55;
      const th = sfRng() * Math.PI * 2;
      const ph = Math.acos(2 * sfRng() - 1);
      sfPos[i3] = r * Math.sin(ph) * Math.cos(th);
      sfPos[i3 + 1] = r * Math.cos(ph);
      sfPos[i3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const col = sfPalette[i % sfPalette.length];
      sfCol[i3] = col.r;
      sfCol[i3 + 1] = col.g;
      sfCol[i3 + 2] = col.b;
      sfSize[i] = 0.6 + sfRng() * 1.9;
      sfPhase[i] = sfRng() * Math.PI * 2;
    }
    sfGeo.setAttribute("position", new THREE.BufferAttribute(sfPos, 3));
    sfGeo.setAttribute("aColor", new THREE.BufferAttribute(sfCol, 3));
    sfGeo.setAttribute("aSize", new THREE.BufferAttribute(sfSize, 1));
    sfGeo.setAttribute("aPhase", new THREE.BufferAttribute(sfPhase, 1));
    const sfMat = new THREE.ShaderMaterial({
      vertexShader: STARFIELD_VERTEX_SHADER,
      fragmentShader: STARFIELD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uReducedMotion: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const starfieldPoints = new THREE.Points(sfGeo, sfMat);
    scene.add(starfieldPoints);

    // Dual-Target Galaxy Particle Buffers
    const rng = createSeededRng(20261130);
    const posA = new Float32Array(count * 3);
    const posB = new Float32Array(count * 3);
    const colA = new Float32Array(count * 3);
    const colB = new Float32Array(count * 3);
    const sizeA = new Float32Array(count);
    const sizeB = new Float32Array(count);
    const randoms = new Float32Array(count * 3);

    const g1Core = new THREE.Color("#f0f9ff");
    const g1Cyan = new THREE.Color("#22d3ee");
    const g1Blue = new THREE.Color("#3b82f6");
    const g1Violet = new THREE.Color("#8b5cf6");
    const g1Deep = new THREE.Color("#4c1d95");

    const g2Core = new THREE.Color("#fff7ed");
    const g2Cyan = new THREE.Color("#38bdf8");
    const g2Electric = new THREE.Color("#2563eb");
    const g2Violet = new THREE.Color("#a855f7");
    const g2Magenta = new THREE.Color("#c026d3");
    const temp = new THREE.Color();

    const planets = [
      { x: -5.2, y: -2.3, z: 2.2, r: 1.05, color: new THREE.Color("#38bdf8") },
      { x: 5.4, y: 2.5, z: -1.8, r: 0.62, color: new THREE.Color("#60a5fa") },
      { x: -3.2, y: -1.8, z: 1.5, r: 0.24, color: new THREE.Color("#a855f7") },
    ];

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const pType = rng();
      let x1 = 0,
        y1 = 0,
        z1 = 0;

      if (pType < 0.14) {
        const rC = Math.pow(rng(), 1.8) * 1.35;
        const th = rng() * Math.PI * 2;
        const ph = Math.acos(2 * rng() - 1);
        x1 = rC * Math.sin(ph) * Math.cos(th);
        y1 = rC * Math.cos(ph) * 0.42;
        z1 = rC * Math.sin(ph) * Math.sin(th);
        temp.copy(g1Core).lerp(g1Cyan, rC / 1.35);
        sizeA[i] = 1.4 + rng() * 1.8;
      } else if (pType < 0.88) {
        const rNorm = Math.pow(rng(), 0.78);
        const radius = 0.45 + rNorm * 8.4;
        const armOffset = ((i % 4) / 4) * Math.PI * 2;
        const scatter =
          sampleGaussian(rng) * (0.28 + rNorm * 0.68) * (1.0 - rNorm * 0.18);
        const angle = armOffset + radius * 0.92 + scatter;
        const vSpread = sampleGaussian(rng) * (0.14 + (1.0 - rNorm) * 0.25);
        x1 = Math.cos(angle) * radius;
        y1 = vSpread + Math.sin(angle * 2.0) * rNorm * 0.18;
        z1 = Math.sin(angle) * radius;
        const tilt = 0.34;
        const yt = y1 * Math.cos(tilt) - z1 * Math.sin(tilt);
        const zt = y1 * Math.sin(tilt) + z1 * Math.cos(tilt);
        y1 = yt;
        z1 = zt;
        if (rNorm < 0.35) temp.copy(g1Cyan).lerp(g1Blue, rNorm / 0.35);
        else if (rNorm < 0.75)
          temp.copy(g1Blue).lerp(g1Violet, (rNorm - 0.35) / 0.4);
        else temp.copy(g1Violet).lerp(g1Deep, (rNorm - 0.75) / 0.25);

        if (rng() > 0.92) {
          temp.lerp(g1Core, 0.55);
          sizeA[i] = 2.0 + rng() * 1.9;
        } else {
          sizeA[i] = 0.65 + rng() * 1.35;
        }
      } else {
        const rH = 2.5 + rng() * 8.5;
        const th = rng() * Math.PI * 2;
        x1 = Math.cos(th) * rH + sampleGaussian(rng) * 0.8;
        y1 = sampleGaussian(rng) * 1.35;
        z1 = Math.sin(th) * rH + sampleGaussian(rng) * 0.8;
        temp.copy(rng() > 0.5 ? g1Blue : g1Violet).multiplyScalar(0.75);
        sizeA[i] = 0.6 + rng() * 1.1;
      }

      posA[i3] = x1;
      posA[i3 + 1] = y1;
      posA[i3 + 2] = z1;
      colA[i3] = temp.r;
      colA[i3 + 1] = temp.g;
      colA[i3 + 2] = temp.b;

      // Galaxy II: Vela Singularity (Bipolar Jet + Orbital Exoplanet Ring)
      const qType = rng();
      let x2 = 0,
        y2 = 0,
        z2 = 0;

      if (qType < 0.14) {
        const rC = Math.pow(rng(), 2.2) * 1.1;
        const th = rng() * Math.PI * 2;
        const ph = Math.acos(2 * rng() - 1);
        x2 = rC * Math.sin(ph) * Math.cos(th);
        y2 = rC * Math.cos(ph);
        z2 = rC * Math.sin(ph) * Math.sin(th);
        temp.copy(g2Core).lerp(g2Cyan, rC / 1.1);
        sizeB[i] = 1.6 + rng() * 2.2;
      } else if (qType < 0.68) {
        const sign = rng() < 0.5 ? 1 : -1;
        const u = Math.pow(rng(), 0.72);
        const dist = 0.55 + u * 6.9;
        const cone = (0.18 + u * 0.64) * dist * 0.45;
        const ang = rng() * Math.PI * 2;
        const lx = dist * 0.88 + sampleGaussian(rng) * 0.28;
        const ly = Math.cos(ang) * cone + sampleGaussian(rng) * 0.18;
        const lz = Math.sin(ang) * cone + sampleGaussian(rng) * 0.25;
        const rot = 0.56;
        x2 = sign * (lx * Math.cos(rot) - ly * Math.sin(rot));
        y2 = sign * (lx * Math.sin(rot) + ly * Math.cos(rot));
        z2 = lz;
        if (sign > 0)
          temp.copy(g2Cyan).lerp(g2Electric, Math.min(1, u * 1.15));
        else temp.copy(g2Violet).lerp(g2Magenta, Math.min(1, u * 1.1));
        sizeB[i] = 0.75 + rng() * 1.6;
      } else if (qType < 0.9) {
        const th = rng() * Math.PI * 2;
        const rBelt = 3.1 + rng() * 1.4 + sampleGaussian(rng) * 0.12;
        const rx = Math.cos(th) * rBelt;
        const ry = sampleGaussian(rng) * 0.08;
        const rz = Math.sin(th) * rBelt;
        const rTilted = ry * Math.cos(0.88) - rz * Math.sin(0.88);
        const zTilted = ry * Math.sin(0.88) + rz * Math.cos(0.88);
        x2 = rx * Math.cos(0.32) - rTilted * Math.sin(0.32);
        y2 = rx * Math.sin(0.32) + rTilted * Math.cos(0.32);
        z2 = zTilted;
        temp.copy(g2Cyan).lerp(g2Violet, (Math.sin(th) + 1) * 0.5);
        sizeB[i] = 0.7 + rng() * 1.3;
      } else {
        const pl = planets[i % planets.length];
        const th = rng() * Math.PI * 2;
        const ph = Math.acos(2 * rng() - 1);
        const sx = Math.sin(ph) * Math.cos(th);
        const sy = Math.cos(ph);
        const sz = Math.sin(ph) * Math.sin(th);
        const rr = pl.r * (0.94 + rng() * 0.08);
        x2 = pl.x + sx * rr;
        y2 = pl.y + sy * rr;
        z2 = pl.z + sz * rr;
        const lit = Math.max(0.15, (sx * 0.55 + sy * 0.65 + sz * 0.52 + 1) * 0.5);
        temp.copy(pl.color).multiplyScalar(0.35 + lit * 0.95);
        sizeB[i] = 1.15 + rng() * 1.3;
      }

      posB[i3] = x2;
      posB[i3 + 1] = y2;
      posB[i3 + 2] = z2;
      colB[i3] = temp.r;
      colB[i3 + 1] = temp.g;
      colB[i3 + 2] = temp.b;

      randoms[i3] = rng() * Math.PI * 2;
      randoms[i3 + 1] = rng();
      randoms[i3 + 2] = 0.5 + rng() * 2.2;
    }

    const galaxyGeo = new THREE.BufferGeometry();
    galaxyGeo.setAttribute("position", new THREE.BufferAttribute(posA, 3));
    galaxyGeo.setAttribute("aPositionTarget", new THREE.BufferAttribute(posB, 3));
    galaxyGeo.setAttribute("aColorA", new THREE.BufferAttribute(colA, 3));
    galaxyGeo.setAttribute("aColorB", new THREE.BufferAttribute(colB, 3));
    galaxyGeo.setAttribute("aSizeA", new THREE.BufferAttribute(sizeA, 1));
    galaxyGeo.setAttribute("aSizeB", new THREE.BufferAttribute(sizeB, 1));
    galaxyGeo.setAttribute("aRandom", new THREE.BufferAttribute(randoms, 3));

    const galaxyMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: {
        uMorph: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uPointer: { value: new THREE.Vector2(0, 0) },
        uReducedMotion: { value: this.state.reducedMotion ? 1 : 0 },
        uPulse: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const galaxyGroup = new THREE.Group();
    const galaxyPoints = new THREE.Points(galaxyGeo, galaxyMat);
    galaxyPoints.frustumCulled = false;
    galaxyGroup.add(galaxyPoints);

    // Nebula Cloud Layer
    const nebCount = 3000;
    const nebRng = createSeededRng(884422);
    const nPosA = new Float32Array(nebCount * 3);
    const nPosB = new Float32Array(nebCount * 3);
    const nColA = new Float32Array(nebCount * 3);
    const nColB = new Float32Array(nebCount * 3);
    const nSizeA = new Float32Array(nebCount);
    const nSizeB = new Float32Array(nebCount);
    const nRand = new Float32Array(nebCount * 3);

    for (let i = 0; i < nebCount; i++) {
      const i3 = i * 3;
      const rN = Math.pow(nebRng(), 0.8);
      const rad = 0.6 + rN * 7.5;
      const ang = ((i % 4) / 4) * Math.PI * 2 + rad * 0.9 + sampleGaussian(nebRng) * 0.45;
      nPosA[i3] = Math.cos(ang) * rad;
      nPosA[i3 + 1] = sampleGaussian(nebRng) * 0.35;
      nPosA[i3 + 2] = Math.sin(ang) * rad;
      temp.copy(g1Cyan).lerp(g1Violet, rN);
      nColA[i3] = temp.r;
      nColA[i3 + 1] = temp.g;
      nColA[i3 + 2] = temp.b;
      nSizeA[i] = 16 + nebRng() * 24;

      const sign = i % 2 === 0 ? 1 : -1;
      const u = nebRng();
      const dist = 0.8 + u * 6.0;
      const lx = dist * 0.85;
      const ly = sampleGaussian(nebRng) * 0.6;
      nPosB[i3] = sign * (lx * Math.cos(0.56) - ly * Math.sin(0.56));
      nPosB[i3 + 1] = sign * (lx * Math.sin(0.56) + ly * Math.cos(0.56));
      nPosB[i3 + 2] = sampleGaussian(nebRng) * 0.8;
      temp.copy(sign > 0 ? g2Electric : g2Violet);
      nColB[i3] = temp.r;
      nColB[i3 + 1] = temp.g;
      nColB[i3 + 2] = temp.b;
      nSizeB[i] = 18 + nebRng() * 26;

      nRand[i3] = nebRng() * Math.PI * 2;
      nRand[i3 + 1] = nebRng();
      nRand[i3 + 2] = 0.5 + nebRng();
    }

    const nebGeo = new THREE.BufferGeometry();
    nebGeo.setAttribute("position", new THREE.BufferAttribute(nPosA, 3));
    nebGeo.setAttribute("aPositionTarget", new THREE.BufferAttribute(nPosB, 3));
    nebGeo.setAttribute("aColorA", new THREE.BufferAttribute(nColA, 3));
    nebGeo.setAttribute("aColorB", new THREE.BufferAttribute(nColB, 3));
    nebGeo.setAttribute("aSizeA", new THREE.BufferAttribute(nSizeA, 1));
    nebGeo.setAttribute("aSizeB", new THREE.BufferAttribute(nSizeB, 1));
    nebGeo.setAttribute("aRandom", new THREE.BufferAttribute(nRand, 3));

    const nebMat = new THREE.ShaderMaterial({
      vertexShader: NEBULA_VERTEX_SHADER,
      fragmentShader: NEBULA_FRAGMENT_SHADER,
      uniforms: {
        uMorph: { value: 0 },
        uTime: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uReducedMotion: { value: this.state.reducedMotion ? 1 : 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nebPoints = new THREE.Points(nebGeo, nebMat);
    nebPoints.frustumCulled = false;
    galaxyGroup.add(nebPoints);
    scene.add(galaxyGroup);

    const ringGeo = new THREE.RingGeometry(3.45, 3.5, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: "#38bdf8",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.set(Math.PI * 0.38, 0.25, 0);
    scene.add(ringMesh);

    window.addEventListener("resize", () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    let lastTime = performance.now();
    let elapsed = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;
    let firedReady = false;
    const smoothPtr = new THREE.Vector2(0, 0);
    const desiredCam = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    const animate = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const rm = this.state.reducedMotion ? 1.0 : 0.0;
      const diff = this.state.targetMorph - this.state.effectiveMorph;
      if (this.state.reducedMotion) {
        this.state.effectiveMorph = this.state.targetMorph;
      } else if (Math.abs(diff) > 0.0004) {
        this.state.effectiveMorph += diff * Math.min(1, dt * 3.8);
      } else {
        this.state.effectiveMorph = this.state.targetMorph;
      }

      if (this.state.sectorPulse > 0.001) {
        this.state.sectorPulse = Math.max(0, this.state.sectorPulse - dt * 1.4);
      }

      smoothPtr.x += (this.state.pointer.x - smoothPtr.x) * Math.min(1, dt * 5);
      smoothPtr.y += (this.state.pointer.y - smoothPtr.y) * Math.min(1, dt * 5);

      const pr = renderer.getPixelRatio();
      galaxyMat.uniforms.uMorph.value = this.state.effectiveMorph;
      galaxyMat.uniforms.uTime.value = elapsed;
      galaxyMat.uniforms.uPixelRatio.value = pr;
      galaxyMat.uniforms.uPointer.value.copy(smoothPtr);
      galaxyMat.uniforms.uReducedMotion.value = rm;
      galaxyMat.uniforms.uPulse.value = this.state.sectorPulse;

      nebMat.uniforms.uMorph.value = this.state.effectiveMorph;
      nebMat.uniforms.uTime.value = elapsed;
      nebMat.uniforms.uPixelRatio.value = pr;
      nebMat.uniforms.uReducedMotion.value = rm;

      sfMat.uniforms.uTime.value = elapsed;
      sfMat.uniforms.uPixelRatio.value = pr;
      sfMat.uniforms.uReducedMotion.value = rm;

      if (!this.state.reducedMotion) {
        const rotSpeed = THREE.MathUtils.lerp(0.055, 0.022, this.state.effectiveMorph);
        galaxyGroup.rotation.y += dt * rotSpeed;
        starfieldPoints.rotation.y += dt * 0.008;
      }

      const vis = Math.max(0, (this.state.effectiveMorph - 0.35) / 0.65);
      ringMat.opacity = vis * 0.22;
      ringMesh.scale.setScalar(0.6 + vis * 0.4);
      if (!this.state.reducedMotion) ringMesh.rotation.z += dt * 0.14;

      const m = this.state.effectiveMorph;
      const arc = Math.sin(m * Math.PI);
      const motion = this.state.reducedMotion ? 0 : 1;
      desiredCam.set(
        THREE.MathUtils.lerp(0.6, -1.35, m) +
          arc * 2.4 +
          this.state.pointer.x * 0.95 * motion,
        THREE.MathUtils.lerp(4.1, 1.15, m) -
          arc * 1.1 +
          this.state.pointer.y * 0.65 * motion +
          Math.sin(elapsed * 0.28) * 0.25 * motion,
        THREE.MathUtils.lerp(11.6, 10.4, m) -
          arc * 2.1 +
          this.state.scrollProgress * 1.4
      );
      if (this.state.reducedMotion) camera.position.copy(desiredCam);
      else camera.position.lerp(desiredCam, Math.min(1, dt * 3.2));

      lookTarget.set(
        this.state.pointer.x * 0.22 * motion,
        this.state.pointer.y * 0.16 * motion,
        0
      );
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);

      if (!firedReady) {
        firedReady = true;
        this.callbacks.onReady();
      }

      this.callbacks.onMorphUpdate(Math.round(this.state.effectiveMorph * 100));
      fpsFrames += 1;
      fpsTimer += dt;
      if (fpsTimer >= 0.75) {
        this.callbacks.onFps(
          Math.min(120, Math.max(1, Math.round(fpsFrames / fpsTimer)))
        );
        fpsFrames = 0;
        fpsTimer = 0;
      }

      requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }
}
