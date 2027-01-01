/* ==========================================================================
   HERO 3D — IRIDESCENT SCULPTURE
   Lazy-loaded Three.js ESM — custom shader — reflective ground — cleanup
   ========================================================================== */
(function () {
  'use strict';

  const stage = document.getElementById('hero-stage');
  const canvas = document.getElementById('hero-canvas');
  if (!stage || !canvas) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const veryLowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
                       (navigator.deviceMemory && navigator.deviceMemory <= 2);
  const modestPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
                      (navigator.deviceMemory && navigator.deviceMemory <= 4);

  if (reduceMotion || veryLowPower) return;
  if (coarsePointer && modestPower) return;

  const testCanvas = document.createElement('canvas');
  const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  if (!gl) return;
  const lose = gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();

  let THREE, renderer, scene, camera, frame = null, visible = true;
  let sculpture, ground, groundMirror, ambientParticles, clock;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollY = 0;
  let cleaned = false;

  const VERT = `
    uniform float uTime;
    uniform float uNoiseScale;
    uniform float uDisplace;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vViewDir;
    varying float vNoise;

    // Simplex-ish 3D noise (Ashima)
    vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
    vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
    vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
    vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
    float snoise(vec3 v){
      const vec2 C = vec2(1.0/6.0, 1.0/3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + C.xxx;
      vec3 x2 = x0 - i2 + C.yyy;
      vec3 x3 = x0 - D.yyy;
      i = mod289(i);
      vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ * ns.x + ns.yyyy;
      vec4 y = y_ * ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0)*2.0 + 1.0;
      vec4 s1 = floor(b1)*2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
      vec3 p0 = vec3(a0.xy,h.x);
      vec3 p1 = vec3(a0.zw,h.y);
      vec3 p2 = vec3(a1.xy,h.z);
      vec3 p3 = vec3(a1.zw,h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }

    void main() {
      vec3 pos = position;
      float t = uTime * 0.35;
      float n = snoise(pos * uNoiseScale + t) * 0.55
              + snoise(pos * (uNoiseScale * 1.8) - t * 1.3) * 0.28
              + snoise(pos * (uNoiseScale * 3.2) + t * 0.7) * 0.12;
      vNoise = n;
      vec3 displaced = pos + normal * n * uDisplace;
      vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
      vWorldPos = worldPos.xyz;

      // approximate normal from displacement
      float eps = 0.001;
      vec3 tangent = normalize(cross(normal, vec3(0.0,1.0,0.0)));
      if (length(tangent) < 0.01) tangent = normalize(cross(normal, vec3(1.0,0.0,0.0)));
      vec3 bitangent = normalize(cross(normal, tangent));
      vec3 p1 = position + tangent * eps;
      vec3 p2 = position + bitangent * eps;
      float n1 = snoise(p1 * uNoiseScale + t) * 0.55 + snoise(p1 * (uNoiseScale * 1.8) - t * 1.3) * 0.28 + snoise(p1 * (uNoiseScale * 3.2) + t * 0.7) * 0.12;
      float n2 = snoise(p2 * uNoiseScale + t) * 0.55 + snoise(p2 * (uNoiseScale * 1.8) - t * 1.3) * 0.28 + snoise(p2 * (uNoiseScale * 3.2) + t * 0.7) * 0.12;
      vec3 d1 = (p1 + normal * n1 * uDisplace) - displaced;
      vec3 d2 = (p2 + normal * n2 * uDisplace) - displaced;
      vNormal = normalize(normalMatrix * normalize(cross(d1, d2)));

      vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
      vViewDir = normalize(-mvPosition.xyz);
      gl_Position = projectionMatrix * mvPosition;
    }
  `;

  const FRAG = `
    uniform float uTime;
    uniform vec3 uLightA;
    uniform vec3 uLightB;
    uniform vec2 uPointer;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vViewDir;
    varying float vNoise;

    vec3 palette(float t) {
      // Iridescent palette: deep violet, magenta, cyan, pearl
      vec3 a = vec3(0.55, 0.45, 0.65);
      vec3 b = vec3(0.55, 0.45, 0.55);
      vec3 c = vec3(1.0, 1.0, 0.8);
      vec3 d = vec3(0.00, 0.15, 0.25);
      return a + b * cos(6.28318 * (c * t + d));
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(vViewDir);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.5);

      // lights
      vec3 L1 = normalize(uLightA);
      vec3 L2 = normalize(uLightB);
      float diff1 = max(dot(N, L1), 0.0);
      float diff2 = max(dot(N, L2), 0.0);

      // specular
      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);
      float spec1 = pow(max(dot(N, H1), 0.0), 120.0);
      float spec2 = pow(max(dot(N, H2), 0.0), 80.0);

      // iridescence driven by view angle + normal + noise
      float iri = fresnel * 1.2 + vNoise * 0.35 + N.y * 0.15 + uPointer.x * 0.05;
      vec3 iriColor = palette(iri + uTime * 0.03);
      vec3 iriColor2 = palette(iri * 0.7 + 0.35 + uTime * 0.02);

      // base dark chrome
      vec3 base = vec3(0.06, 0.06, 0.075);
      vec3 color = base;
      color += iriColor * (0.55 + fresnel * 0.9);
      color += iriColor2 * diff1 * 0.35;
      color += vec3(0.85, 0.75, 0.95) * diff2 * 0.12;

      // specular highlights (chrome-like)
      color += vec3(1.0, 0.92, 1.0) * spec1 * 1.8;
      color += vec3(0.7, 0.9, 1.0) * spec2 * 0.9;

      // rim glow
      color += iriColor * fresnel * 1.4;

      // subtle inner shadow for depth
      color *= 0.72 + 0.28 * (N.y * 0.5 + 0.5);

      // tone
      color = pow(color, vec3(0.95));
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  async function boot() {
    try {
      THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
      if (cleaned) return;
      init();
    } catch (err) {
      console.info('Hero 3D unavailable; using static fallback.', err);
    }
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !modestPower, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modestPower ? 1.25 : 1.8));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050505, 0.018);

    camera = new THREE.PerspectiveCamera(38, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 0.15, 7.2);
    camera.lookAt(0, -0.1, 0);

    // Lights for shader uniforms & scene
    const ambient = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambient);

    const key = new THREE.DirectionalLight(0xffdff2, 1.2);
    key.position.set(4, 5, 4);
    scene.add(key);
    const fill = new THREE.PointLight(0x8fd3ff, 18, 20);
    fill.position.set(-5, 2, 4);
    scene.add(fill);
    const rim = new THREE.PointLight(0xd7a6ff, 14, 18);
    rim.position.set(3, -2, 3);
    scene.add(rim);

    // Iridescent sculpture
    const geo = new THREE.SphereGeometry(1.45, modestPower ? 96 : 160, modestPower ? 96 : 160);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNoiseScale: { value: 1.25 },
        uDisplace: { value: 0.28 },
        uLightA: { value: new THREE.Vector3(4, 5, 4).normalize() },
        uLightB: { value: new THREE.Vector3(-5, 2, 4).normalize() },
        uPointer: { value: new THREE.Vector2(0, 0) }
      },
      vertexShader: VERT,
      fragmentShader: FRAG
    });
    sculpture = new THREE.Mesh(geo, mat);
    sculpture.position.set(0.15, -0.05, 0);
    scene.add(sculpture);

    // Reflective ground (dark mirror-like)
    const groundGeo = new THREE.PlaneGeometry(30, 30);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0a,
      metalness: 0.95,
      roughness: 0.22,
      transparent: true,
      opacity: 0.95
    });
    ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.85;
    scene.add(ground);

    // subtle reflection fake: blurred duplicate darker
    const mirrorGeo = new THREE.SphereGeometry(1.45, 48, 48);
    const mirrorMat = new THREE.MeshBasicMaterial({
      color: 0x9b7fd0,
      transparent: true,
      opacity: 0.06
    });
    groundMirror = new THREE.Mesh(mirrorGeo, mirrorMat);
    groundMirror.position.set(0.15, -3.65, 0);
    groundMirror.scale.y = -1;
    scene.add(groundMirror);

    // Ground glow
    const glowGeo = new THREE.CircleGeometry(2.8, 64);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x6d4a8a, transparent: true, opacity: 0.12 });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -1.84;
    glow.position.x = 0.15;
    scene.add(glow);

    // Ambient particles
    const count = modestPower ? 60 : 120;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i*3] = (Math.random() - 0.5) * 14;
      arr[i*3+1] = (Math.random() - 0.3) * 8;
      arr[i*3+2] = (Math.random() - 0.5) * 10 - 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    ambientParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0xd8c7ff,
      size: 0.018,
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    }));
    scene.add(ambientParticles);

    clock = new THREE.Clock();

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', cleanup, { once: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        visible = es[0].isIntersecting;
        if (visible && !frame) frame = requestAnimationFrame(animate);
        if (!visible && frame) { cancelAnimationFrame(frame); frame = null; }
      }, { threshold: 0.05 }).observe(stage);
    }

    stage.classList.add('ready');
    frame = requestAnimationFrame(animate);
  }

  function onMove(e) {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }
  function onScroll() { scrollY = window.scrollY || 0; }
  function onResize() {
    if (!renderer || !camera) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function onVisibility() {
    if (document.hidden && frame) { cancelAnimationFrame(frame); frame = null; }
    else if (!document.hidden && visible && !frame) frame = requestAnimationFrame(animate);
  }

  function animate() {
    if (cleaned) return;
    const t = clock.getElapsedTime();
    pointer.x += (pointer.tx - pointer.x) * 0.035;
    pointer.y += (pointer.ty - pointer.y) * 0.035;

    if (sculpture) {
      sculpture.material.uniforms.uTime.value = t;
      sculpture.material.uniforms.uPointer.value.set(pointer.x, pointer.y);
      sculpture.rotation.y = t * 0.12 + pointer.x * 0.35;
      sculpture.rotation.x = Math.sin(t * 0.18) * 0.08 + pointer.y * 0.2;
      sculpture.position.y = -0.05 + Math.sin(t * 0.7) * 0.06 - scrollY * 0.00025;
      sculpture.position.x = 0.15 + pointer.x * 0.08;
    }
    if (groundMirror) {
      groundMirror.position.x = sculpture.position.x;
      groundMirror.material.opacity = 0.05 + Math.abs(Math.sin(t * 0.4)) * 0.015;
    }
    if (ambientParticles) {
      ambientParticles.rotation.y = t * 0.01;
      ambientParticles.position.y = Math.sin(t * 0.2) * 0.05;
    }

    camera.position.x = pointer.x * 0.25;
    camera.position.y = 0.15 - pointer.y * 0.12;
    camera.lookAt(0, -0.25, 0);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }

  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onVisibility);
    if (!scene) return;
    scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => m.dispose());
      }
    });
    if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
    stage.classList.remove('ready');
  }

  if ('IntersectionObserver' in window) {
    const startObs = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { startObs.disconnect(); boot(); }
    }, { rootMargin: '200px' });
    startObs.observe(stage);
  } else {
    boot();
  }
})();
