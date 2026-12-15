/* CityStage · 4.0 · Guided city walks · classic script, Three r160 */
(function () {
  'use strict';

  let T,
    live = null,
    generation = 0;
  const listeners = new Set();
  const PI = Math.PI,
    sin = Math.sin,
    cos = Math.cos;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const color = (x) => new T.Color(x);
  const xAt = (i) => (i - 7.5) * 4.3 + (Math.floor(i / 4) - 1.5) * 3.6;
  const zAt = (j) => [-40, -35, -26, -21, -12, -7, 7, 12, 21, 26, 35, 40][j];
  const roads = [-41.6, -20.8, 0, 20.8, 41.6];
  const cross = [-44.5, -30.5, -16.5, 16.5, 30.5, 44.5];
  const quadrant = ['Ambient', 'Space market', 'Asset market', 'Construction', 'Stock adjustment'];
  const roman = ['', 'I', 'II', 'III', 'IV'];

  // Public, serialisable scene vocabulary. These helpers create data and never touch WebGL.
  const scores = [],
    catalog = { buildingTypes: new Map(), landmarks: new Map(), districts: new Map() };
  const vocabulary = {
    highlight: 'selector colour',
    tag: 'selector text arrow colour',
    sign: 'selector text',
    lights: 'selector value',
    people: 'zone density',
    traffic: 'level',
    crane: 'selector on',
    build: 'selector newType progress',
    demolish: 'selector',
    convert: 'selector newType',
    fence: 'selector label',
    flows: 'from to kind rate',
    water: 'zone level',
    label: 'selector grade',
    boundary: 'zone label',
    meter: 'position value label colour',
    ghost: 'selector',
    crowd: 'zone kind',
    banner: 'selector text',
    scaffold: 'selector',
    grey: 'selector value',
    queue: 'selector',
    trace: 'value',
    delay: 'selector value',
    stage: 'selector height',
  };
  const actions = Object.freeze(
    Object.fromEntries(Object.keys(vocabulary).map((name) => [name, (...args) => [name, ...args]]))
  );
  const builtins = {
    office: { floors: 6, colour: '#597382' },
    terrace: { floors: 2, colour: '#905342', roof: 'gable' },
    apartment: { floors: 4, colour: '#bb8565' },
    shop: { floors: 3, colour: '#794538', roof: 'gable' },
    new: { floors: 5, colour: '#b2a491' },
    site: { floors: 4, colour: '#ad9479' },
    bank: { floors: 8, colour: '#aea692', roof: 'civic' },
    housing: { floors: 3, colour: '#a66450', roof: 'gable' },
  };
  function readOptions(o) {
    return {
      narration: typeof o.narration === 'boolean' ? o.narration : null,
      chapter: o.chapter !== false,
      autoAdvance: o.autoAdvance === true,
      minimap: o.minimap === true,
      districtLabels: o.districtLabels === true,
      roamControls: o.roamControls !== false,
      caption: o.caption !== false,
      widget: o.widget !== false,
      tagScale: clamp(Number(o.tagScale) || 1, 0.55, 2.5),
      widgetLabels:
        Array.isArray(o.widgetLabels) && o.widgetLabels.length === 4 ? o.widgetLabels.map(String) : null,
      blur: o.blur === true || o.blur === undefined ? 0.55 : clamp(Number(o.blur) || 0, 0, 12),
    };
  }
  function actionData(a) {
    const op = Array.isArray(a) ? a[0] : (a?.type ?? a?.action);
    if (!Object.hasOwn(vocabulary, op)) throw TypeError('Unknown CityStage action: ' + op);
    if (Array.isArray(a)) return a;
    if (Array.isArray(a.args)) return [op, ...a.args];
    return [op, ...vocabulary[op].split(' ').map((k) => a[k] ?? (k === 'colour' ? a.color : undefined))];
  }
  function define(def) {
    if (!def?.id || !def.title || !Array.isArray(def.steps) || !def.steps.length)
      throw TypeError('Expected a scene id, title and steps');
    const copy = JSON.parse(JSON.stringify(def)),
      seen = new Set();
    for (const step of copy.steps) {
      if (!step.id || seen.has(step.id) || !step.label) throw TypeError('Each step needs a unique id and a label');
      seen.add(step.id);
      step.quadrant ??= null;
      if (![null, 1, 2, 3, 4].includes(step.quadrant)) throw RangeError('quadrant must be 1–4 or null');
      step.actions = (step.actions || []).map(actionData);
      step.camera = { focus: 'centre', zoom: 1, angle: 22, ...step.camera };
      step.numbers ??= {};
      prepBeats(step);
    }
    const i = scores.findIndex((item) => item.id === copy.id);
    if (i < 0) scores.push(copy);
    else scores[i] = copy;
    return copy.id;
  }
  function extend(options = {}) {
    for (const [key, map] of Object.entries(catalog)) {
      const group = options[key] ?? {};
      const entries = Array.isArray(group) ? group.map((o) => [o.id, o]) : Object.entries(group);
      for (const [name, value] of entries) {
        if (!name || !value) throw TypeError('Missing ' + key + ' definition');
        map.set(name, JSON.parse(JSON.stringify(value)));
      }
    }
    if (live) {
      indexCity(live);
      transition(live, live.lesson, live.index, live.numbers, true, live.guide?.index ?? 0, true);
    }
  }
  // An empty engine can mount before any pack. Its neutral view is not a registered lesson.
  const ambient = () =>
    scores.find((d) => d.id === 'idle') || {
      id: 'idle',
      title: 'CityStage',
      steps: [
        {
          id: 'evening',
          label: 'Evening',
          quadrant: null,
          camera: { focus: 'centre', zoom: 1, angle: 22 },
          actions: [],
          numbers: {},
        },
      ],
    };
  function indexCity(s) {
    const g = s.groups;
    g.centre = s.lots.filter((l) => l.i >= 5 && l.i <= 10 && l.j >= 3 && l.j <= 6);
    g.canal = s.lots.filter((l) => l.j === 5 || l.j === 6);
    g.shopping = g.shops;
    g.newbuild = g.plots;
    g.edge = s.lots.filter((l) => l.i === 0 || l.i === 15 || l.j === 0 || l.j === 11);
    g.station = s.lots.filter((l) => l.i <= 2 && (l.j === 7 || l.j === 9));
    g.polder = s.lots.filter((l) => l.j === 0);
    g.all = s.lots;
    s.byId = new Map(s.lots.map((l) => [l.id, l]));
    s.special = new Map();
    for (const [id, d] of catalog.landmarks) {
      const l = s.byId.get(d.lot ?? d.lotId ?? 'lot:' + d.i + ':' + d.j);
      if (!l) throw RangeError('Unknown landmark lot: ' + id);
      s.byId.set(id, l);
      s.special.set(l.n, d);
    }
  }
  function select(s, view, sel, area = [], depth = 0) {
    if (depth > 12) throw RangeError('Cyclic district reference');
    const recur = (q) => select(s, view, q, area, depth + 1);
    if (Array.isArray(sel)) return [...new Set(sel.flatMap(recur))];
    if (typeof sel !== 'string') return [];
    if (s.byId.has(sel)) return [s.byId.get(sel)];
    if (sel.startsWith('focal:')) return area.slice(0, Math.max(0, Number(sel.slice(6))));
    if (sel.startsWith('district:')) return recur(sel.slice(9));
    if (sel.startsWith('label:') || /^[A-G]$/.test(sel)) {
      const g = 'ABCDEFG'.indexOf(sel.slice(-1).toUpperCase());
      return s.lots.filter(
        (l) => view.lots[l.n].grade === g && (view.lots[l.n].label || view.lots[l.n].kind === 'office')
      );
    }
    if (sel === 'new-build') sel = 'type:new';
    if (sel === 'housing') return recur(['type:terrace', 'type:apartment', 'type:housing', 'type:new']);
    if (sel.startsWith('type:')) return s.lots.filter((l) => view.lots[l.n].kind === sel.slice(5));
    if (catalog.districts.has(sel)) {
      const d = catalog.districts.get(sel);
      if (d.bounds) {
        const [x, z, X, Z] = d.bounds;
        return s.lots.filter((l) => l.i >= x && l.i <= X && l.j >= z && l.j <= Z);
      }
      return recur(d.lots ?? d.selector ?? d);
    }
    if (s.groups[sel]) return s.groups[sel];
    const match = sel.match(/^(.+)#(\d+)$/);
    if (match) return recur(match[1]).slice(+match[2], +match[2] + 1);
    return recur('type:' + sel);
  }
  function region(lots) {
    if (!lots.length) throw RangeError('Selector matched no CityStage lots');
    const xs = lots.map((l) => l.x),
      zs = lots.map((l) => l.z);
    const x = Math.min(...xs),
      X = Math.max(...xs),
      z = Math.min(...zs),
      Z = Math.max(...zs);
    return { x: (x + X) / 2, z: (z + Z) / 2, w: X - x + 4.3, d: Z - z + 5, roof: 0 };
  }
  const landmarksView = {
    centre: [0, 4.7, -5, 50],
    canal: [0, 3, -2, 42],
    shopping: [0, 2, -6.5, 36],
    offices: [17, 4, -21, 38],
    newbuild: [-26, 3, -16, 35],
    station: [-39, 2.3, 21, 30],
    polder: [-15, 2, -48, 42],
    edge: [-18, 3, -38, 42],
  };
  function cameraFor(s, v, c, area, anchors = []) {
    const r = region(area);
    const [x, y, z, span] = landmarksView[c.focus] ?? [
      r.x,
      area.length === 1 ? Math.max(2, area[0].h * 0.5) : 3,
      r.z,
      clamp(Math.max(r.w, r.d) * 1.31, 20, 78),
    ];
    const yaw = ((Number.isFinite(c.angle) ? c.angle : 22) * PI) / 180;
    const f = [x, y, z, span / clamp(c.zoom || 1, 0.35, 3), yaw];
    // Retain a fixed-size envelope for interpolation through any scene change.
    const list = anchors.length ? anchors : area.length === 1 ? area : [r];
    const pts = list.map((l) => {
      const a = v.lots[l.n],
        h = a ? Math.max(a.base * l.h, a.alt) : l.roof || 0;
      return [l.x - x, h + 1.3 - y + (l.lift || 0), l.z - z];
    });
    for (const [dx, dy, dz] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, -1],
      [1, 0.2, 1],
      [-1, 0.2, 1],
    ]) {
      const dot = (p) => dx * p[0] + dy * p[1] + dz * p[2];
      f.push(...pts.reduce((a, b) => (dot(a) > dot(b) ? a : b)));
    }
    return f;
  }

  // 1. Core. All GPU objects, observers and timers belong to one mount.
  function randomStream(seed) {
    return function () {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function palette(el) {
    const css = getComputedStyle(el);
    const defaults = {
      course: '#8ad7ed',
      course2: '#b9adff',
      good: '#6be3ae',
      warn: '#ffac61',
      ink: '#f2f6ff',
      bg: '#101927',
    };
    const probe = document.createElement('canvas').getContext('2d');
    for (const key of Object.keys(defaults)) {
      probe.fillStyle = defaults[key];
      probe.fillStyle = css.getPropertyValue('--' + key).trim() || defaults[key];
      defaults[key] = probe.fillStyle;
    }
    return defaults;
  }

  function createCore(el, gl, mode, options) {
    const renderer = new T.WebGLRenderer({ canvas: gl.canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    // The local moon shadow map is configured after building the instanced blocks.
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(42, 1, 0.066, 285);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const hud = document.createElement('canvas');
    const s = {
      el,
      renderer,
      scene,
      camera,
      media,
      options,
      cursor: [0, 0],
      parallax: [0, 0],
      hud,
      ctx: hud.getContext('2d'),
      p: palette(el),
      mode,
      reduced: media.matches,
      lots: [],
      groups: Object.create(null),
      batches: [],
      resources: new Set(),
      cleanups: [],
      rng: randomStream(7122026),
      time: 0,
      visible: true,
      frame: 0,
      last: 0,
      slow: 0,
      tier: 0,
      width: 0,
      height: 0,
      motion: null,
      labels: [],
      numbers: {},
      lost: false,
      dirty: true,
      viewMix: mode === 'fullscreen' ? 1 : 0,
    };
    const ink = color(s.p.ink);
    s.ink = ink.r * 0.213 + ink.g * 0.715 + ink.b * 0.072 > 0.4 ? s.p.ink : '#f5f8ff';
    for (const canvas of [gl.canvas, hud]) {
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
      canvas.setAttribute('aria-hidden', 'true');
    }
    gl.canvas.className = 'citystage-city';
    hud.className = 'citystage-indicators';
    scene.fog = new T.FogExp2(new T.Color('#324667').lerp(color(s.p.bg), 0.23), 0.015);
    s.sky = new T.HemisphereLight(0xd3e0ff, 0x675675, 0.79);
    scene.add(s.sky);
    const moon = new T.DirectionalLight(0xaecfff, 1.13);
    moon.position.set(-25, 40, 16);
    scene.add(moon);
    const amber = new T.DirectionalLight(0xffac73, 0.41);
    amber.position.set(17, 7, -24);
    scene.add(amber);
    s.sun = amber;
    s.moon = moon;
    return s;
  }

  function resize(s) {
    const w = (s.width = s.el.clientWidth),
      h = (s.height = s.el.clientHeight);
    if (!w || !h) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    s.renderer.setPixelRatio(Math.min(dpr, [1.5, 1, 0.75][s.tier]));
    s.renderer.setSize(w, h, false);
    s.hud.width = Math.round(w * dpr);
    s.hud.height = Math.round(h * dpr);
    s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.camera.aspect = w / h;
    s.camera.updateProjectionMatrix();
    s.dirty = true;
    wake(s);
  }

  function setPresentation(s, mode) {
    if (mode !== 'fullscreen' && s.nav) leaveImmediately(s);
    s.mode = mode;
    const full = mode === 'fullscreen';
    const canvas = s.renderer.domElement;
    canvas.style.pointerEvents = full ? 'auto' : 'none';
    const blur = s.options.blur;
    canvas.style.filter = full ? 'none' : 'contrast(.9) saturate(.9)' + (blur ? ' blur(' + blur + 'px)' : '');
    canvas.style.transition = 'opacity ' + (s.reduced ? '120ms' : '420ms') + ' ease';
    canvas.style.opacity = full ? '1' : '.35';
    s.hud.style.opacity = '1';
    s.dirty = true;
    wake(s);
  }

  function frameCamera(s, lens = null) {
    const f = lens?.focus ?? s.view.focus;
    const width = lens?.width ?? s.width,
      a = width / s.height,
      full = lens ? 1 : s.viewMix;
    const camera = lens?.camera ?? s.camera;
    camera.fov = 42;
    const drift = s.reduced ? 0 : 0.095 * sin(s.time * 0.074);
    for (let i = 0; i < 2; i++) s.parallax[i] = s.reduced ? 0 : mix(s.parallax[i], s.cursor[i] * (1 - full), 0.045);
    const yaw = f[4] + drift + 0.061 * s.parallax[0],
      pitch = ((35 + (s.reduced ? 0 : 1.4 * sin(s.time * 0.12) + 2 * s.parallax[1])) * PI) / 180;
    const offset = (1 - full) * (a > 1.08 ? 0.145 : 0);
    const base = f[3] * (1.11 - full * 0.11) * Math.max(1, Math.min(1.8, 0.89 / a));
    // Fit the anchor envelope at the current aspect and yaw, including portrait screens.
    let distance = base;
    for (let i = 5; i < f.length; i += 3) {
      const dx = f[i],
        dy = f[i + 1],
        dz = f[i + 2],
        across = dx * cos(yaw) - dz * sin(yaw);
      const horizontal = dx * sin(yaw) + dz * cos(yaw);
      const depth = horizontal * cos(pitch) + dy * sin(pitch);
      const vertical = dy * cos(pitch) - horizontal * sin(pitch);
      distance = Math.max(
        distance,
        depth + Math.abs(across) / (0.38386 * a * (0.86 - 2 * offset * Math.sign(across))),
        depth + Math.abs(vertical) / (s.guide && showPanel(s) ? 0.204 : 0.274)
      );
    }
    distance = Math.min(distance, 184);
    camera.position.set(
      f[0] + sin(yaw) * cos(pitch) * distance,
      f[1] + sin(pitch) * distance,
      f[2] + cos(yaw) * cos(pitch) * distance
    );
    camera.lookAt(f[0], f[1], f[2]);
    // Allow room for lesson copy on wide screens without moving the orbit centre.
    const lift = s.guide && showPanel(s) ? Math.min(s.height * 0.16, 73) : 0;
    camera.setViewOffset(width, s.height, -width * offset, lift, width, s.height);
    camera.updateMatrixWorld();
    s.scene.fog.density = ((0.76 - full * 0.37) / distance) * fogFactor(s);
  }

  // Optional paired lenses share the city and its simulation, including its
  // instanced buffers. Scissoring avoids allocating any extra render targets.
  function renderCity(s) {
    const r = s.renderer;
    if (!s.pair) {
      r.render(s.scene, s.camera);
      return;
    }
    r.setScissorTest(true);
    for (const [i, lens] of s.pair.entries()) {
      const half = Math.floor(s.width / 2);
      lens.left = i * half;
      lens.width = i ? s.width - half : half;
      frameCamera(s, lens);
      r.setViewport(lens.left, 0, lens.width, s.height);
      r.setScissor(lens.left, 0, lens.width, s.height);
      r.render(s.scene, lens.camera);
    }
    r.setScissorTest(false);
    r.setViewport(0, 0, s.width, s.height);
  }
  function whichLens(s, lot) {
    if (!s.pair) return null;
    const distance = (lens) => Math.hypot(lot.x - lens.focus[0], lot.z - lens.focus[2]);
    return distance(s.pair[0]) < distance(s.pair[1]) ? s.pair[0] : s.pair[1];
  }
  function comparison(s, v, c, anchors) {
    if (!Array.isArray(c.compare) || c.compare.length !== 2) return null;
    const lenses = c.compare.map((cfg) => {
      const area = select(s, v, cfg.focus);
      return { camera: s.camera.clone(), area, focus: cameraFor(s, v, cfg, area), title: cfg.title, cfg };
    });
    const pair = { pair: lenses };
    for (const lens of lenses)
      lens.focus = cameraFor(
        s,
        v,
        lens.cfg,
        lens.area,
        anchors.filter((pt) => whichLens(pair, pt) === lens)
      );
    return lenses;
  }
  function wake(s) {
    clearTimeout(s.timer);
    s.timer = 0;
    if (s === live && !s.frame && !document.hidden && s.visible && !s.lost && s.width && s.height)
      s.frame = requestAnimationFrame((now) => tick(s, now));
  }
  function stop(s) {
    accountSleep(s);
    clearTimeout(s.timer);
    s.timer = 0;
    releaseControls(s);
    cancelAnimationFrame(s.frame);
    s.frame = s.last = 0;
  }
  function tick(s, now) {
    s.frame = 0;
    if (s !== live || !s.visible || document.hidden || !s.width || !s.height || s.lost) return;
    const elapsed = s.last ? (now - s.last) / 1000 : 0;
    s.last = now;
    const dt = Math.min(0.09, elapsed);
    if (!s.reduced) {
      s.time += dt;
      s.slow = clamp(s.slow + (elapsed > 0.025 ? 1 : -2), 0, 32);
      if (s.slow >= 30 && s.tier < 2) {
        s.tier++;
        s.slow = 0;
        resize(s);
      }
    }
    const toFull = +(s.mode === 'fullscreen');
    s.viewMix = s.reduced ? toFull : mix(s.viewMix, toFull, 1 - Math.exp(-dt * 6));
    const scaled = lessonTime(s, elapsed);
    const finished = advance(s, scaled, elapsed);
    weatherFrame(s, dt);
    frameCamera(s);
    animateCity(s);
    eveningWindows(s);
    navigationFrame(s, dt, elapsed);
    markerGeometry(s);
    noteMeshes(s);
    for (const b of s.batches) b.flush();
    renderCity(s);
    drawHUD(s);
    s.dirty = false;
    if (finished) {
      const event = { sceneId: s.lesson.id, stepId: s.step.id, label: s.step.label };
      for (const cb of [...listeners]) {
        try {
          cb({ ...event });
        } catch (e) {
          console.error(e);
        }
      }
    }
    if (s !== live) return;
    announce(s);
    if (s !== live) return;
    if (
      !s.reduced ||
      (s.motion && !s.guide?.paused) ||
      s.flight ||
      s.nav.move ||
      (s.nav.active && (s.nav.keys.size || s.nav.moving))
    )
      wake(s);
    else sleepGuide(s);
  }

  function observe(s) {
    function listen(target, name, fn) {
      target.addEventListener(name, fn);
      s.cleanups.push(() => target.removeEventListener(name, fn));
    }
    listen(document, 'visibilitychange', () => (document.hidden ? stop(s) : wake(s)));
    listen(window, 'resize', () => resize(s));
    listen(s.media, 'change', () => {
      s.reduced = s.media.matches;
      if (s.motion) s.motion.elapsed = 3;
      if (s.flight) s.flight.elapsed = s.flight.duration;
      setPresentation(s, s.mode);
    });
    listen(window, 'pointermove', (e) => {
      if (s.reduced || s.mode !== 'background' || !s.visible || e.pointerType === 'touch') return;
      const rect = s.el.getBoundingClientRect();
      s.cursor[0] = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      s.cursor[1] = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    });
    const canvas = s.renderer.domElement;
    listen(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      s.lost = true;
      stop(s);
    });
    listen(canvas, 'webglcontextrestored', () => {
      s.lost = false;
      resize(s);
    });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => resize(s));
      ro.observe(s.el);
      s.cleanups.push(() => ro.disconnect());
    }
    if (window.IntersectionObserver) {
      const io = new IntersectionObserver((entries) => {
        s.visible = entries[entries.length - 1].isIntersecting;
        if (s.visible) wake(s);
        else stop(s);
      });
      io.observe(canvas);
      s.cleanups.push(() => io.disconnect());
    }
  }

  // 2. Seeded city. Meshes share primitive geometry and material by layer.
  // Immutable layers are uploaded once. Variable lots retain their matrix slots.
  function batch(s, geometry, material, capacity, dynamic = false) {
    let mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    s.scene.add(mesh);
    s.resources.add(geometry);
    s.resources.add(material);
    s.resources.add(mesh);
    const temp = new T.Object3D(),
      tint = color(0);
    let matrixDirty = false,
      colorDirty = false;
    const b = {
      mesh,
      put(x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
        const id = mesh.count++;
        if (id >= capacity) {
          // A pack can address an entire district. Grow only the full batch.
          const prev = mesh;
          capacity *= 2;
          mesh = b.mesh = new T.InstancedMesh(geometry, material, capacity);
          mesh.instanceMatrix.array.set(prev.instanceMatrix.array);
          if (prev.instanceColor) {
            mesh.setColorAt(0, tint);
            mesh.instanceColor.array.set(prev.instanceColor.array);
            colorDirty = true;
          }
          if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
          mesh.castShadow = prev.castShadow;
          mesh.receiveShadow = prev.receiveShadow;
          mesh.count = id + 1;
          mesh.frustumCulled = prev.frustumCulled;
          mesh.boundingSphere = prev.boundingSphere;
          s.scene.remove(prev);
          prev.dispose();
          s.resources.delete(prev);
          s.scene.add(mesh);
          s.resources.add(mesh);
        }
        temp.position.set(x, y, z);
        temp.scale.set(w, h, d);
        temp.rotation.set(rx, ry, rz, 'YXZ');
        temp.updateMatrix();
        mesh.setMatrixAt(id, temp.matrix);
        matrixDirty = true;
        if (c != null) b.paint(id, c);
        return id;
      },
      paint(id, c) {
        mesh.setColorAt(id, tint.set(c));
        colorDirty = true;
      },
      height(id, y, h) {
        const m = mesh.instanceMatrix.array,
          k = id * 16;
        m[k + 5] = h;
        m[k + 13] = h > 0.0001 ? y : -100;
        matrixDirty = true;
      },
      reset() {
        mesh.count = 0;
      },
      flush() {
        if (matrixDirty) mesh.instanceMatrix.needsUpdate = true;
        if (colorDirty) mesh.instanceColor.needsUpdate = true;
        matrixDirty = colorDirty = false;
      },
    };
    s.batches.push(b);
    return b;
  }

  function falloff(s) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d'),
      g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [pos, alpha] of [
      [0, 1],
      [0.14, 0.63],
      [0.42, 0.22],
      [1, 0],
    ])
      g.addColorStop(pos, 'rgba(255,255,255,' + alpha + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(cv);
    s.resources.add(map);
    return map;
  }

  function generate(s) {
    const box = (s.box = new T.BoxGeometry());
    const matte = (s.matte = new T.MeshLambertMaterial());
    const light = (s.light = new T.MeshBasicMaterial());
    const map = falloff(s),
      quad = new T.PlaneGeometry();
    const glow = (s.glowMaterial = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.76,
      side: T.DoubleSide,
    }));
    s.fixed = batch(s, box, matte, 12500);
    s.lit = batch(s, box, light, 4000);
    s.halos = batch(s, quad, glow, 1200);
    s.pine = batch(s, new T.ConeGeometry(0.5, 1, 8), matte, 1200);
    s.trunk = batch(s, new T.CylinderGeometry(0.38, 0.5, 1, 6), matte, 600);
    s.round = batch(s, new T.IcosahedronGeometry(0.5, 0), matte, 900);
    s.contact = batch(
      s,
      quad,
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.85 }),
      600
    );
    // Window quads cost two triangles each. Bin the static addresses by
    // block so a close shot can cull whole blocks without a draw per house.
    const blocks = new Map();
    function selectBlock(i, j) {
      const col = i >> 2,
        row = Math.floor(j / 4),
        key = row * 4 + col;
      if (!blocks.has(key)) {
        const walls = batch(s, box, matte, 1300, true);
        const panes = batch(s, quad, light, 2000, true);
        for (const b of [walls, panes]) {
          b.mesh.boundingSphere = new T.Sphere(new T.Vector3((col - 1.5) * 20.8, 7, (row - 1) * 30.5), 19.6);
          b.mesh.frustumCulled = true;
        }
        walls.mesh.receiveShadow = true;
        walls.mesh.castShadow = col === 1 || col === 2 || row === 1;
        blocks.set(key, { walls, panes });
      }
      Object.assign(s, blocks.get(key));
    }
    s.detail = batch(s, box, matte, 4500, true);
    s.signals = batch(s, box, light, 1400, true);
    s.mobile = batch(s, box, matte, 2100, true);
    s.bulbs = batch(s, box, light, 650, true);
    s.coins = batch(s, new T.CylinderGeometry(0.5, 0.5, 1, 10), light, 90, true);
    s.sparks = batch(s, quad, glow, 100, true);
    landscape(s);
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 16; i++) {
        selectBlock(i, j);
        makeLot(s, i, j);
      }
    landmarks(s);
    furnishings(s);
    systems(s);
    winter(s);
    indexCity(s);
  }

  function landscape(s) {
    const b = s.fixed.put,
      l = s.lit.put,
      r = s.rng;
    // Winter pasture, drainage strips, distant farmsteads and snow on the verges.
    b(0, -1.05, 0, 255, 1, 220, 0x405e56);
    for (let i = -7; i <= 7; i++)
      for (const k of [-1, 1]) {
        const x = i * 15;
        b(x, -0.56, 77 * k, 14.4, 0.15, 58, r() > 0.5 ? 0x536d65 : 0x5d7169);
        b(x + 7.5, -0.51, 77 * k, 0.55, 0.09, 58, 0x294453);
        b(x, -0.46, 63 * k, 15, 0.07, 0.45, 0x9ca9aa);
        if (r() < 0.55) {
          b(x, 1, 58 * k, 5, 3, 4, 0x78504a);
          b(x, 2.52, 58 * k, 5.4, 0.28, 4.3, 0x9aa9b6);
        }
      }
    for (const k of [-1, 1]) {
      b(0, -0.34, k * 25.55, 94, 0.48, 45, 0x3e4956);
      b(0, -0.29, k * 3.12, 94, 0.65, 0.36, 0x625553);
      b(0, 0.015, k * 3.12, 94, 0.12, 0.43, 0xb7c4c9);
      b(0, -0.06, k * 3.9, 93, 0.12, 1.35, 0x807777);
      for (let j = 0; j < 3; j++)
        for (const x of [-31.2, -10.4, 10.4, 31.2]) {
          b(x, -0.08, k * (9.5 + 14 * j), 17.99, 0.16, 10.95, 0x73767c);
          b(x, 0.005, k * (9.5 + 14 * j), 17.27, 0.05, 9.5, 0x626568);
        }
    }
    // A continuous canal below five bridges, with hand-built streaks of reflected light.
    b(0, -0.52, 0, 204, 0.16, 6.1, 0x234558);
    for (let n = 0; n < 490; n++) {
      const x = r() * 97 - 48.5,
        z = r() * 5.8 - 2.9;
      l(x, -0.426, z, 0.12 + r() * 0.73, 0.012, 0.025 + r() * 0.065, r() > 0.5 ? 0x456473 : 0x324f69);
    }
    for (const x of roads) {
      b(x, -0.18, 0, 3.55, 0.33, 6.8, 0x535965);
      for (const k of [-1, 1]) {
        b(x + k * 1.72, 0.45, 0, 0.068, 0.07, 6.6, 0xb7bdc6);
        for (let z = -3; z <= 3; z += 0.75) b(x + k * 1.72, 0.2, z, 0.06, 0.5, 0.06, 0x2d3946);
        b(x + k * 1.53, -0.01, 0, 0.37, 0.09, 7, 0x93949c);
      }
      for (let z = -44; z < 45; z += 2.1) b(x, -0.088, z, 0.065, 0.016, 0.8, 0xc0bda6);
      for (const z of cross)
        for (let t = -1; t <= 1; t += 0.4) b(x + t, -0.078, z + 1.9, 0.2, 0.04, 0.68, 0xb7b9b7);
    }
    for (const z of cross) for (let x = -40; x < 41; x += 2.4) b(x, -0.085, z, 1, 0.026, 0.057, 0xc6bda8);
    // A second canal runs along the rail embankment, then into the polder.
    b(-49.6, -0.49, 0, 4, 0.1, 132, 0x214054);
    for (const k of [-1, 1]) {
      b(-49.6 + k * 2, -0.25, 0, 0.24, 0.63, 93, 0x5c6468);
      b(-49.6 + k * 2, 0.09, 0, 0.25, 0.075, 93, 0xa9bbc0);
    }
    for (const x of [-45, -43.1]) {
      b(x, -0.04, 0, 1.75, 0.15, 101, 0x393e49);
      for (const k of [-1, 1]) b(x + k * 0.52, 0.06, 0, 0.065, 0.09, 101, 0xabb2b9);
      for (let z = -50; z < 50; z += 0.67) b(x, 0.018, z, 1.45, 0.05, 0.15, 0x775c50);
    }
    for (const x of [-34, -13, 11, 32]) {
      const z = x < 0 ? 2.35 : -2.35;
      b(x, -0.22, z, 3.25, 0.43, 0.98, 0x172b3c);
      b(x, 0.06, z, 2.2, 0.46, 0.78, 0xd1cdc0);
      b(x, 0.32, z, 2.32, 0.11, 0.86, 0x5f686a);
      for (let j = -1; j <= 1; j++) l(x + j * 0.55, 0.08, z + 0.4, 0.39, 0.2, 0.04, 0xffc080);
    }
  }

  function makeLot(s, i, j) {
    const x = xAt(i),
      z = zAt(j),
      r = s.rng;
    // Leave room for the market square, church, and railway hall.
    if ((j === 5 && (i === 7 || i === 8)) || (j === 4 && i === 7) || (j === 8 && i <= 2) || (j === 3 && i === 6))
      return;
    const edge = i === 0 || j === 0 || i === 15 || j === 11;
    const shop = j === 5 && i >= 2 && i <= 13;
    const office = (j === 3 && i >= 7) || (j === 2 && i >= 8 && i <= 13) || (j === 4 && i >= 12);
    const site = (j === 3 || j === 4) && i >= 1 && i <= 4;
    const bank = j === 3 && i === 9;
    const empty = site && (i === 1 || i === 4 || j === 4);
    const old = (j === 5 && i < 2) || (j === 2 && i < 5);
    const kind = shop
      ? 'shop'
      : office
        ? 'office'
        : site
          ? empty
            ? 'vacant'
            : 'site'
          : old
            ? 'terrace'
            : edge
              ? 'new'
              : r() < 0.17
                ? 'apartment'
                : 'terrace';
    const floors = office
      ? bank
        ? 7
        : j === 2
          ? 7 + Math.floor(r() * 5)
          : 4 + (i % 3)
      : kind === 'apartment'
        ? 4
        : kind === 'new'
          ? 3
          : 2 + Math.floor(r() * 1.42);
    const lot = {
      x,
      z,
      i,
      j,
      kind,
      bank,
      parts: [],
      halos: [],
      n: s.lots.length,
      h: floors * 1.21,
      floors,
      occ: site ? 0 : office ? 0.57 : shop ? 0.88 : 0.43 + r() * 0.36,
      grade: office ? (j === 3 ? [0, 5, 1, 6, 2, 4, 0, 3, 5][i - 7] : i % 7) : 0,
    };
    s.lots.push(lot);
    const add = (name) => (s.groups[name] ||= []).push(lot);
    if (office && !bank) {
      add('offices');
      add(lot.grade >= 3 ? 'inefficient' : 'efficient');
    }
    if (j === 3 && office && !bank) {
      add('front');
      add(lot.grade >= 3 ? 'brown' : 'green');
      if (i === 12 || i === 13) add('convert');
    }
    if (bank) add('bank');
    if (shop) {
      add('shops');
      add(i <= 4 || i >= 11 ? 'fringe' : 'core');
    }
    if (site) {
      add('plots');
      if (!empty) add('starts');
      if (j === 4) add('plan');
    }
    if (old) add('obsolete');
    if (j === 6 && i >= 4 && i <= 11) {
      add('homes');
      add(i % 2 ? 'sell' : 'keep');
    }
    if (j >= 6 && j <= 7 && i >= 12) add(i <= 13 ? 'known' : 'surprise');
    const base = 'base';
    lot.id = 'lot:' + i + ':' + j;
    s.contact.put(x, 0.042, z, 6.6, 6.7, 1, 0x0c1123, 0, 0, -PI / 2);
    if (site) {
      s.fixed.put(x, 0.063, z, 4.14, 0.11, 4.47, 0x85745f);
      lot.h = (4 + (i % 3)) * 1.21;
    }
    model(s, lot, base, site ? 'new' : kind, lot.h);
  }

  const brick = [0x994e3b, 0x9b624b, 0x6a4846, 0x80504a, 0x805f55, 0xad8065, 0x604448, 0x724637];
  const windows = [0xf8b260, 0xffd392, 0xffda9b, 0xf5a559, 0xe6bc8d];
  function model(s, lot, key, kind, H) {
    const { x, z, bank } = lot,
      r = s.rng;
    const office = kind === 'office',
      shop = kind === 'shop',
      gable = shop || kind === 'terrace';
    const w = office ? 3.78 : gable ? 4.19 : 3.95,
      d = office ? 4.02 : 4.23;
    const wall = office
      ? bank
        ? 0xb6aa92
        : r() < 0.5
          ? 0x526372
          : 0x657a89
      : kind === 'new'
        ? 0x9b9481
        : kind === 'apartment'
          ? 0xb48164
          : brick[Math.floor(r() * brick.length)];
    function piece(b, dx, y, dz, sx, sy, sz, tint, angle = 0, threshold = -1) {
      const side = b === s.panes && sx < sz;
      const bearing = side ? (dx < 0 ? -PI / 2 : PI / 2) : b === s.panes && dz < 0 ? PI : 0;
      const id = b.put(x + dx, y, z + dz, side ? sz : sx, sy, sz, tint, bearing, angle);
      const m = b.mesh.instanceMatrix.array,
        k = 16 * id;
      if (threshold >= 0 && !side && Math.abs(dx) < 1.9 && id % 3 === 0) lot.halos.push({ dx, y, dz, threshold });
      lot.parts.push({ b, id, key, y, sy: m[k + 5], xy: m[k + 1], base: color(tint), threshold });
    }
    const solid = (...args) => piece(s.walls, ...args);
    const pane = (x, y, z, w, h, d, c, t) => piece(s.panes, x, y, z, w, h, d, c, 0, t);
    solid(0, H / 2, 0, w, H, d, wall);
    solid(0, H - 0.1, 0, w + 0.12, 0.17, d + 0.11, 0xcac2af);
    solid(0, 0.19, 0, w + 0.04, 0.28, d + 0.06, 0x454451);
    const levels = Math.round(H / 1.21),
      dy = H / levels;
    for (let floor = 0; floor < levels; floor++) {
      const y = (floor + 0.56) * dy;
      if (shop && floor === 0) {
        for (let a = -1; a <= 1; a++) pane(a * 1.12, 0.66, -2.16, 0.83, 0.76, 0.04, 0xffd294, 0.48);
        solid(0, 0.77, 2.14, w, 0.99, 0.15, lot.i % 2 ? 0x284944 : 0x752f32);
        for (let a = -1; a <= 1; a++) pane(a * 1.21, 0.66, 2.23, 1.08, 0.87, 0.04, 0xffc473, 0.12);
        for (let a = -4; a <= 4; a++) solid(a * 0.44, 1.22, 2.36, 0.44, 0.17, 0.62, a % 2 ? 0xa64e3d : 0xe6c79e);
        continue;
      }
      const cols = office ? 5 : 4;
      for (let n = 0; n < cols; n++) {
        const a = ((n - (cols - 1) / 2) * (w - 0.38)) / cols;
        const door = n === 1 && !floor && !office;
        const cw = office ? 0.58 : 0.49,
          ch = door ? 1.03 : office ? 0.68 : 0.71;
        const lamp = windows[Math.floor(r() * windows.length)];
        // Exposed rear and west façades are visible from the street.
        if (lot.j % 2 === 0 || lot.j === 5 || lot.j === 3)
          pane(a, y, -d / 2 - 0.029, cw, 0.65, 0.048, lamp, ((n * 13 + floor * 37 + lot.n * 11) % 100) / 100);
        if (lot.i % 4 === 0 || office)
          pane(-w / 2 - 0.029, y, a, 0.05, 0.62, cw, lamp, ((n * 31 + floor * 11 + lot.n * 17) % 100) / 100);
        pane(a, door ? 0.56 : y, d / 2 + 0.022, cw, ch, 0.048, lamp, door ? 0.92 : r());
        if (!office) {
          solid(a, door ? 0.56 : y, d / 2 + 0.009, cw + 0.115, ch + 0.12, 0.014, 0xf6f1dc);
          solid(a, y - 0.4, d / 2 + 0.05, 0.66, 0.07, 0.15, 0xdbe5ec);
          if (!door) solid(a, y + 0.13, d / 2 + 0.037, cw, 0.04, 0.021, 0xe2decc);
        }
        if (office || !gable || lot.i % 4 === 3 || lot.i % 4 === 0) {
          pane(w / 2 + 0.024, y, a, 0.05, 0.64, cw * 0.97, lamp, r());
        }
      }
      if (office || !gable) solid(0, floor * dy + 0.09, 0, w + 0.14, 0.105, d + 0.15, office ? 0x344351 : 0xddd4c6);
      if (bank) for (let j = -1; j <= 1; j++) solid(j * 1.39, y, 2.1, 0.19, dy, 0.21, 0xc5c2b9);
    }
    if (gable) {
      // Two narrow Dutch houses share a lot, with alternating bell/stepped gables.
      for (const k of [-1, 1]) {
        const cx = (k * w) / 4,
          style = Math.floor(r() * 3),
          tiles = r() < 0.5 ? 0x644a4a : 0x414753;
        for (const sign of [-1, 1]) {
          solid(cx + sign * 0.53, H + 0.56, 0, 1.65, 0.18, 4.38, tiles, -sign * 0.82);
          solid(cx + sign * 0.53, H + 0.65, 0, 1.61, 0.062, 4.41, sign < 0 ? 0xc0cbd2 : 0x8e9ba8, -sign * 0.82);
        }
        // Snow-capped step, neck and bell gables. Bell shoulders curve inward.
        const widths =
          style === 0
            ? [2, 1.52, 1.1, 0.68]
            : style === 1
              ? [2, 1.56, 1.04, 0.93, 0.93]
              : [2, 1.93, 1.68, 1.39, 1.16, 0.99, 0.9, 0.82, 0.65, 0.29];
        const dy = 1.49 / widths.length;
        widths.forEach((width, j) => {
          solid(cx, H + (j + 0.5) * dy, 2.156, width, dy + 0.012, 0.14, wall);
          if (!style || j === widths.length - 1 || (style === 1 && j === 1))
            solid(cx, H + (j + 1) * dy, 2.19, width + 0.09, 0.071, 0.21, 0xe8e5de);
        });
        if (style === 1) solid(cx, H + 1.57, 2.17, 1.15, 0.14, 0.27, 0xd5dfe6);
        pane(cx, H + 0.57, 2.24, 0.37, 0.52, 0.04, 0xffc584, r());
        solid(cx + 0.54, H + 0.99, -1.12, 0.29, 1.13, 0.37, 0x775451);
        solid(cx + 0.54, H + 1.59, -1.12, 0.38, 0.1, 0.43, 0xbcc3ca);
      }
    } else {
      solid(0, H + 0.05, 0, w + 0.17, 0.16, d + 0.15, 0x99acbe);
      solid(0.42, H + 0.33, -0.55, w * 0.53, 0.46, d * 0.42, 0x566373);
      solid(0.42, H + 0.59, -0.55, w * 0.55, 0.08, d * 0.44, 0xb9c7d0);
      if (bank) {
        solid(0, H + 0.58, 0, w * 0.86, 1.03, d * 0.88, 0xbca987);
        solid(0, H + 1.17, 0, w * 0.93, 0.24, d * 0.93, 0xe1d6b7);
        pane(0, H + 0.67, 1.8, 2.64, 0.33, 0.06, 0xffd691, 0.15);
      }
    }
  }

  function landmarks(s) {
    const b = s.fixed.put,
      l = s.lit.put,
      p = s.pine.put;
    // Canal-side church with lantern, clock faces, belfry and copper spire.
    const x = xAt(7),
      z = -12;
    b(x, 3.8, z, 3.1, 7.6, 3.5, 0x906557);
    for (const k of [-1, 1])
      for (const m of [-1, 1]) {
        b(x + k * 1.49, 4, z + m * 1.7, 0.3, 8.2, 0.3, 0xb79a80);
        p(x + k * 1.49, 8.7, z + m * 1.7, 0.57, 1.54, 0.57, 0x324951);
      }
    for (const y of [2.4, 5.3, 7.79, 10.15]) b(x, y, z, 3.39, 0.24, 3.75, 0xcac4af);
    b(x, 8.9, z, 2.64, 2.31, 2.77, 0x725046);
    for (const k of [-1, 0, 1]) {
      l(x + 0.71 * k, 8.97, z + 1.4, 0.33, 1.42, 0.09, 0xffbb60);
      l(x + 1.34, 8.97, z + 0.71 * k, 0.09, 1.42, 0.33, 0xea9d48);
    }
    for (let n = 0; n < 12; n++)
      l(x + 0.69 * sin((n * PI) / 6), 6.58 + 0.69 * cos((n * PI) / 6), z + 1.79, 0.11, 0.14, 0.08, 0xffdc92);
    l(x, 6.88, z + 1.81, 0.08, 0.61, 0.09, 0xffcf73);
    l(x + 0.18, 6.49, z + 1.81, 0.45, 0.08, 0.09, 0xffcf73, 0, -0.46);
    p(x, 11.38, z, 4.12, 2.4, 4.12, 0x31535a);
    b(x, 12.53, z, 1.18, 1.49, 1.18, 0xa89576);
    p(x, 15.09, z, 1.96, 4.35, 1.96, 0x304955);
    b(x, 17.33, z, 0.067, 1.36, 0.067, 0xf1ad52);
    l(x, 17.66, z, 0.64, 0.064, 0.067, 0xffde9c);

    // Tree, garlands and star on the square.
    b(0, 0.03, -6.69, 11.71, 0.16, 4.65, 0x908885);
    b(0, 0.37, -6.7, 1, 0.6, 1, 0x876951);
    for (let j = 0; j < 5; j++) p(0, 1.84 + j * 0.93, -6.7, 4.55 - j * 0.69, 3.1, 4.55 - j * 0.69, 0x164637);
    for (let n = 0; n < 128; n++) {
      const h = n / 128,
        a = n * 0.361,
        radius = (1 - h) * 2.12 + 0.14;
      const xx = sin(a) * radius,
        zz = -6.7 + cos(a) * radius,
        yy = 0.62 + h * 6.11;
      l(xx, yy, zz, 0.111, 0.111, 0.111, n % 5 ? 0xffdb7a : 0xf46d45);
      if (n % 4 === 0) s.halos.put(xx, yy, zz, 0.71, 0.71, 1, 0xff903a);
    }
    for (let n = 0; n < 4; n++) l(0, 6.99, -6.7, 0.105, 1.06, 0.12, 0xffdc79, 0, (n * PI) / 4);
    s.halos.put(0, 7, -6.7, 2.5, 2.5, 1, 0xffb453);
    s.shopGlow = s.halos.mesh.count;
    for (const shop of s.groups.shops) {
      s.halos.put(shop.x, 0.87, shop.z + 2.35, 5.1, 2.8, 1, 0xff963a);
      s.halos.put(shop.x, 0.085, shop.z + 2.88, 5.8, 3.8, 1, 0xff9a41, 0, 0, -PI / 2);
    }
    for (let span = -5; span < 5; span++) {
      const x = span * 5.2;
      if (span) b(x, 1.58, -3.69, 0.062, 3.16, 0.062, 0x283544);
      for (let k = 0; k < 14; k++) {
        const t = k / 14,
          y = 3.12 - 0.69 * sin(t * PI);
        b(x + t * 5.2, y, -3.69, 0.41, 0.035, 0.034, 0x303443, 0, -0.37 * cos(t * PI));
        l(x + t * 5.2, y - 0.09, -3.69, 0.094, 0.148, 0.094, 0xffdb8a);
        s.halos.put(x + t * 5.2, y - 0.09, -3.69, 0.62, 0.62, 1, 0xff9637);
      }
    }

    // Station concourse and blue enamel NS-style platform boards.
    b(-36, 1.96, 21, 10.91, 3.9, 4.2, 0x835044);
    b(-36, 4, 21, 11.43, 0.31, 4.73, 0x9caab5);
    for (let n = 0; n < 12; n++) l(-40.97 + n * 0.9, 2, 23.12, 0.69, 2.79, 0.065, 0xe6a765);
    b(-36, 3.3, 23.3, 5.02, 0.92, 0.35, 0x26456f);
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.161;
      b(-43 + 3.03 * sin(a), 3.12 + 1.89 * cos(a), 21, 0.51, 0.099, 21, j % 2 ? 0x667f96 : 0xb1c8d4, 0, -0.7 * a);
      for (const z of [10.5, 15.75, 21, 26.25, 31.5])
        b(-43 + 3.03 * sin(a), 3.22 + 1.89 * cos(a), z, 0.53, 0.14, 0.1, 0x324359, 0, -0.7 * a);
    }
    for (let j = 12; j <= 30; j += 3) {
      b(-41.94, 1.7, j, 0.13, 3.5, 0.15, 0x33475e);
      l(-42.45, 3.32, j, 1, 0.13, 1.34, 0xffda97);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#153863';
    ctx.fillRect(0, 0, 512, 96);
    ctx.font = 'bold 59px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'white';
    ctx.fillText('CENTRAAL', 256, 70);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(new T.PlaneGeometry(5, 0.9), new T.MeshBasicMaterial({ map }));
    sign.position.set(-36, 3.3, 23.49);
    s.scene.add(sign);
    for (const obj of [sign.material, sign.geometry, map]) s.resources.add(obj);
  }

  function furnishings(s) {
    const r = s.rng,
      b = s.fixed.put,
      l = s.lit.put;
    s.posts = [];
    function lamp(x, z, quay) {
      s.posts.push({ x, z, r: 0.19 });
      b(x, 1.04, z, 0.064, 2.16, 0.064, 0x242b37);
      b(x, 2.34, z, 0.4, 0.072, 0.38, 0x242b37);
      l(x, 2.18, z, 0.219, 0.29, 0.219, 0xffdb92);
      s.halos.put(x, 2.2, z, 2.32, 2.32, 1, 0xffae57);
      s.halos.put(x, 0.09, z, 3.22, 3.22, 1, 0xd18c45, 0, 0, -PI / 2);
      if (quay)
        for (let n = 0; n < 17; n++)
          l(
            x + r() * 0.39 - 0.19,
            -0.395,
            Math.sign(z) * (2.91 - r() * 2.9),
            0.17 + r() * 0.41,
            0.018,
            0.036,
            0xcb8d56
          );
    }
    function tree(x, z, h) {
      if (Math.abs(x) < 44 && Math.abs(z) < 47) s.posts.push({ x, z, r: 0.34 });
      s.trunk.put(x, h * 0.37, z, 0.17, h * 0.74, 0.17, 0x493c3c);
      if (r() < 0.61) {
        for (let j = 0; j < 2; j++) {
          s.pine.put(x, h * (0.56 + 0.21 * j), z, h * (0.54 - 0.1 * j), h * 0.66, h * (0.54 - 0.1 * j), 0x23433f);
          s.pine.put(x, h * (0.75 + 0.21 * j), z, h * 0.237, h * 0.31, h * 0.237, 0x9aaeb0);
        }
      } else {
        for (const k of [-1, 1]) b(x + k * 0.28, h * 0.64, z, 0.086, h * 0.47, 0.081, 0x493c3c, 0, k * 0.48);
        s.round.put(x, h * 0.85, z, h * 0.47, h * 0.51, h * 0.47, 0x42544b);
        s.round.put(x, h * 1.01, z, h * 0.36, h * 0.21, h * 0.36, 0x91a1a1);
      }
    }
    for (const z of [...cross, -3.4, 3.4]) {
      for (let i = 0; i < 16; i++) {
        const x = xAt(i);
        if (i % 2) lamp(x, z + (Math.abs(z) > 4 ? 1.37 : 0), Math.abs(z) < 4);
        else if (z !== -3.4) tree(x, z + (Math.abs(z) > 4 ? -1.31 : 0), 2.3 + r() * 1.5);
      }
    }
    for (const x of roads) for (let z = -40; z <= 41; z += 7) if (Math.abs(z) > 4) lamp(x + 1.35, z);
    for (let j = 0; j < 170; j++) {
      const k = r() < 0.5 ? 1 : -1;
      if (j % 2) tree(k * (52 + r() * 15), r() * 107 - 53, 2 + r() * 4);
      else tree(r() * 99 - 49, k * (48 + r() * 9), 2 + r() * 4);
    }
  }

  // 3. Indicators and movement.
  const grades = ['#41e47e', '#88db61', '#bdd755', '#ffd45e', '#fca04c', '#fd7655', '#eb4748'];
  function systems(s) {
    const r = s.rng;
    s.walkers = Array.from({ length: 220 }, (_, i) => ({
      u: r(),
      side: i % 2 ? 1 : -1,
      speed: 0.54 + r() * 0.49,
      lane: r(),
      coat: [0xba583d, 0x263244, 0xcc8d36, 0x548383, 0x68516c, 0x303b4f][i % 6],
    }));
    s.cars = Array.from({ length: 42 }, (_, i) => ({
      u: r(),
      side: i % 2 ? 1 : -1,
      speed: 2.55 + r() * 1.68,
      paint: [0xc3b9ab, 0x394252, 0x465977, 0x9c4844, 0x273440, 0x566868, 0xba8846][i % 7],
    }));
    const flakes = new Float32Array(3100 * 3);
    for (let i = 0; i < flakes.length; i += 3) {
      flakes[i] = r() * 92 - 46;
      flakes[i + 1] = r() * 34;
      flakes[i + 2] = r() * 92 - 46;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(flakes, 3));
    const mat = new T.PointsMaterial({
      color: 0xf2f7ff,
      opacity: 0.72,
      transparent: true,
      depthWrite: false,
      size: 0.114,
      sizeAttenuation: true,
    });
    s.snow = new T.Points(geo, mat);
    s.snow.frustumCulled = false;
    s.scene.add(s.snow);
    s.resources.add(geo);
    s.resources.add(mat);
    s.dark = color(0x263444);
    s.gray = color(0x666d77);
    s.tint = color(0);
  }

  function updateLot(s, lot, v) {
    const old = lot.previous;
    if (old && old.base === v.base && old.occ === v.occ && old.gray === v.gray) return;
    for (const part of lot.parts) {
      const { b, id, key, y, base, threshold } = part,
        scale = v[key];
      if (!old || scale !== old[key]) {
        b.height(id, y * scale, part.sy * scale);
        b.mesh.instanceMatrix.array[id * 16 + 1] = part.xy * scale;
      }
      if (threshold >= 0) {
        const power = ease((v.occ - threshold) * 10 + 0.5) * clamp(v.occ * 10);
        b.paint(id, s.tint.copy(s.dark).lerp(base, power));
      } else if (!old || old.gray !== v.gray) {
        b.paint(id, s.tint.copy(base).lerp(s.gray, v.gray));
      }
    }
    lot.previous = { ...v };
  }

  function border(b, x, z, w, d, y, c, sw = 0.086) {
    for (const k of [-1, 1]) {
      b(x + (k * w) / 2, y, z, sw, sw, d, c);
      b(x, y, z + (k * d) / 2, w, sw, sw, c);
    }
  }

  function structures(s) {
    const b = s.detail.put,
      l = s.signals.put,
      V = s.view;
    if (s.dirty) {
      s.variants.reset();
      s.variantGlass.reset();
      s.windowGlow.reset();
    }
    s.detail.reset();
    s.signals.reset();
    for (const lot of s.lots) {
      const v = V.lots[lot.n],
        { x, z, h } = lot;
      if (s.dirty) {
        updateLot(s, lot, v);
        if (v.base > 0.4 && v.occ > 0.01)
          for (const part of lot.halos)
            if (part.threshold < v.occ)
              s.windowGlow.put(lot.x + part.dx, part.y * v.base, lot.z + part.dz + 0.063, 1.63, 0.98, 1, 0xe89747);
      }
      const H = (lot.roof = Math.max(h * v.base, v.alt));
      if (v.alt > 0.001 && s.dirty) drawVariant(s, lot, v);
      const band = v.band;
      if (band > 0.01) {
        const c = v.tint;
        border(l, x, z, 4.14, 4.43, H + 0.24, c, 0.105 * band);
        l(x, Math.max(0.26, H - 0.29), z + 2.25, 3.54, 0.18 * band, 0.075, c);
      }
      if (v.label > 0.01) {
        const c = grades[Math.round(v.grade)];
        l(x + 1.55, H * 0.54, z + 2.19, 0.47, H * 0.76 * v.label, 0.11, c);
        l(x, H + 0.21, z, 3.88, 0.125 * v.label, 4.1, c);
      }
      if (v.rubble > 0.01)
        for (let j = 0; j < 11; j++) {
          const a = j * 7.9;
          b(
            x + 1.53 * sin(a),
            0.12,
            z + 1.47 * cos(a * 1.6),
            0.74,
            (0.18 + j * 0.04) * v.rubble,
            0.53,
            j % 2 ? 0xa29883 : 0x6d5448,
            a
          );
        }
      if (v.fence > 0.02) {
        for (const k of [-1, 1])
          for (let n = -2; n <= 2; n++) {
            b(x + n, 0.6 * v.fence, z + k * 2.15, 0.065, 1.18 * v.fence, 0.065, 0xe3b64c);
            b(x + k * 2, 0.6 * v.fence, z + n, 0.065, 1.18 * v.fence, 0.065, 0xe3b64c);
          }
        for (const y of [0.26, 0.59, 1.08]) border(l, x, z, 4, 4.29, y * v.fence, s.p.warn, 0.069);
      }
      if (v.scaffold > 0.01) {
        const height = (H + 0.84) * v.scaffold;
        for (const k of [-1, 1])
          for (let n = -2; n <= 2; n++) {
            b(x + n, height / 2, z + k * 2.25, 0.085, height, 0.085, 0xe0c098);
            b(x + k * 2.03, height / 2, z + n, 0.085, height, 0.085, 0xd7b891);
          }
        for (let y = 0.4; y < height; y += 0.94) {
          border(b, x, z, 4.16, 4.5, y, 0xeeb15a, 0.106);
          b(x, y, z + 2.19, 4.13, 0.1, 0.38, 0xc79462);
        }
      }
      if (v.queue > 0.01)
        for (let n = 0; n < 3; n++) {
          b(x + 0.12 * n, 0.46 + n * 0.42, z, 1.45, 0.38 * v.queue, 1.02, 0xc4bda9);
          l(x + 0.12 * n, 0.46 + n * 0.42, z + 0.53, 1.1, 0.07, 0.03, s.p.warn);
        }
      if (v.crane > 0.015) crane(s, lot, v, b, l);
      if (v.zone > 0.01) border(l, x, z, 4.09, 4.36, 0.19, s.p.course, 0.129 * v.zone);
    }
    if (s.dirty)
      s.groups.shops.forEach((lot, i) => {
        const v = V.lots[lot.n];
        s.tint.set(0xff963a).multiplyScalar(v.occ * v.base);
        s.halos.paint(s.shopGlow + i * 2, s.tint);
        s.halos.paint(s.shopGlow + i * 2 + 1, s.tint);
      });
    overlays(s);
  }

  function crane(s, lot, v, b, l) {
    const x = lot.x - 1.6,
      z = lot.z - 1.54,
      H = (Math.max(lot.h, lot.roof) + 4.3) * v.crane;
    const c = v.stop > 0.5 ? 0x9b8270 : 0xf4af42;
    for (const k of [-1, 1]) for (const m of [-1, 1]) b(x + k * 0.21, H / 2, z + m * 0.21, 0.086, H, 0.086, c);
    for (let y = 0.4; y < H; y += 0.76) {
      b(x, y, z + 0.23, 0.07, 0.85, 0.063, c, 0, Math.floor(y / 0.76) % 2 ? 0.49 : -0.49);
      b(x, y, z, 0.51, 0.07, 0.51, c);
    }
    const a = lot.n * 1.51 + sin(lot.clock || 0) * 0.71;
    const arm = (u, y, w, h, d, tint) => b(x + u * cos(a), H + y, z - u * sin(a), w, h, d, tint, a);
    arm(1.7, 0, 8.34, 0.24, 0.38, c);
    arm(1.7, 0.34, 8.34, 0.086, 0.14, c);
    for (let j = -2; j < 6; j += 0.55) arm(j, 0.2, 0.08, 0.42, 0.13, c);
    arm(-1.88, -0.38, 1.12, 0.62, 0.77, 0x586073);
    arm(0.42, -0.57, 0.79, 0.87, 0.7, 0xf7ba4f);
    const hook = 1.95 + 0.76 * cos((lot.clock || 0) * 2.6);
    arm(4.4, -hook / 2, 0.045, hook, 0.05, 0x302a31);
    arm(4.4, -hook, 0.48, 0.22, 0.38, c);
    l(x, H + 0.51, z, 0.19, 0.19, 0.19, 0xff5841);
  }

  function animateCity(s) {
    const t = s.time,
      V = s.view,
      quality = [1, 0.68, 0.44][s.tier];
    structures(s);
    for (const lot of s.lots) {
      const v = V.lots[lot.n];
      if (v.crane && !s.reduced) lot.clock = (lot.clock || 0) + 0.34 * (1 - v.stop) * (t - (s.lastTime || 0));
    }
    s.lastTime = t;
    s.contact.mesh.visible = true;
    s.mobile.reset();
    s.bulbs.reset();
    s.coins.reset();
    s.sparks.reset();
    const m = s.mobile.put,
      l = s.bulbs.put;
    winterMotion(s, t, quality);
    const people = Math.round(quality * V.crowd);
    for (let i = 0; i < people; i++) {
      const p = s.walkers[i],
        moving = p.u + (t * p.speed * p.side) / 80;
      const core = i % 3 !== 0,
        len = core ? 78 - 55 * 0 : 79;
      let x = ((((((moving * 80) / len) % 1) + 1) % 1) - 0.5) * len;
      if (!core && i % 2 === 0) x = 16 + (((((moving * 2.15) % 1) + 1) % 1) - 0.5) * 41;
      const z = core ? -3.48 - p.lane * 0.97 : i % 2 === 0 ? -18.03 + p.lane * 0.36 : 3.5 + p.lane * 0.82;
      const y = 0.32 + 0.025 * sin(i + t * 7);
      m(x, y, z, 0.225, 0.42, 0.21, p.coat);
      m(x, y + 0.284, z, 0.174, 0.17, 0.174, 0xd3a385);
      umbrella(s, x, z, i);
      for (const k of [-1, 1]) m(x + k * 0.064, 0.117, z, 0.075, 0.22, 0.1, 0x283140, 0, k * 0.46 * sin(i + t * 7));
    }
    for (let i = 0; i < Math.floor(s.cars.length * quality * V.traffic); i++) {
      const car = s.cars[i],
        k = car.side,
        vertical = i % 3 !== 0;
      const route = vertical ? roads[i % 5] : cross[Math.floor(i / 3) % 6];
      const u = (((car.u + (t * car.speed) / 90) % 1) - 0.5) * 90 * k;
      const x = vertical ? route - 0.74 * k : u,
        z = vertical ? u : route + 0.73 * k;
      const yaw = vertical ? 0 : PI / 2;
      m(x, 0.21, z, 0.81, 0.39, 1.59, car.paint, yaw);
      m(x, 0.49, z, 0.695, 0.29, 0.88, 0x425265, yaw);
      m(x, 0.65, z, 0.68, 0.05, 0.79, car.paint, yaw);
      for (const a of [-1, 1]) {
        l(
          x + (vertical ? a * 0.25 : k * 0.81),
          0.24,
          z + (vertical ? k * 0.81 : a * 0.25),
          0.166,
          0.112,
          0.055,
          0xffe6af,
          yaw
        );
        l(
          x + (vertical ? a * 0.25 : -k * 0.81),
          0.24,
          z + (vertical ? -k * 0.81 : a * 0.25),
          0.143,
          0.09,
          0.055,
          0xff6146,
          yaw
        );
      }
    }
    // Ease to a stop next to the passenger hall, dwell, depart.
    const phase = (t + 8) % 39;
    const train =
      phase < 15
        ? mix(-62, 31, 1 - (1 - phase / 15) ** 2)
        : phase < 21
          ? 31
          : mix(31, 94, ((phase - 21) / 18) ** 2);
    for (let i = 0; i < 4; i++) {
      const z = train - i * 6.86;
      m(-45, 0.92, z, 1.57, 1.65, 6.65, 0xe4ac42);
      m(-45, 1.82, z, 1.6, 0.24, 6.6, 0xc1bcb0);
      m(-45, 1.06, z, 1.6, 0.68, 6.67, 0x1b477f);
      for (let j = 0; j < 7; j++) l(-44.175, 1.08, z + j * 0.82 - 2.46, 0.04, 0.45, 0.63, 0xffcf84);
    }
    s.snow.visible = !s.reduced && s.weather.snow > 0.005;
    if (!s.reduced) {
      const pos = s.snow.geometry.attributes.position;
      const count = Math.floor(pos.count * quality * s.weather.snow);
      s.snow.geometry.setDrawRange(0, count);
      const dt = t - (s.lastSnow ?? t);
      for (let i = 0; i < count; i++) {
        const y = pos.getY(i) - dt * (1.17 + 0.12 * (i % 6));
        pos.setY(i, y < 0 ? 34 : y);
      }
      s.lastSnow = t;
      s.snow.position.x = (1.45 + s.weather.snow * 2) * sin(t * 0.4);
      pos.needsUpdate = true;
    }
  }

  // Winter details. All procedural materials and instance buffers belong to this mount.
  function winter(s) {
    const b = s.fixed.put,
      l = s.lit.put;
    const plane = new T.PlaneGeometry();
    s.windowGlow = batch(s, plane, s.glowMaterial, 1800, true);
    s.variants = batch(s, s.box, s.matte, 1300, true);
    s.variantGlass = batch(s, s.box, s.light, 2200, true);
    s.wire = batch(
      s,
      s.box,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.59, depthWrite: false }),
      440,
      true
    );
    s.water = batch(
      s,
      s.box,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.64, depthWrite: false }),
      12,
      true
    );
    s.wheels = batch(s, new T.TorusGeometry(0.44, 0.055, 4, 12), s.matte, 110, true);
    s.smoke = batch(
      s,
      plane,
      new T.MeshBasicMaterial({
        map: s.glowMaterial.map,
        transparent: true,
        opacity: 0.128,
        depthWrite: false,
        color: 0xd9e4ed,
      }),
      220,
      true
    );
    s.chimneys = s.lots.filter((l) => ['terrace', 'shop'].includes(l.kind) && l.n % 2 === 0);
    // A small fragment shader bends broken bands of lamplight. No environment map.
    const shore = new T.DataTexture(new Uint8Array(128), 16, 2, T.RGBAFormat);
    shore.magFilter = T.LinearFilter;
    shore.minFilter = T.LinearFilter;
    shore.needsUpdate = true;
    s.resources.add(shore);
    const mat = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, night: { value: 1 }, shore: { value: shore } },
      vertexShader:
        'varying vec3 world;void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: [
        'uniform float clock; uniform float night; uniform sampler2D shore; varying vec3 world;',
        'void main(){vec2 p=world.xz;float t=clock;vec3 eye=normalize(cameraPosition-world);',
        'float k=sin(p.x*3.2+p.y*8.6-t*1.8);float r=sin(p.y*18.+1.8*k+t*1.9);',
        'float d=sin(p.y*34.-p.x*1.6+t*3.4+.88*r);vec3 normal=normalize(vec3(.065*k,1.,.11*r+.064*d));',
        'float fresnel=.09+.91*pow(clamp(1.-dot(eye,normal),0.,1.),3.8);',
        'vec3 deep=mix(vec3(.075,.19,.248),vec3(.008,.045,.077),night);',
        'vec3 c=mix(deep,vec3(.29,.393,.49)*(.86-.33*night),fresnel);',
        'float x=p.x+.21*k+.19*r+.13*d-eye.x*(3.-abs(p.y))*.69;',
        'float a=abs(mod(x+1.45,10.4)-5.2);float lamp=exp(-3.55*a);',
        'float m=texture2D(shore,vec2(clamp(x/82.+.5,0.,1.),mix(.25,.75,smoothstep(-1.3,1.3,p.y)))).r;',
        'float glass=pow(max(0.,cos(5.89*x)),7.)*m;float ripple=pow(.5+.5*d,3.);',
        'float shine=(lamp*.93+glass*.76)*(.16+.96*ripple)*(.32+.68*abs(p.y)/3.);',
        'c+=vec3(.027,.053,.092)*ripple+vec3(1.,.498,.159)*shine*(.68+.46*night);',
        'gl_FragColor=vec4(c,1.);',
        '#include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });

    const sheet = new T.PlaneGeometry(200, 6.04);
    const surface = new T.Mesh(sheet, mat);
    surface.rotation.x = -PI / 2;
    surface.position.y = -0.419;
    s.scene.add(surface);
    s.resources.add(mat);
    s.resources.add(sheet);
    s.ripples = mat.uniforms;
    for (const x of roads)
      for (const k of [-1, 1])
        for (const end of [-1, 1]) {
          const xx = x + k * 1.68,
            z = end * 2.94;
          b(xx, 0.47, z, 0.17, 1.12, 0.17, 0x29354a);
          l(xx, 1.1, z, 0.23, 0.22, 0.23, 0xffdd9b);
          s.halos.put(xx, 1.1, z, 1.82, 1.82, 1, 0xe68c45);
        }
    // Embedded tram rails and overhead lines.
    for (const k of [-1, 1]) b(0, -0.045, 16.5 + k * 0.54, 84, 0.05, 0.058, 0xb5c4d2);
    b(0, 3.55, 16.5, 83, 0.037, 0.036, 0x293342);
    for (let x = -38; x <= 40; x += 8.7) {
      b(x, 1.76, 18.05, 0.095, 3.61, 0.09, 0x283749);
      b(x, 3.55, 17.21, 0.06, 0.065, 1.75, 0x283749);
    }
    // Finials and a small octagonal lantern at the base of the spire.
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      b(xAt(7) + 0.77 * sin(a), 12.46, -12 + 0.77 * cos(a), 0.13, 1.62, 0.13, 0xa69883);
      l(xAt(7) + 0.66 * sin(a + 0.39), 12.54, -12 + 0.66 * cos(a + 0.39), 0.28, 0.97, 0.18, 0xffcc79, a + 0.39);
    }
  }
  function cycle(s, x, z, rider, t) {
    const b = s.mobile.put;
    for (const side of [-1, 1]) {
      s.wheels.put(x + 0.32 * side, 0.258, z, 0.49, 0.49, 0.49, 0x161f2b);
      b(x + 0.16 * side, 0.36, z, 0.052, 0.42, 0.045, 0x8c4c34, 0, 0.9 * side);
    }
    b(x, 0.46, z, 0.6, 0.055, 0.052, 0xb88653);
    b(x + 0.29, 0.45, z, 0.05, 0.52, 0.05, 0x333e47, 0, 0.26);
    b(x - 0.19, 0.59, z, 0.21, 0.076, 0.12, 0x172634);
    b(x + 0.26, 0.72, z, 0.075, 0.05, 0.31, 0xc0c7ca);
    if (!rider) return;
    b(x - 0.09, 0.81, z, 0.24, 0.46, 0.29, 0x365373, 0, -0.32);
    b(x, 0.1 + 1.02, z, 0.19, 0.2, 0.2, 0xe1b494);
    b(x, 1.22, z, 0.215, 0.1, 0.218, 0xb55742);
    b(x + 0.14, 0.81, z, 0.4, 0.075, 0.25, 0x38486a, 0, -0.48);
    for (const k of [-1, 1])
      b(
        x - 0.07,
        0.48 + 0.072 * k * sin(t * 7),
        z + k * 0.106,
        0.082,
        0.39,
        0.09,
        0x313442,
        0,
        0.39 * k * sin(t * 7)
      );
    s.bulbs.put(x + 0.37, 0.54, z, 0.07, 0.092, 0.093, 0xffdf8f);
  }
  function winterMotion(s, t, quality) {
    const night = s.weather.day;
    s.sky.intensity = mix(1.86, 0.74, night);
    s.moon.intensity = mix(1.51, 1.06, night);
    s.sun.intensity = mix(1.34, 0.4, night);
    s.scene.fog.color.set(0x9e91a1).lerp(s.clearFog, night);
    s.glowMaterial.opacity = 0.33 + 0.43 * night;
    s.ripples.clock.value = t;
    s.ripples.night.value = night;
    const b = s.mobile.put,
      l = s.bulbs.put;
    s.wheels.reset();
    quayLife(s, t);
    s.smoke.reset();
    const tram = ((t * 2.95 + 35) % 104) - 52;
    for (let j = 0; j < 3; j++) {
      const x = tram - 3.54 * j;
      b(x, 0.7, 16.5, 3.5, 1.3, 1.3, 0xb43933);
      b(x, 1.32, 16.5, 3.46, 0.27, 1.39, 0xe6e5d7);
      b(x, 0.84, 16.5, 3.53, 0.62, 1.33, 0x243945);
      for (let i = -1; i <= 1; i++) l(x + i * 1.07, 0.83, 17.185, 0.84, 0.42, 0.04, 0xffd697);
      if (j === 0) for (const k of [-1, 1]) l(x + 1.78, 0.31, 16.5 + k * 0.43, 0.08, 0.2, 0.15, 0xffdfa0);
    }
    b(tram - 3.4, 1.98, 16.5, 0.1, 1.43, 0.08, 0x233541, 0, -0.68);
    b(tram - 3.4, 2.96, 16.5, 0.1, 1.4, 0.08, 0x233541, 0, 0.68);
    const boat = ((t * 1.13 + 41) % 95) - 47.5;
    const y =
      -0.22 +
      0.031 * sin(t * 2.1) -
      1.04 * (1 - ease((Math.min(...roads.map((a) => Math.abs(a - boat))) - 2.4) / 1.8));
    b(boat, y, 0, 3.62, 0.33, 1.27, 0x162638);
    b(boat, y + 0.23, 0, 3.34, 0.16, 1.16, 0xb88757);
    b(boat - 0.21, y + 0.52, 0, 2.5, 0.55, 1.03, 0x6a493a);
    b(boat - 0.21, y + 0.86, 0, 2.72, 0.13, 1.12, 0xe8e5d9);
    for (let j = 0; j < 4; j++) l(boat - 1.12 + j * 0.59, y + 0.54, 0.533, 0.46, 0.32, 0.034, 0xffce84);
    for (const k of [-1, 1]) l(boat - 2.85, y - 0.13, k * 0.79, 2, 0.02, 0.062, 0x689aad, k * 0.21);
    for (let i = 0; i < 12; i++)
      cycle(s, [-14, 7, 26, -37][i % 4] + Math.floor(i / 4) * 1.13, i % 4 === 3 ? 23.95 : 3.37, false, t);
    for (let j = 0; j < 6 * quality; j++)
      cycle(s, ((t * (1.71 + j * 0.08) + j * 13.7) % 80) - 40, j % 2 ? -4.24 : 4.19, true, t + j);
    if (!s.reduced && s.tier < 2)
      for (const lot of s.chimneys) {
        const v = s.view.lots[lot.n];
        if (v.base < 0.8 || v.occ < 0.2) continue;
        for (let n = 0; n < 3; n++) {
          const u = (t * 0.23 + n / 3 + lot.n * 0.37) % 1;
          const w = 0.43 + 1.97 * u;
          s.smoke.put(
            lot.x + 1.58 + 0.91 * u + 0.16 * sin(t + lot.n + u * 5),
            lot.roof + 1.66 + u * 2.47,
            lot.z - 1.1,
            w,
            w * 1.29,
            1,
            0xd1d7e3
          );
        }
      }
    for (const fx of s.view.effects) actors(s, fx, s.reduced ? 0 : t, quality);
  }

  // Variants are redrawn only during a state change. Extensions use the same
  // instanced façade and roof kit, including a civic portico and a clock lantern.
  function drawVariant(s, lot, v) {
    const specData = spec(v.kind),
      h = v.alt,
      x = lot.x,
      z = lot.z;
    const b = s.variants.put,
      l = s.variantGlass.put;
    const w = clamp(specData.width || 3.88, 0.5, 4.14),
      d = clamp(specData.depth || 4.15, 0.5, 4.38);
    const n = clamp(Math.round(specData.floors || h / 1.21), 1, 18);
    const c = s.tint.set(specData.colour ?? specData.color ?? '#907563').lerp(s.gray, v.gray);
    const trim = specData.trim || '#dce4ec';
    const optional = clamp(h / 1.8);
    b(x, h / 2, z, w, h, d, c);
    b(x, h + 0.04, z, w + 0.14, 0.12 * optional, d + 0.16, trim);
    for (let i = 0; i < n; i++) {
      const y = (h * (i + 0.54)) / n;
      b(x, (h * i) / n + 0.055, z, w + 0.055, 0.072 * optional, d + 0.08, trim);
      for (let j = 0; j < 4; j++) {
        const a = ((j - 1.5) * w) / 4;
        const on = ((i * 17 + j * 31 + lot.n * 59) % 101) / 101 < v.occ;
        const tint = on ? specData.window || 0xffce81 : 0x25394c;
        l(x + a, y, z + d / 2 + 0.033, w * 0.165, (h * 0.56) / n, 0.05, tint);
        l(x + w / 2 + 0.025, y, z + a, 0.05, (h * 0.56) / n, d * 0.16, tint);
        if (on && j === 1) s.windowGlow.put(x + a, y, z + d / 2 + 0.07, 1.96, 1.2, 1, 0xe68c47);
      }
    }
    if (specData.roof === 'gable') {
      for (const k of [-1, 1])
        b(x + k * w * 0.25, h + 0.46 * optional, z, w * 0.64, 0.21, d + 0.23, trim, 0, -k * 0.49);
    } else if (specData.roof === 'civic') {
      for (let j = -2; j <= 2; j++) b(x + j * w * 0.2, h * 0.46, z + d / 2 + 0.12, 0.18, h * 0.92, 0.28, trim);
      b(x, h - 0.16, z + d / 2 + 0.15, w + 0.16, 0.39, 0.39, trim);
      b(x, h + 0.61, z, 1.63, 1.19, 1.68, c);
      b(x, h + 1.26, z, 1.84, 0.18, 1.89, trim);
      l(x, h + 0.61, z + 0.86, 0.57, 0.6, 0.05, 0xffd692);
      b(x, h + 1.97, z, 0.07, 1.5, 0.07, 0xb99864);
      b(x + 0.36, h + 2.43, z, 0.72, 0.44, 0.075, s.p.course);
    } else b(x + 0.34, h + 0.18, z - 0.34, w * 0.54, 0.29 * optional, d * 0.36, 0x48576a);
    if (v.kind === 'shop') b(x, 0.97, z + d / 2 + 0.25, w, 0.21, 0.65, 0xac4741);
  }
  function overlays(s) {
    const l = s.signals.put,
      b = s.detail.put,
      g = s.wire.put;
    s.water.reset();
    s.wire.reset();
    for (const lot of s.lots) {
      const f = s.view.lots[lot.n].ghost;
      if (f < 0.01) continue;
      const h = Math.max(5.4, lot.roof + 2) * f;
      for (let y = 0.26; y < h; y += 1.17) border(g, lot.x, lot.z, 4.07, 4.3, y, s.p.course, 0.065);
      border(g, lot.x, lot.z, 4.07, 4.3, h, s.p.course, 0.095);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) g(lot.x + i * 2.035, h / 2, lot.z + j * 2.15, 0.07, h, 0.07, s.p.course);
    }
    const wet = s.view.effects.filter((o) => o.kind === 'water');
    for (const fx of s.view.effects) {
      const f = fx.level,
        r = fx.rect;
      if (fx.kind === 'meter') {
        const { x, z, roof } = fx.anchor,
          y = (roof || 0) + 0.73;
        const opacity = fx.weight ?? 1;
        b(x, y + 2, z, 0.86 * opacity, 4, 0.77, 0x1e3549);
        l(x, y + 2 * f, z + 0.11, 0.7 * opacity, 4 * f, 0.84, fx.tint);
        l(x, y + 4 * f, z + 0.11, 1.11 * opacity, 0.08, 0.99, fx.tint);
        for (let j = 0; j <= 4; j++) l(x - 0.48, y + j, z + 0.43, 0.23 * opacity, 0.055, 0.086, 0xd1e8ed);
      }
      if (fx.kind === 'boundary' && f > 0.01) {
        let y = 0.33;
        for (const w of wet)
          if (Math.abs(r.x - w.rect.x) < (r.w + w.rect.w) / 2 && Math.abs(r.z - w.rect.z) < (r.d + w.rect.d) / 2)
            y = Math.max(y, w.level + 0.16);
        border(l, r.x, r.z, r.w + 0.31, r.d + 0.33, y, s.p.course, 0.168 * f);
        for (let i = 1; i <= 3; i++)
          border(g, r.x, r.z, r.w + 0.31, r.d + 0.33, y, s.p.course, (0.18 + i * 0.068) * f);
        for (const k of [-1, 1])
          for (const j of [-1, 1])
            l(
              r.x + (k * (r.w + 0.31)) / 2,
              y + 0.55 * f,
              r.z + (j * (r.d + 0.33)) / 2,
              0.116,
              1.11 * f,
              0.116,
              s.p.course
            );
      }
      if (fx.kind === 'water' && f > 0.01) {
        s.water.put(r.x, f / 2 - 0.05, r.z, r.w + 1.4, f, r.d + 3.33, 0x409de5);
        for (let j = 0; j < 48; j++) {
          const t = j * 1.52;
          l(
            r.x + r.w * 0.5 * sin(t),
            f - 0.024,
            r.z + (r.d + 3) * 0.48 * cos(4.48 * t),
            0.42 + 0.2 * sin(t + s.time),
            0.019,
            0.05,
            0x9adde8
          );
        }
      }
    }
  }
  function actors(s, fx, t, quality) {
    const m = s.mobile.put,
      l = s.bulbs.put;
    const { kind, level, rect: r } = fx;
    function person(x, y, z, n) {
      m(x, y + 0.27, z, 0.258, 0.49, 0.24, [0xb2533d, 0x48839c, 0x33476a, 0xd39648][n % 4]);
      m(x, y + 0.61, z, 0.182, 0.2, 0.18, 0xcfa88f);
      m(x, y + 0.703, z, 0.21, 0.089, 0.2, 0x283444);
      if (fx.kind === 'people' && y < 0.3) umbrella(s, x, z, n);
    }
    if (kind === 'people') {
      for (let i = 0; i < Math.round(quality * level * 102); i++) {
        const a = s.walkers[i],
          len = Math.max(4, r.w);
        const phase = (a.u + (t * a.speed * a.side) / len + 100) % 1;
        person(r.x + (phase - 0.5) * len, 0.018, r.z + r.d / 2 + 0.23 + 0.56 * a.lane, i);
      }
    } else if (kind === 'crowd') {
      const rally = fx.style === 'protest';
      for (let i = 0; i < Math.round(quality * level * (rally ? 26 : 16)); i++) {
        const a = i * 2.39996,
          u = 0.42 * Math.sqrt(i + 0.5);
        const x = r.x + sin(a) * u,
          z = r.z + r.d / 2 + 0.48 + cos(a) * u * 0.42;
        person(x, 0, z, i);
        if (i % (rally ? 3 : 7) === 0) {
          m(x + 0.17, 0.78, z, 0.048, 1.3, 0.047, 0x875843);
          l(x + 0.17, 1.46 + 0.039 * sin(i + t * 2), z, 0.82, 0.48, 0.06, rally ? s.p.warn : s.p.course);
          for (const y of [1.42, 1.54])
            m(x + 0.17, y + 0.039 * sin(i + t * 2), z + 0.04, 0.52, 0.057, 0.03, 0x203142);
        }
      }
    } else if (kind === 'flows' && level > 0.001) {
      const a = fx.start,
        b = fx.end,
        money = fx.what === 'money';
      // In reduced motion replace moving tokens with a fixed directional route.
      const count = s.reduced ? 9 : Math.ceil((money ? 28 : 15) * quality * level);
      for (let i = 0; i < count; i++) {
        const u = (i * 0.618034 + t * 0.265) % 1;
        const x = mix(a.x, b.x, u),
          z = mix(a.z, b.z, u) + 1.4 * sin(u * PI);
        const y = mix((a.roof || 0) + 0.92, (b.roof || 0) + 0.92, u) + sin(PI * u) * 4.7;
        if (s.reduced) {
          // A single solid route indicates the direction without moving particles.
          const k = (i + 0.5) / count;
          const dx = (b.x - a.x) / count,
            dz = (b.z - a.z) / count;
          const dy = ((b.roof || 0) - (a.roof || 0)) / count;
          const span = Math.hypot(dx, dz, dy);
          l(
            mix(a.x, b.x, k),
            mix(a.roof || 0, b.roof || 0, k) + 1.4,
            mix(a.z, b.z, k),
            span + 0.02,
            0.096,
            0.11 + 0.15 * k,
            money ? 0xffce74 : s.p.course,
            Math.atan2(-dz, dx),
            Math.asin(dy / (span || 1))
          );
          continue;
        }
        if (money) {
          s.coins.put(x, y, z, 0.39, 0.087, 0.39, 0xffdc77, t * 3 + i, 1.13);
          s.sparks.put(x, y, z, 1.47, 1.47, 1, 0xffb33e);
          if (i % 2 === 0) {
            const q = (i * 0.716 + t * 0.38) % 1;
            s.coins.put(
              a.x + 2.36 * sin(i * 7),
              (a.roof || 0) + 7.1 - q * 7,
              a.z + 2.26 * cos(i * 11),
              0.33,
              0.08,
              0.33,
              0xffd16e,
              t + i,
              1.1
            );
          }
        } else if (fx.what === 'goods') {
          m(x, y, z, 0.61, 0.6, 0.63, 0xe89b56);
          l(x, y, z, 0.15, 0.61, 0.65, 0xffdc9e);
        } else person(x, y, z, i);
      }
    }
  }

  function roundBox(c, x, y, w, h, r, fill, line) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  function text(c, str, x, y, fill, size, weight = 600, align = 'center', max = 1000) {
    c.fillStyle = fill;
    c.font = weight + ' ' + size + 'px system-ui, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y, max);
  }
  function widget(s, small) {
    const { ctx: c, width: w, p } = s,
      q = s.step.quadrant;
    const W = small ? 120 : 174,
      H = small ? 92 : 118,
      x = w - W - 14,
      y = 14;
    const cx = x + W * 0.5,
      cy = y + H * 0.5;
    c.save();
    roundBox(c, x, y, W, H, 13, 'rgba(9,20,34,.91)', '#455465');
    for (let n = 1; n <= 4; n++) {
      const dx = n === 1 || n === 4 ? 1 : -1,
        dy = n < 3 ? -1 : 1;
      const xx = cx + dx * W * 0.24,
        yy = cy + dy * H * 0.24,
        active = q === n;
      if (active) {
        c.globalAlpha = 0.19;
        roundBox(c, xx - W * 0.233, yy - H * 0.224, W * 0.466, H * 0.448, 7, p.course);
        c.globalAlpha = 1;
      }
      if (s.options.widgetLabels) {
        text(
          c,
          s.options.widgetLabels[n - 1],
          xx,
          yy,
          active ? p.course : '#bdcde0',
          small ? 11 : 13,
          700,
          'center',
          W * 0.43
        );
        continue;
      }
      text(c, roman[n], xx, yy - 7, active ? p.course : '#9aadc2', small ? 11 : 13, 750);
      text(
        c,
        ['', 'Rent', 'Price', 'Build', 'Stock'][n],
        xx,
        yy + 8,
        active ? '#ffffff' : '#bcc9db',
        small ? 10 : 12,
        550
      );
    }
    c.strokeStyle = '#4b5c70';
    c.beginPath();
    c.moveTo(cx, y + 7);
    c.lineTo(cx, y + H - 7);
    c.moveTo(x + 7, cy);
    c.lineTo(x + W - 7, cy);
    c.stroke();
    if (s.view.loop > 0) {
      const a = W * 0.457,
        b = H * 0.444;
      const path = [
        [a, -b],
        [-a, -b],
        [-a, b],
        [a, b],
        [a, -b],
      ];
      c.strokeStyle = p.good;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(cx + a, cy - b);
      for (let j = 0; j < 4; j++) {
        const f = clamp(s.view.loop - j);
        c.lineTo(cx + mix(path[j][0], path[j + 1][0], f), cy + mix(path[j][1], path[j + 1][1], f));
      }
      c.stroke();
    }
    c.restore();
    return { x: x - 6, y: 0, w: W + 20, h: H + 23 };
  }

  function drawHUD(s) {
    const { ctx: c, width: w, height: h, p } = s,
      small = w < 600 || h < 410;
    const ink = s.ink;
    c.clearRect(0, 0, w, h);
    spotMask(s);
    const avoid = s.options.widget && s.step.quadrant ? [widget(s, small)] : [];
    s.nav.hit = avoid.slice();
    const narration = !!s.guide && showPanel(s);
    const full = !s.guide && s.options.caption && s.mode === 'fullscreen';
    const bottom = narration ? (s.guide.intro ? h - 10 : explain(s)) : h - (full ? (small ? 79 : 64) : 10);
    mini(s, avoid, bottom);
    if (full) {
      const q = s.step.quadrant,
        label = s.step.label;
      const prefix = q ? s.options.widgetLabels?.[q - 1] || roman[q] + '  /  ' + quadrant[q] : s.lesson.title;
      const cw = Math.min(w - 22, Math.max(240, label.length * 7.9 + 46)),
        ch = small ? 62 : 49;
      s.nav.hit.push({ x: (w - cw) / 2, y: h - ch - 11, w: cw, h: ch });
      roundBox(c, (w - cw) / 2, h - ch - 11, cw, ch, 11, 'rgba(8,19,32,.93)', '#486074');
      text(c, prefix.toUpperCase(), w / 2, h - ch + 2, p.course, 10, 750);
      if (small && label.length * 6.6 > cw - 24) {
        const n = label.indexOf(' ', Math.floor(label.length * 0.42));
        text(c, label.slice(0, n), w / 2, h - 41, ink, 12, 550, 'center', cw - 17);
        text(c, label.slice(n + 1), w / 2, h - 25, ink, 12, 550, 'center', cw - 17);
      } else text(c, label, w / 2, h - 27, ink, small ? 12 : 14, 550, 'center', cw - 16);
    }
    if (s.pair) {
      c.fillStyle = 'rgba(6,16,29,.92)';
      c.fillRect(Math.floor(w / 2) - 2, 0, 4, bottom);
      for (const lens of s.pair) {
        const W = Math.min(188, lens.width - 18),
          x = lens.left + (lens.width - W) / 2,
          y = bottom - 37;
        roundBox(c, x, y, W, 30, 7, 'rgba(9,22,37,.95)', '#6891aa');
        text(c, lens.title || lens.cfg.focus, x + W / 2, y + 15, p.course, small ? 11 : 13, 740, 'center', W - 12);
        avoid.push({ x, y, w: W, h: 30 });
      }
    }
    noteHUD(s, avoid, bottom);
    const project = new T.Vector3();
    const placed = [];
    for (const tag of s.labels) {
      if (tag.alpha < 0.015) continue;
      const lot = tag.lot;
      const lens = whichLens(s, lot);
      const left = lens?.left ?? 0,
        width = lens?.width ?? w;
      project
        .set(lot.x, (lot.roof || 0) + (tag.meter != null ? 5.3 : 0.78), lot.z)
        .project(lens?.camera ?? s.camera);
      const ax = left + ((project.x + 1) * width) / 2,
        ay = ((1 - project.y) * h) / 2;
      if (project.z > 1 || project.z < -1 || ax < left || ax > left + width || ay > h || ay < 0) continue;
      const size = (small ? 11 : 13) * s.options.tagScale,
        H = (small ? 26 : 32) * s.options.tagScale + (tag.meter != null ? 9 : 0);
      c.font = '650 ' + size + 'px system-ui, sans-serif';
      const W = Math.min(
        width - 18,
        Math.max(tag.meter != null ? 100 : 10, Math.ceil(c.measureText(tag.str).width) + 24)
      );
      const X = clamp(ax - W / 2, left + 8, left + width - W - 8);
      let box = null;
      for (let row = 0; row < 14 && !box; row++) {
        const y = clamp(ay - H - 21 - (row % 2 ? -1 : 1) * Math.ceil(row / 2) * (H + 5), 9, bottom - H);
        for (const shift of [0, -0.55, 0.55, -1, 1]) {
          const x = clamp(X + W * shift, left + 8, left + width - W - 8);
          if (!avoid.some((a) => x < a.x + a.w + 5 && x + W + 5 > a.x && y < a.y + a.h + 4 && y + H + 4 > a.y)) {
            box = { x, y, w: W, h: H };
            break;
          }
        }
      }
      if (!box) continue;
      avoid.push(box);
      placed.push({ box, tag });
      if (tag.lot.id) s.nav.hit.push({ ...box, lot: tag.lot });
      c.globalAlpha = tag.alpha * 0.9;
      c.strokeStyle = tag.tint;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(box.x + W / 2, box.y + H / 2);
      c.stroke();
      c.fillStyle = tag.tint;
      c.beginPath();
      c.arc(ax, ay, 3.3, 0, PI * 2);
      c.fill();
    }
    for (const {
      box: { x, y, w: W, h: H },
      tag,
    } of placed) {
      c.globalAlpha = tag.alpha;
      const bright = tag.tint;
      const sign = tag.style === 'sign',
        banner = tag.style === 'banner';
      roundBox(c, x, y, W, H, sign ? 2 : banner ? 4 : 8, sign ? bright : 'rgba(8,20,34,.97)', bright);
      if (banner) {
        c.fillStyle = bright;
        c.fillRect(x + 3, y + 3, 4, H - 6);
      }
      text(
        c,
        tag.str,
        x + W / 2,
        y + H / 2 + (tag.meter != null ? -4 : 0.5),
        sign ? '#101b25' : bright,
        (small ? 11 : 13) * s.options.tagScale,
        sign || banner ? 800 : 650,
        'center',
        W - 14
      );
      if (tag.meter != null) {
        roundBox(c, x + 8, y + H - 10, W - 16, 5, 2, '#344659');
        roundBox(c, x + 8, y + H - 10, (W - 16) * tag.meter, 5, 2, bright);
      }
    }
    c.globalAlpha = 1;
    placeMarkers(s, avoid, bottom);
    districtNames(s, avoid, bottom);
    chapterCard(s);
  }
  // 4. Compile a standalone step into a target snapshot. No actions run against
  // the previous scene. A seek, reverse step and direct link all agree.
  function spec(kind) {
    const d = catalog.buildingTypes.get(kind) ?? (Object.hasOwn(builtins, kind) ? builtins[kind] : null);
    if (!d) throw RangeError('Unknown CityStage building type: ' + kind);
    return d;
  }
  function replaceLot(v, kind, amount = 1, convert = false) {
    if (kind === 'newbuild' || kind === 'new-build') kind = 'new';
    if (kind === 'vacant' || kind === 'demolished') {
      Object.assign(v, {
        kind,
        base: 0,
        alt: 0,
        occ: 0,
        rubble: +(kind === 'demolished'),
        crane: 0,
        scaffold: 0,
      });
      return;
    }
    const d = spec(kind),
      p = clamp(amount);
    Object.assign(v, {
      base: 0,
      alt: clamp(d.height || (d.floors || 4) * 1.21, 0.8, 24) * p,
      kind,
      converted: +convert,
      rubble: 0,
      occ: p < 1 ? 0 : (d.occupancy ?? 0.73),
      crane: +(p < 1),
      scaffold: +(p < 1),
    });
  }
  function snapshot(s, lesson, index, numbers, beatIndex = 0) {
    const base = lesson.steps[index],
      cue = base.beats?.[beatIndex];
    const step = cue
        ? { ...base, actions: base.actions.concat(cue.actions), camera: { ...base.camera, ...cue.camera } }
        : base,
      values = { ...step.numbers, ...numbers },
      used = new Set();
    const view = {
      traffic: 0.74,
      crowd: 92,
      loop: 0,
      effects: [],
      lots: s.lots.map((l) => {
        const site = l.kind === 'site';
        const v = {
          base: site ? 0.32 : +(l.kind !== 'vacant'),
          alt: 0,
          kind: l.kind,
          converted: 0,
          grade: l.grade,
          occ: l.occ,
          crane: +site,
          scaffold: +site,
          stop: 0,
          gray: 0,
          label: 0,
          band: 0,
          tint: s.p.course,
          rubble: 0,
          fence: 0,
          zone: 0,
          queue: 0,
          delay: 0,
          ghost: 0,
        };
        const special = s.special.get(l.n);
        if (special) replaceLot(v, special.type);
        return v;
      }),
    };
    const area = select(s, view, step.camera.focus);
    if (!area.length) throw RangeError('Empty camera focus: ' + step.camera.focus);
    const choose = (k) => select(s, view, k, area);
    const labels = [],
      anchors = [],
      effects = view.effects;
    const render = (t) =>
      String(t ?? '').replace(/\{([\w-]+)\}/g, (m, k) => {
        used.add(k);
        return Object.hasOwn(values, k) ? String(values[k]) : m;
      });
    function colour(key) {
      const k = String(key ?? 'course').replace(/^--/, '');
      return Object.hasOwn(s.p, k) ? s.p[k] : k;
    }
    function tag(lot, str, tint = 'course', style = 'tag', meter = null, delay = 0) {
      if (!str) return;
      labels.push({ lot, str: render(str), tint: colour(tint), style, meter, delay, alpha: 1 });
      anchors.push(meter != null ? { ...lot, lift: 5 } : lot);
    }
    function fx(kind, key, level, rest) {
      effects.push({ kind, key: kind + '|' + JSON.stringify(key), level, ...rest });
    }
    function point(k) {
      if (Array.isArray(k) && k.every(Number.isFinite))
        return { x: k[0], z: k.at(-1), roof: k.length === 3 ? k[1] : 0 };
      if (k && typeof k === 'object' && 'x' in k) return { x: k.x, z: k.z, roof: k.y || 0 };
      const lots = choose(k);
      return lots.length === 1 ? lots[0] : region(lots);
    }
    let localPeople = false;
    for (const [op, key, a, b, c] of step.actions) {
      if (op === 'trace') {
        view.loop = clamp(+key, 0, 4);
        continue;
      }
      if (op === 'traffic') {
        view.traffic = clamp(+key);
        continue;
      }
      if (op === 'meter') {
        const anchor = point(key),
          value = clamp(Number(render(a)) || 0);
        fx(op, [key, c], value, { anchor, tint: colour(c) });
        tag(anchor, b, c, 'meter', value);
        continue;
      }
      if (op === 'flows') {
        if (!['money', 'people', 'goods'].includes(b)) throw RangeError('Unknown flow: ' + b);
        const start = point(key),
          end = point(a);
        fx(op, [key, a, b], clamp(c ?? 1), { start, end, what: b });
        anchors.push(start, end);
        continue;
      }
      const lots = choose(key);
      if (!lots.length) continue;
      const patch = (fields) => lots.forEach((l) => Object.assign(view.lots[l.n], fields));
      const one = lots[Math.floor((lots.length - 1) / 2)];
      switch (op) {
        case 'tag':
        case 'sign':
        case 'banner': {
          const str =
            op === 'tag' && b ? (String(a).includes('{') ? String(a).replace('{', b + ' {') : b + ' ' + a) : a;
          const tint = op === 'tag' ? c : op === 'sign' ? 'warn' : 'course2';
          for (const l of lots) tag(l, str, tint, op, null, view.lots[l.n].delay);
          break;
        }
        case 'highlight':
          patch({ band: 1, tint: colour(a) });
          break;
        case 'lights':
          patch({ occ: clamp(+a) });
          break;
        case 'grey':
          patch({ gray: clamp(a ?? 1) });
          break;
        case 'delay':
          lots.forEach((l, i) => (view.lots[l.n].delay = clamp(i * a, 0, 0.68)));
          break;
        case 'build':
        case 'convert':
        case 'demolish':
          lots.forEach((l) =>
            replaceLot(view.lots[l.n], op === 'demolish' ? 'demolished' : a, b ?? 1, op === 'convert')
          );
          break;
        case 'stage':
          patch(a === 0 ? { base: 0, scaffold: 0, crane: 0 } : { base: clamp(a) });
          break;
        case 'scaffold':
          patch({ scaffold: 1 });
          break;
        case 'crane':
          patch({ crane: +(a !== false && a !== 0 && a !== 'off'), stop: +(a === 'stop') });
          break;
        case 'ghost':
          patch({ ghost: 1 });
          break;
        case 'queue':
          patch({ queue: 1 });
          break;
        case 'fence':
          patch({ fence: 1 });
          tag(one, a, 'warn', 'banner');
          break;
        case 'label': {
          const g = 'ABCDEFG'.indexOf(a);
          if (g < 0 && a !== 'original') throw RangeError('Energy grades run from A to G');
          lots.forEach((l) => Object.assign(view.lots[l.n], { label: 1, grade: g < 0 ? l.grade : g }));
          break;
        }
        case 'boundary':
        case 'water': {
          const rect = region(lots);
          if (key === 'polder') {
            rect.z = -51;
            rect.d = 12;
          }
          if (key === 'station') {
            rect.x = -38;
            rect.z = 21;
            rect.w = 17;
            rect.d = 7;
          }
          fx(op, key, op === 'water' ? clamp(+a, 0, 15) : 1, { rect });
          if (op === 'boundary') tag(one, a, 'course', 'banner');
          break;
        }
        case 'people':
        case 'crowd': {
          if (op === 'people') {
            if (!localPeople) {
              view.crowd = 24;
              localPeople = true;
            }
            if (key === 'all') {
              view.crowd = Math.round(220 * clamp(+a));
              break;
            }
          }
          const rect = region(lots);
          if (key === 'polder') rect.z = -51;
          if (key === 'station') {
            rect.x = -36;
            rect.z = 21;
          }
          if (key === 'centre') {
            rect.x = 0;
            rect.z = -6.38;
            rect.w = 8;
            rect.d = 2;
          }
          if (key === 'offices') {
            rect.x = 15;
            rect.w = 43;
            rect.z = -21;
            rect.d = 5;
          }
          if (key === 'station') rect.d = 4.4;
          fx(op, [key, op === 'crowd' ? a : ''], op === 'crowd' ? 1 : clamp(+a), { rect, style: a });
          break;
        }
      }
    }
    for (const [key, val] of Object.entries(values))
      if (!used.has(key)) tag(labels[0]?.lot ?? area[Math.floor(area.length / 2)], key + '  ' + val, 'course2');
    const notes = cue ? prepareNotes(s, view, area, cue, values, anchors) : [];
    view.focus = cameraFor(s, view, step.camera, area, anchors);
    if (cue && step.camera.track && anchors.length && !step.camera.compare) {
      const f = view.focus;
      const r = region(anchors);
      const dx = (r.x - f[0]) * 0.65,
        dz = (r.z - f[2]) * 0.65;
      f[0] += dx;
      f[2] += dz;
      for (let i = 5; i < f.length; i += 3) {
        f[i] -= dx;
        f[i + 2] -= dz;
      }
    }
    return { view, labels, notes, pair: comparison(s, view, step.camera, anchors) };
  }
  function pair(old, next, id) {
    const pool = old.map((o) => ({ ...o, source: o, dest: null }));
    for (const d of next) {
      const part = pool.find((o) => !o.dest && id(o) === id(d));
      if (part) Object.assign(part, d, { dest: d });
      else pool.push({ ...d, source: null, dest: d });
    }
    return pool;
  }
  function transition(s, lesson, index, numbers, silent = false, beatIndex = 0, refresh = false) {
    const same = s.lesson === lesson;
    if (s.timer && !refresh) s.last = 0;
    const target = snapshot(s, lesson, index, numbers, beatIndex);
    const cue = lesson.steps[index].beats?.[beatIndex];
    if (silent && !refresh && s.motion && !s.motion.silent) silent = false;
    const from = s.view,
      to = target.view,
      step = lesson.steps[index];
    const changes = [];
    for (let n = 0; n < to.lots.length; n++) {
      const keys = Object.keys(to.lots[n]).filter((k) => from.lots[n][k] !== to.lots[n][k]);
      if (keys.length) changes.push({ n, keys });
    }
    const tags = pair(
      s.labels.filter((t) => t.alpha > 0.001),
      target.labels,
      (t) => [t.lot.x, t.lot.z, t.str, t.tint, t.style].join('|')
    );
    const effects = pair(
      from.effects.filter((o) => o.weight !== 0),
      to.effects,
      (o) => o.key
    );
    const duration = s.reduced ? 0.21 : clamp(step.duration || (s.lesson === lesson ? 1.95 : 2.28), 1.5, 3);
    cancelScript(s);
    if (s.nav.active || s.nav.move) {
      s.nav.pair = target.pair;
      s.pair = null;
    } else s.pair = target.pair;
    const seconds = cue ? Math.min(duration, silent ? 1.32 : duration, (cue.duration ?? 5) * 0.8) : duration;
    s.motion = { from, to, changes, tags, effects, target, silent, duration: seconds, elapsed: 0 };
    s.view = { ...from, effects, focus: from.focus.slice(), lots: from.lots.slice() };
    for (const { n } of changes) s.view.lots[n] = { ...from.lots[n] };
    s.lesson = lesson;
    s.index = index;
    s.step = step;
    s.numbers = numbers;
    s.labels = tags;
    guideStart(s, cue, beatIndex, target, same, refresh);
    courseIndex(s);
    if (s.reduced) fade(s);
    s.dirty = true;
    wake(s);
  }
  function fade(s) {
    const canvas = s.renderer.domElement,
      alpha = s.mode === 'fullscreen' ? 1 : 0.35;
    if (canvas.animate)
      canvas.animate([{ opacity: alpha }, { opacity: 0.02 }, { opacity: alpha }], { duration: 210 });
  }
  function focus(selector) {
    const s = live;
    if (!s) return;
    if (s.nav.active) {
      void flyTo(selector, { duration: 1.75 });
      return;
    }
    if (s.nav.move) leaveImmediately(s);
    cancelScript(s);
    const view = s.motion?.to ?? s.view;
    const area = select(s, view, selector);
    if (!area.length) return;
    const dest = cameraFor(s, view, { focus: selector, zoom: 1, angle: 20 }, area);
    s.pair = null;
    s.flight = { from: s.view.focus.slice(), dest, elapsed: 0, duration: s.reduced ? 0.21 : 1.75 };
    if (s.reduced) fade(s);
    wake(s);
  }
  function interpolateCamera(s, from, to, t) {
    s.view.focus = to.map((v, i) => mix(from[i], v, t));
  }
  function advance(s, dt, elapsed) {
    let ended = false;
    const m = s.motion;
    if (m) {
      s.dirty = true;
      const { from, to, changes, tags, effects } = m;
      const u = clamp((m.elapsed += dt) / m.duration),
        t = s.reduced ? +(u >= 0.5) : ease(u);
      for (const k of ['loop', 'crowd', 'traffic']) s.view[k] = mix(from[k], to[k], t);
      if (!s.flight && !m.manual) interpolateCamera(s, from.focus, to.focus, t);
      for (const { n, keys } of changes) {
        const a = from.lots[n],
          b = to.lots[n],
          v = s.view.lots[n];
        const f = s.reduced ? t : ease((u - b.delay) / (1 - b.delay));
        for (const k of keys) v[k] = typeof b[k] === 'number' ? mix(a[k], b[k], f) : f < 0.5 ? a[k] : b[k];
        if (!a.band && b.band) v.tint = b.tint;
        if (!a.alt && b.alt) v.kind = b.kind;
        if (a.alt && !b.alt) v.kind = a.kind;
        if (a.base > 0 && b.alt > 0 && b.converted) {
          // A conversion retains its volume while its façade changes.
          v.base = f < 0.5 ? a.base : 0;
          v.alt = f < 0.5 ? 0 : mix(a.base * s.lots[n].h, b.alt, f);
          v.scaffold = Math.max(v.scaffold, sin(PI * f));
        } else if (a.base > 0 && b.alt > 0 && !b.converted && s.lots[n].kind !== 'site') {
          v.base = a.base * (1 - ease(f * 3.1));
          v.rubble = ease(f * 4) * (1 - ease((f - 0.32) * 4));
          v.alt = b.alt * ease((f - 0.34) / 0.66);
          v.crane = Math.max(v.crane, sin(PI * f));
          v.scaffold = Math.max(v.scaffold, sin(PI * f));
        }
      }
      for (const o of effects) {
        o.level = mix(o.source?.level ?? 0, o.dest?.level ?? 0, t);
        o.weight = mix(o.source?.weight ?? (o.source ? 1 : 0), o.dest ? 1 : 0, t);
      }
      for (const tag of tags) {
        const d = tag.delay || 0;
        tag.alpha = mix(
          tag.source?.alpha ?? 0,
          tag.dest ? 1 : 0,
          s.reduced ? t : tag.dest ? ease(((u - d) / (1 - d) - 0.19) * 2.65) : ease(u * 3.8)
        );
        if (tag.meter != null) tag.meter = mix(tag.source?.meter ?? 0, tag.dest?.meter ?? 0, t);
      }
      if (u >= 1) {
        const lens = s.view.focus;
        s.view = to;
        if (m.manual || s.flight) s.view.focus = lens;
        s.labels = m.target.labels;
        s.motion = null;
        ended = !m.silent;
      }
    }
    if (s.flight) {
      const f = s.flight,
        u = clamp((f.elapsed += elapsed) / f.duration);
      if (s.motion) s.motion.manual = true;
      interpolateCamera(s, f.from, f.dest, s.reduced ? +(u >= 0.5) : ease(u));
      if (u >= 1) cancelScript(s, true);
    }
    return ended;
  }

  // 5. Lesson clock. Each beat is a fresh snapshot of the underlying step.
  // Timers only wake the render loop. Virtual time always comes from visible frames.
  const beatHooks = new Set();
  const callSpecs = {
    popup: 'selector options',
    arrow: 'from to options',
    counter: 'selector options',
    pie: 'position items',
    bars: 'position items',
    pulse: 'selector colour',
    spotlight: 'selector',
    legend: 'items',
    stamp: 'selector text',
    tint: 'selector colour options',
  };
  const callouts = Object.freeze(
    Object.fromEntries(Object.keys(callSpecs).map((k) => [k, (...args) => [k, ...args]]))
  );
  function callData(a) {
    const op = Array.isArray(a) ? a[0] : (a?.type ?? a?.callout);
    if (!Object.hasOwn(callSpecs, op)) throw TypeError('Unknown callout ' + op);
    if (Array.isArray(a)) return a;
    if (Array.isArray(a.args)) return [op, ...a.args];
    return [
      op,
      ...callSpecs[op]
        .split(' ')
        .map((k) => (k === 'options' ? (a.options ?? a) : (a[k] ?? (k === 'colour' ? a.color : undefined)))),
    ];
  }
  function prepBeats(step) {
    if (step.beats == null) return;
    if (!Array.isArray(step.beats)) throw TypeError('Expected beats array');
    for (const b of step.beats) {
      if (typeof b.text !== 'string' || !b.text.trim()) throw TypeError('A beat needs text');
      b.actions = (b.actions || []).map(actionData);
      b.callouts = (b.callouts || []).map(callData);
      if (b.duration != null && (!Number.isFinite(b.duration) || b.duration <= 0))
        throw RangeError('Beat duration is in positive seconds');
    }
  }
  function guideInit(s) {
    s.speed = 1;
    s.guide = null;
    const basic = (o) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
    s.ribbons = batch(s, s.box, basic({ depthTest: false }), 128, true);
    s.heads = batch(s, new T.ConeGeometry(0.5, 1, 12), basic({ depthTest: false }), 12, true);
    s.wash = batch(s, s.box, basic({ opacity: 0.46 }), 200, true);
    s.ribbons.mesh.renderOrder = 10;
    s.heads.mesh.renderOrder = 11;
  }
  function phrase(value, values) {
    return String(value ?? '').replace(/\{([\w-]+)\}/g, (m, k) => values[k] ?? m);
  }
  function anchorOf(lots) {
    if (!lots.length) return null;
    if (lots.length === 1) return lots[0];
    const r = region(lots);
    let best = Infinity,
      chosen;
    for (const l of lots) {
      const d = (l.x - r.x) ** 2 + (l.z - r.z) ** 2;
      if (d < best) {
        best = d;
        chosen = l;
      }
    }
    return chosen;
  }
  function pinPoint(s, v, area, key) {
    if (Array.isArray(key) && key.length >= 2 && key.every(Number.isFinite))
      return { x: key[0], z: key.at(-1), roof: key.length === 3 ? key[1] : 0 };
    if (key && Number.isFinite(key.x) && Number.isFinite(key.z)) return { x: key.x, z: key.z, roof: key.y || 0 };
    return anchorOf(select(s, v, key, area)) ?? s.nav?.special.find((l) => l.id === key);
  }
  function prepareNotes(s, v, area, b, values, anchors) {
    const notes = [],
      legend = [];
    const resolve = (k) => pinPoint(s, v, area, k);
    const ink = (k) => {
      const key = String(k || 'course').replace(/^--/, '');
      return Object.hasOwn(s.p, key) ? s.p[key] : key;
    };
    const fmt = (x) => phrase(x, values);
    for (const [op, a, d, e] of b.callouts) {
      const opt = (op === 'arrow' || op === 'tint' ? e : d) || {};
      if (op === 'legend') {
        legend.push(...a);
        continue;
      }
      const lot = resolve(a);
      if (!lot) continue;
      const node = { op, lot, ink: ink(opt.colour || opt.color), opt };
      if (op === 'arrow') {
        node.end = resolve(d);
        if (!node.end) continue;
        node.text = fmt(opt.label || opt.kind || '→');
        node.kind = opt.kind || 'flow';
        node.ink = ink(opt.colour || { cause: 'warn', move: 'good', flow: 'course' }[node.kind]);
        anchors.push(node.end);
        const top = (l) => (l.n == null ? l.roof || 0 : Math.max(v.lots[l.n].alt, v.lots[l.n].base * l.h));
        const z = node.end;
        const peak = clamp(Math.hypot(z.x - lot.x, z.z - lot.z) * 0.31, 2, 9);
        anchors.push({ x: (lot.x + z.x) / 2, z: (lot.z + z.z) / 2, roof: (top(z) + top(lot)) / 2 + peak });
      } else if (op === 'tint' || op === 'pulse' || op === 'spotlight') {
        node.lots = select(s, v, a, area);
        if (!node.lots.length) node.lots = [lot];
        node.ink = ink(d);
        if (op === 'tint' && opt.legendLabel) {
          node.key = String(legend.length + 1);
          legend.push({ colour: d, label: node.key + '  ' + opt.legendLabel });
        }
      } else if (op === 'popup') {
        node.text = fmt(opt.title);
        node.body = fmt(opt.body);
      } else if (op === 'stamp') {
        node.text = fmt(d);
        node.ink = s.p.warn;
      } else if (op === 'counter') {
        node.from = Number(fmt(opt.from)) || 0;
        node.to = Number(fmt(opt.to)) || 0;
        node.decimals = clamp(Math.trunc(opt.decimals || 0), 0, 8);
        node.format = new Intl.NumberFormat('en-US', {
          minimumFractionDigits: node.decimals,
          maximumFractionDigits: node.decimals,
        });
      } else if (op === 'pie' || op === 'bars') {
        node.items = d.map((it, i) => ({
          ...it,
          label: fmt(it.label),
          value: Number(fmt(it.value)) || 0,
          ink: ink(it.colour || it.color || ['course', 'good', 'warn', 'course2'][i % 4]),
        }));
      }
      notes.push(node);
      anchors.push(lot);
    }
    if (legend.length)
      notes.push({
        op: 'legend',
        items: legend.map((it) => ({ label: fmt(it.label), ink: ink(it.colour || it.color) })),
      });
    return notes;
  }
  function showPanel(s) {
    return s.mode === 'fullscreen' && (s.options.narration ?? s.options.caption);
  }
  function guideStart(s, b, index, target, same, refresh) {
    const old = s.guide;
    if (!b) {
      s.guide = null;
      return;
    }
    const intro = !same && s.options.chapter && showPanel(s) ? 3 : 0;
    const g = (s.guide = {
      index,
      notes: target.notes,
      text: phrase(b.text, { ...s.step.numbers, ...s.numbers }),
      time: 0,
      duration: b.duration ?? 5,
      intro,
      paused: !!old?.paused,
      done: false,
      pending: true,
      previous: old && !old.intro && !intro ? old.notes : null,
      oldTime: old?.time || 0,
    });
    if (refresh && old) {
      Object.assign(g, old, { notes: target.notes });
      return;
    }
    if (g.paused) {
      g.intro = 0;
      s.motion.elapsed = s.motion.duration;
      g.preview = true;
    }
    for (const note of g.notes) {
      if (!note.items || note.op === 'legend') continue;
      const other = g.previous?.find((x) => x.op === note.op && x.lot.x === note.lot.x && x.lot.z === note.lot.z);
      if (other) {
        note.prior = other.items;
        g.previous = g.previous.filter((n) => n !== other);
      }
    }
  }
  function beat(i) {
    const s = live;
    if (!s?.guide || !Number.isInteger(i) || !s.step.beats[i]) return false;
    transition(s, s.lesson, s.index, s.numbers, true, i);
    return true;
  }
  function accountSleep(s) {
    if (!s.timer || !s.guide || !s.last) return;
    const now = performance.now();
    const elapsed = clamp((now - s.last) / 1000, 0, 30);
    if (s.guide.intro) s.guide.intro = Math.max(0, s.guide.intro - elapsed);
    else s.guide.time += elapsed * s.speed;
    s.last = now;
  }
  function pause() {
    if (live?.guide) {
      accountSleep(live);
      live.guide.paused = true;
      wake(live);
    }
  }
  function resume() {
    const s = live;
    if (!s?.guide) return;
    s.guide.paused = false;
    if (s.guide.done) beat(0);
    wake(s);
  }
  function setSpeed(x) {
    if (![0.5, 1, 1.5].includes(x)) throw RangeError('Choose 0.5, 1 or 1.5');
    if (live) {
      accountSleep(live);
      live.speed = x;
      wake(live);
    }
  }
  function transport(s, k) {
    const g = s.guide;
    if (!g) return;
    if (k === 'start') {
      g.intro = 0;
      s.last = 0;
      wake(s);
      return;
    }
    if (k === 'speed') setSpeed(s.speed === 1 ? 1.5 : s.speed === 1.5 ? 0.5 : 1);
    else if (k === 'play') g.paused || g.done ? resume() : pause();
    else beat(g.intro ? 0 : g.index + (k === 'back' ? -1 : 1));
  }
  function lessonTime(s, elapsed) {
    const g = s.guide;
    if (!g) return elapsed;
    const dt = g.paused ? 0 : elapsed * s.speed;
    if (!showPanel(s)) g.intro = 0;
    if (g.intro > 0) {
      if (!g.paused) g.intro = Math.max(0, g.intro - elapsed);
    } else if (!g.done) {
      g.time += dt;
      if (g.time >= g.duration && !g.pending && !g.paused && (!s.motion || s.motion.silent)) {
        if (s.step.beats[g.index + 1]) beat(g.index + 1);
        else if (s.options.autoAdvance && s.lesson.steps[s.index + 1]) move(1);
        else {
          g.done = true;
          g.time = g.duration;
        }
        if (s.guide !== g) return 0;
      }
    }
    return dt;
  }
  function announce(s) {
    const g = s.guide;
    if (!g?.pending || g.intro > 0) return;
    g.pending = false;
    notify(beatHooks, {
      sceneId: s.lesson.id,
      stepId: s.step.id,
      beatIndex: g.index,
      beatCount: s.step.beats.length,
      text: g.text,
    });
  }
  function sleepGuide(s) {
    const g = s.guide;
    if (!g || g.paused || g.done) {
      s.last = 0;
      return;
    }
    // Reduced motion holds still between changes. No polling in hidden tabs.
    s.timer = setTimeout(() => wake(s), Math.max(1, 1000 * (g.intro || (g.duration - g.time) / s.speed)));
  }
  function eachNote(s, fn) {
    const g = s.guide;
    if (!g || g.intro) return;
    const t =
      s.reduced || g.preview || (g.paused && g.time === 0) ? 1 : ease(g.time / Math.min(0.4, g.duration * 0.25));
    if (t < 1 && g.previous) for (const n of g.previous) fn(n, 1 - t, g.oldTime, 1, true);
    if (t >= 1) g.previous = null;
    const u =
      s.reduced || g.preview || (g.paused && g.time === 0) ? 1 : ease(g.time / Math.min(1.7, g.duration * 0.75));
    for (const n of g.notes) fn(n, n.prior ? 1 : t, g.time, u);
  }
  // Instanced world-space arcs. Aim each dash along a sampled parabola.
  const roofY = (l) => (l.roof || 0) + 0.56;
  function drawRoute(s, n, alpha, t, u) {
    const a = n.lot,
      b = n.end,
      dx = b.x - a.x,
      dz = b.z - a.z,
      dy = roofY(b) - roofY(a);
    const span = Math.hypot(dx, dz),
      rise = clamp(span * 0.31, 2, 9);
    const at = (f) => ({ x: a.x + dx * f, y: roofY(a) + dy * f + 4 * f * (1 - f) * rise, z: a.z + dz * f });
    const width = clamp(span * 0.01, 0.12, 0.34) * alpha;
    const angle = Math.atan2(dx, dz);
    n.mid = at(0.5);
    n.mid.roof = n.mid.y;
    const count = Math.floor(clamp(span * 1.35, 15, 48)),
      phase = s.reduced ? 0 : (t * (n.kind === 'flow' ? 3.2 : 1.9)) % 1;
    for (let i = -1; i < count; i++) {
      const start = Math.max(0, (i + phase) / count),
        end = Math.min(u, (i + phase + 0.64) / count);
      if (start >= end) continue;
      const p = at(start),
        q = at(end),
        length = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      s.ribbons.put(
        (p.x + q.x) / 2,
        (p.y + q.y) / 2,
        (p.z + q.z) / 2,
        width,
        width,
        length,
        n.ink,
        angle,
        0,
        -Math.atan2(q.y - p.y, span * (end - start))
      );
    }
    if (u > 0.03) {
      const p = at(u),
        pitch = Math.atan2(dy + 4 * rise * (1 - 2 * u), span);
      s.heads.put(p.x, p.y, p.z, width * 4.2, width * 6, width * 4.2, n.ink, angle, 0, PI / 2 - pitch);
    }
  }
  function noteMeshes(s) {
    s.ribbons.reset();
    s.heads.reset();
    s.wash.reset();
    eachNote(s, (n, a, t, u) => {
      if (a < 0.01) return;
      if (n.op === 'arrow') drawRoute(s, n, a, t, u);
      if (n.op === 'pulse' || n.op === 'tint') {
        const pulse = n.op === 'pulse';
        const k = pulse && !s.reduced ? 0.56 + 0.44 * sin(5 * t) : 1;
        for (const l of n.lots) {
          const h = Math.max(0.16, l.roof || 0);
          if (!pulse) s.wash.put(l.x, h / 2 + 0.1, l.z, 4.23, (h + 0.32) * a, 4.53, n.ink);
          const w = 4.36 + (pulse ? k * 0.6 : 0);
          border(s.ribbons.put, l.x, l.z, w, w + 0.17, h + 0.21, n.ink, (0.075 + 0.105 * k) * a);
        }
      }
    });
  }
  function spotMask(s) {
    const c = s.ctx;
    eachNote(s, (n, a) => {
      if (n.op !== 'spotlight' || a < 0.01) return;
      const pts = [];
      for (const l of n.lots) {
        const p = projectAt(s, l, roofY(l)),
          q = projectAt(s, l, 0.14);
        if (p || q) pts.push([p || q, q || p]);
      }
      if (!pts.length) return;
      c.save();
      c.fillStyle = 'rgba(2,10,24,' + 0.63 * a + ')';
      c.fillRect(0, 0, s.width, s.height);
      c.globalCompositeOperation = 'destination-out';
      c.strokeStyle = '#000';
      c.lineCap = 'round';
      c.lineWidth = clamp(s.height * 0.14, 54, 164);
      c.beginPath();
      for (const [p, q] of pts) {
        c.moveTo(p.x, p.y);
        c.lineTo(q.x + 0.01, q.y + 0.01);
      }
      c.stroke();
      c.restore();
    });
  }
  // Screen-space editorial layer. Reserve the transport area and the map
  // before packing annotations. All measurements are in logical CSS pixels.
  const paper = '#f4f8ff',
    muted = '#bed1df',
    panel = 'rgba(6,19,33,.965)',
    accent = '#91e4d7';
  function wrapLines(c, str, width, size, weight = 500) {
    c.font = weight + ' ' + size + 'px system-ui, sans-serif';
    const lines = [];
    let line = '';
    for (const word of String(str).trim().split(/\s+/)) {
      const trial = line ? line + ' ' + word : word;
      if (line && c.measureText(trial).width > width) {
        lines.push(line);
        line = word;
      } else line = trial;
    }
    if (line) lines.push(line);
    return lines;
  }
  function explain(s) {
    const g = s.guide,
      c = s.ctx,
      W = s.width,
      H = s.height;
    const w = Math.min(W - 20, 738),
      x = (W - w) / 2,
      small = W < 540 || H < 445,
      fs = small ? 14 : 16;
    const lines = wrapLines(c, g.text, w - 32, fs);
    const lh = fs + 4;
    const h = 82 + lh * lines.length,
      y = H - h - 11;
    const rect = { x, y, w, h };
    s.nav.hit.push(rect);
    c.save();
    roundBox(c, x, y, w, h, 15, panel, '#557288');
    const q = s.step.quadrant;
    const name = q ? (s.options.widgetLabels?.[q - 1] ?? roman[q] + ' · ' + quadrant[q]) : s.lesson.title;
    const end = x + w - 16;
    text(c, name.toUpperCase(), x + 15, y + 18, accent, 10, 750, 'left', Math.min(w * 0.38, 150));
    const badge = g.index + 1 + ' / ' + s.step.beats.length;
    text(c, badge, end, y + 18, muted, 11, 700, 'right', 44);
    const start = Math.min(w * 0.38, 150) + 23;
    text(c, s.step.label, x + start, y + 18, paper, 12, 700, 'left', w - start - 64);
    c.globalAlpha = s.reduced || g.paused ? 1 : 0.15 + 0.85 * ease(g.time / 0.38);
    lines.forEach((v, i) => text(c, v, x + 15, y + 40 + i * lh, paper, fs, 500, 'left', w - 30));
    c.globalAlpha = 1;
    const buttons = [
      ['back', '‹'],
      ['play', g.done ? 'Replay' : g.paused ? 'Play' : 'Pause'],
      ['forward', '›'],
      ['speed', s.speed + '×'],
    ];
    const controlsW = Math.min(226, w - 18),
      unit = controlsW / 5.6;
    let left = end - controlsW;
    const cy = y + h - 24;

    for (const [cmd, label] of buttons) {
      const ww = (cmd === 'play' ? 2 : cmd === 'speed' ? 1.5 : 1.05) * unit;
      const disabled =
        !g.intro &&
        ((cmd === 'back' && g.index === 0) || (cmd === 'forward' && g.index === s.step.beats.length - 1));
      const b = { x: left, y: cy - 18, w: ww, h: 36, cmd };
      const hover = s.nav.cursor && contains(b, s.nav.cursor);
      roundBox(c, left + 2, cy - 16, ww - 4, 32, 8, cmd === 'play' ? accent : hover ? '#35536a' : '#1c3449');
      text(
        c,
        label,
        left + ww / 2,
        cy - (label.length === 1 ? 2 : 0),
        disabled ? '#718295' : cmd === 'play' ? '#0c2530' : paper,
        label.length === 1 ? 25 : 13,
        670
      );
      if (!disabled) s.nav.hit.unshift(b);
      left += ww;
    }
    const barX = x + 15,
      bw = end - controlsW - barX - 10;
    if (bw > 14) {
      const l = (bw + 4) / s.step.beats.length;
      for (let i = 0; i < s.step.beats.length; i++) {
        const v = i < g.index ? 1 : i === g.index ? (s.reduced ? 1 : clamp(g.time / g.duration)) : 0;
        const xx = barX + i * l;
        roundBox(c, xx, cy - 2, Math.max(1, l - 4), 4, 2, '#345268');
        if (v) roundBox(c, xx, cy - 2, Math.max(1, (l - 4) * v), 4, 2, accent);
      }
    }
    c.restore();
    return y - 8;
  }
  function chapterCard(s) {
    const g = s.guide;
    if (!g?.intro || !showPanel(s)) return;
    const w = Math.min(s.width - 26, 530),
      x = (s.width - w) / 2,
      c = s.ctx;
    const title = wrapLines(c, s.lesson.title, w - 42, s.width < 500 ? 22 : 27, 750);
    const summary = wrapLines(c, s.lesson.summary || g.text, w - 42, 15);
    const q = [...new Set(s.lesson.steps.map((v) => v.quadrant).filter(Boolean))].map(
      (i) => s.options.widgetLabels?.[i - 1] ?? roman[i]
    );
    const h = 96 + title.length * 31 + summary.length * 20,
      y = (s.height - h) * 0.48;
    c.save();
    c.globalAlpha = s.reduced || g.paused ? 1 : Math.min(ease((3 - g.intro) / 0.3), ease(g.intro / 0.3));
    c.fillStyle = 'rgba(4,13,28,.46)';
    c.fillRect(0, 0, s.width, s.height);
    roundBox(c, x, y, w, h, 19, panel, '#618193');
    text(c, 'WALKTHROUGH     /     ' + q.join('   ·   '), x + 21, y + 25, accent, 11, 750, 'left', w - 83);
    let b = y + 58;
    for (const l of title) {
      text(c, l, x + 21, b, paper, s.width < 500 ? 22 : 27, 750, 'left', w - 42);
      b += 31;
    }
    for (const l of summary) {
      text(c, l, x + 21, b, muted, 15, 500, 'left', w - 42);
      b += 20;
    }
    text(c, s.lesson.source || 'CityStage', x + 21, y + h - 22, accent, 11, 630, 'left', w - 110);
    text(c, 'Start  ›', x + w - 21, y + h - 22, paper, 13, 700, 'right');
    c.restore();
    s.nav.hit.unshift({ x, y, w, h, cmd: 'start' });
  }
  function layoutBox(s, avoid, p, w, h, bottom, legend) {
    const X = s.width,
      Y = bottom;
    if (Y < h + 8 || X < w + 8) return null;
    const x = legend ? 12 : p.x - w / 2,
      y = legend ? 12 : p.y - h - 31;
    const tryAt = (u, v) => {
      const box = { x: clamp(u, 7, X - w - 7), y: clamp(v, 7, Y - h - 4), w, h };
      return collision(avoid, box, 5) ? null : box;
    };
    for (const v of [y, p.y + 23, 9, Y - h - 6, (Y - h) / 2])
      for (const u of [x, x + w * 0.7, x - w * 0.7, 8, X - w - 8]) {
        const box = tryAt(u, v);
        if (box) return box;
      }
    return null;
  }
  function chart(c, n, x, y, w, h, u) {
    const pie = n.op === 'pie',
      total = n.items.reduce((z, it) => z + Math.max(0, it.value), 0) || 1;
    const prev = n.prior || [],
      sum = prev.reduce((z, it) => z + Math.max(0, it.value), 0) || 1;
    const max = Math.max(0.00001, ...n.items.concat(prev).map((it) => Math.abs(it.value)));
    const cx = x + 45,
      cy = y + h / 2;
    let a = -PI / 2;
    const dh = (h - 14) / n.items.length;
    n.items.forEach((it, i) => {
      const old = prev.find((v) => v.label === it.label)?.value ?? 0;
      const v = mix(old, it.value, u);
      const py = y + 7 + dh * (i + 0.5),
        left = x + (pie ? 91 : 12);
      if (pie) {
        const end = a + TAU * mix(Math.max(0, old) / sum, Math.max(0, it.value) / total, u);
        c.beginPath();
        c.arc(cx, cy, 28, a, Math.max(a, end - 0.025));
        c.strokeStyle = it.ink;
        c.lineWidth = 14;
        c.stroke();
        a = end;
        roundBox(c, left, py - 4, 8, 8, 2, it.ink);
      } else {
        const neg = n.items.some((v) => v.value < 0) || prev.some((v) => v.value < 0);
        const span = w - 24,
          origin = left + (neg ? span * 0.5 : 0),
          length = (v / max) * span * (neg ? 0.5 : 1);
        roundBox(c, left, py + 5, span, 5, 2, '#30495e');
        if (length) roundBox(c, Math.min(origin, origin + length), py + 5, Math.abs(length), 5, 2, it.ink);
      }
      const val = it.display ?? (it.prefix || '') + it.value + (it.suffix || '');
      const right = x + w - 11,
        yy = py - (pie ? 0 : 5);
      c.font = '700 12px system-ui, sans-serif';
      const vw = Math.min(w * 0.35, c.measureText(String(val)).width + 4);
      text(c, it.label, left + (pie ? 13 : 0), yy, paper, 12, 550, 'left', right - left - vw - (pie ? 18 : 6));
      text(c, val, right, yy, it.ink, 12, 700, 'right', vw);
    });
  }
  function noteHUD(s, avoid, bottom) {
    const c = s.ctx,
      small = s.width < 540;
    eachNote(s, (n, a, t, u, outgoing) => {
      const op = n.op;
      if (a < 0.03) return;
      if (n.key) {
        const point = projectAt(s, n.lot, roofY(n.lot));
        if (point && point.y < bottom - 10) {
          const box = { x: point.x - 10, y: point.y - 10, w: 20, h: 20 };
          if (!collision(avoid, box, 1)) {
            c.save();
            c.globalAlpha = a;
            roundBox(c, box.x, box.y, 20, 20, 10, panel, n.ink);
            text(c, n.key, point.x, point.y, paper, 12, 750);
            c.restore();
            avoid.push(box);
          }
        }
      }
      if (n.lots) return;
      const legend = op === 'legend',
        pie = op === 'pie',
        bars = op === 'bars',
        popup = op === 'popup';
      const lot = n.mid || n.lot;
      const p = legend ? { x: 12, y: 12 } : lot && projectAt(s, lot, n.mid ? lot.y : roofY(lot));
      if (!p || (p.y > bottom && s.nav.active)) return;
      let str = n.text || '',
        h = 36,
        w = 0,
        lines = [];
      if (op === 'counter') {
        const v = mix(n.from, n.to, u);
        str = (n.opt.prefix || '') + n.format.format(v) + (n.opt.suffix || '');
      }
      const size = op === 'counter' ? 18 : op === 'stamp' ? 15 : 13;
      c.font = '700 ' + size + 'px system-ui, sans-serif';
      const limit = Math.min(s.width - 18, small ? 235 : 274);
      if (legend) {
        w = Math.min(limit, Math.max(114, ...n.items.map((it) => c.measureText(it.label).width + 39)));
        h = 16 + n.items.length * 21;
      } else if (pie || bars) {
        w = Math.min(limit, pie ? 264 : 240);
        h = Math.max(pie ? 92 : 48, n.items.length * (pie ? 23 : 29) + 14);
      } else if (popup) {
        w = Math.min(limit, Math.max(n.body ? 208 : 110, c.measureText(str).width + 55));
        lines = wrapLines(c, n.body, w - 25, 13);
        h = 39 + lines.length * 17;
      } else w = Math.min(limit, c.measureText(str).width + 30);
      const b = layoutBox(s, avoid, p, w, h, bottom, legend);
      if (!b) return;
      if (!outgoing) {
        avoid.push(b);
        s.nav.hit.push({ ...b, lot: n.lot?.id ? n.lot : null });
      }
      const { x, y } = b,
        ink = n.ink || accent;
      c.save();
      c.globalAlpha = a;
      if (!legend) {
        const px = clamp(p.x, 6, s.width - 6),
          py = clamp(p.y, 5, bottom);
        c.strokeStyle = ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(clamp(px, x + 12, x + w - 12), y + h * 0.5);
        c.stroke();
        c.fillStyle = ink;
        c.beginPath();
        c.arc(px, py, 3.8, 0, TAU);
        c.fill();
      }
      c.translate(x + w / 2, y + h / 2);
      if (!s.reduced) c.scale(0.91 + 0.09 * a, 0.91 + 0.09 * a);
      if (op === 'stamp') c.rotate(-0.048);
      c.translate(-w / 2, -h / 2);
      roundBox(c, 0, 0, w, h, op === 'stamp' ? 4 : 11, panel, ink);
      if (popup) {
        if (n.opt.icon) pinIcon(c, n.opt.icon, 19, 18, ink);
        const left = n.opt.icon ? 36 : 12;
        text(c, str, left, 18, ink, 13, 750, 'left', w - left - 10);
        lines.forEach((l, i) => text(c, l, 12, 39 + i * 17, paper, 13, 500, 'left', w - 24));
      } else if (legend) {
        n.items.forEach((it, i) => {
          roundBox(c, 11, 14 + 21 * i, 9, 9, 2, it.ink);
          text(c, it.label, 27, 19 + 21 * i, paper, 12, 600, 'left', w - 35);
        });
      } else if (bars || pie) chart(c, n, 0, 0, w, h, u);
      else text(c, str, w / 2, h / 2, ink, size, 750, 'center', w - 19);
      c.restore();
    });
  }

  // 6. Exploration. Keep lesson poses advancing behind a separate camera rig.
  // World coordinates follow the lot grid. A 1.21 unit floor represents about 3 m.
  const selectionHooks = new Set(),
    hotspotHooks = new Set();
  let markers = [],
    initialWeather = {};
  const EYE = (1.7 * 1.21) / 3,
    TAU = 2 * PI;
  const fields = ['x', 'y', 'z', 'yaw', 'pitch', 'range'];
  const angleDelta = (a, b) => Math.atan2(sin(b - a), cos(b - a));
  const cityX = (x) => clamp(x, -46, 46),
    cityZ = (z) => clamp(z, -54, 46);
  function subscribe(set, fn) {
    if (typeof fn !== 'function') throw TypeError('Expected a function');
    set.add(fn);
    return () => set.delete(fn);
  }
  function notify(set, event) {
    for (const fn of [...set])
      try {
        fn(event);
      } catch (err) {
        console.error(err);
      }
  }
  function duration(value, def) {
    const n = Number(value ?? def);
    return Number.isFinite(n) ? clamp(n > 30 ? n / 1000 : n, 0, 30) : def;
  }
  function makeNav(s) {
    const c = s.renderer.domElement;
    c.tabIndex = -1;
    c.style.outlineOffset = '-3px';
    s.nav = {
      active: false,
      walk: false,
      down: new Map(),
      keys: new Set(),
      cursor: null,
      hover: null,
      chosen: null,
      hit: [],
      map: null,
      tap: null,
      moving: false,
      resolve: null,
      move: null,
      home: null,
      pair: null,
      ray: new T.Raycaster(),
      uv: new T.Vector2(),
      box: new T.Box3(),
      point: new T.Vector3(),
      dir: new T.Vector3(),
      project: new T.Vector3(),
      v: new T.Vector3(),
      q: new T.Quaternion(),
      speedX: 0,
      speedZ: 0,
      turn: 0,
      special: [
        {
          id: 'church',
          x: xAt(7),
          z: -12,
          roof: 17.65,
          w: 1.75,
          d: 1.91,
          kind: 'church',
          district: 'centre',
          title: 'Domtoren',
        },
        {
          id: 'central-station',
          x: -36,
          z: 21,
          roof: 4.25,
          w: 5.7,
          d: 2.33,
          kind: 'station',
          district: 'station',
          title: 'Centraal',
        },
      ],
    };
    s.nav.bounds = [...s.lots, ...s.nav.special];
    s.nav.origin = new T.Vector3();
    s.nav.rotation = new T.Quaternion();
    s.nav.aim = new T.Vector3();
    s.pins = batch(
      s,
      s.box,
      new T.MeshBasicMaterial({ depthWrite: false, transparent: true, opacity: 0.94 }),
      96,
      true
    );
    s.pinLight = batch(s, new T.PlaneGeometry(), s.glowMaterial, 100, true);
    s.outline = batch(
      s,
      s.box,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.84, depthWrite: false }),
      64,
      true
    );
    s.nav.marks = [];
    s.nav.version = -1;
    initWeather(s);
    courseIndex(s);
    controls(s);
  }
  function heightOf(s, l) {
    if (l.n == null) return l.roof;
    const v = s.view.lots[l.n],
      h = l.roof ?? Math.max(v.base * l.h, v.alt);
    if (h < 0.08) return 0;
    return (
      h +
      (v.alt > 0.01
        ? spec(v.kind).roof === 'civic'
          ? 2.8
          : 1
        : l.kind === 'terrace' || l.kind === 'shop'
          ? 1.65
          : l.bank
            ? 1.31
            : 0.68)
    );
  }
  function ground(s, x, z, pad = 0.23) {
    let h = 0;
    for (const l of s.nav.bounds) {
      if (Math.abs(x - l.x) > (l.w ?? 2.08) + pad || Math.abs(z - l.z) > (l.d ?? 2.2) + pad) continue;
      h = Math.max(h, heightOf(s, l));
    }
    if (Math.hypot(x, z + 6.7) < 2.06 + pad) h = Math.max(h, 7.44);
    if (x < -40 && x > -46.5 && Math.abs(z - 21) < 10.7) h = Math.max(h, 5.25);
    for (const e of s.view.effects)
      if (
        e.kind === 'water' &&
        e.level > 0.03 &&
        Math.abs(x - e.rect.x) < e.rect.w * 0.5 + 0.71 + pad &&
        Math.abs(z - e.rect.z) < e.rect.d * 0.5 + 1.68 + pad
      )
        h = Math.max(h, e.level);
    return h;
  }
  function dry(s, x, z) {
    if (Math.abs(x) > 42.1 || Math.abs(z) > 45.6) return false;
    if (Math.abs(z) < 3.33 && !roads.some((a) => Math.abs(a - x) < 1.36)) return false;
    if (ground(s, x, z, 0.215) > 0.02) return false;
    for (const p of s.posts) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return false;
    for (const l of s.lots)
      if (Math.abs(x - l.x) < 2.27 && Math.abs(z - l.z) < 2.46 && s.view.lots[l.n].fence > 0.2) return false;
    return true;
  }
  function pavement(s, x, z) {
    x = clamp(x, -41.7, 41.7);
    z = clamp(z, -45, 45);
    if (dry(s, x, z)) return { x, z };
    for (let j = 1; j <= 90; j++) {
      const r = 0.31 * j;
      for (let i = 0; i < 32; i++) {
        const a = (i * PI) / 16,
          px = x + sin(a) * r,
          pz = z + cos(a) * r;
        if (dry(s, px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }
  function walkBy(s, r, dx, dz) {
    // Sweep small increments, sliding along walls without tunnelling through corners.
    const count = Math.ceil(Math.hypot(dx, dz) / 0.105);
    for (let i = 0; i < count; i++) {
      const x = r.x + dx / count,
        z = r.z + dz / count;
      if (dry(s, x, r.z)) r.x = x;
      if (dry(s, r.x, z)) r.z = z;
    }
  }
  function resolvePlace(s, sel) {
    const mark = markers.find((m) => m.id === sel);
    if (mark) sel = mark.at;
    if (sel && typeof sel === 'object' && Number.isFinite(sel.x) && Number.isFinite(sel.z))
      return { x: cityX(sel.x), z: cityZ(sel.z), span: 0 };
    const special = s.nav.special.find((l) => l.id === sel);
    if (special) return { x: special.x, z: special.z, lot: special, span: 0 };
    const v = s.motion?.to ?? s.view;
    const area = select(s, v, sel, select(s, v, s.step.camera.focus));
    if (!area.length) return null;
    const r = region(area),
      preset = Object.hasOwn(landmarksView, sel) ? landmarksView[sel] : null;
    return {
      x: preset?.[0] ?? r.x,
      z: preset?.[2] ?? r.z,
      span: area.length === 1 ? 0 : (preset?.[3] ?? clamp(Math.max(r.w, r.d) * 1.3, 18, 55)),
      lot: area.length === 1 ? area[0] : null,
    };
  }
  // Choose a viewpoint across a street. Prefer the current bearing, then
  // test both directions down the street before moving up to the facade.
  function streetView(s, p, base, h) {
    const result = (x, z, yaw, pitch) => ({ ...base, x, z, y: EYE, range: 0, pitch, yaw });
    if (h < 0.1 && dry(s, p.x, p.z) && ground(s, p.x - sin(base.yaw) * 1.6, p.z - cos(base.yaw) * 1.6) < 0.1)
      return result(p.x, p.z, base.yaw, -0.115);
    for (const d of [9.5, 8, 6, 4.6, 3.8]) {
      for (let i = 0; i < 48; i++) {
        const a = base.yaw + (Math.ceil(i * 0.5) * (i % 2 ? 1 : -1) * PI) / 24,
          dx = sin(a),
          dz = cos(a);
        const x = p.x + dx * d,
          z = p.z + dz * d;
        if (!dry(s, x, z) || ground(s, x, z, 0.36) > 0.1) continue;
        if (s.posts.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + 0.62) ** 2)) continue;
        let blocked = false;
        for (let q = d - 0.33; q > 3.32; q -= 0.4)
          if (ground(s, p.x + dx * q, p.z + dz * q, 0.01) > 0.5) {
            blocked = true;
            break;
          }
        if (!blocked) return result(x, z, a, -clamp(Math.atan2(0.31 * h, d - 2), 0.12, 0.55));
      }
    }
    const v = pavement(s, p.x, p.z + 3.8);
    return v ? result(v.x, v.z, Math.atan2(v.x - p.x, v.z - p.z), -0.2) : null;
  }
  function desiredPose(s, place) {
    const n = s.nav,
      base = n.active ? n.rig : { yaw: s.view.focus[4] };
    const h = place.lot ? heightOf(s, place.lot) : ground(s, place.x, place.z);
    if (n.walk) return streetView(s, place, base, h);
    return {
      x: cityX(place.x),
      z: cityZ(place.z),
      y: clamp(h * 0.54, 1.3, 8.5),
      yaw: base?.yaw ?? 0.35,
      pitch: 0.595,
      range: clamp(place.span || Math.max(14, h * 1.8), 10, 50),
    };
  }
  function boundRig(r, walk) {
    r.x = cityX(r.x);
    r.z = cityZ(r.z);
    r.pitch = walk ? clamp(r.pitch, -1.13, 0.91) : clamp(r.pitch, 0.235, 1.37);
    r.range = walk ? 0 : clamp(r.range, 5.6, 58);
  }
  // Taper roof clearance over the last two units of open space so that
  // dragging the orbit past a tall wall will not snap the eye up a storey.
  function clearance(s, x, z, y, padding) {
    let safe = ground(s, x, z, padding) + 0.32;
    for (const l of s.nav.bounds) {
      const gap = Math.max(Math.abs(x - l.x) - (l.w ?? 2.08), Math.abs(z - l.z) - (l.d ?? 2.2));
      if (gap > padding + 2.2 || gap <= padding) continue;
      const h = heightOf(s, l);
      if (h > y) safe = Math.max(safe, mix(h + 0.32, y, ease((gap - padding) / 2.2)));
    }
    return Math.max(y, safe);
  }
  function rigPose(s, r) {
    const n = s.nav,
      cam = s.camera;
    const dx = sin(r.yaw),
      dz = cos(r.yaw),
      horizontal = cos(r.pitch);
    if (n.walk) {
      if (!dry(s, r.x, r.z)) {
        const a = pavement(s, r.x, r.z);
        if (a) {
          Object.assign(r, a);
          Object.assign(n.target, a);
        } else {
          n.walk = false;
          Object.assign(r, n.home);
          Object.assign(n.target, n.home);
          return rigPose(s, r);
        }
      }
      cam.position.set(r.x, EYE, r.z);
      n.aim.set(r.x - dx * horizontal, EYE - sin(r.pitch), r.z - dz * horizontal);
    } else {
      // At the perimeter, shorten the horizontal arm first. Keep a safe
      // vertical gap to roofs and raise the eye before crossing a parapet.
      let arm = r.range * horizontal;
      if (Math.abs(dx) > 0.001) arm = Math.min(arm, ((dx > 0 ? 46 : -46) - r.x) / dx);
      if (Math.abs(dz) > 0.001) arm = Math.min(arm, ((dz > 0 ? 46 : -54) - r.z) / dz);
      const x = cityX(r.x + arm * dx),
        z = cityZ(r.z + arm * dz);
      let y = r.y + Math.sqrt(Math.max(0, r.range * r.range - arm * arm));
      y = clearance(s, x, z, Math.max(y, 1.45), 0.46);
      cam.position.set(x, y, z);
      n.aim.set(r.x - dx * 0.002, r.y, r.z - dz * 0.002);
    }
    cam.lookAt(n.aim);
    cam.fov = n.walk ? 71 : 42;
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    s.scene.fog.density = (n.walk ? 0.022 : 0.345 / Math.max(16, r.range)) * fogFactor(s);
  }
  function stopFlight(s, success = false) {
    const n = s.nav;
    if (!n) return;
    const done = n.resolve;
    n.resolve = null;
    n.move = null;
    if (done) done(success);
  }
  function startMove(s, seconds, finish = null, leaving = false) {
    const n = s.nav;
    stopFlight(s);
    n.originFov = s.camera.fov;
    n.origin.copy(s.camera.position);
    n.rotation.copy(s.camera.quaternion);
    n.resolve = finish;
    n.move = { elapsed: 0, duration: s.reduced ? 0 : seconds, leaving };
    n.speedX = n.speedZ = n.turn = 0;
    if (s.reduced) fade(s);
    wake(s);
  }
  function navigateTo(s, pose, seconds, finish = null) {
    const n = s.nav;
    if (!pose) {
      finish?.(false);
      return;
    }
    boundRig(pose, n.walk);
    startMove(s, seconds, finish);
    n.rig = { ...pose };
    n.target = { ...pose };
    n.moving = false;
  }
  function releaseControls(s) {
    const n = s.nav;
    if (!n) return;
    n.keys.clear();
    n.cursor = null;
    n.hover = null;
    n.speedX = n.speedZ = n.turn = 0;
    if (n.tap) {
      clearTimeout(n.tap.timer);
      n.tap = null;
    }
    for (const id of n.down.keys()) {
      const c = s.renderer.domElement;
      if (c.hasPointerCapture?.(id)) c.releasePointerCapture(id);
    }
    n.down.clear();
  }
  function switchRoam(s, on, options = {}) {
    const n = s.nav,
      c = s.renderer.domElement;
    s.options = readOptions({ ...s.options, ...options });
    if (n.active === on) {
      wake(s);
      return true;
    }
    releaseControls(s);
    stopFlight(s);
    n.active = on;
    n.walk = false;
    if (on) {
      c.removeAttribute('aria-hidden');
      c.setAttribute('aria-label', 'Explore city. Drag to orbit, WASD to move, F to walk, R to reset.');
    } else {
      c.setAttribute('aria-hidden', 'true');
      c.removeAttribute('aria-label');
    }
    c.style.touchAction = on ? 'none' : 'auto';
    c.style.cursor = on ? 'grab' : '';
    if (on) {
      cancelScript(s);
      if (s.pair) {
        n.pair = s.pair;
        s.pair = null;
      }
      c.focus({ preventScroll: true });
      const f = s.view.focus;
      n.home = {
        x: cityX(f[0]),
        y: clamp(f[1], 1.2, 7),
        z: cityZ(f[2]),
        pitch: 0.58,
        yaw: f[4],
        range: clamp(f[3] * 0.75, 16, 39),
      };
      navigateTo(s, { ...n.home }, duration(options.duration, 0.88));
    } else {
      startMove(s, duration(options.duration, 0.84), null, true);
      n.map = null;
    }
    return true;
  }
  function leaveImmediately(s) {
    const n = s.nav;
    if (!n) return;
    releaseControls(s);
    stopFlight(s);
    if (n.pair) s.pair = n.pair;
    n.pair = null;
    n.active = n.walk = false;
    n.map = null;
    const c = s.renderer.domElement;
    c.style.touchAction = 'auto';
    c.style.cursor = '';
    c.setAttribute('aria-hidden', 'true');
    c.removeAttribute('aria-label');
  }
  async function roam(on, options = {}) {
    if (!live || live.mode !== 'fullscreen') return false;
    return switchRoam(live, !!on, options);
  }
  function cancelScript(s, ok = false) {
    const cb = s.flight?.resolve;
    s.flight = null;
    cb?.(ok);
  }
  function flyTo(selector, options = {}) {
    const s = live;
    if (!s) return Promise.resolve(false);
    const place = resolvePlace(s, selector);
    if (!place) return Promise.resolve(false);
    const seconds = duration(options.duration, 1.55);
    return new Promise((resolve) => {
      if (s.nav.active) {
        navigateTo(s, desiredPose(s, place), seconds, resolve);
        return;
      }
      if (s.nav.move) leaveImmediately(s);
      cancelScript(s);
      s.pair = null;
      const dest = desiredPose(s, place);
      const target = [dest.x, dest.y, dest.z, dest.range, dest.yaw, ...Array(21).fill(0)];
      s.flight = {
        from: s.view.focus.slice(),
        dest: target,
        elapsed: 0,
        duration: s.reduced ? 0.18 : Math.max(seconds, 0.0001),
        resolve,
      };
      if (s.reduced) fade(s);
      wake(s);
    });
  }
  function toggleWalk(s) {
    const n = s.nav,
      r = n.rig;
    if (!n.active) return;
    if (n.walk) {
      n.walk = false;
      navigateTo(s, { ...r, pitch: 0.56, range: 19, y: 2.6 }, 0.8);
    } else {
      const a = streetView(s, r, r, ground(s, r.x, r.z));
      if (!a) return;
      n.walk = true;
      navigateTo(s, a, 0.8);
    }
  }
  function resetRig(s) {
    s.nav.keys.clear();
    s.nav.walk = false;
    navigateTo(s, { ...s.nav.home }, 0.84);
  }
  function travel(s, right, forward) {
    const n = s.nav,
      r = n.target;
    const dx = cos(r.yaw) * right - sin(r.yaw) * forward,
      dz = -sin(r.yaw) * right - cos(r.yaw) * forward;
    if (n.walk) walkBy(s, r, dx, dz);
    else {
      r.x += dx;
      r.z += dz;
      boundRig(r, false);
    }
  }
  function navigationFrame(s, dt, elapsed) {
    const n = s.nav,
      c = s.camera;
    if (!n.active && !n.move) return;
    if (n.active) {
      const r = n.rig,
        b = n.target,
        k = n.keys;
      const held = (a, b) => +(k.has(a) || k.has(b));
      const speed = n.walk ? 1.24 : Math.max(3.8, b.range * 0.42);
      const response = s.reduced ? 1 : 1 - Math.exp(-dt * 13);
      n.speedX = mix(n.speedX, speed * (held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')), response);
      n.speedZ = mix(n.speedZ, speed * (held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')), response);
      n.turn = mix(n.turn, 1.22 * (+k.has('KeyQ') - +k.has('KeyE')), response);
      b.yaw += dt * n.turn;
      travel(s, n.speedX * dt, n.speedZ * dt);
      n.moving = false;
      for (const name of fields) {
        const delta = name === 'yaw' ? angleDelta(r[name], b[name]) : b[name] - r[name];
        if (Math.abs(delta) > 0.0001) n.moving = true;
        if (n.walk && (name === 'x' || name === 'z')) continue;
        r[name] += delta * response;
      }
      if (n.walk) {
        const x = r.x,
          z = r.z;
        walkBy(s, r, (b.x - r.x) * response, (b.z - r.z) * response);
        if (r.x === x) b.x = x;
        if (r.z === z) b.z = z;
      }
      rigPose(s, r);
    }
    if (n.move) {
      const m = n.move;
      const t = m.duration > 0 && !s.reduced ? ease((m.elapsed += elapsed) / m.duration) : 1;
      if (t < 1) {
        const lift = Math.min(10, n.origin.distanceTo(c.position) * 0.23) * sin(PI * t);
        c.position.lerpVectors(n.origin, n.v.copy(c.position), t);
        c.position.y += lift;
        c.fov = mix(n.originFov, c.fov, t);
        c.updateProjectionMatrix();
        if (!m.leaving) {
          c.position.x = cityX(c.position.x);
          c.position.z = cityZ(c.position.z);
        }
        if (!n.walk && n.originFov < 50)
          c.position.y = clearance(s, c.position.x, c.position.z, c.position.y, 0.32);
        else c.position.y = Math.max(c.position.y, ground(s, c.position.x, c.position.z, 0.205) + 0.2);
        c.quaternion.slerpQuaternions(n.rotation, n.q.copy(c.quaternion), t);
        c.updateMatrixWorld();
      } else {
        if (m.leaving) {
          s.pair = n.pair;
          n.pair = null;
        }
        stopFlight(s, true);
      }
    }
  }

  // Ray tests use one current bounding box per address, never individual windows.
  function pick(s, p) {
    const n = s.nav,
      lens = s.pair?.find((l) => p.x >= l.left && p.x <= l.left + l.width);
    const camera = lens?.camera ?? s.camera,
      ray = n.ray;
    n.uv.set(((p.x - (lens?.left ?? 0)) / (lens?.width ?? s.width)) * 2 - 1, 1 - (p.y / s.height) * 2);
    ray.setFromCamera(n.uv, camera);
    let nearest = Infinity,
      lot = null;
    for (const l of n.bounds) {
      const h = heightOf(s, l);
      if (!h) continue;
      const w = l.w ?? 2.03,
        d = l.d ?? 2.18;
      n.box.min.set(l.x - w, 0, l.z - d);
      n.box.max.set(l.x + w, h, l.z + d);
      if (ray.ray.intersectBox(n.box, n.point)) {
        const range = n.point.distanceTo(camera.position);
        if (range < nearest) {
          nearest = range;
          lot = l;
        }
      }
    }
    const dir = ray.ray.direction;
    const dist = dir.y < -0.001 ? -camera.position.y / dir.y : 0;
    const point = dist > 0 ? ray.ray.at(dist, n.point) : null;
    return {
      lot,
      point: lot ? { x: lot.x, z: lot.z } : point ? { x: cityX(point.x), z: cityZ(point.z) } : null,
    };
  }
  function districtFor(s, l) {
    if (l.district) return l.district;
    if (s.nav.districts) {
      const d = s.nav.districts.find((a) => a.custom && a.lots.includes(l));
      if (d) return d.id;
    }
    for (const id of ['shopping', 'offices', 'newbuild', 'station', 'canal', 'centre', 'edge'])
      if (s.groups[id].includes(l)) return id;
    return l.bank ? 'offices' : l.j < 2 ? 'polder' : 'centre';
  }
  function selectLot(s, l) {
    const n = s.nav;
    n.chosen = l || null;
    wake(s);
    if (!l) {
      notify(selectionHooks, null);
      return null;
    }
    const v = s.view.lots[l.n];
    const landmark = [...catalog.landmarks].find(([id]) => s.byId.get(id) === l);
    const type = l.kind && l.n == null ? l.kind : l.bank && v.base ? 'bank' : v.kind;
    const custom = catalog.buildingTypes.get(type);
    const info = {
      lotId: l.id,
      type,
      district: districtFor(s, l),
      label:
        l.title ||
        landmark?.[1].label ||
        landmark?.[0] ||
        custom?.label ||
        type[0].toUpperCase() + type.slice(1) + ' · ' + l.i + ' / ' + l.j,
      energyLabel: v && (v.label || type === 'office' || type === 'bank') ? 'ABCDEFG'[Math.round(v.grade)] : null,
      occupied: v ? clamp(v.occ) : null,
      tags: s.labels.filter((t) => t.alpha > 0.02 && t.lot === l).map((t) => t.str),
    };
    notify(selectionHooks, info);
    return info;
  }
  function chooseAddress(sel) {
    if (!live) return null;
    if (sel == null) return selectLot(live, null);
    const lot =
      live.nav.special.find((l) => l.id === sel) ??
      select(live, live.view, sel, select(live, live.view, live.step.camera.focus))[0];
    return lot ? selectLot(live, lot) : null;
  }
  function contains(rect, p) {
    return !!rect && p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  }
  function targetAt(n, p) {
    return n.hit.find((box) => contains(box, p));
  }
  function navActivate(s, p, dbl = false) {
    const n = s.nav,
      m = n.map;
    if (m && contains(m, p)) {
      const marker = m.dots.find((d) => Math.hypot(d.x - p.x, d.y - p.y) < 9);
      if (marker) {
        flyTo(marker.id);
        return;
      }
      flyTo({ x: (p.x - m.cx) / m.scale, z: (p.y - m.cz) / m.scale });
      return;
    }
    const hit = targetAt(n, p);
    if (hit?.cmd) {
      transport(s, hit.cmd);
      return;
    }
    if (hit?.hot) {
      notify(hotspotHooks, { id: hit.hot });
      return;
    }
    if (hit?.control) {
      if (hit.control === 'walk') toggleWalk(s);
      else resetRig(s);
      return;
    }
    if (hit?.lot) {
      selectLot(s, hit.lot);
      return;
    }
    if (hit) return;
    const { lot, point } = pick(s, p);
    if (dbl && n.active && point) {
      flyTo(point, { duration: 0.86 });
      return;
    }
    selectLot(s, lot);
  }
  function controls(s) {
    const c = s.renderer.domElement,
      n = s.nav;
    const listen = (el, key, fn, opts) => {
      el.addEventListener(key, fn, opts);
      s.cleanups.push(() => el.removeEventListener(key, fn, opts));
    };
    function mouse(e) {
      const b = c.getBoundingClientRect();
      return {
        x: ((e.clientX - b.left) * s.width) / (b.width || 1),
        y: ((e.clientY - b.top) * s.height) / (b.height || 1),
      };
    }
    function gesture() {
      const [a, b] = n.down.values();
      return b
        ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.max(4, Math.hypot(a.x - b.x, a.y - b.y)) }
        : a
          ? { x: a.x, y: a.y, gap: 0 }
          : null;
    }
    function manual() {
      if (!n.active) return;
      if (n.move) stopFlight(s);
      n.moving = true;
      wake(s);
    }
    function zoom(factor) {
      if (!n.walk) n.target.range = clamp(n.target.range * factor, 5.6, 58);
      else travel(s, 0, -Math.log(factor) * 1.6);
    }
    listen(c, 'contextmenu', (e) => {
      if (n.active) e.preventDefault();
    });
    listen(
      c,
      'wheel',
      (e) => {
        if (!n.active) return;
        e.preventDefault();
        manual();
        zoom(
          Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 0.021 : e.deltaMode === 2 ? 0.51 : 0.00122), -0.67, 0.67))
        );
      },
      { passive: false }
    );
    listen(c, 'pointerdown', (e) => {
      if (s.mode !== 'fullscreen' || e.button > 2 || e.button === 1) return;
      if (n.active) {
        c.focus({ preventScroll: true });
        e.preventDefault();
      }
      const p = mouse(e);
      n.down.set(e.pointerId, {
        ...p,
        first: p,
        button: e.button,
        pan: e.button === 2 || e.shiftKey,
        dragged: false,
        touch: e.pointerType === 'touch',
        start: performance.now(),
      });
      if (n.down.size > 1) for (const d of n.down.values()) d.dragged = true;
      if (n.down.size > 1 && n.tap) {
        clearTimeout(n.tap.timer);
        n.tap = null;
      }
      if (n.active || targetAt(n, p))
        try {
          c.setPointerCapture(e.pointerId);
        } catch {}
      n.cursor = null;
      n.hover = null;
      wake(s);
    });
    listen(c, 'pointermove', (e) => {
      if (s.mode !== 'fullscreen') return;
      const p = mouse(e),
        d = n.down.get(e.pointerId);
      if (!d) {
        if (e.pointerType !== 'touch') {
          n.cursor = p;
          wake(s);
        }
        return;
      }
      const before = gesture();
      d.x = p.x;
      d.y = p.y;
      if (Math.hypot(p.x - d.first.x, p.y - d.first.y) > (d.touch ? 7 : 4)) d.dragged = true;
      if (!n.active || !d.dragged) return;
      manual();
      e.preventDefault();
      const after = gesture(),
        dx = after.x - before.x,
        dy = after.y - before.y;
      const r = n.target;
      if (n.down.size >= 2 || d.pan || e.shiftKey) {
        const u = n.walk ? 0.007 : (Math.max(7, r.range) * 0.78) / s.height;
        travel(s, -dx * u, (dy * u) / (n.walk ? 1 : Math.max(0.4, sin(r.pitch))));
        if (before.gap && after.gap) zoom(before.gap / after.gap);
      } else {
        r.yaw -= dx * 0.0063;
        r.pitch += dy * (n.walk ? -0.0045 : 0.005);
        boundRig(r, n.walk);
      }
    });
    listen(c, 'pointerup', (e) => {
      const d = n.down.get(e.pointerId);
      n.down.delete(e.pointerId);
      if (c.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId);
      if (!d || d.dragged || d.button === 2 || s.mode !== 'fullscreen') return;
      const p = mouse(e),
        now = performance.now();
      if (Math.hypot(p.x - d.first.x, p.y - d.first.y) > 9) return;
      if (d.touch && n.active && !contains(n.map, p) && !targetAt(n, p)) {
        if (n.tap) {
          const old = n.tap;
          clearTimeout(old.timer);
          n.tap = null;
          if (now - old.time < 330 && Math.hypot(p.x - old.p.x, p.y - old.p.y) < 34) {
            navActivate(s, p, true);
            return;
          }
          navActivate(s, old.p);
        }
        n.tap = {
          p,
          time: now,
          timer: setTimeout(() => {
            n.tap = null;
            if (live === s && n.active) navActivate(s, p);
          }, 330),
        };
      } else navActivate(s, p);
    });
    for (const key of ['pointercancel', 'lostpointercapture']) listen(c, key, (e) => n.down.delete(e.pointerId));
    listen(c, 'pointerleave', (e) => {
      n.cursor = null;
      n.hover = null;
      if (!c.hasPointerCapture?.(e.pointerId)) n.down.delete(e.pointerId);
      wake(s);
    });
    listen(window, 'blur', () => releaseControls(s));
    listen(c, 'blur', () => {
      n.keys.clear();
      n.speedX = n.speedZ = n.turn = 0;
    });
    const codes = new Set([
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'ArrowLeft',
      'ArrowUp',
      'ArrowDown',
      'ArrowRight',
      'KeyQ',
      'KeyE',
      'KeyR',
      'KeyF',
    ]);
    listen(window, 'keydown', (e) => {
      if (!n.active || !s.visible || e.ctrlKey || e.metaKey || e.altKey || !codes.has(e.code)) return;
      if (
        e.target !== c &&
        e.target !== document.body &&
        e.target !== window &&
        e.target !== document.documentElement
      )
        return;
      e.preventDefault();
      if (e.code === 'KeyR' || e.code === 'KeyF') {
        if (!e.repeat) {
          if (e.code === 'KeyF') toggleWalk(s);
          else resetRig(s);
        }
        return;
      }
      manual();
      n.keys.add(e.code);
    });
    listen(window, 'keyup', (e) => n.keys.delete(e.code));
  }
  function selectionOutline(s) {
    const n = s.nav,
      c = s.renderer.domElement;
    s.outline.reset();
    if (s.mode !== 'fullscreen') return;
    if (n.cursor) {
      const overlay = contains(n.map, n.cursor) || targetAt(n, n.cursor);
      n.hover = overlay ? null : pick(s, n.cursor).lot;
      c.style.cursor = overlay || n.hover ? 'pointer' : n.active ? 'grab' : '';
    } else c.style.cursor = n.active ? (n.down.size ? 'grabbing' : 'grab') : '';
    for (const l of [n.chosen, n.hover]) {
      if (!l || (l === n.hover && n.hover === n.chosen && s.outline.mesh.count)) continue;
      const h = heightOf(s, l);
      if (!h) continue;
      const w = (l.w ?? 2.1) * 2 + 0.12,
        d = (l.d ?? 2.22) * 2 + 0.12;
      const ink = l === n.chosen ? s.p.warn : s.p.course;
      const b = s.outline.put;
      const dist = s.camera.position.distanceTo(n.point.set(l.x, h, l.z));
      const stroke = clamp(dist * 0.0028, 0.036, 0.16);
      border(b, l.x, l.z, w, d, h + 0.06, ink, stroke);
      border(b, l.x, l.z, w, d, 0.18, ink, stroke);
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const x = l.x + (i * w) / 2,
            z = l.z + (j * d) / 2;
          b(x, h / 2, z, stroke, h, stroke, ink);
          s.pinLight.put(
            x,
            h,
            z,
            stroke * 16,
            stroke * 16,
            1,
            ink,
            Math.atan2(s.camera.position.x - x, s.camera.position.z - z)
          );
        }
    }
  }

  // Course map. Billboard coordinates share the same projection as the economic tags.
  function hotspots(list = []) {
    if (!Array.isArray(list)) throw TypeError('Expected an array of course markers');
    const seen = new Set();
    markers = list.map((m) => {
      if (!m?.id || !m.at || !m.title || seen.has(String(m.id)))
        throw TypeError('Each hotspot needs a unique id, at and title');
      seen.add(String(m.id));
      return {
        id: String(m.id),
        at: m.at,
        title: String(m.title),
        subtitle: String(m.subtitle ?? ''),
        icon: m.icon || 'pin',
        colour: m.colour ?? m.color ?? 'course',
      };
    });
    if (live) {
      courseIndex(live);
      wake(live);
    }
  }
  function courseIndex(s) {
    const n = s.nav;
    if (!n) return;
    const list = [];
    const ids = [...catalog.districts.keys()]
      .reverse()
      .concat(['offices', 'shopping', 'station', 'centre', 'newbuild', 'polder', 'canal', 'edge']);
    for (const id of new Set(ids)) {
      const lots = select(s, s.motion?.to ?? s.view, id);
      if (!lots.length) continue;
      const d = catalog.districts.get(id);
      const name = String(d?.label ?? d?.title ?? id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' '));
      list.push({ id, lots, custom: !!d, name, region: region(lots) });
    }
    n.districts = list;
    // Give named regions and the geographic districts first claim on space
    // before drawing the overlapping analytic groups in a course pack.
    const priority = (d) => (!d.custom ? 1 : catalog.districts.get(d.id)?.label ? 0 : 2);
    n.nameOrder = list.slice().sort((a, b) => priority(a) - priority(b));
    n.marks = markers
      .map((m) => {
        const place = resolvePlace(s, m.id);
        if (!place) return null;
        const key = String(m.colour).replace(/^--/, '');
        const tint = Object.hasOwn(s.p, key) ? s.p[key] : key;
        return { ...m, ...place, tint, colour3: color(tint) };
      })
      .filter(Boolean);
  }
  function markerGeometry(s) {
    const n = s.nav;
    s.pins.reset();
    s.pinLight.reset();
    selectionOutline(s);
    for (const m of n.marks) {
      const y = m.lot ? heightOf(s, m.lot) : ground(s, m.x, m.z, 0.04);
      const dist = s.camera.position.distanceTo(n.point.set(m.x, y, m.z));
      const u = clamp((dist * 0.79) / Math.max(1, s.height), 0.019, 0.28);
      const h = u * 27;
      m.y = y + 0.25 + h;
      m.opacity = clamp(1.16 - dist / 168, 0.37, 1);
      const c = s.tint.copy(m.colour3).multiplyScalar(m.opacity);
      s.pins.put(m.x, y + 0.25 + h / 2, m.z, u * 1.6, h, u * 1.6, c);
      s.pins.put(m.x, m.y, m.z, u * 7, u * 7, u * 7, c, 0.55, PI / 4);
      s.pinLight.put(
        m.x,
        m.y,
        m.z,
        u * 44,
        u * 44,
        1,
        c,
        Math.atan2(s.camera.position.x - m.x, s.camera.position.z - m.z)
      );
    }
  }
  function projectAt(s, item, y) {
    const lens = whichLens(s, item);
    const v = s.nav.project.set(item.x, y, item.z).project(lens?.camera ?? s.camera);
    if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    return {
      x: (lens?.left ?? 0) + ((1 + v.x) * (lens?.width ?? s.width)) / 2,
      y: ((1 - v.y) * s.height) / 2,
    };
  }
  function pinIcon(c, kind, x, y, tint) {
    c.save();
    c.translate(x, y);
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = tint;
    c.fillStyle = tint;
    c.beginPath();
    if (kind === 'book') {
      c.moveTo(-8, -6);
      c.lineTo(-2, -5);
      c.lineTo(0, -3);
      c.lineTo(2, -5);
      c.lineTo(8, -6);
      c.lineTo(8, 5);
      c.lineTo(2, 6);
      c.lineTo(0, 7);
      c.lineTo(-2, 6);
      c.lineTo(-8, 5);
      c.closePath();
      c.moveTo(0, -3);
      c.lineTo(0, 7);
    } else if (kind === 'slides') {
      c.rect(-8, -6, 16, 10);
      c.moveTo(-4, -2);
      c.lineTo(4, -2);
      c.moveTo(-4, 1);
      c.lineTo(1, 1);
      c.moveTo(-4, 8);
      c.lineTo(0, 4);
      c.lineTo(4, 8);
    } else if (kind === 'quiz') {
      c.arc(0, 0, 8, 0, TAU);
      text(c, '?', 0, 1, tint, 13, 800);
    } else {
      c.moveTo(0, 8);
      c.bezierCurveTo(-3, 4, -7, 0, -6, -4);
      c.bezierCurveTo(-4, -11, 5, -10, 6, -4);
      c.bezierCurveTo(7, 0, 3, 4, 0, 8);
      c.moveTo(2, -3);
      c.arc(0, -3, 2, 0, TAU);
    }
    c.stroke();
    c.restore();
  }
  function collision(avoid, r, pad = 5) {
    return avoid.some(
      (b) => r.x < b.x + b.w + pad && r.x + r.w + pad > b.x && r.y < b.y + b.h + pad && r.y + r.h + pad > b.y
    );
  }
  function placeMarkers(s, avoid, bottom) {
    const n = s.nav,
      c = s.ctx,
      small = s.width < 610;
    for (const m of n.marks) {
      let p = projectAt(s, m, m.y);
      // At street height a roof can be above the image while the door is
      // directly ahead. Pin the label to the visible portion of the facade.
      if (!p && n.walk && m.lot) p = projectAt(s, m, Math.min(m.y, 1.85));
      if (!p || p.y >= bottom) continue;
      const hover = n.cursor && Math.hypot(n.cursor.x - p.x, n.cursor.y - p.y) < 22;
      c.save();
      c.globalAlpha = hover ? 1 : m.opacity;
      c.font = '650 ' + (small ? 11 : 13) + 'px system-ui, sans-serif';
      const titleW = c.measureText(m.title).width;
      c.font = '500 10px system-ui, sans-serif';
      const W = Math.min(
        s.width - 16,
        small ? 163 : 224,
        Math.max(81, Math.max(titleW, c.measureText(m.subtitle).width) + 43)
      );
      const H = m.subtitle ? (small ? 40 : 45) : 32;
      let rect = null;
      for (const off of [0, 1, -1, 2, -2, 3]) {
        for (const side of [0, 1, -1]) {
          const x = clamp(p.x - W / 2 + side * (W * 0.55), 8, s.width - W - 8);
          const y = clamp(p.y - 17 - H + off * (H + 6), 8, bottom - H - 4);
          const r = { x, y, w: W, h: H };
          if (!collision(avoid, r)) {
            rect = r;
            break;
          }
        }
        if (rect) break;
      }
      const pin = { x: p.x - 12, y: p.y - 12, w: 24, h: 24, hot: m.id };
      if (!collision(avoid, pin, 0)) {
        n.hit.push(pin);
        c.beginPath();
        c.arc(p.x, p.y, 5.6, 0, TAU);
        c.fillStyle = m.tint;
        c.fill();
        c.strokeStyle = '#0b1b2e';
        c.lineWidth = 2;
        c.stroke();
      }
      if (rect) {
        const { x, y } = rect;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(clamp(p.x, x + 10, x + W - 10), y + H * 0.5);
        c.strokeStyle = m.tint;
        c.lineWidth = 1.4;
        c.stroke();
        if (contains(rect, n.cursor ?? { x: -1, y: -1 })) c.globalAlpha = 1;
        roundBox(c, x, y, W, H, 9, 'rgba(9,21,36,.97)', m.tint);
        pinIcon(c, m.icon, x + 17, y + H / 2, m.tint);
        text(
          c,
          m.title,
          x + 33,
          y + (m.subtitle ? H * 0.35 : H * 0.5),
          '#f8faff',
          small ? 11 : 13,
          670,
          'left',
          W - 40
        );
        if (m.subtitle) text(c, m.subtitle, x + 33, y + H * 0.72, m.tint, small ? 9 : 10, 550, 'left', W - 40);
        n.hit.push({ ...rect, hot: m.id });
        avoid.push(rect);
      }
      c.restore();
    }
  }
  function districtNames(s, avoid, bottom) {
    if (!s.options.districtLabels || s.nav.walk || s.pair) return;
    const c = s.ctx,
      fade = clamp((s.camera.position.y - 13) / 15);
    if (!fade) return;
    let count = 0;
    for (const d of s.nav.nameOrder) {
      const r = d.region;
      if (d.lots.length < 2 && !d.custom) continue;
      const p = projectAt(s, r, 0.14);
      if (!p) continue;
      const label = d.name.toUpperCase();
      const size = clamp(s.width / 59, 12, 23);
      c.font = '750 ' + size + 'px system-ui, sans-serif';
      const W = Math.min(c.measureText(label).width + 11, 220, s.width * 0.47);
      const b = { x: p.x - W / 2, y: p.y - size * 0.6, w: W, h: size * 1.2 };
      if (b.x < 6 || b.y < 8 || b.x + W > s.width - 6 || b.y + b.h > bottom || collision(avoid, b, 17)) continue;
      c.save();
      c.globalAlpha = 0.6 * fade;
      c.shadowColor = '#030916';
      c.shadowBlur = 6;
      c.translate(p.x, p.y);
      c.scale(1, 0.8);
      text(c, label, 0, 0, '#e0eafa', size, 750, 'center', W - 6);
      c.restore();
      avoid.push(b);
      if (++count >= 8) break;
    }
  }
  function mini(s, avoid, bottom) {
    const n = s.nav,
      c = s.ctx,
      compact = s.width < 620 || s.height < 480;
    n.map = null;
    if (!n.active) return;
    const size = Math.min(compact ? 119 : 172, Math.floor(s.width * 0.37), Math.floor(bottom * 0.44));
    if (s.options.minimap && size >= 77) {
      const x = 13,
        y = 13,
        scale = (size - 12) / 102,
        cx = x + size / 2,
        cz = y + size / 2 + 4 * scale;
      const map = (n.map = { x, y, w: size, h: size, cx, cz, scale, dots: [] });
      avoid.push(map);
      c.save();
      roundBox(c, x, y, size, size, 12, 'rgba(7,19,32,.94)', '#7094a8');
      c.clip();
      c.translate(cx, cz);
      c.scale(scale, scale);
      c.fillStyle = '#255166';
      c.fillRect(-57, -3.15, 114, 6.3);
      c.fillStyle = '#2d414e';
      for (const X of roads) c.fillRect(X - 1.08, -46, 2.16, 92);
      for (const Z of cross) c.fillRect(-43, Z - 0.7, 86, 1.4);
      for (const l of s.lots) {
        const v = s.view.lots[l.n];
        c.fillStyle =
          v.band > 0.5
            ? v.tint
            : l.bank
              ? '#e7bc82'
              : l.kind === 'office'
                ? '#7898b7'
                : l.kind === 'shop'
                  ? '#ba8962'
                  : s.groups.plots.includes(l)
                    ? '#558579'
                    : '#475c6e';
        c.fillRect(l.x - 1.7, l.z - 1.86, 3.4, 3.72);
      }
      for (const fx of s.view.effects)
        if (fx.kind === 'water' || fx.kind === 'boundary') {
          const r = fx.rect;
          if (fx.kind === 'water') {
            c.fillStyle = '#4da3daaa';
            c.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
          } else {
            c.strokeStyle = s.p.course;
            c.lineWidth = 0.9;
            c.strokeRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
          }
        }
      // Ground projection of the two lower and two upper corners of the lens.
      const cam = s.camera,
        pos = cam.position;
      c.beginPath();
      for (const [u, v] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        const d = n.dir.set(u, v, 0.5).unproject(cam).sub(pos).normalize();
        const k = d.y < -0.01 ? Math.min(102, -pos.y / d.y) : 102;
        c.lineTo(pos.x + d.x * k, pos.z + d.z * k);
      }
      c.closePath();
      c.fillStyle = 'rgba(123,216,239,.13)';
      c.fill();
      c.strokeStyle = '#91c7d7';
      c.lineWidth = 0.89 / scale;
      c.stroke();
      cam.getWorldDirection(n.dir);
      c.save();
      c.translate(pos.x, pos.z);
      c.rotate(Math.atan2(n.dir.x, -n.dir.z));
      c.beginPath();
      c.moveTo(0, -4);
      c.lineTo(2.85, 3.1);
      c.lineTo(0, 2);
      c.lineTo(-2.85, 3.1);
      c.closePath();
      c.fillStyle = '#f0fbff';
      c.fill();
      c.restore();
      for (const m of n.marks) {
        c.beginPath();
        c.arc(m.x, m.z, 3.14 / scale, 0, TAU);
        c.fillStyle = m.tint;
        c.fill();
        c.strokeStyle = '#101828';
        c.stroke();
        map.dots.push({ x: cx + m.x * scale, y: cz + m.z * scale, id: m.id });
      }
      c.restore();
      c.save();
      c.shadowColor = '#07111e';
      c.shadowBlur = 3;
      text(c, 'N', x + size - 10, y + 11, '#ebf3ff', 9, 800);
      for (const [name, X, Z] of [
        ['CENTRE', -7, -3],
        ['OFFICES', 19, -25],
        ['POLDER', -16, -47],
        ['STATION', -29, 23],
      ]) {
        text(c, name, cx + X * scale, cz + Z * scale, '#c7d9e4', compact ? 6.6 : 8, 640);
      }
      c.restore();
    }
    // Touch users can enter walk mode and reset without an external toolbar.
    if (s.options.roamControls) {
      const y = bottom - 39;
      for (const [control, label, x, w] of [
        ['walk', n.walk ? 'Orbit' : 'Walk', 13, 69],
        ['reset', 'Reset', 88, 65],
      ]) {
        const r = { x, y, w, h: 32, control };
        if (collision(avoid, r, 2)) continue;
        roundBox(c, x, y, w, 32, 8, 'rgba(8,20,34,.93)', '#668398');
        text(c, label, x + w / 2, y + 16, '#eaf6ff', 12, 620);
        avoid.push(r);
        n.hit.push(r);
      }
    }
  }

  // Atmosphere and lighting. Apply the grade inside the original draw calls,
  // never to the host background or to the high-resolution annotation canvas.
  const periods = { dusk: 0, evening: 0.59, night: 1 };
  function atmosphere(options = {}) {
    const changes = {};
    if (Object.hasOwn(periods, options.time)) changes.day = periods[options.time];
    for (const k of ['snow', 'fog']) if (Number.isFinite(options[k])) changes[k] = clamp(options[k]);
    if (live) {
      Object.assign(live.weather.to, changes);
      if ('day' in changes) live.weather.automatic = false;
      wake(live);
    } else Object.assign(initialWeather, changes);
  }
  function initWeather(s) {
    const obj = { day: s.reduced ? 1 : 0, snow: 0.46, fog: 0.43, ...initialWeather };
    s.weather = {
      ...obj,
      to: { ...obj },
      automatic: initialWeather.day == null,
      screen: new T.Vector2(),
      last: -1,
    };
    s.clearFog = color('#34496b').lerp(color(s.p.bg), 0.27);
    s.rainCovers = batch(s, new T.ConeGeometry(0.5, 1, 8), s.matte, 140, true);
    s.portGlow = batch(s, new T.PlaneGeometry(), s.glowMaterial, 100, true);
    s.rooms = s.lots.map((l) => l.parts.filter((p) => p.threshold >= 0 && p.id % 6 === 1));
    s.tv = color(0x82c4f7);
    for (const material of [s.matte, s.light]) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.stagePixels = { value: s.weather.screen };
        shader.fragmentShader =
          'uniform vec2 stagePixels;\n' +
          shader.fragmentShader.replace(
            '#include <colorspace_fragment>',
            [
              'vec2 viewUV=gl_FragCoord.xy/max(stagePixels,vec2(1.0))-.5;',
              'float edge=smoothstep(.04,.51,dot(viewUV,viewUV));',
              'float lum=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));',
              'gl_FragColor.rgb*=mix(vec3(.91,.99,1.08),vec3(1.075,1.015,.949),smoothstep(.085,.61,lum))*(1.-edge*.24);',
              '#include <colorspace_fragment>',
            ].join('\n')
          );
      };
    }
    // One orthographic shadow camera centred on the church and canal. Only
    // nearby block batches and landmarks are casters; cap shadow refresh rate.
    const moon = s.moon,
      shadow = moon.shadow;
    moon.castShadow = true;
    moon.target.position.set(0, 0, -6);
    s.scene.add(moon.target);
    moon.position.set(-25, 40, 10);
    Object.assign(shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 3, far: 90 });
    shadow.camera.updateProjectionMatrix();
    shadow.mapSize.set(s.el.clientWidth < 700 ? 512 : 1024, s.el.clientWidth < 700 ? 512 : 1024);
    shadow.bias = -0.00043;
    shadow.normalBias = 0.043;
    shadow.radius = 1.5;
    s.renderer.shadowMap.enabled = true;
    s.renderer.shadowMap.type = T.PCFSoftShadowMap;
    s.renderer.shadowMap.autoUpdate = false;
    s.lastShadow = -1;
    s.fixed.mesh.castShadow = s.fixed.mesh.receiveShadow = true;
    for (const b of [s.variants, s.pine, s.trunk, s.round, s.detail, s.mobile]) {
      b.mesh.receiveShadow = true;
      b.mesh.castShadow = true;
    }
    s.resources.add(shadow);
  }
  function fogFactor(s) {
    return 0.02 + s.weather.fog * 2.28;
  }
  function weatherFrame(s, dt) {
    const w = s.weather;
    if (w.automatic) w.day = s.reduced ? 1 : ease(s.time / 13);
    const speed = s.reduced ? 1 : 1 - Math.exp(-dt * 1.41);
    for (const k of ['day', 'snow', 'fog']) if (k !== 'day' || !w.automatic) w[k] = mix(w[k], w.to[k], speed);
    s.renderer.getDrawingBufferSize(w.screen);
    const shadow = s.renderer.shadowMap;
    if (s.tier === 2 && shadow.enabled) {
      shadow.enabled = false;
      s.moon.castShadow = false;
      s.matte.needsUpdate = true;
    }
    if (shadow.enabled && (s.dirty || s.time - s.lastShadow > (s.tier === 0 ? 0.092 : 0.19))) {
      s.lastShadow = s.time;
      shadow.needsUpdate = true;
    }
    s.rainCovers.reset();
    s.portGlow.reset();
  }
  function eveningWindows(s) {
    const w = s.weather;
    if (!s.reduced && s.time - w.last < 0.38 && !s.dirty) return;
    w.last = s.time;
    for (const lot of s.lots) {
      const v = s.view.lots[lot.n];
      if (v.base < 0.5 || v.occ < 0.005) continue;
      for (const p of s.rooms[lot.n]) {
        const seed = p.id * 13.9 + lot.n * 5.7;
        const change = s.reduced ? 0 : 0.123 * sin(seed + s.time * (0.14 + 0.09 * cos(seed)));
        const power = ease((v.occ + change - p.threshold) * 9 + 0.47) * clamp(v.occ * 10);
        const screen = (p.id + lot.n) % 5 === 0;
        const intensity = screen && !s.reduced ? 0.8 + 0.15 * sin(seed + s.time * 2.25) : 1;
        p.b.paint(p.id, s.tint.copy(s.dark).lerp(screen ? s.tv : p.base, power * intensity));
      }
    }
    // The canal samples a tiny occupancy strip rather than a second scene render.
    const bytes = s.ripples.shore.value.image.data;
    for (const l of s.lots)
      if (l.j === 5 || l.j === 6) {
        const v = s.view.lots[l.n];
        bytes[4 * ((l.j - 5) * 16 + l.i)] = Math.round(255 * clamp(v.occ * (v.base > 0 || v.alt > 0 ? 1 : 0)));
      }
    s.ripples.shore.value.needsUpdate = true;
  }
  function umbrella(s, x, z, i) {
    const amount = clamp((s.weather.snow - 0.54) / 0.38);
    if (!amount || ((i * 37) % 101) / 101 > amount * 0.64) return;
    s.mobile.put(x + 0.11, 0.633, z, 0.029, 0.47, 0.029, 0x423e4a);
    s.rainCovers.put(x, 0.869, z, 0.689, 0.218, 0.689, [0xac454b, 0x396081, 0xd18c35, 0x568884][i % 4]);
  }
  function quayLife(s, t) {
    const b = s.mobile.put,
      l = s.bulbs.put;
    // Alternating small displays behind the shopfront glass.
    for (const lot of s.groups.shops) {
      const v = s.view.lots[lot.n];
      if (v.base < 0.94 || v.occ < 0.15) continue;
      const x = lot.x,
        z = lot.z + 2.297;
      for (const k of [-1, 1]) {
        b(x + k * 1.2, 0.35, z, 1.03, 0.095, 0.13, 0x986237);
        for (let j = -1; j <= 1; j++) {
          const h = 0.14 + 0.095 * ((lot.i + j) % 3);
          b(x + k * 1.2 + j * 0.24, 0.39 + h / 2, z, 0.2, h, 0.11, j === 0 ? 0xc55639 : 0x366260);
        }
        l(x + k * 1.2, 1.028, z, 0.87, 0.045, 0.045, 0xffe7a2);
      }
      s.portGlow.put(x, 0.67, z + 0.12, 3, 0.94, 1, 0xc37836);
    }
    // A second narrow launch in the opposite direction. Low hulls pass under bridges.
    const x = 46 - ((t * 1.55 + 29) % 92),
      z = -1.42,
      y = -0.232 + 0.021 * sin(t * 2.3);
    const fade = clamp((Math.min(...roads.map((r) => Math.abs(x - r))) - 1.77) / 1.4);
    b(x, y, z, 2.52, 0.23, 0.82, 0x813c32);
    b(x, y + 0.107, z, 2.29, 0.074, 0.79, 0xc6b690);
    if (fade > 0.015) {
      b(x + 0.12, y + 0.23 * fade, z, 1.45, 0.31 * fade, 0.62, 0x375667);
      l(x - 0.67, y + 0.34 * fade, z + 0.34, 0.23, 0.11 * fade, 0.05, 0xffaf62);
      s.portGlow.put(x - 0.72, y + 0.34 * fade, z + 0.38, 1.5 * fade, 1.2 * fade, 1, 0xd7833e);
    }
    for (const k of [-1, 1]) l(x + 1.93, -0.365, z + 0.46 * k, 1.55, 0.015, 0.04, 0x79a7b6, -k * 0.205);
  }

  // 7. Public API and resource lifetime.

  function dispose(s) {
    stop(s);
    cancelScript(s);
    stopFlight(s);
    for (const fn of s.cleanups) fn();
    for (const resource of s.resources) resource.dispose();
    s.scene.clear();
    s.renderer.dispose();
    if (s.renderer.getContext().getExtension('WEBGL_lose_context')) s.renderer.forceContextLoss();
    s.renderer.domElement.remove();
    s.hud.remove();
    if (s.restorePosition && s.el.style.position === 'relative') {
      if (s.position) s.el.style.setProperty('position', s.position, s.priority);
      else s.el.style.removeProperty('position');
      if (!s.hadStyle && !s.el.style.length) s.el.removeAttribute('style');
    }
  }

  async function mount(el, settings = {}) {
    const { mode = 'background' } = settings;
    const options = readOptions(settings);
    const token = ++generation;
    if (!(el instanceof HTMLElement) || !['background', 'fullscreen'].includes(mode)) return false;
    let gl, s;
    try {
      const canvas = document.createElement('canvas'),
        attrs = { alpha: true, antialias: true };
      gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
      if (!gl) return false;
      const hadMarker = '__THREE__' in window;
      T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
      // r160 adds a revision marker even when imported as a module.
      if (!hadMarker && window.__THREE__ === T.REVISION) delete window.__THREE__;
      if (token !== generation) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return false;
      }
      s = createCore(el, gl, mode, options);
      generate(s);
      s.lesson = ambient();
      s.index = 0;
      s.step = s.lesson.steps[0];
      s.view = snapshot(s, s.lesson, 0, {}).view;
      makeNav(s);
      guideInit(s);
      resize(s);
      if (live) dispose(live);
      live = s;
      s.hadStyle = el.hasAttribute('style');
      s.priority = el.style.getPropertyPriority('position');
      s.position = el.style.position;
      s.restorePosition = getComputedStyle(el).position === 'static';
      if (s.restorePosition) el.style.setProperty('position', 'relative', s.priority);
      el.append(canvas, s.hud);
      observe(s);
      setPresentation(s, mode);
      return true;
    } catch (error) {
      if (s) dispose(s);
      else if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (live === s) live = null;
      console.warn('CityStage could not start.', error);
      return false;
    }
  }

  function play(sceneId, { step = 0, numbers = {} } = {}) {
    const lesson = scores.find((item) => item.id === sceneId);
    if (!live || !lesson) return;
    const i = typeof step === 'string' ? lesson.steps.findIndex((item) => item.id === step) : step;
    if (!Number.isInteger(i) || !lesson.steps[i]) return;
    transition(live, lesson, i, { ...numbers });
  }
  function move(delta) {
    if (live && live.lesson.steps[live.index + delta])
      play(live.lesson.id, { step: live.index + delta, numbers: live.numbers });
  }

  window.CityStage = Object.freeze({
    mount,
    beat,
    pause,
    resume,
    setSpeed,
    callouts,
    onBeat: (fn) => subscribe(beatHooks, fn),
    roam,
    flyTo,
    hotspots,
    atmosphere,
    select: chooseAddress,
    onSelect: (fn) => subscribe(selectionHooks, fn),
    onHotspot: (fn) => subscribe(hotspotHooks, fn),
    define,
    extend,
    actions,
    focus,
    current: () =>
      live
        ? { sceneId: live.lesson.id, stepId: live.step.id, index: live.index, quadrant: live.step.quadrant }
        : null,
    setMode(mode, settings = {}) {
      if (!live || !['background', 'fullscreen'].includes(mode)) return;
      live.options = readOptions({ ...live.options, ...settings });
      setPresentation(live, mode);
    },
    play,
    next: () => move(1),
    prev: () => move(-1),
    scenes: () =>
      scores.map(({ id, title, steps }) => ({
        id,
        title,
        steps: steps.map(({ id, label }) => ({ id, label })),
      })),
    onStep(callback) {
      if (typeof callback !== 'function') throw new TypeError('Expected a function');
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    idle: () => {
      if (live) transition(live, ambient(), 0, {});
    },
    destroy() {
      generation++;
      if (live) dispose(live);
      live = null;
      listeners.clear();
      beatHooks.clear();
      selectionHooks.clear();
      hotspotHooks.clear();
      markers = [];
      initialWeather = {};
    },
  });
})();
