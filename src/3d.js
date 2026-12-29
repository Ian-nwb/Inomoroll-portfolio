// The 3D layer: a ring of projects, depth behind the top, screenshots that swing in.
// Everything here is extra. Without it the page reads the same.
import { WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, Raycaster, Vector2, DoubleSide } from 'three';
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
    holder.add(mesh);
    wheel.add(holder);
    return mesh;
  });
  const fit = m => { const r = m.userData.ratio, w = Math.min(2.7, 2.5 * r); m.scale.set(w, w / r, 1); };
  let loaded = false;
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting || loaded) return;
    loaded = true;
    o.disconnect();
    items.forEach((it, i) => texture(it.src, (t, ratio) => {
      const m = cards[i];
      m.material.map = t;
      m.material.needsUpdate = true;
      m.userData.ratio = ratio;
      fit(m);
      gsap.to(m.material, { opacity: 1, duration: .7 });
      s.draw();
    }));
  }, { rootMargin: '600px' }).observe(box);
  // Far enough back that the front card fits a narrow phone.
  s.resized = () => {
    const a = s.camera.aspect, t = Math.tan(17 * Math.PI / 180);
    s.camera.position.set(0, .9, R + Math.max(1.75 / (t * a), 1.62 / t));
    s.camera.lookAt(0, 0, R - 1.5);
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
    say(front());
    for (const m of cards) {
      const a = Math.atan2(Math.sin(turn + m.userData.i * step), Math.cos(turn + m.userData.i * step));
      const near = Math.max(0, 1 - Math.abs(a) / step);
      m.position.z = R + near * .7;
      m.material.color.setScalar(.35 + .65 * Math.max(near, 1 - Math.abs(a) / 1.6));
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
      gsap.to(m.material, { opacity: .13, duration: 1.6, delay: i * .12 });
    });
    return m;
  });
  const lean = { x: 0, y: 0 };
  const follow = e => gsap.to(lean, { x: e.clientX / innerWidth - .5, y: e.clientY / innerHeight - .5, duration: .9, overwrite: true });
  addEventListener('pointermove', follow, { passive: true });
  addEventListener('pointerdown', follow, { passive: true });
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
  for (const j of all('.job')) over(one('.strip', j), { rotationX: 32, scale: .86, y: 40, transformOrigin: '50% 100%' }, j);
  all('.few article').forEach((a, i) => {
    const pic = a.firstElementChild;
    if (pic) over(pic, { rotationY: i % 2 ? 28 : -28, scale: .9 }, a);
  });
  // Pictures that load later move everything down, so measure again.
  let again = 0;
  new ResizeObserver(() => { clearTimeout(again); again = setTimeout(() => ScrollTrigger.refresh(true), 200); }).observe(document.body);
}

ring();
depth();
swing();
