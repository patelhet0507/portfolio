/* ==========================================================================
   HERO 3D — "HOLOGRAPHIC COMPUTING CORE"
   Lazy-loaded Three.js ESM · adaptive quality · static SVG fallback · cleanup
   ========================================================================== */
(function () {
  'use strict';

  const stage = document.getElementById('hero-stage');
  const canvas = document.getElementById('hero-canvas');
  if (!stage || !canvas) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const veryLowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
                       (navigator.deviceMemory && navigator.deviceMemory <= 2);
  const modestPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
                      (navigator.deviceMemory && navigator.deviceMemory <= 4);

  // Static fallback stays visible if WebGL is unavailable, reduced motion, or CDN fails
  if (reduceMotion || veryLowPower || !finePointer) return;

  const testCanvas = document.createElement('canvas');
  const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  if (!gl) return;
  const lose = gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();

  let THREE, renderer, scene, camera, frame = null, visible = true;
  let root, particles, edges, core;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let cleaned = false;

  function makeMaterial(color, opacity) {
    return new THREE.MeshStandardMaterial({
      color, metalness: 0.85, roughness: 0.28,
      emissive: color, emissiveIntensity: 0.18,
      transparent: true, opacity
    });
  }

  async function boot() {
    try {
      THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
      if (cleaned) return;
      init();
    } catch (err) {
      // Offline / CDN blocked: static SVG fallback remains visible
      console.info('Hero 3D unavailable; using static fallback.', err);
    }
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !modestPower, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 6.2);

    // Lighting: crisp key + cool rim + emerald core glow
    scene.add(new THREE.AmbientLight(0x8fa3b0, 0.55));
    const key = new THREE.DirectionalLight(0xf4f5f7, 1.9);
    key.position.set(4, 5, 5); scene.add(key);
    const rim = new THREE.PointLight(0x22d3ee, 18, 16);
    rim.position.set(-4, -2, 3); scene.add(rim);
    const glow = new THREE.PointLight(0x34d399, 22, 14);
    glow.position.set(0, 0, 1.5); scene.add(glow);

    root = new THREE.Group();
    scene.add(root);

    // Cohesive concept: a faceted metallic core inside a holographic geodesic lattice
    const coreGeo = new THREE.IcosahedronGeometry(1.12, 0);
    core = new THREE.Mesh(coreGeo, makeMaterial(0x1c2430, 0.96));
    root.add(core);

    const latticeGeo = new THREE.IcosahedronGeometry(1.78, 1);
    edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(latticeGeo),
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.38 })
    );
    root.add(edges);

    // Vertex nodes on the lattice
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

    // Outer orbital ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.42, 0.008, 8, 100),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = Math.PI * 0.38; ring.rotation.y = Math.PI * 0.18;
    root.add(ring);
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.62, 0.005, 8, 100),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22 })
    );
    ring2.rotation.x = -Math.PI * 0.28; ring2.rotation.y = Math.PI * 0.42;
    root.add(ring2);

    // Sparse ambient particle field (GPU-friendly points)
    const count = modestPower ? 60 : 130;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.8 + Math.random() * 2.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0x74e8cf, size: 0.028, transparent: true, opacity: 0.55, depthWrite: false
    }));
    scene.add(particles);

    // Mouse responsiveness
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
    root.rotation.y = t * 0.00018 + pointer.x * 0.34;
    root.rotation.x = Math.sin(t * 0.00025) * 0.12 + pointer.y * 0.24;
    core.rotation.y = -t * 0.00028;
    core.rotation.x = t * 0.00014;
    particles.rotation.y = -t * 0.00008;
    edges.material.opacity = 0.28 + Math.sin(t * 0.0012) * 0.10;
    camera.position.x = pointer.x * 0.22;
    camera.position.y = -pointer.y * 0.16;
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

  // Lazy-start only when hero is near the viewport
  if ('IntersectionObserver' in window) {
    const startObs = new IntersectionObserver(es => {
      if (es[0].isIntersecting) { startObs.disconnect(); boot(); }
    }, { rootMargin: '200px' });
    startObs.observe(stage);
  } else {
    boot();
  }
})();
