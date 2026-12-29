// The 3D layer: a ring of projects, depth behind the top, screenshots that swing in.
// Everything here is extra. Without it the page reads the same.
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Raycaster, Vector2, DoubleSide, BufferGeometry, Float32BufferAttribute, Color, BoxGeometry, Vector3, Quaternion, Sprite, SpriteMaterial, EdgesGeometry, IcosahedronGeometry, LineSegments, LineBasicMaterial, TorusGeometry, OctahedronGeometry } from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = (s, el = document) => [...el.querySelectorAll(s)], one = (s, el = document) => el.querySelector(s);

function stage(canvas, fov) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene(), camera = new PerspectiveCamera(fov, 1, .1, 100);
  let seen = false, frame = () => {};
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const s = { scene, camera, renderer, size, onframe: f => { frame = f; }, draw: () => renderer.render(scene, camera) };
  new ResizeObserver(() => { size(); s.resized?.(); s.draw(); }).observe(canvas);
  // Draw only while it is on screen.
  const loop = t => { if (!seen) return; frame(t); s.draw(); requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(loop); }).observe(canvas);
  return s;
}

// A screenshot as a texture with round corners. It keeps its own shape, nothing is cut off.
function texture(src, done) {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d');
    g.beginPath();
    g.roundRect ? g.roundRect(0, 0, c.width, c.height, Math.min(c.width, c.height) * .05) : g.rect(0, 0, c.width, c.height);
    g.clip();
    g.drawImage(img, 0, 0, c.width, c.height);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    done(t, c.width / c.height);
  };
  img.src = src;
}
const card = (w, h) => new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ transparent: true, opacity: 0, side: DoubleSide }));

// ---------- The ring ----------
function ring() {
  const items = all('.all li').filter(li => one('img', li)).map(li => ({ id: li.dataset.id, name: li.dataset.name, tag: li.dataset.tag, src: one('img', li).getAttribute('src') }));
  const box = document.createElement('section');
  box.className = 'ring';
  box.setAttribute('aria-label', 'Projects in 3D');
  box.innerHTML = `<h2>Spin through them</h2><p>Drag sideways. Tap the front one.</p>
    <canvas aria-hidden="true"></canvas>
    <div class="front"><button type="button" class="btn" data-spin="-1" aria-label="Previous project">&lsaquo;</button>
    <div aria-live="polite"><b></b><span></span></div>
    <button type="button" class="btn" data-spin="1" aria-label="Next project">&rsaquo;</button></div>
    <button type="button" class="btn go" data-look>Quick look</button>`;
  one('#work').before(box);
  const canvas = one('canvas', box), s = stage(canvas, 34);
  if (!s) return box.remove();
  const n = items.length, step = Math.PI * 2 / n, R = 7.4, wheel = new Group();
  s.scene.add(wheel);
  const cards = items.map((it, i) => {
    const holder = new Group(), mesh = card(1, 1);
    holder.rotation.y = i * step;
    mesh.position.z = R;
    mesh.userData = { i, ratio: 1 };
    const echo = card(1, 1);
    echo.position.z = R;
    holder.add(mesh, echo);
    wheel.add(holder);
    mesh.userData.echo = echo;
    return mesh;
  });
  const fit = m => {
    const r = m.userData.ratio, w = Math.min(2.7, 2.5 * r), e = m.userData.echo;
    m.scale.set(w, w / r, 1);
    e.scale.set(w, -w / r, 1);
    e.position.y = -w / r - .09;
  };
  let loaded = false;
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting || loaded) return;
    loaded = true;
    o.disconnect();
    items.forEach((it, i) => texture(it.src, (t, ratio) => {
      const m = cards[i];
      m.material.map = t;
      m.material.needsUpdate = true;
      m.userData.echo.material.map = t;
      m.userData.echo.material.needsUpdate = true;
      m.userData.ratio = ratio;
      fit(m);
      gsap.to(m.material, { opacity: 1, duration: .7 });
      s.draw();
    }));
  }, { rootMargin: '600px' }).observe(box);
  // Far enough back that the front card fits a narrow phone.
  s.resized = () => {
    const a = s.camera.aspect, t = Math.tan(17 * Math.PI / 180);
    s.camera.position.set(0, .5, R + Math.max(1.75 / (t * a), 1.62 / t));
    s.camera.lookAt(0, -.4, R - 1.5);
  };

  let turn = 0, goal = 0, held = null, shown = -1, idle = performance.now();
  const front = () => ((Math.round(-goal / step) % n) + n) % n;
  const say = i => {
    if (i === shown) return;
    shown = i;
    one('b', box).textContent = items[i].name;
    one('span', box).textContent = items[i].tag;
  };
  const snap = () => { goal = Math.round(goal / step) * step; };
  const spin = d => { snap(); goal -= d * step; idle = performance.now() + 4000; };
  const look = () => window.peek?.(items[shown].id);
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-spin]');
    if (b) spin(+b.dataset.spin);
    else if (e.target.closest('[data-look]')) look();
  });
  const ray = new Raycaster(), at = new Vector2();
  canvas.addEventListener('pointerdown', e => {
    held = { x: e.clientX, from: e.clientX, goal, moved: false, v: 0, t: e.timeStamp };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!held) return;
    const dx = e.clientX - held.from;
    if (Math.abs(dx) > 8) held.moved = true;
    held.v = (e.clientX - held.x) / Math.max(1, e.timeStamp - held.t);
    held.x = e.clientX;
    held.t = e.timeStamp;
    goal = held.goal + dx / canvas.clientWidth * step * 3;
  });
  const drop = e => {
    if (!held) return;
    const h = held;
    held = null;
    idle = performance.now() + 4000;
    if (e.type === 'pointerup' && !h.moved) {
      const r = canvas.getBoundingClientRect();
      at.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(at, s.camera);
      const hit = ray.intersectObjects(cards)[0];
      if (hit) {
        const i = hit.object.userData.i;
        if (i === shown) look();
        else spin(((i - shown + n * 1.5) % n | 0) - (n >> 1));
      }
      return;
    }
    // A flick carries on for a few cards.
    goal += Math.max(-3, Math.min(3, h.v * 1.6)) * step;
    snap();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  let next = 0;
  s.onframe(t => {
    if (!calm && !held && t > idle && t > next && !document.querySelector('dialog[open]')) { snap(); goal -= step; next = t + 2800; }
    turn += (goal - turn) * (calm ? 1 : .11);
    wheel.rotation.y = turn;
    wheel.rotation.z = calm ? 0 : Math.max(-.07, Math.min(.07, (goal - turn) * .12));
    say(front());
    for (const m of cards) {
      const a = Math.atan2(Math.sin(turn + m.userData.i * step), Math.cos(turn + m.userData.i * step));
      const near = Math.max(0, 1 - Math.abs(a) / step);
      m.position.z = R + near * .7;
      m.material.color.setScalar(.35 + .65 * Math.max(near, 1 - Math.abs(a) / 1.6));
      const e = m.userData.echo;
      e.position.z = m.position.z;
      e.material.color.copy(m.material.color);
      e.material.opacity = m.material.opacity * .16;
    }
  });
  say(0);
}

// ---------- Depth behind the top ----------
function depth() {
  if (calm) return;
  const hero = one('.hero'), canvas = document.createElement('canvas');
  canvas.className = 'depth';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  const s = stage(canvas, 40);
  if (!s) return canvas.remove();
  s.camera.position.z = 10;
  const shots = all('.all li img').map(i => i.getAttribute('src')).filter((_, i) => i % 2 === 0).slice(0, 9);
  // Where each one floats: across, up, away.
  const spots = [[3.2, 3.4, -3], [-3.6, 2.2, -6], [4.4, .2, -7], [-2.4, -.6, -9], [3, -2.6, -4], [-4.2, -3.6, -5], [.6, 4.6, -10], [1.4, -4.8, -8], [6, 2.8, -11]];
  const group = new Group();
  s.scene.add(group);
  const panes = shots.map((src, i) => {
    const m = card(1, 1), [x, y, z] = spots[i];
    m.userData = { x, y, z };
    m.position.set(x, y, z);
    group.add(m);
    texture(src, (t, ratio) => {
      m.material.map = t;
      m.material.needsUpdate = true;
      m.scale.set(ratio > 1 ? 2.6 : 2.6 * ratio, ratio > 1 ? 2.6 / ratio : 2.6, 1);
      gsap.to(m.material, { opacity: innerWidth < 700 ? .08 : .13, duration: 1.6, delay: i * .12 });
    });
    return m;
  });
  const lean = { x: 0, y: 0 };
  const follow = e => gsap.to(lean, { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5, duration: .9, overwrite: true });
  addEventListener('pointermove', follow, { passive: true });
  addEventListener('pointerdown', follow, { passive: true });
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;
    const clamp = v => Math.max(-.5, Math.min(.5, v));
    gsap.to(lean, { x: clamp(e.gamma / 45), y: clamp((e.beta - 45) / 60), duration: .5, overwrite: true });
  });
  s.onframe(t => {
    const fall = Math.min(1.5, scrollY / innerHeight);
    s.camera.position.x = lean.x * 2.2;
    s.camera.position.y = -lean.y * 1.6;
    s.camera.lookAt(0, 0, -5);
    panes.forEach((m, i) => {
      const u = m.userData, w = t / 1000 * .35 + i * 1.7;
      m.position.set(u.x * Math.min(1, s.camera.aspect * 1.1), u.y + Math.sin(w) * .25 + fall * (2 - u.z * .25), u.z + fall * 3);
      m.rotation.set(Math.sin(w * .7) * .12, -u.x * .09 + Math.cos(w * .8) * .18, Math.sin(w * .5) * .04);
    });
  });
  // The window in the name turns a little toward the pointer too.
  const mark = one('.eye');
  const tx = gsap.quickTo(mark, 'rotationY', { duration: .6 }), ty = gsap.quickTo(mark, 'rotationX', { duration: .6 });
  gsap.set(mark, { transformPerspective: 900 });
  hero.addEventListener('pointermove', e => { tx((e.clientX / innerWidth - .5) * 12); ty((.5 - e.clientY / innerHeight) * 8); }, { passive: true });
  hero.addEventListener('pointerleave', () => { tx(0); ty(0); });
}

// ---------- Screenshots swing in as you scroll ----------
function swing() {
  if (calm) return;
  const over = (el, from, trigger = el) => gsap.fromTo(el, { transformPerspective: 1000, ...from },
    { rotationX: 0, rotationY: 0, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger, start: 'top 98%', end: 'top 45%', scrub: .5 } });
  const stripAll = one('.all');
  if (stripAll) over(stripAll, { rotationX: 20, scale: .93, y: 24, transformOrigin: '50% 100%' }, stripAll);
  for (const j of all('.job')) {
    over(one('.strip', j), { rotationX: 32, scale: .86, y: 40, transformOrigin: '50% 100%' }, j);
    const say = one('.say', j);
    if (say) over(say, { rotationY: -14, y: 22, transformOrigin: '0 50%' }, j);
  }
  all('.few article').forEach((a, i) => {
    const pic = a.firstElementChild;
    if (pic) over(pic, { rotationY: i % 2 ? 28 : -28, scale: .9 }, a);
  });
  all('.cert-list li').forEach((li, i) => {
    over(li, { rotationX: -26, rotationY: i % 2 ? 12 : -12, scale: .92, y: 32, transformOrigin: '50% 100%' }, li);
    if (matchMedia('(pointer: fine)').matches) {
      const rx = gsap.quickTo(li, 'rotationX', { duration: .35, ease: 'power2.out' });
      const ry = gsap.quickTo(li, 'rotationY', { duration: .35, ease: 'power2.out' });
      li.addEventListener('pointermove', e => {
        const r = li.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - .5) * 10);
        rx((.5 - (e.clientY - r.top) / r.height) * 10);
      });
      li.addEventListener('pointerleave', () => { rx(0); ry(0); });
    }
  });
  // Pictures that load later move everything down, so measure again.
  let again = 0;
  new ResizeObserver(() => { clearTimeout(again); again = setTimeout(() => ScrollTrigger.refresh(true), 200); }).observe(document.body);
}

// ---------- A paper plane by the message ----------
function plane() {
  const close = one('.close'), send = one('.send');
  const canvas = document.createElement('canvas');
  canvas.className = 'flight';
  canvas.setAttribute('aria-hidden', 'true');
  close.prepend(canvas);
  const s = stage(canvas, 30);
  if (!s) return canvas.remove();
  s.camera.position.set(0, 1.2, 9);
  s.camera.lookAt(0, 0, 0);
  // Nose, tips and keel of a folded sheet. Each face gets its own shade of the text colour.
  const N = [1.6, 0, 0], L = [-1, .15, -1.1], R = [-1, .15, 1.1], C = [-1, .1, 0], K = [-.9, -.55, 0];
  const faces = [[N, L, C, 1], [N, C, R, .78], [N, C, K, .5], [N, K, C, .62]];
  const geo = new BufferGeometry(), shades = [];
  geo.setAttribute('position', new Float32BufferAttribute(faces.flatMap(f => f.slice(0, 3).flat()), 3));
  const paint = () => {
    const ink = new Color(getComputedStyle(document.documentElement).getPropertyValue('--head').trim() || '#f4f4f0');
    const paper = new Color(getComputedStyle(document.body).backgroundColor);
    shades.length = 0;
    for (const f of faces) { const c = paper.clone().lerp(ink, f[3]); for (let i = 0; i < 3; i++) shades.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new Float32BufferAttribute(shades, 3));
    s.draw();
  };
  const body = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  s.scene.add(body);
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  const off = { x: 0, y: 0 };
  const fly = t => {
    const a = calm ? .6 : t / 1700, wide = Math.min(3.4, 2.1 * s.camera.aspect);
    body.position.set(Math.sin(a) * wide + off.x, Math.sin(a * 2) * .35 + off.y, Math.cos(a) * .9);
    body.rotation.set(Math.cos(a) * .55, Math.atan2(Math.sin(a) * .9, Math.cos(a) * wide), Math.cos(a * 2) * .18);
    body.scale.setScalar(.75);
  };
  s.onframe(fly);
  fly(0);
  const launch = () => {
    if (calm || gsap.isTweening(off)) return;
    gsap.timeline()
      .to(off, { x: 14, y: 3, duration: .8, ease: 'power2.in' })
      .set(off, { x: -14, y: -1 })
      .to(off, { x: 0, y: 0, duration: 1.4, ease: 'power3.out' });
  };
  send.addEventListener('click', launch);
  canvas.addEventListener('pointerdown', launch);
}

// ---------- A few more turns ----------
function turns() {
  if (calm) return;
  for (const li of all('.when li, .lines li')) gsap.fromTo(li, { transformPerspective: 800, rotationY: -38, transformOrigin: '0 50%' },
    { rotationY: 0, ease: 'none', scrollTrigger: { trigger: li, start: 'top 100%', end: 'top 68%', scrub: .4 } });
  // Tap the letters after the window and they spin.
  const an = one('.an');
  an.addEventListener('click', () => {
    const letters = all('b', an);
    if (!gsap.isTweening(letters)) gsap.fromTo(letters, { rotationY: 0, transformPerspective: 600 }, { rotationY: 360, duration: .9, stagger: .12, ease: 'back.out(1.2)' });
  });
}

// ---------- A cube of the smaller ones ----------
function cube() {
  const faces = all('.few article').filter(a => one('.shot img', a)).slice(0, 6)
    .map(a => ({ id: a.id, name: one('h3', a).textContent, src: one('.shot img', a).getAttribute('src') }));
  if (faces.length < 6) return;
  const box = document.createElement('div');
  box.className = 'cube';
  box.innerHTML = '<canvas aria-hidden="true"></canvas><p>Turn the cube, tap a side.</p><button type="button" class="btn"></button>';
  one('.few .rows').before(box);
  const canvas = one('canvas', box), label = one('button', box), s = stage(canvas, 32);
  if (!s) return box.remove();
  s.camera.position.set(0, 0, 7.4);
  const skins = faces.map(() => new MeshBasicMaterial({ color: 0x222225 }));
  const die = new Mesh(new BoxGeometry(2, 2, 2), skins);
  die.rotation.set(.35, -.6, 0);
  s.scene.add(die);
  // Each side is a square card with the whole screenshot on it.
  faces.forEach((f, i) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 768;
      g.fillStyle = i % 2 ? '#202024' : '#2a2a2f';
      g.fillRect(0, 0, 768, 768);
      const k = Math.min(700 / img.naturalWidth, 700 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
      g.drawImage(img, (768 - w) / 2, (768 - h) / 2, w, h);
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      skins[i].map = t;
      skins[i].color.set(0xffffff);
      skins[i].needsUpdate = true;
      s.draw();
    };
    img.src = f.src;
  });
  const up = new Vector3(0, 1, 0), side = new Vector3(1, 0, 0), q = new Quaternion();
  const roll = (axis, angle) => die.quaternion.premultiply(q.setFromAxisAngle(axis, angle));
  // Sides come in the order right, left, top, bottom, front, back.
  const normals = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => new Vector3(...v));
  let held = null, speed = { x: 0, y: 0 }, shown = -1;
  const facing = () => {
    let best = 0, z = -2;
    normals.forEach((n, i) => { const v = n.clone().applyQuaternion(die.quaternion).z; if (v > z) { z = v; best = i; } });
    return best;
  };
  const say = () => { const i = facing(); if (i !== shown) { shown = i; label.textContent = faces[i].name; } };
  label.addEventListener('click', () => window.peek?.(faces[shown].id));
  canvas.addEventListener('pointerdown', e => {
    held = { x: e.clientX, y: e.clientY, from: e.clientX, fromY: e.clientY };
    speed = { x: 0, y: 0 };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!held) return;
    speed = { x: (e.clientX - held.x) * .011, y: (e.clientY - held.y) * .011 };
    roll(up, speed.x);
    roll(side, speed.y);
    held.x = e.clientX;
    held.y = e.clientY;
    s.draw();
    say();
  });
  const let_go = e => {
    if (!held) return;
    const tapped = e.type === 'pointerup' && Math.hypot(e.clientX - held.from, e.clientY - held.fromY) < 8;
    held = null;
    if (!tapped) return;
    const r = canvas.getBoundingClientRect(), ray = new Raycaster();
    ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), s.camera);
    const hit = ray.intersectObject(die)[0];
    if (hit) window.peek?.(faces[hit.face.materialIndex].id);
  };
  canvas.addEventListener('pointerup', let_go);
  canvas.addEventListener('pointercancel', let_go);
  s.onframe(() => {
    if (!held) {
      roll(up, speed.x + (calm ? 0 : .0045));
      roll(side, speed.y + (calm ? 0 : .0016));
      speed.x *= .94;
      speed.y *= .94;
    }
    say();
  });
  say();
}

// ---------- A draggable 3D sphere of the tech stack in About ----------
function stackSphere() {
  const lines = one('.about .lines');
  if (!lines) return;
  const box = document.createElement('div');
  box.className = 'globe';
  box.innerHTML = '<canvas aria-hidden="true"></canvas><p>Drag the stack.</p>';
  lines.before(box);
  const canvas = one('canvas', box), s = stage(canvas, 36);
  if (!s) return box.remove();
  s.camera.position.set(0, 0, 7.6);

  const group = new Group();
  s.scene.add(group);

  const wireMat = new LineBasicMaterial({ color: 0x888888, transparent: true, opacity: .18 });
  const wire = new LineSegments(new EdgesGeometry(new IcosahedronGeometry(1.85, 1)), wireMat);
  group.add(wire);

  const tags = ['Go', 'Rust', 'TypeScript', 'Python', 'C#', 'Java', 'PHP', 'C++', 'PostgreSQL', 'MongoDB', 'Redis', 'Docker', 'Linux', 'Nginx', 'Fiber', 'Actix Web', 'ASP.NET', 'React', 'Next.js', 'Flutter'];
  const sprites = [];

  const makeTag = (text, ink, bg) => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 96;
    const g = c.getContext('2d');
    g.font = '700 42px "Archivo", "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.min(296, g.measureText(text).width + 44);
    g.fillStyle = bg;
    g.strokeStyle = ink;
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect ? g.roundRect((320 - w) / 2, 16, w, 64, 32) : g.rect((320 - w) / 2, 16, w, 64);
    g.fill();
    g.globalAlpha = .28;
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.fillText(text, 160, 50);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  };

  const paint = () => {
    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--head').trim() || '#f4f4f0';
    const cardBg = cs.getPropertyValue('--card').trim() || '#1f1f22';
    wireMat.color.set(ink);
    sprites.forEach((sp, i) => {
      sp.material.map?.dispose();
      sp.material.map = makeTag(tags[i], ink, cardBg);
      sp.material.needsUpdate = true;
    });
    s.draw();
  };

  const R = 2.35;
  tags.forEach((text, i) => {
    const phi = Math.acos(1 - (2 * (i + .5)) / tags.length);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const sp = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false }));
    sp.position.set(R * Math.sin(phi) * Math.cos(theta), R * Math.cos(phi), R * Math.sin(phi) * Math.sin(theta));
    sp.scale.set(1.5, .45, 1);
    group.add(sp);
    sprites.push(sp);
  });
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);

  const up = new Vector3(0, 1, 0), side = new Vector3(1, 0, 0), q = new Quaternion(), tmp = new Vector3();
  const roll = (axis, angle) => group.quaternion.premultiply(q.setFromAxisAngle(axis, angle));
  let held = null, speed = { x: 0, y: 0 };

  canvas.addEventListener('pointerdown', e => {
    held = { x: e.clientX, y: e.clientY };
    speed = { x: 0, y: 0 };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!held) return;
    speed = { x: (e.clientX - held.x) * .009, y: (e.clientY - held.y) * .009 };
    roll(up, speed.x);
    roll(side, speed.y);
    held.x = e.clientX;
    held.y = e.clientY;
    s.draw();
  });
  const release = () => { held = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  s.onframe(() => {
    if (!held) {
      roll(up, speed.x + (calm ? 0 : .0038));
      roll(side, speed.y + (calm ? 0 : .0012));
      speed.x *= .94;
      speed.y *= .94;
    }
    for (const sp of sprites) {
      sp.getWorldPosition(tmp);
      const depth = (tmp.z + R) / (2 * R);
      sp.material.opacity = .25 + depth * .75;
      const sc = .78 + depth * .34;
      sp.scale.set(1.5 * sc, .45 * sc, 1);
    }
  });
}

// ---------- Monochrome 3D credential emblem in Certifications ----------
function certStage() {
  const certs = one('#certifications');
  if (!certs) return;
  const list = one('.cert-list', certs);
  if (!list) return;
  const wrap = document.createElement('div');
  wrap.className = 'cert-stage';
  wrap.innerHTML = '<canvas aria-hidden="true"></canvas>';
  list.before(wrap);
  const canvas = one('canvas', wrap), s = stage(canvas, 32);
  if (!s) return wrap.remove();
  s.camera.position.set(0, 0, 6.2);

  const rig = new Group();
  s.scene.add(rig);

  const wireMat = new LineBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: .7 });
  const ringMat = new MeshBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: .32, wireframe: false });
  const coreMat = new MeshBasicMaterial({ color: 0x1f1f22, transparent: true, opacity: .9 });

  const core = new Mesh(new OctahedronGeometry(1.05, 0), coreMat);
  const cage = new LineSegments(new EdgesGeometry(new OctahedronGeometry(1.22, 0)), wireMat);
  const ringA = new Mesh(new TorusGeometry(1.72, .016, 12, 80), ringMat);
  const ringB = new Mesh(new TorusGeometry(2.05, .012, 12, 80), ringMat.clone());
  ringA.rotation.set(Math.PI * .36, .25, 0);
  ringB.rotation.set(-Math.PI * .28, -.4, .4);
  rig.add(core, cage, ringA, ringB);

  const paint = () => {
    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--head').trim() || '#f4f4f0';
    const cardBg = cs.getPropertyValue('--card').trim() || '#1f1f22';
    wireMat.color.set(ink);
    ringA.material.color.set(ink);
    ringB.material.color.set(ink);
    coreMat.color.set(cardBg);
    s.draw();
  };
  paint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);

  const lean = { x: 0, y: 0 };
  wrap.addEventListener('pointermove', e => {
    const r = wrap.getBoundingClientRect();
    gsap.to(lean, { x: (e.clientX - r.left) / r.width - .5, y: (e.clientY - r.top) / r.height - .5, duration: .6, overwrite: true });
  }, { passive: true });
  wrap.addEventListener('pointerleave', () => gsap.to(lean, { x: 0, y: 0, duration: .8, overwrite: true }));

  s.onframe(t => {
    const sec = calm ? .5 : t * .001;
    core.rotation.set(sec * .42 + lean.y * .9, sec * .65 + lean.x * 1.1, 0);
    cage.rotation.set(-sec * .28 + lean.y * .9, sec * .45 + lean.x * 1.1, sec * .12);
    ringA.rotation.z = sec * .38;
    ringB.rotation.z = -sec * .26;
  });
}

ring();
cube();
depth();
swing();
plane();
turns();
stackSphere();
certStage();
