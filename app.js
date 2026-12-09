import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

/* ────────────────────────────────────────────────────────────
   Library data
   ──────────────────────────────────────────────────────────── */

const CDN = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/';

const PACKS = [
  {
    id: 'robot-expressive',
    name: 'RobotExpressive',
    file: 'RobotExpressive.glb',
    path: 'RobotExpressive/RobotExpressive.glb',
    size: '453 KB', kb: 453, meshes: 14, skins: 2, nodes: 74,
    note: 'Expressive character rig with looping locomotion and one-shot gestures.',
    clips: [
      ['Dance', 3.33], ['Death', 0.96], ['Idle', 3.33], ['Jump', 0.71],
      ['No', 1.67], ['Punch', 0.83], ['Running', 0.96], ['Sitting', 0.42],
      ['Standing', 0.42], ['ThumbsUp', 1.58], ['Walking', 0.96], ['WalkJump', 0.83],
      ['Wave', 1.83], ['Yes', 1.67],
    ],
  },
  {
    id: 'soldier',
    name: 'Soldier',
    file: 'Soldier.glb',
    path: 'Soldier.glb',
    size: '2.1 MB', kb: 2110, meshes: 2, skins: 2, nodes: 68,
    note: 'Low-poly soldier with a four-clip locomotion set.',
    clips: [['Idle', 1.97], ['Run', 0.7], ['TPose', 0.03], ['Walk', 1.03]],
  },
  {
    id: 'xbot',
    name: 'Xbot',
    file: 'Xbot.glb',
    path: 'Xbot.glb',
    size: '2.8 MB', kb: 2861, meshes: 2, skins: 1, nodes: 70,
    note: 'Mixamo-style mannequin — useful as a retargeting baseline.',
    clips: [
      ['agree', 1.83], ['headShake', 2.57], ['idle', 2.5], ['run', 0.7],
      ['sad_pose', 0.07], ['sneak_pose', 0.07], ['walk', 0.97],
    ],
  },
  {
    id: 'michelle',
    name: 'Michelle',
    file: 'Michelle.glb',
    path: 'Michelle.glb',
    size: '3.1 MB', kb: 3200, meshes: 1, skins: 1, nodes: 67,
    note: 'Full-length samba loop — the longest clip in the library.',
    clips: [['SambaDance', 18.23], ['TPose', 0.07]],
  },
  {
    id: 'horse',
    name: 'Horse',
    file: 'Horse.glb',
    path: 'Horse.glb',
    size: '178 KB', kb: 178, meshes: 1, skins: 0, nodes: 1,
    note: 'Morph-target gallop baked into a single mesh.',
    clips: [['horse_A_', 1.5]],
  },
  {
    id: 'flamingo',
    name: 'Flamingo',
    file: 'Flamingo.glb',
    path: 'Flamingo.glb',
    size: '76 KB', kb: 76, meshes: 1, skins: 0, nodes: 1,
    note: 'Wing-flap cycle, morph-target driven, 1.4 s loop.',
    clips: [['flamingo_flyA_', 1.4]],
  },
  {
    id: 'parrot',
    name: 'Parrot',
    file: 'Parrot.glb',
    path: 'Parrot.glb',
    size: '95 KB', kb: 95, meshes: 1, skins: 0, nodes: 1,
    note: 'Compact flying loop, ideal for instanced swarms.',
    clips: [['parrot_A_', 1.2]],
  },
];

/* per-model presentation tweaks after auto-normalisation */
const TWEAKS = {
  soldier: { rotY: Math.PI, foot: 0.05 },
  xbot: { rotY: Math.PI, foot: 0.05 },
  michelle: { foot: 0.03 },
  horse: { lift: -0.06, height: 1.5, dist: 4.6, camY: 0.85 },
  parrot: { lift: 0.52, height: 1.3, dist: 3.9, camY: 0.92 },
  flamingo: { lift: 0.52, height: 1.3, dist: 4.2, camY: 0.92 },
};

const flatClips = [];
PACKS.forEach((p) => p.clips.forEach((c, i) => flatClips.push({ pack: p, name: c[0], dur: c[1], index: i })));

/* ────────────────────────────────────────────────────────────
   DOM
   ──────────────────────────────────────────────────────────── */

const $ = (id) => document.getElementById(id);
const els = {
  tree: $('tree'), search: $('search'), fileCount: $('fileCount'),
  crumbFile: $('crumbFile'), crumbClip: $('crumbClip'), badgeRig: $('badgeRig'),
  canvas: $('scene'), wrap: $('canvasWrap'), loader: $('loader'),
  loaderFile: $('loaderFile'), loaderFill: $('loaderFill'),
  play: $('play'), prev: $('prev'), next: $('next'),
  nowName: $('nowName'), nowMeta: $('nowMeta'), tNow: $('tNow'), tEnd: $('tEnd'),
  scrub: $('scrub'), ticks: $('ticks'),
  loop: $('loop'), orbit: $('orbit'), grid: $('grid'),
  insTitle: $('insTitle'), insSub: $('insSub'), clipIndex: $('clipIndex'),
  specDur: $('specDur'), specTracks: $('specTracks'), specKeys: $('specKeys'), specLoop: $('specLoop'),
  specFile: $('specFile'), specSize: $('specSize'), specRig: $('specRig'), specMeshes: $('specMeshes'),
  dlLink: $('dlLink'), copyUrl: $('copyUrl'), copyCode: $('copyCode'), codeBlock: $('codeBlock'),
  toast: $('toast'), browseToggle: $('browseToggle'), library: $('library'),
};

/* ────────────────────────────────────────────────────────────
   State
   ──────────────────────────────────────────────────────────── */

const state = {
  packId: PACKS[0].id,
  clipIndex: 0,
  playing: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  speed: 1,
  loop: true,
  autoOrbit: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  showGrid: true,
  airborne: false,
  query: '',
};

const cache = new Map(); // packId → Promise<gltf>
let current = null; // { pack, clip, gltf, action, mixer, root, duration }

/* ────────────────────────────────────────────────────────────
   Three.js scene
   ──────────────────────────────────────────────────────────── */

let renderer, scene, camera, controls, modelRoot, gridObj, ringInner, ringOuter, glow;
let lastFramedPack = null;
let clock;

function initScene() {
  renderer = new THREE.WebGLRenderer({
    canvas: els.canvas, antialias: true, alpha: true, powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  camera.position.set(2.9, 2.05, 4.15);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.88, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1.3;
  controls.maxDistance = 9;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.autoRotate = state.autoOrbit;
  controls.autoRotateSpeed = 0.9;
  controls.update();

  // lighting
  const hemi = new THREE.HemisphereLight(0xd6e6de, 0x0a0c0a, 0.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.8);
  key.position.set(3.2, 5.2, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 18;
  key.shadow.camera.left = -3.6;
  key.shadow.camera.right = 3.6;
  key.shadow.camera.top = 3.6;
  key.shadow.camera.bottom = -3.6;
  key.shadow.bias = -0.0008;
  key.shadow.radius = 4;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xc6f45a, 0.5);
  rim.position.set(-3.4, 2.6, -3.6);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0x86b6ff, 0.55);
  fill.position.set(-2.6, 1.2, 3.4);
  scene.add(fill);

  // environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // stage floor
  const floorGeo = new THREE.CircleGeometry(3.4, 72);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d0b, roughness: 1, metalness: 0,
    transparent: true, alphaMap: radialAlpha('#ffffff', '#000000'), depthWrite: false,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;
  scene.add(floor);

  gridObj = new THREE.GridHelper(14, 14, 0x2e3632, 0x1c211f);
  gridObj.material.transparent = true;
  gridObj.material.opacity = 0.38;
  gridObj.material.depthWrite = false;
  scene.add(gridObj);

  ringInner = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.205, 128),
    new THREE.MeshBasicMaterial({ color: 0xc6f45a, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.003;
  scene.add(ringInner);

  ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(1.98, 1.99, 128),
    new THREE.MeshBasicMaterial({ color: 0xc6f45a, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
  );
  ringOuter.rotation.x = -Math.PI / 2;
  ringOuter.position.y = 0.003;
  scene.add(ringOuter);

  glow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 5.2),
    new THREE.MeshBasicMaterial({
      map: radialTexture(), transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.002;
  scene.add(glow);

  modelRoot = new THREE.Group();
  scene.add(modelRoot);

  clock = new THREE.Clock();

  const ro = new ResizeObserver(resize);
  ro.observe(els.wrap);
  resize();

  animate();
}

function radialAlpha(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.22, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
}

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  g.addColorStop(0, 'rgba(198,244,90,0.16)');
  g.addColorStop(0.45, 'rgba(198,244,90,0.05)');
  g.addColorStop(1, 'rgba(198,244,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function resize() {
  const w = els.wrap.clientWidth;
  const h = els.wrap.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

let lastFrameAt = 0;

function drawFrame(dt) {
  if (current && state.playing) {
    current.mixer.update(dt * state.speed);
    updateTimeline();
  }
  controls.update();
  renderer.render(scene, camera);
  lastFrameAt = performance.now();
}

// Headless / backgrounded tabs can suspend rAF; keep the stage alive regardless.
setInterval(() => {
  if (!renderer || performance.now() - lastFrameAt < 400) return;
  if (!document.querySelector('.canvas-wrap')) return;
  drawFrame(Math.min(clock.getDelta(), 0.05));
}, 250);

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (current) {
    if (state.playing) {
      current.mixer.update(dt * state.speed);
      updateTimeline();
    }
    if (state.autoOrbit && !controls.userRotating) controls.autoRotate = true;
  }

  controls.update();
  renderer.render(scene, camera);
  lastFrameAt = performance.now();
}

/* ────────────────────────────────────────────────────────────
   Loading + selection
   ──────────────────────────────────────────────────────────── */

const loader = new GLTFLoader();

function loadPack(pack) {
  if (!cache.has(pack.id)) {
    const p = new Promise((resolve, reject) => {
      loader.load(
        CDN + pack.path,
        (gltf) => resolve(gltf),
        (evt) => {
          if (evt.lengthComputable && evt.total) {
            els.loaderFill.style.width = Math.round((evt.loaded / evt.total) * 100) + '%';
          }
        },
        (err) => reject(err)
      );
    });
    p.catch(() => cache.delete(pack.id));
    cache.set(pack.id, p);
  }
  return cache.get(pack.id);
}

function showLoader(pack) {
  els.loaderFile.textContent = pack.file;
  els.loaderFill.style.width = '6%';
  els.loader.hidden = false;
}
function hideLoader() { els.loader.hidden = true; }

async function selectClip(packId, clipIndex, opts = {}) {
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];
  clipIndex = Math.max(0, Math.min(clipIndex, pack.clips.length - 1));
  const [clipName, dur] = pack.clips[clipIndex];

  state.packId = pack.id;
  state.clipIndex = clipIndex;

  renderTree();
  renderMeta(pack, clipName, clipIndex, null);

  if (window.innerWidth <= 820 && els.library.classList.contains('open')) {
    els.library.classList.remove('open');
    els.browseToggle.setAttribute('aria-expanded', 'false');
    els.browseToggle.textContent = 'Library';
  }
  els.crumbFile.textContent = pack.file.toLowerCase();
  els.crumbClip.textContent = clipName;
  els.nowName.textContent = clipName;
  els.badgeRig.textContent = pack.skins > 0 ? 'SKINNED' : 'MORPH';
  els.tEnd.textContent = fmt(dur);
  els.tNow.textContent = fmt(0);
  els.scrub.value = 0;
  els.ticks.innerHTML = '';
  if (!opts.silent) writeHash(pack.id, clipName);

  let gltf;
  if (!cache.has(pack.id)) {
    showLoader(pack);
  } else {
    gltf = await cache.get(pack.id).catch(() => null);
    if (!gltf) { showLoader(pack); }
  }

  try {
    gltf = gltf || (await loadPack(pack));
  } catch (err) {
    hideLoader();
    console.error(err);
    toast('Could not load ' + pack.file);
    return;
  }
  hideLoader();

  // bail if the user has already picked something else
  if (state.packId !== pack.id || state.clipIndex !== clipIndex) return;

  buildModel(pack, gltf, clipName, clipIndex);
}


/* Bounding box that ignores skinned-mesh geometry (bind-space bounds run huge).
   Bones give the true rig extent; plain meshes are measured directly. */
function measureModel(root) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  let found = false;
  root.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton && o.skeleton.bones.length) {
      o.skeleton.bones.forEach((b) => { box.expandByPoint(b.getWorldPosition(v)); found = true; });
    } else if (o.isMesh) {
      box.expandByObject(o); found = true;
    }
  });
  if (!found || box.isEmpty()) box.setFromObject(root);
  return box;
}

function buildModel(pack, gltf, clipName, clipIndex) {
  // clear previous
  if (current) {
    current.mixer.stopAllAction();
    current.mixer.uncacheRoot(current.root);
  }
  modelRoot.clear();

  const tweak = TWEAKS[pack.id] || {};
  const root = cloneSkeleton(gltf.scene);

  // wrap in a holder so we never flatten the file's own internal scale
  const holder = new THREE.Group();
  holder.add(root);
  if (tweak.rotY) holder.rotation.y = tweak.rotY;
  holder.updateWorldMatrix(true, true);

  let box = measureModel(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetH = tweak.height || 1.72;
  const scale = size.y > 0.0001 ? targetH / size.y : 1;
  holder.scale.setScalar(scale);
  holder.updateWorldMatrix(true, true);

  box = measureModel(root);
  holder.position.y = -box.min.y + (tweak.lift || 0) + (tweak.foot || 0);

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { m.side = THREE.FrontSide; });
      }
    }
  });

  modelRoot.add(holder);

  const mixer = new THREE.AnimationMixer(root);
  const clip = gltf.animations.find((a) => a.name === clipName) || gltf.animations[clipIndex] || gltf.animations[0];

  const action = mixer.clipAction(clip);
  action.setLoop(state.loop ? THREE.LoopRepeat : THREE.LoopOnce, state.loop ? Infinity : 1);
  action.clampWhenFinished = !state.loop;
  action.play();

  current = { pack, clip, gltf, action, mixer, root: holder, duration: clip.duration };

  // reframe the camera when the file changes
  const airborne = (tweak.lift || 0) > 0.4;
  state.airborne = airborne;
  ringInner.visible = state.showGrid && !airborne;
  ringOuter.visible = state.showGrid && !airborne;
  gridObj.visible = state.showGrid && !airborne;
  els.grid.disabled = airborne;
  els.grid.setAttribute('aria-pressed', String(state.showGrid && !airborne));

  if (lastFramedPack !== pack.id) {
    lastFramedPack = pack.id;
    controls.target.set(0, tweak.camY || 0.88, 0);
    const narrow = els.wrap.clientWidth < 520;
    const dist = (tweak.dist || 5.9) * (narrow ? 0.8 : 1);
    const dir = new THREE.Vector3(0.62, 0.46, 0.9).normalize().multiplyScalar(dist);
    camera.position.copy(controls.target).add(dir);
    controls.update();
  }

  state.playing ? setPlayState(true) : setPlayState(false);

  renderMeta(pack, clipName, clipIndex, clip);
  buildTicks(clip);
  updateTimeline();

  // paint once right away so the model is visible even if rAF is throttled
  renderer.render(scene, camera);
  lastFrameAt = performance.now();
}

/* ────────────────────────────────────────────────────────────
   UI rendering
   ──────────────────────────────────────────────────────────── */

function renderTree() {
  const q = state.query.trim().toLowerCase();
  const openState = new Map();
  els.tree.querySelectorAll('.pack').forEach((el) => openState.set(el.dataset.pack, el.dataset.open === 'true'));

  let visibleFiles = 0;
  const frag = document.createDocumentFragment();

  PACKS.forEach((pack) => {
    const clips = pack.clips
      .map((c, i) => ({ name: c[0], dur: c[1], i }))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || pack.name.toLowerCase().includes(q) || pack.file.toLowerCase().includes(q));

    if (!clips.length) return;
    visibleFiles++;

    const isActive = pack.id === state.packId;
    const open = q ? true : (openState.has(pack.id) ? openState.get(pack.id) : isActive);

    const wrap = document.createElement('div');
    wrap.className = 'pack';
    wrap.dataset.pack = pack.id;
    wrap.dataset.open = String(open);
    wrap.dataset.active = String(isActive);

    const head = document.createElement('button');
    head.className = 'pack-head';
    head.type = 'button';
    head.setAttribute('aria-expanded', String(open));
    head.innerHTML = `
      <svg class="pack-caret" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 3.5 5 6.5 7.5 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
      <svg class="pack-icon" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true"><path d="M7 1.4 12.6 4.7v4.6L7 12.6 1.4 9.3V4.7Z" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M1.5 4.8 7 8l5.5-3.2M7 8v4.5" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".6"/></svg>
      <span class="pack-name">${pack.file.toLowerCase()}</span>
      <span class="pack-meta">${clips.length}${q && clips.length !== pack.clips.length ? '/' + pack.clips.length : ''} · ${pack.size}</span>`;

    head.addEventListener('click', () => {
      const isOpen = wrap.dataset.open === 'true';
      wrap.dataset.open = String(!isOpen);
      head.setAttribute('aria-expanded', String(!isOpen));
      if (!isOpen && !isActive) {
        selectClip(pack.id, 0);
      }
    });

    const list = document.createElement('div');
    list.className = 'clips';
    list.setAttribute('role', 'list');

    clips.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'clip';
      btn.type = 'button';
      btn.setAttribute('role', 'listitem');
      const isCur = isActive && c.i === state.clipIndex;
      if (isCur) btn.setAttribute('aria-current', 'true');
      btn.innerHTML = `
        <span class="clip-idx">${String(c.i + 1).padStart(2, '0')}</span>
        <span class="clip-name">${c.name}</span>
        <span class="clip-dur">${c.dur.toFixed(2)}s</span>`;
      btn.addEventListener('click', () => selectClip(pack.id, c.i));
      list.appendChild(btn);
    });

    wrap.appendChild(head);
    wrap.appendChild(list);
    frag.appendChild(wrap);
  });

  els.tree.innerHTML = '';
  if (!visibleFiles) {
    els.tree.innerHTML = '<p class="tree-empty">No clips match <b>' + escapeHtml(state.query) + '</b>.<br>Try “walk”, “dance” or “idle”.</p>';
  } else {
    els.tree.appendChild(frag);
  }
  els.fileCount.textContent = `${visibleFiles} file${visibleFiles === 1 ? '' : 's'}`;

  const cur = els.tree.querySelector('[aria-current="true"]');
  if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
}

function renderMeta(pack, clipName, clipIndex, clip) {
  const flatIndex = flatClips.findIndex((f) => f.pack.id === pack.id && f.name === clipName);
  const total = flatClips.length;

  els.nowName.textContent = clipName;
  els.insTitle.textContent = clipName;
  els.insSub.textContent = `${pack.name} · ${pack.file.toLowerCase()}`;
  els.clipIndex.textContent = `${String(flatIndex + 1).padStart(2, '0')} / ${total}`;

  const dur = clip ? clip.duration : pack.clips[clipIndex][1];
  els.specDur.textContent = dur.toFixed(2) + ' s';
  els.nowMeta.textContent = `${dur.toFixed(2)}s · ${clip ? clip.tracks.length : '—'} tracks`;
  els.tEnd.textContent = fmt(dur);

  if (clip) {
    const keys = clip.tracks.reduce((sum, t) => sum + t.times.length, 0);
    els.specTracks.textContent = String(clip.tracks.length);
    els.specKeys.textContent = keys.toLocaleString();
  } else {
    els.specTracks.textContent = '—';
    els.specKeys.textContent = '—';
  }
  els.specLoop.textContent = state.loop ? 'repeat' : 'once';

  els.specFile.textContent = pack.file;
  els.specSize.textContent = pack.size;
  els.specRig.textContent = pack.skins > 0 ? `skinned · ${pack.skins} skin${pack.skins > 1 ? 's' : ''}` : 'morph targets';
  els.specMeshes.textContent = String(pack.meshes);

  els.dlLink.href = CDN + pack.path;
  els.codeBlock.innerHTML = codeSnippet(pack, clipIndex, clipName);
}

function codeSnippet(pack, index, clipName) {
  const url = CDN + pack.path;
  return [
    `<span class="k">import</span> * <span class="k">as</span> THREE <span class="k">from</span> <span class="s">'three'</span>;`,
    `<span class="k">import</span> { GLTFLoader } <span class="k">from</span> <span class="s">'three/addons/loaders/GLTFLoader.js'</span>;`,
    ``,
    `<span class="c">// ${pack.file.toLowerCase()} — ${pack.clips.length} ${pack.clips.length === 1 ? 'clip' : 'clips'}</span>`,
    `<span class="k">const</span> gltf = <span class="k">await</span> <span class="k">new</span> GLTFLoader()`,
    `  .loadAsync(<span class="s">'${escapeHtml(url)}'</span>);`,
    ``,
    `<span class="k">const</span> mixer = <span class="k">new</span> THREE.AnimationMixer(gltf.scene);`,
    `<span class="k">const</span> clip = gltf.animations[<span class="n">${index}</span>]; <span class="c">// ${escapeHtml(clipName)}</span>`,
    ``,
    `mixer.clipAction(clip).play();`,
    ``,
    `<span class="k">function</span> tick(dt) {`,
    `  mixer.update(dt);`,
    `  renderer.render(scene, camera);`,
    `}`,
  ].join('\n');
}

function buildTicks(clip) {
  els.ticks.innerHTML = '';
  if (!clip) return;
  // pick the sparsest track so ticks read like real keyframes
  const sorted = [...clip.tracks].sort((a, b) => a.times.length - b.times.length);
  const best = sorted[Math.floor(sorted.length * 0.6)] || clip.tracks[0];
  if (!best) return;
  const times = Array.from(best.times);
  const step = Math.ceil(times.length / 60);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < times.length; i += step) {
    const p = Math.min(times[i] / clip.duration, 1);
    const tick = document.createElement('span');
    tick.className = 'tick';
    tick.style.left = (p * 100).toFixed(2) + '%';
    frag.appendChild(tick);
  }
  els.ticks.appendChild(frag);
}

function updateTimeline() {
  if (!current) return;
  const t = current.action.time % (current.duration || 1);
  const p = current.duration ? t / current.duration : 0;
  if (document.activeElement !== els.scrub) els.scrub.value = Math.round(p * 1000);
  els.tNow.textContent = fmt(t);
}

/* ────────────────────────────────────────────────────────────
   Controls
   ──────────────────────────────────────────────────────────── */

function setPlayState(playing) {
  state.playing = playing;
  els.play.dataset.state = playing ? 'playing' : 'paused';
  els.play.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
}

function fmt(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const cs = Math.floor((t % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

els.play.addEventListener('click', () => setPlayState(!state.playing));

els.prev.addEventListener('click', () => step(-1));
els.next.addEventListener('click', () => step(1));

function step(dir) {
  const idx = flatClips.findIndex((f) => f.pack.id === state.packId && f.name === PACKS.find((p) => p.id === state.packId).clips[state.clipIndex][0]);
  const next = (idx + dir + flatClips.length) % flatClips.length;
  const f = flatClips[next];
  selectClip(f.pack.id, f.index);
}

els.scrub.addEventListener('input', () => {
  if (!current) return;
  const t = (Number(els.scrub.value) / 1000) * current.duration;
  current.action.time = t;
  current.mixer.update(0);
  els.tNow.textContent = fmt(t);
});

document.querySelectorAll('.segmented button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.segmented button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.speed = Number(btn.dataset.speed);
  });
});

els.loop.addEventListener('click', () => {
  state.loop = !state.loop;
  els.loop.setAttribute('aria-pressed', String(state.loop));
  els.specLoop.textContent = state.loop ? 'repeat' : 'once';
  if (current) {
    current.action.setLoop(state.loop ? THREE.LoopRepeat : THREE.LoopOnce, state.loop ? Infinity : 1);
    current.action.clampWhenFinished = !state.loop;
    if (state.loop) current.action.reset().play();
  }
});

els.orbit.addEventListener('click', () => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  els.orbit.setAttribute('aria-pressed', String(state.autoOrbit));
});

els.grid.addEventListener('click', () => {
  state.showGrid = !state.showGrid;
  gridObj.visible = state.showGrid;
  ringOuter.visible = state.showGrid && !state.airborne;
  ringInner.visible = state.showGrid && !state.airborne;
  glow.visible = state.showGrid;
  els.grid.setAttribute('aria-pressed', String(state.showGrid));
});

els.search.addEventListener('input', () => {
  state.query = els.search.value;
  renderTree();
});

els.browseToggle.addEventListener('click', () => {
  const open = els.library.classList.toggle('open');
  els.browseToggle.setAttribute('aria-expanded', String(open));
  els.browseToggle.textContent = open ? 'Close' : 'Library';
});

els.copyUrl.addEventListener('click', () => {
  const pack = PACKS.find((p) => p.id === state.packId);
  copy(CDN + pack.path, 'CDN URL copied');
});

els.copyCode.addEventListener('click', () => {
  const pack = PACKS.find((p) => p.id === state.packId);
  const text = els.codeBlock.textContent;
  copy(text, 'Snippet copied');
});

document.querySelectorAll('a[href="#inspector"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const ins = document.getElementById('inspector');
    ins.scrollIntoView({ behavior: 'smooth', block: 'start' });
    ins.querySelector('.ins-scroll').scrollTo({ top: 0, behavior: 'smooth' });
  });
});

document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea') {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if (e.key === ' ') { e.preventDefault(); setPlayState(!state.playing); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  else if (e.key === '/') { e.preventDefault(); els.search.focus(); }
});

window.addEventListener('hashchange', () => {
  const s = readHash();
  if (!s) return;
  if (s.packId !== state.packId || s.index !== state.clipIndex) selectClip(s.packId, s.index, { silent: true });
});

// pause autorotate while the user drags
els.canvas.addEventListener('pointerdown', () => {
  controls.userRotating = true;
  controls.autoRotate = false;
});
els.canvas.addEventListener('pointerup', () => {
  controls.userRotating = false;
  controls.autoRotate = state.autoOrbit;
});
els.canvas.addEventListener('pointerleave', () => {
  controls.userRotating = false;
  controls.autoRotate = state.autoOrbit;
});

/* ────────────────────────────────────────────────────────────
   Utils
   ──────────────────────────────────────────────────────────── */

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800);
}

async function copy(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(msg); } catch (err) { toast('Copy failed'); }
    document.body.removeChild(ta);
  }
}

function writeHash(packId, clipName) {
  try {
    const h = '#/' + packId + '/' + encodeURIComponent(clipName);
    if (location.hash !== h) history.replaceState(null, '', h);
  } catch (e) { /* opaque origin — ignore */ }
}

function readHash() {
  const m = location.hash.match(/^#\/([a-z0-9-]+)\/(.+)$/i);
  if (!m) return null;
  const pack = PACKS.find((p) => p.id === m[1]);
  if (!pack) return null;
  const name = decodeURIComponent(m[2]);
  const idx = pack.clips.findIndex((c) => c[0] === name);
  return idx >= 0 ? { packId: pack.id, index: idx } : null;
}

/* ────────────────────────────────────────────────────────────
   Boot
   ──────────────────────────────────────────────────────────── */

(async function boot() {
  try {
    initScene();
  } catch (err) {
    console.error(err);
    els.wrap.innerHTML = '<p style="padding:2rem;color:#8b938d;font-family:monospace;font-size:12px">WebGL is unavailable in this browser — the library files are still browsable in the sidebar.</p>';
    renderTree();
    return;
  }

  renderTree();

  const start = readHash() || { packId: PACKS[0].id, index: 0 };
  await selectClip(start.packId, start.index, { silent: true });

  // warm the next file in the background once the fold is settled
  setTimeout(() => {
    const i = PACKS.findIndex((p) => p.id === state.packId);
    const nxt = PACKS[(i + 1) % PACKS.length];
    if (!cache.has(nxt.id)) loadPack(nxt).catch(() => {});
  }, 4000);

  // total size line
  const totalKB = PACKS.reduce((s, p) => s + p.kb, 0);
  document.querySelectorAll('.foot-row')[1].lastElementChild.textContent = (totalKB / 1024).toFixed(1) + ' MB';
})();
