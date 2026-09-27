import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AISLES, FIXTURES, NODES, EDGES, type RoutePlan } from '@/lib/map';
import type { Bay } from '@/lib/demo';
import { SoftwareRenderer } from './software-renderer';

type SceneData = { route?: RoutePlan; selected?: string; closed: string[]; start: string; bays: Bay[]; technical: boolean; playing: boolean; labels: boolean };
type Label = { element: HTMLElement; point: THREE.Vector3; id: string; priority: number };
export type StoreScene = { update: (data: SceneData) => void; zoom: (factor: number) => void; reset: () => void; top: () => void; dispose: () => void };

/** The physical fixtures and routing graph share metre-based world coordinates. */
export function createStoreScene(host: HTMLDivElement, labelHost: HTMLDivElement, onSelect: (id: string) => void): StoreScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#edf2f8');
  let renderer: THREE.WebGLRenderer | SoftwareRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' }); }
  catch { renderer = new SoftwareRenderer(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D supermarket. Drag to rotate; scroll to zoom. Select aisles with the department selector.');
  renderer.domElement.setAttribute('role', 'img');
  const camera = new THREE.OrthographicCamera(-80, 80, 60, -60, .1, 700);
  camera.position.set(112, 143, 175);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(50, 0, 39);
  controls.enableDamping = true;
  controls.dampingFactor = .12;
  controls.minZoom = .65; controls.maxZoom = 3.5;
  controls.minPolarAngle = .05; controls.maxPolarAngle = Math.PI * .43;
  controls.rotateSpeed = .5; controls.zoomSpeed = .7;
  controls.update();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  scene.add(new THREE.HemisphereLight('#ffffff', '#9cacc4', 2.2));
  const sun = new THREE.DirectionalLight('#fff8eb', 3.2);
  sun.position.set(-35, 95, 40); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 100, bottom: -100, near: .1, far: 240 });
  sun.shadow.normalBias = .15; sun.shadow.bias = -.0001;
  sun.target.position.set(50, 0, 39); scene.add(sun, sun.target);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => { if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .76 })); return materials.get(color)!; };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, parent: THREE.Object3D = scene, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material(color)); mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  // Open roof and front wall make the store legible from an overhead camera.
  box(50, -1.1, 39, 102, 1.8, 80, '#d0d9e5');
  box(50, -.12, 39, 100, .25, 78, '#e9e9e6');
  box(50, 2.5, .4, 100, 5, .8, '#ccd6df');
  box(.4, 2, 39, .8, 4, 78, '#d3dde5');
  box(99.6, .5, 39, .8, 1, 78, '#c3cfdb');
  box(50, .45, 77.7, 54, .9, .6, '#c3cfdb');
  box(50, 4.85, .35, 100, .3, 1.1, '#f8fafc');
  const grid = new THREE.GridHelper(100, 50, '#ccd2d5', '#dce0df');
  grid.position.set(50, .025, 39); grid.scale.z = .78; scene.add(grid);
  // Perimeter refrigeration and service fixtures, outside the walkable graph.
  for (let i = 0; i < 12; i++) {
    const x = 7 + i * 7.7;
    box(x, 1.7, 2.2, 6.5, 3.4, 2.1, '#a9b7c4');
    box(x, 1.6, 3.32, 6.15, 2.8, .12, '#d4eaf0');
    for (let j = 0; j < 3; j++) { box(x - 2 + j * 2, 1.6, 3.45, .08, 2.8, .1, '#5c7385'); box(x, .7 + j * .8, 3.35, 6.1, .08, .1, '#f2f6f8'); }
    box(x, 3.5, 2.4, 6.5, .3, 2.5, '#fafcfd');
  }
  const zones = new Map<string, THREE.Mesh>();
  AISLES.forEach(a => {
    const zone = box(a.x + 4.5, .045, a.y + 4.5, 10, .04, 10, a.color, scene, false);
    (zone.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ color: a.color, transparent: true, opacity: .15, roughness: 1 });
    zones.set(a.id, zone);
  });
  const goods: { x: number; y: number; z: number; w: number; h: number; d: number; color: string }[] = [];
  const palettes = [ ['#e7ba40','#df673b','#78a052','#b82736','#f3dc88'], ['#5c9847','#c4c75a','#a44234','#f3c74e'], ['#eaf2f0','#5c9fb7','#4f81ad','#cf7670'], ['#e6c693','#d3944d','#f1dab2'], ['#76aec3','#c3dbdf','#5b9db0'], ['#bc7465','#e7cec0','#ddc7bc'], ['#e1be73','#dd6c44','#f2e6c4','#64917c'], ['#63a1a4','#e8c754','#da7e69','#a48bbb','#ede3d2'] ];
  FIXTURES.forEach((f, fi) => {
    const aisleIndex = AISLES.findIndex(a => a.id === f.aisle), a = AISLES[aisleIndex];
    const fresh = aisleIndex < 2;
    const x = f.x + f.w / 2, z = f.y + f.h / 2;
    box(x, .17, z, 1.5, .3, 9.15, '#75818a');
    box(x, fresh ? .6 : 1.55, z, fresh ? 1.25 : .13, fresh ? .8 : 2.85, 8.9, fresh ? '#b68c60' : '#c9d0d2');
    for (let k = 0; k < (fresh ? 1 : 4); k++) {
      const y = fresh ? 1 : .4 + k * .7;
      box(x, y, z, 1.45, .09, 9, '#f2f3ef');
      for (const side of [-1, 1]) {
        box(x + side * .72, y + .03, z, .045, .12, 8.9, fresh ? '#897457' : '#d1b660', scene, false);
        for (let p = 0; p < 13; p++) {
          const palette = palettes[aisleIndex < 7 ? aisleIndex : 7];
          const height = fresh ? .32 : .35 + ((p + fi + k) % 3) * .06;
          goods.push({ x: x + side * .41, y: y + .06 + height / 2, z: f.y + .4 + p * .66, w: .45, h: height, d: .47, color: palette[(p + fi + k * 2) % palette.length] });
        }
      }
    }
    if (!fresh) {
      box(x, 2.95, z, 1.6, .15, 9.2, '#e8ecee');
      box(x, 1.5, f.y - .05, 1.4, 2.9, .13, a.color);
      box(x, 1.5, f.y + 9.05, 1.4, 2.9, .13, a.color);
    }
  });
  const productMesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: .8 }), goods.length);
  const dummy = new THREE.Object3D();
  goods.forEach((g, i) => { dummy.position.set(g.x, g.y, g.z); dummy.scale.set(g.w, g.h, g.d); dummy.updateMatrix(); productMesh.setMatrixAt(i, dummy.matrix); productMesh.setColorAt(i, new THREE.Color(g.color)); });
  productMesh.castShadow = true; productMesh.receiveShadow = true; scene.add(productMesh);
  // Checkout islands never intersect x=49 or the front cross-aisle at z=72.
  [29, 37, 57, 65].forEach((x, i) => {
    box(x, .75, 68.4, 3.4, 1.5, 4.6, '#bdc7cc');
    box(x, 1.55, 68, 3.6, .18, 5.1, '#edf1ef');
    box(x, 1.69, 67.5, 2.3, .08, 2.8, '#4b5963');
    box(x + 1, 2.05, 70, .12, 1, .12, '#687987');
    box(x + 1, 2.7, 70, 1.25, .75, .15, '#3b4f63');
    box(x + 1, 2.7, 70.1, 1.05, .56, .04, '#57a5f1');
    box(x - 1.15, 1, 71, .55, 2, .55, '#5a94d7');
  });
  const bayGroup = new THREE.Group(); scene.add(bayGroup);
  function cart(x: number, z: number, parent: THREE.Object3D, color = '#548fcc') {
    const g = new THREE.Group(); parent.add(g); g.position.set(x, 0, z);
    box(0, .55, 0, .85, .13, 1.3, '#81919d', g);
    box(0, 1.15, 0, .86, .7, 1.05, color, g);
    box(0, 1.4, .72, .96, .1, .1, '#2f5476', g);
    [-.37, .37].forEach(a => [-.47, .47].forEach(b => box(a, .2, b, .18, .28, .2, '#35495e', g)));
    for (let i = 0; i < 5; i++) box(0, 1.15, -.48 + i * .24, .91, .045, .025, '#cfdfeb', g, false);
    return g;
  }
  [12, 91].forEach(x => {
    box(x, .06, 75, 12, .1, 5, '#d3e5fa');
    box(x - 5, 1.25, 75, 1, 2.5, 1, '#2676df');
    box(x - 5, 2.4, 75.5, .8, .65, .12, '#102e59');
  });
  // Sculptural plants soften the perimeter without occupying routes.
  [8, 24, 40, 56].forEach(z => {
    box(97, .6, z, 1.7, 1.2, 1.7, '#a7afb8');
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), material('#6c8f73'));
    foliage.position.set(97, 2.2, z); foliage.castShadow = true; scene.add(foliage);
  });
  // Batch static shelf parts by material to keep GPU draw calls small.
  const batches = new Map<THREE.Material, THREE.Mesh[]>();
  const zoneMeshes = new Set(zones.values());
  scene.children.slice().forEach(object => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || object.geometry !== geometry || zoneMeshes.has(object) || Array.isArray(object.material)) return;
    const group = batches.get(object.material) ?? []; group.push(object); batches.set(object.material, group);
  });
  batches.forEach((meshes, mat) => {
    const batch = new THREE.InstancedMesh(geometry, mat, meshes.length);
    meshes.forEach((mesh, i) => { mesh.updateMatrix(); batch.setMatrixAt(i, mesh.matrix); scene.remove(mesh); });
    batch.castShadow = true; batch.receiveShadow = true; scene.add(batch);
  });
  const labels: Label[] = [];
  function label(id: string, title: string, x: number, y: number, z: number, priority: number, station = false) {
    const el = document.createElement(station ? 'span' : 'button'); el.className = station ? 'scene-label station-label' : 'scene-label'; el.textContent = title;
    if (station) { el.style.pointerEvents = 'none'; } else { el.setAttribute('type', 'button'); el.setAttribute('aria-label', `${id} ${title}`); el.onclick = () => onSelect(id); }
    labelHost.appendChild(el); labels.push({ element: el, point: new THREE.Vector3(x, y, z), id, priority });
  }
  AISLES.forEach((a, i) => label(a.id, a.short, a.x + 4.5, 4.4, a.y + 4.5, [0, 2, 5, 6, 10, 12, 16, 21].includes(i) ? 2 : 0));
  label('entrance', 'SmartKart · Entrance', 12, 2.3, 77, 4, true);
  label('checkout', 'Checkout', 49, 1.5, 69.4, 4, true);
  label('exit', 'SmartKart · Exit', 91, 2.3, 77, 4, true);
  let routeGroup = new THREE.Group(); scene.add(routeGroup);
  let data: SceneData = { closed: [], start: 'entrance', bays: [], technical: false, playing: false, labels: true };
  let points: THREE.Vector3[] = [], lengths: number[] = [], total = 0;
  const previewCart = cart(4, 72, scene, '#267ef4'); previewCart.scale.setScalar(1.45); previewCart.visible = false;
  let width = 1, height = 1, fitHeight = 110, frame = 0, elapsed = 0, previous = 0, visible = true, disposed = false, dirty = true, lastDraw = 0;
  controls.addEventListener('change', () => { dirty = true; });
  const projected = new THREE.Vector3();
  const raycaster = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let pointerStart = [0, 0];
  const down = (e: PointerEvent) => { pointerStart = [e.clientX, e.clientY]; };
  const up = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - pointerStart[0], e.clientY - pointerStart[1]) > 6) return;
    const rect = host.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1), camera);
    if (raycaster.ray.intersectPlane(floor, hit)) { const a = AISLES.find(a => hit.x >= a.x && hit.x <= a.x + a.w && hit.z >= a.y && hit.z <= a.y + a.h); if (a) onSelect(a.id); }
  };
  renderer.domElement.addEventListener('pointerdown', down); renderer.domElement.addEventListener('pointerup', up);
  function resize() {
    dirty = true;
    width = host.clientWidth || 800; height = host.clientHeight || 520;
    const aspect = width / height; renderer.setSize(width, height);
    camera.updateMatrixWorld();
    const corners = [[0, 0], [100, 0], [0, 78], [100, 78]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(camera.matrixWorldInverse));
    const dx = Math.max(...corners.map(p => p.x)) - Math.min(...corners.map(p => p.x));
    const dy = Math.max(...corners.map(p => p.y)) - Math.min(...corners.map(p => p.y));
    fitHeight = Math.max(dy + 10, (dx + 10) / aspect) * 1.1;
    camera.left = -fitHeight * aspect / 2; camera.right = fitHeight * aspect / 2; camera.top = fitHeight / 2; camera.bottom = -fitHeight / 2; camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize); observer.observe(host);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }); visibility.observe(host);
  function reset() { camera.position.set(112, 143, 175); controls.target.set(50, 0, 39); camera.zoom = 1; controls.enableRotate = true; controls.update(); resize(); }
  function update(next: SceneData) {
    dirty = true;
    data = next;
    zones.forEach((mesh, id) => { const mat = mesh.material as THREE.MeshStandardMaterial; mat.color.set(id === next.selected ? '#479aff' : AISLES.find(a => a.id === id)!.color); mat.opacity = id === next.selected ? .65 : .15; });
    routeGroup.traverse(object => { if (object instanceof THREE.Mesh && object.geometry !== geometry) object.geometry.dispose(); });
    scene.remove(routeGroup); routeGroup = new THREE.Group(); scene.add(routeGroup);
    const line = (p: THREE.Vector3, q: THREE.Vector3, color: string, thickness: number, y: number) => {
      const length = p.distanceTo(q); if (!length) return;
      const mesh = box((p.x + q.x) / 2, y, (p.z + q.z) / 2, thickness, .045, length, color, routeGroup, false); mesh.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    };
    points = (next.route?.nodes ?? []).map(id => new THREE.Vector3(NODES[id].x, .14, NODES[id].y)); lengths = []; total = 0;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], length = p.distanceTo(q); total += length; lengths.push(total);
      line(p, q, '#b5d4ff', .9, .095); line(p, q, '#2f7cef', .38, .14);
      for (let d = .5; d < length; d += 1.8) line(p.clone().lerp(q, d / length), p.clone().lerp(q, Math.min(length, d + .65) / length), '#f9fcff', .13, .17);
    }
    if (next.technical) EDGES.filter(e => !next.closed.includes(e.id)).forEach(e => line(new THREE.Vector3(NODES[e.a].x, 0, NODES[e.a].y), new THREE.Vector3(NODES[e.b].x, 0, NODES[e.b].y), '#859eae', .12, .075));
    next.closed.forEach(id => { const e = EDGES.find(e => e.id === id); if (e) line(new THREE.Vector3(NODES[e.a].x, 0, NODES[e.a].y), new THREE.Vector3(NODES[e.b].x, 0, NODES[e.b].y), '#ed8052', .8, .22); });
    const pos = NODES[next.start] ?? NODES.entrance;
    const circle = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .15, 24), material('#2f7cef')); circle.position.set(pos.x, .25, pos.y); routeGroup.add(circle);
    next.route?.stops.forEach(id => { const p = NODES[id]; const marker = box(p.x, .2, p.y, 1.1, .15, 1.1, '#ffffff', routeGroup, false); marker.rotation.y = Math.PI / 4; });
    bayGroup.clear();
    next.bays.forEach((b, i) => { const x = i < 3 ? 9 + i * 3.1 : 88 + (i - 3) * 4; box(x, .15, 75, 2.2, .2, 2.8, b.maintenance ? '#edb16e' : '#89b2e7', bayGroup); if (b.cart) cart(x, 75, bayGroup); });
    elapsed = 0;
  }
  function render(timestamp: number) {
    if (disposed) return; frame = requestAnimationFrame(render);
    const delta = Math.min((timestamp - previous) / 1000, .08); previous = timestamp;
    if (!visible || document.hidden) return;
    controls.update(); previewCart.visible = data.playing && points.length > 1;
    const still = reducedMotion.matches || document.documentElement.classList.contains('reduce-motion');
    if (previewCart.visible) {
      if (!still) { elapsed += delta * 5; dirty = true; }
      const distance = elapsed % (total || 1), i = lengths.findIndex(l => l >= distance), before = i > 0 ? lengths[i - 1] : 0;
      if (i >= 0) { previewCart.position.copy(points[i]).lerp(points[i + 1], (distance - before) / (lengths[i] - before)); previewCart.rotation.y = Math.atan2(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z); }
    }
    if (!dirty || (renderer instanceof SoftwareRenderer && timestamp - lastDraw < 70)) return;
    renderer.render(scene, camera); dirty = false; lastDraw = timestamp;
    const occupied: { x: number; y: number; w: number; h: number }[] = [];
    const ordered = [...labels].sort((a, b) => (b.id === data.selected ? 10 : b.priority) - (a.id === data.selected ? 10 : a.priority));
    ordered.forEach(l => {
      const el = l.element; const selected = l.id === data.selected;
      const allowed = l.priority === 4 || selected || (data.labels && (l.priority > 0 || camera.zoom > 1.7));
      projected.copy(l.point).project(camera); const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2;
      const w = l.element.offsetWidth || 95, h = 28;
      const overlaps = occupied.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 5 && Math.abs(o.y - y) < (o.h + h) / 2 + 4);
      const show = allowed && (!overlaps || selected) && x > 35 && x < width - 35 && y > 54 && y < height - 68 && projected.z < 1;
      el.style.visibility = show ? 'visible' : 'hidden'; el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; el.classList.toggle('selected', selected);
      if (show) occupied.push({ x, y, w, h });
    });
  }
  resize(); frame = requestAnimationFrame(render);
  return { update, reset, zoom: factor => { camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, .65, 3.5); camera.updateProjectionMatrix(); }, top: () => { camera.position.set(50, 175, 39.1); controls.target.set(50, 0, 39); controls.enableRotate = false; controls.update(); resize(); }, dispose: () => {
    disposed = true; cancelAnimationFrame(frame); observer.disconnect(); visibility.disconnect(); controls.dispose();
    renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointerup', up);
    scene.traverse(object => { if (object instanceof THREE.Mesh) { if (object.geometry !== geometry) object.geometry.dispose(); if (!Array.isArray(object.material) && ![...materials.values()].includes(object.material)) object.material.dispose(); } });
    geometry.dispose(); materials.forEach(m => m.dispose()); renderer.dispose(); renderer.domElement.remove(); labelHost.replaceChildren();
  } };
}
