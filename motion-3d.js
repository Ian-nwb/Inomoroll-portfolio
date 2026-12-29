import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lightScheme = window.matchMedia('(prefers-color-scheme: light)');

let gsap;
let ScrollTrigger;

// ---------------------------------------------------------------------------
// 1. Three.js Interactive 3D Architectural Scene
// ---------------------------------------------------------------------------
function initThreeScene() {
  const canvas = document.getElementById('scene-3d');
  if (!canvas) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.hidden = true;
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 9.2);

  // Lighting rig
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
  keyLight.position.set(6, 7, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x3d8f78, 18, 22, 1.6);
  rimLight.position.set(-4, 2.5, 4);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0x3b7fc0, 10, 20, 1.8);
  fillLight.position.set(5, -3.5, 3);
  scene.add(fillLight);

  // Root assembly that moves with scroll & pointer
  const rig = new THREE.Group();
  scene.add(rig);

  // Central sculpted architectural core
  const coreGroup = new THREE.Group();
  rig.add(coreGroup);

  const coreGeo = new THREE.IcosahedronGeometry(1.18, 1);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x16161a,
    emissive: 0x3d8f78,
    emissiveIntensity: 0.22,
    roughness: 0.28,
    metalness: 0.72,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreGroup.add(coreMesh);

  // Precision wireframe outer cage
  const cageGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.62, 1));
  const cageMat = new THREE.LineBasicMaterial({
    color: 0x3d8f78,
    transparent: true,
    opacity: 0.42,
  });
  const cageLines = new THREE.LineSegments(cageGeo, cageMat);
  coreGroup.add(cageLines);

  // Secondary inner wireframe
  const innerCageGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.76, 0));
  const innerCageMat = new THREE.LineBasicMaterial({
    color: 0xf4f4f0,
    transparent: true,
    opacity: 0.28,
  });
  const innerCage = new THREE.LineSegments(innerCageGeo, innerCageMat);
  coreGroup.add(innerCage);

  // Dual gyroscopic orbital rings
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xa1a1aa,
    emissive: 0x3d8f78,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.85,
    transparent: true,
    opacity: 0.55,
  });

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.012, 12, 96), ringMat);
  ringA.rotation.set(Math.PI * 0.36, Math.PI * 0.14, 0);
  rig.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.009, 12, 96), ringMat.clone());
  ringB.material.opacity = 0.34;
  ringB.rotation.set(-Math.PI * 0.28, Math.PI * 0.42, 0.4);
  rig.add(ringB);

  // 21 orbiting architectural system nodes (one per portfolio project)
  const NODE_COUNT = 21;
  const nodesGroup = new THREE.Group();
  rig.add(nodesGroup);

  const nodeGeo = new THREE.BoxGeometry(0.24, 0.15, 0.24);
  const nodeEdgeGeo = new THREE.EdgesGeometry(nodeGeo);
  const nodeBaseMat = new THREE.MeshStandardMaterial({
    color: 0x222228,
    emissive: 0x3d8f78,
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.78,
  });
  const nodeEdgeMat = new THREE.LineBasicMaterial({
    color: 0x3d8f78,
    transparent: true,
    opacity: 0.6,
  });

  const nodes = [];
  for (let i = 0; i < NODE_COUNT; i++) {
    const holder = new THREE.Group();
    const mesh = new THREE.Mesh(nodeGeo, nodeBaseMat);
    const edges = new THREE.LineSegments(nodeEdgeGeo, nodeEdgeMat);
    holder.add(mesh, edges);

    // Golden-angle spherical distribution for hero formation
    const phi = Math.acos(1 - (2 * (i + 0.5)) / NODE_COUNT);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 2.45 + (i % 3) * 0.38;

    const homePos = new THREE.Vector3(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi) * 0.85,
      radius * Math.sin(phi) * Math.sin(theta)
    );

    // Ring formation for the 21-project showcase
    const ringAngle = (i / NODE_COUNT) * Math.PI * 2;
    const ringPos = new THREE.Vector3(
      Math.cos(ringAngle) * 3.8,
      Math.sin(ringAngle * 2) * 0.55,
      Math.sin(ringAngle) * 2.4
    );

    // Helix formation for About / Timeline
    const t = i / (NODE_COUNT - 1) - 0.5;
    const helixAngle = i * 0.65;
    const helixPos = new THREE.Vector3(
      Math.cos(helixAngle) * 2.3,
      t * 5.2,
      Math.sin(helixAngle) * 1.9
    );

    holder.position.copy(homePos);
    holder.rotation.set(i * 0.4, i * 0.7, i * 0.2);
    nodesGroup.add(holder);

    nodes.push({
      holder,
      homePos,
      ringPos,
      helixPos,
      phase: i * 0.55,
      speed: 0.4 + (i % 5) * 0.12,
    });
  }

  // Topology connector lines between consecutive nodes
  const linePositions = new Float32Array(NODE_COUNT * 2 * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x3d8f78,
    transparent: true,
    opacity: 0.22,
  });
  const topologyLines = new THREE.LineSegments(lineGeo, lineMat);
  nodesGroup.add(topologyLines);

  // Subtle ambient dust particles in depth
  const starCount = 160;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 18;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xc9c9ce,
    size: 0.032,
    transparent: true,
    opacity: 0.38,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Theme adaptation (dark vs light)
  function applyTheme(isLight) {
    if (isLight) {
      coreMat.color.setHex(0xdadad2);
      coreMat.emissiveIntensity = 0.14;
      coreMat.metalness = 0.25;
      coreMat.roughness = 0.42;
      coreMat.opacity = 0.85;
      nodeBaseMat.color.setHex(0xd2d2ca);
      nodeBaseMat.metalness = 0.28;
      nodeBaseMat.emissiveIntensity = 0.16;
      innerCageMat.color.setHex(0x18181b);
      innerCageMat.opacity = 0.22;
      cageMat.opacity = 0.36;
      lineMat.opacity = 0.18;
      starMat.color.setHex(0x52525b);
      starMat.opacity = 0.28;
      ambientLight.intensity = 1.05;
      rimLight.intensity = 11;
    } else {
      coreMat.color.setHex(0x16161a);
      coreMat.emissiveIntensity = 0.22;
      coreMat.metalness = 0.72;
      coreMat.roughness = 0.28;
      coreMat.opacity = 0.92;
      nodeBaseMat.color.setHex(0x222228);
      nodeBaseMat.metalness = 0.78;
      nodeBaseMat.emissiveIntensity = 0.28;
      innerCageMat.color.setHex(0xf4f4f0);
      innerCageMat.opacity = 0.28;
      cageMat.opacity = 0.42;
      lineMat.opacity = 0.22;
      starMat.color.setHex(0xc9c9ce);
      starMat.opacity = 0.38;
      ambientLight.intensity = 0.65;
      rimLight.intensity = 18;
    }
  }
  applyTheme(lightScheme.matches);
  lightScheme.addEventListener('change', (e) => applyTheme(e.matches));

  // Dynamic accent color state (smoothly transitions to active project's --glow)
  const currentAccent = new THREE.Color('#3d8f78');
  const targetAccent = new THREE.Color('#3d8f78');

  function setAccentColor(hex) {
    if (!hex) return;
    try {
      targetAccent.set(hex.trim());
    } catch {
      // Ignore invalid color strings
    }
  }

  // Choreographed state driven by scroll + pointer
  const state = {
    rigX: window.innerWidth > 1000 ? 1.55 : 0.0,
    rigY: 0.1,
    rigZ: 0.0,
    rigRotX: 0.12,
    rigRotY: -0.25,
    scale: window.innerWidth > 1000 ? 1.0 : 0.78,
    ringMorph: 0,
    helixMorph: 0,
    pulse: 0,
  };

  const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    },
    { passive: true }
  );

  function triggerPulse() {
    if (gsap) {
      gsap.fromTo(
        state,
        { pulse: 1 },
        { pulse: 0, duration: 0.9, ease: 'power3.out', overwrite: 'auto' }
      );
    }
  }

  // Scroll-driven 3D camera & formation choreography
  function setupScrollChoreography() {
    if (!gsap || !ScrollTrigger) return;
    const isWide = () => window.innerWidth > 1000;

    // 1. Hero -> Work (expand into 21-project ring)
    gsap.to(state, {
      rigX: 0,
      rigY: -0.15,
      rigZ: -1.6,
      rigRotY: 1.15,
      ringMorph: 1,
      helixMorph: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: '#work',
        start: 'top bottom',
        end: 'center center',
        scrub: 1.1,
      },
    });

    // 2. Work -> Featured projects (frame along the right/left depth)
    const firstJob = document.querySelector('.job');
    if (firstJob) {
      gsap.to(state, {
        rigX: () => (isWide() ? -2.2 : 0),
        rigY: 0.2,
        rigZ: -1.2,
        rigRotX: 0.35,
        rigRotY: 2.35,
        ringMorph: 0.35,
        helixMorph: 0.15,
        ease: 'none',
        scrollTrigger: {
          trigger: firstJob,
          start: 'top bottom',
          end: 'top 25%',
          scrub: 1.1,
        },
      });
    }

    // 3. Smaller projects (.few) -> calm depth drift
    const few = document.querySelector('.few');
    if (few) {
      gsap.to(state, {
        rigX: () => (isWide() ? 1.8 : 0),
        rigY: -0.1,
        rigZ: -2.0,
        rigRotY: 3.6,
        ringMorph: 0.65,
        helixMorph: 0.35,
        ease: 'none',
        scrollTrigger: {
          trigger: few,
          start: 'top bottom',
          end: 'center center',
          scrub: 1.1,
        },
      });
    }

    // 4. About -> vertical timeline helix
    const about = document.querySelector('#about');
    if (about) {
      gsap.to(state, {
        rigX: () => (isWide() ? 2.15 : 0.4),
        rigY: 0.0,
        rigZ: -0.9,
        rigRotX: 0.08,
        rigRotY: 4.8,
        ringMorph: 0,
        helixMorph: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: about,
          start: 'top bottom',
          end: 'center center',
          scrub: 1.1,
        },
      });
    }

    // 5. Contact -> converge back to calm centered centerpiece
    const contact = document.querySelector('#contact');
    if (contact) {
      gsap.to(state, {
        rigX: () => (isWide() ? 1.4 : 0),
        rigY: 0.05,
        rigZ: -0.35,
        rigRotX: 0.12,
        rigRotY: 6.0,
        ringMorph: 0,
        helixMorph: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: contact,
          start: 'top bottom',
          end: 'center center',
          scrub: 1.1,
        },
      });
    }

    // Sync accent lighting with each featured project's --glow color
    document.querySelectorAll('.job').forEach((job) => {
      const glow = getComputedStyle(job).getPropertyValue('--glow').trim() || job.style.getPropertyValue('--glow').trim();
      if (!glow) return;
      ScrollTrigger.create({
        trigger: job,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => setAccentColor(glow),
        onEnterBack: () => setAccentColor(glow),
      });
    });

    // Sync back to hero glow when returning to top
    const heroEl = document.querySelector('.hero');
    if (heroEl) {
      ScrollTrigger.create({
        trigger: heroEl,
        start: 'top top',
        end: 'bottom 40%',
        onEnterBack: () => {
          const heroGlow = getComputedStyle(heroEl).getPropertyValue('--glow').trim();
          if (heroGlow) setAccentColor(heroGlow);
        },
      });
    }
  }

  // Observe hero --glow changes (when the hero reel advances)
  const heroEl = document.querySelector('.hero');
  if (heroEl) {
    const obs = new MutationObserver(() => {
      const heroGlow = heroEl.style.getPropertyValue('--glow').trim();
      if (heroGlow) {
        setAccentColor(heroGlow);
        triggerPulse();
      }
    });
    obs.observe(heroEl, { attributes: true, attributeFilter: ['style'] });
  }

  // Handle resize
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    state.scale = window.innerWidth > 1000 ? 1.0 : 0.78;
    if (ScrollTrigger) ScrollTrigger.refresh();
  }
  window.addEventListener('resize', onResize, { passive: true });

  // Render loop with visibility pause & user toggle
  let enabled = !reducedMotion;
  let rafId = 0;
  const clock = new THREE.Clock();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  function renderFrame(elapsed) {
    // Smooth accent color transition
    currentAccent.lerp(targetAccent, 0.055);
    coreMat.emissive.copy(currentAccent);
    cageMat.color.copy(currentAccent);
    ringA.material.emissive.copy(currentAccent);
    ringB.material.emissive.copy(currentAccent);
    nodeBaseMat.emissive.copy(currentAccent);
    nodeEdgeMat.color.copy(currentAccent);
    lineMat.color.copy(currentAccent);
    rimLight.color.copy(currentAccent);

    // Smooth pointer parallax
    pointer.smoothX += (pointer.x - pointer.smoothX) * 0.06;
    pointer.smoothY += (pointer.y - pointer.smoothY) * 0.06;

    // Position and rotate the architectural rig
    const pulseBoost = 1 + state.pulse * 0.08;
    rig.position.set(
      state.rigX + pointer.smoothX * 0.35,
      state.rigY + pointer.smoothY * 0.25 + Math.sin(elapsed * 0.7) * 0.08,
      state.rigZ
    );
    rig.scale.setScalar(state.scale * pulseBoost);
    rig.rotation.set(
      state.rigRotX + pointer.smoothY * 0.22,
      state.rigRotY + pointer.smoothX * 0.32 + elapsed * 0.09,
      Math.sin(elapsed * 0.4) * 0.04
    );

    // Core counter-rotation
    coreMesh.rotation.set(elapsed * 0.14, elapsed * 0.22, 0);
    cageLines.rotation.set(-elapsed * 0.1, elapsed * 0.16, elapsed * 0.05);
    innerCage.rotation.set(elapsed * 0.3, -elapsed * 0.25, 0);

    // Orbital rings
    ringA.rotation.z = elapsed * 0.18;
    ringB.rotation.z = -elapsed * 0.14;

    // Update 21 system nodes & topology lines
    const posAttr = lineGeo.attributes.position;
    for (let i = 0; i < NODE_COUNT; i++) {
      const n = nodes[i];
      tmpA.copy(n.homePos).lerp(n.ringPos, state.ringMorph);
      tmpB.copy(tmpA).lerp(n.helixPos, state.helixMorph);

      const floatY = Math.sin(elapsed * n.speed + n.phase) * 0.12;
      n.holder.position.set(tmpB.x, tmpB.y + floatY, tmpB.z);
      n.holder.rotation.x += 0.004 * n.speed;
      n.holder.rotation.y += 0.006 * n.speed;
    }

    for (let i = 0; i < NODE_COUNT; i++) {
      const a = nodes[i].holder.position;
      const b = nodes[(i + 1) % NODE_COUNT].holder.position;
      const idx = i * 6;
      posAttr.array[idx] = a.x;
      posAttr.array[idx + 1] = a.y;
      posAttr.array[idx + 2] = a.z;
      posAttr.array[idx + 3] = b.x;
      posAttr.array[idx + 4] = b.y;
      posAttr.array[idx + 5] = b.z;
    }
    posAttr.needsUpdate = true;

    stars.rotation.y = elapsed * 0.015;
    stars.rotation.x = pointer.smoothY * 0.04;

    renderer.render(scene, camera);
  }

  function animate() {
    if (!enabled) return;
    rafId = requestAnimationFrame(animate);
    if (document.hidden) return;
    renderFrame(clock.getElapsedTime());
  }

  setupScrollChoreography();

  // Render an initial frame immediately even under reduced motion
  renderFrame(0);
  if (enabled) animate();

  return {
    setEnabled(next) {
      enabled = next;
      canvas.classList.toggle('is-paused', !next);
      if (next) {
        clock.start();
        animate();
      } else {
        cancelAnimationFrame(rafId);
      }
    },
    isEnabled: () => enabled,
    setAccentColor,
    triggerPulse,
  };
}

// ---------------------------------------------------------------------------
// 2. GSAP + ScrollTrigger UI Choreography
// ---------------------------------------------------------------------------
function initGsapChoreography(sceneApi) {
  if (!gsap || !ScrollTrigger || reducedMotion) return;

  document.documentElement.classList.add('has-gsap');

  // Hero 3D perspective entrance timeline
  const heroTl = gsap.timeline({ defaults: { ease: 'power4.out' } });

  heroTl
    .from('.eye', {
      opacity: 0,
      scale: 0.92,
      rotateY: -12,
      transformPerspective: 1000,
      duration: 1.05,
    })
    .from(
      '.an b',
      {
        opacity: 0,
        y: 44,
        rotateX: -35,
        transformPerspective: 800,
        stagger: 0.1,
        duration: 0.9,
      },
      '-=0.72'
    )
    .from(
      '.pitch h1 .w',
      {
        opacity: 0,
        y: 34,
        rotateX: -22,
        transformPerspective: 800,
        stagger: 0.045,
        duration: 0.75,
      },
      '-=0.68'
    )
    .from(
      '.pitch > .meta, .pitch > .acts, .cap',
      {
        opacity: 0,
        y: 22,
        stagger: 0.1,
        duration: 0.7,
      },
      '-=0.45'
    );

  // Subtle 3D depth parallax on featured project screenshots
  document.querySelectorAll('.job .strip').forEach((strip) => {
    const shots = strip.querySelectorAll('.shot');
    if (!shots.length) return;

    gsap.from(shots, {
      opacity: 0,
      y: 48,
      rotateX: 8,
      scale: 0.96,
      transformPerspective: 1100,
      stagger: 0.12,
      duration: 0.85,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: strip,
        start: 'top 84%',
        once: true,
      },
    });

    // Continuous subtle vertical depth scrub on desktop
    if (window.innerWidth > 1000) {
      shots.forEach((shot, i) => {
        gsap.to(shot, {
          y: i % 2 === 0 ? -16 : 16,
          ease: 'none',
          scrollTrigger: {
            trigger: strip,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.9,
          },
        });
      });
    }
  });

  // Batch reveal for smaller project cards, timeline items, and skill lines
  ScrollTrigger.batch('.rows article, .when li, .lines li', {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => {
      gsap.fromTo(
        batch,
        { opacity: 0, y: 32, rotateX: -8, transformPerspective: 900 },
        {
          opacity: 1,
          y: 0,
          rotateX: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: 'power3.out',
          overwrite: 'auto',
        }
      );
    },
  });

  // Magnetic hover physics on primary CTA buttons (desktop pointer only)
  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.btn').forEach((btn) => {
      const moveX = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
      const moveY = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });

      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
        moveX(dx);
        moveY(dy);
      });

      btn.addEventListener('pointerleave', () => {
        gsap.to(btn, { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.45)' });
      });
    });
  }

  // Pulse the 3D scene when clicking filter chips or "Pick one for me"
  if (sceneApi) {
    document.querySelectorAll('.chips button, .lucky').forEach((btn) => {
      btn.addEventListener('click', () => sceneApi.triggerPulse());
    });
  }
}

// ---------------------------------------------------------------------------
// 3. 3D Motion Toggle Control in Header
// ---------------------------------------------------------------------------
function mountToggle(sceneApi) {
  if (!sceneApi) return;
  const nav = document.querySelector('.head nav');
  if (!nav) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'toggle-3d';
  btn.setAttribute('aria-pressed', String(sceneApi.isEnabled()));
  btn.textContent = sceneApi.isEnabled() ? '3D: On' : '3D: Off';

  btn.addEventListener('click', () => {
    const next = !sceneApi.isEnabled();
    sceneApi.setEnabled(next);
    btn.setAttribute('aria-pressed', String(next));
    btn.textContent = next ? '3D: On' : '3D: Off';
  });

  nav.appendChild(btn);
}

// Boot once DOM and deferred scripts are ready
function boot() {
  gsap = window.gsap;
  ScrollTrigger = window.ScrollTrigger;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }
  const sceneApi = initThreeScene();
  initGsapChoreography(sceneApi);
  mountToggle(sceneApi);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
