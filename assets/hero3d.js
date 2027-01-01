/* ==========================================================================
   HERO 3D — "HOLOGRAPHIC COMPUTING CORE"
   Lazy-loaded Three.js ESM — adaptive quality — static SVG fallback — cleanup
   ========================================================================== */
(function () {
  'use strict';

  const stage = document.getElementById('hero-stage');
  const canvas = document.getElementById('hero-canvas');
  if (!stage || !canvas) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const veryLowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
                       (navigator.deviceMemory && navigator.deviceMemory <= 2);
  const modestPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
                      (navigator.deviceMemory && navigator.deviceMemory <= 4);

  // Keep a static fallback on very low-power or reduced-motion contexts.
  if (reduceMotion || veryLowPower) return;
  // On touch devices we still allow a light render only when not low power.
  if (coarsePointer && modestPower) return;

  const testCanvas = document.createElement('canvas');
  const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  if (!gl) return;
  const lose = gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();

  let THREE, renderer, scene, camera, frame = null, visible = true;
  let root, particles, particles2, edges, core, wire, ring, ring2, halo;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let cleaned = false;

  function makeMaterial(color, opacity) {
    return new THREE.MeshStandardMaterial({
      color, metalness: 0.88, roughness: 0.22,
      emissive: color, emissiveIntensity: 0.22,
      transparent: true, opacity
    });
  }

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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modestPower ? 1.25 : 1.75));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050608, 0.035);
    camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 6.2);

    // Lighting: crisp key + cool rim + emerald core glow
    scene.add(new THREE.AmbientLight(0x8fa3b0, 0.5));
    const key = new THREE.DirectionalLight(0xf4f5f7, 2.1);
    key.position.set(4, 5, 5); scene.add(key);
    const rim = new THREE.PointLight(0x22d3ee, 22, 18);
    rim.position.set(-4, -2, 3); scene.add(rim);
    const glow = new THREE.PointLight(0x34d399, 28, 16);
    glow.position.set(0, 0, 1.5); scene.add(glow);
    const warm = new THREE.PointLight(0x7cf7d4, 8, 10);
    warm.position.set(2.5, 2.2, 2.5); scene.add(warm);

    root = new THREE.Group();
    scene.add(root);

    // Core
    const coreGeo = new THREE.IcosahedronGeometry(1.12, 0);
    core = new THREE.Mesh(coreGeo, makeMaterial(0x1a2330, 0.96));
    root.add(core);

    // Wire overlay on core for depth
    wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.14, 0)),
      new THREE.LineBasicMaterial({ color: 0x7cefd2, transparent: true, opacity: 0.18 })
    );
    root.add(wire);

    // Outer lattice
    const latticeGeo = new THREE.IcosahedronGeometry(1.78, 1);
    edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(latticeGeo),
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42 })
    );
    root.add(edges);

    // Vertex nodes
    const pos = latticeGeo.attributes.position;
    const seen = new Set();
    const nodeGeo = new THREE.OctahedronGeometry(0.055, 0);
    const nodeMat = makeMaterial(0x34d399, 0.95);
    for (let i = 0; i < pos.count; i++) {
      const x = +pos.getX(i).toFixed(2), y = +pos.getY(i).toFixed(2), z = +pos.getZ(i).toFixed(2);
      const k = `${x},${y},${z}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(x, y, z);
      root.add(node);
    }

    // Orbital rings
    ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.42, 0.008, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.5 })
    );
    ring.rotation.x = Math.PI * 0.38; ring.rotation.y = Math.PI * 0.18;
    root.add(ring);

    ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.62, 0.005, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.24 })
    );
    ring2.rotation.x = -Math.PI * 0.28; ring2.rotation.y = Math.PI * 0.42;
    root.add(ring2);

    // Halo
    const haloGeo = new THREE.RingGeometry(1.85, 2.15, 90);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.06, side: THREE.DoubleSide });
    halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.5;
    root.add(halo);

    // Particles
    const count = modestPower ? 70 : 150;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.8 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0x74e8cf, size: 0.028, transparent: true, opacity: 0.6, depthWrite: false
    }));
    scene.add(particles);

    // Secondary dust
    const count2 = modestPower ? 24 : 50;
    const arr2 = new Float32Array(count2 * 3);
    for (let i = 0; i < count2; i++) {
      arr2[i*3] = (Math.random() - 0.5) * 5.2;
      arr2[i*3+1] = (Math.random() - 0.5) * 5.2;
      arr2[i*3+2] = (Math.random() - 0.5) * 2.5;
    }
    const p2 = new THREE.BufferGeometry();
    p2.setAttribute('position', new THREE.BufferAttribute(arr2, 3));
    particles2 = new THREE.Points(p2, new THREE.PointsMaterial({
      color: 0x22d3ee, size: 0.018, transparent: true, opacity: 0.35, depthWrite: false
    }));
    scene.add(particles2);

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', cleanup, { once: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => {
        visible = es[0].isIntersecting;
        if (visible && !frame) frame = requestAnimationFrame(animate);
        if (!visible && frame) { cancelAnimationFrame(frame); frame = null; }
      }).observe(stage);
    }

    stage.classList.add('ready');
    frame = requestAnimationFrame(animate);
  }

  function onMove(e) {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }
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

  function animate(t) {
    if (cleaned) return;
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;

    root.rotation.y = t * 0.00018 + pointer.x * 0.38;
    root.rotation.x = Math.sin(t * 0.00025) * 0.12 + pointer.y * 0.26;

    core.rotation.y = -t * 0.00028;
    core.rotation.x = t * 0.00014;
    wire.rotation.copy(core.rotation);

    ring.rotation.z = t * 0.00012;
    ring2.rotation.z = -t * 0.0001;
    halo.rotation.z = t * 0.00006;
    halo.material.opacity = 0.04 + (Math.sin(t * 0.001) * 0.02 + 0.02);

    particles.rotation.y = -t * 0.00008;
    particles.rotation.x = t * 0.00002;
    particles2.rotation.y = t * 0.00005;
    particles2.position.y = Math.sin(t * 0.0004) * 0.08;

    edges.material.opacity = 0.3 + Math.sin(t * 0.0012) * 0.12;

    camera.position.x = pointer.x * 0.28;
    camera.position.y = -pointer.y * 0.2;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    frame = requestAnimationFrame(animate);
  }

  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('resize', onResize);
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
