/* CityStage · 2.0 · December on the singel · classic script, Three r160 */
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
      if (!step.id || seen.has(step.id) || !step.label)
        throw TypeError('Each step needs a unique id and a label');
      seen.add(step.id);
      step.quadrant ??= null;
      if (![null, 1, 2, 3, 4].includes(step.quadrant)) throw RangeError('quadrant must be 1–4 or null');
      step.actions = (step.actions || []).map(actionData);
      step.camera = { focus: 'centre', zoom: 1, angle: 22, ...step.camera };
      step.numbers ??= {};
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
      transition(live, live.lesson, live.index, live.numbers, true);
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
    renderer.shadowMap.enabled = false; // Soft contact decals replace shadow maps.
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(42, 1, 0.32, 235);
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
      canvas.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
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
    const drift = s.reduced ? 0 : 0.095 * sin(s.time * 0.074);
    for (let i = 0; i < 2; i++)
      s.parallax[i] = s.reduced ? 0 : mix(s.parallax[i], s.cursor[i] * (1 - full), 0.045);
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
        depth + Math.abs(vertical) / 0.274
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
    camera.setViewOffset(width, s.height, -width * offset, 0, width, s.height);
    camera.updateMatrixWorld();
    s.scene.fog.density = (0.76 - full * 0.37) / distance;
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
    if (s === live && !s.frame && !document.hidden && s.visible && !s.lost && s.width && s.height)
      s.frame = requestAnimationFrame((now) => tick(s, now));
  }
  function stop(s) {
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
    const finished = advance(s, elapsed);
    frameCamera(s);
    animateCity(s);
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
    if (!s.reduced || s.motion || s.flight) wake(s);
    else s.last = 0;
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
      if (s.flight) s.flight.elapsed = 3;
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
    if (
      (j === 5 && (i === 7 || i === 8)) ||
      (j === 4 && i === 7) ||
      (j === 8 && i <= 2) ||
      (j === 3 && i === 6)
    )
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
      const id = b.put(x + dx, y, z + dz, side ? sz : sx, sy, sz, tint, side ? PI / 2 : 0, angle);
      const m = b.mesh.instanceMatrix.array,
        k = 16 * id;
      if (threshold >= 0 && !side && Math.abs(dx) < 1.9 && id % 3 === 0)
        lot.halos.push({ dx, y, dz, threshold });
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
        solid(0, 0.77, 2.14, w, 0.99, 0.15, lot.i % 2 ? 0x284944 : 0x752f32);
        for (let a = -1; a <= 1; a++) pane(a * 1.21, 0.66, 2.23, 1.08, 0.87, 0.04, 0xffc473, 0.12);
        for (let a = -4; a <= 4; a++)
          solid(a * 0.44, 1.22, 2.36, 0.44, 0.17, 0.62, a % 2 ? 0xa64e3d : 0xe6c79e);
        continue;
      }
      const cols = office ? 5 : 4;
      for (let n = 0; n < cols; n++) {
        const a = ((n - (cols - 1) / 2) * (w - 0.38)) / cols;
        const door = n === 1 && !floor && !office;
        const cw = office ? 0.58 : 0.49,
          ch = door ? 1.03 : office ? 0.68 : 0.71;
        const lamp = windows[Math.floor(r() * windows.length)];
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
      if (office || !gable)
        solid(0, floor * dy + 0.09, 0, w + 0.14, 0.105, d + 0.15, office ? 0x344351 : 0xddd4c6);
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
          solid(
            cx + sign * 0.53,
            H + 0.65,
            0,
            1.61,
            0.062,
            4.41,
            sign < 0 ? 0xc0cbd2 : 0x8e9ba8,
            -sign * 0.82
          );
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
      b(
        -43 + 3.03 * sin(a),
        3.12 + 1.89 * cos(a),
        21,
        0.51,
        0.099,
        21,
        j % 2 ? 0x667f96 : 0xb1c8d4,
        0,
        -0.7 * a
      );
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
    function lamp(x, z, quay) {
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
      s.trunk.put(x, h * 0.37, z, 0.17, h * 0.74, 0.17, 0x493c3c);
      if (r() < 0.61) {
        for (let j = 0; j < 2; j++) {
          s.pine.put(
            x,
            h * (0.56 + 0.21 * j),
            z,
            h * (0.54 - 0.1 * j),
            h * 0.66,
            h * (0.54 - 0.1 * j),
            0x23433f
          );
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
    const flakes = new Float32Array(1500 * 3);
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
              s.windowGlow.put(
                lot.x + part.dx,
                part.y * v.base,
                lot.z + part.dz + 0.063,
                1.63,
                0.98,
                1,
                0xe89747
              );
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
    for (const k of [-1, 1])
      for (const m of [-1, 1]) b(x + k * 0.21, H / 2, z + m * 0.21, 0.086, H, 0.086, c);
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
    s.contact.mesh.visible = s.tier === 0;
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
      for (const k of [-1, 1])
        m(x + k * 0.064, 0.117, z, 0.075, 0.22, 0.1, 0x283140, 0, k * 0.46 * sin(i + t * 7));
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
    s.snow.visible = !s.reduced;
    if (!s.reduced) {
      const pos = s.snow.geometry.attributes.position;
      const count = Math.floor(pos.count * quality);
      s.snow.geometry.setDrawRange(0, count);
      const dt = t - (s.lastSnow ?? t);
      for (let i = 0; i < count; i++) {
        const y = pos.getY(i) - dt * (1.17 + 0.12 * (i % 6));
        pos.setY(i, y < 0 ? 34 : y);
      }
      s.lastSnow = t;
      s.snow.position.x = 2.3 * sin(t * 0.4);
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
    const mat = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, night: { value: 1 } },
      vertexShader:
        'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: [
        'varying vec2 p;uniform float clock;uniform float night;',
        'void main(){float t=clock;float a=abs(p.y);',
        'float crest=sin(21.*p.y+sin(2.4*p.x+t)+2.*t)*.28+sin(41.*p.y-1.6*t+p.x)*.22;',
        'float x=p.x+crest;float u=abs(mod(x+1.5,10.4)-5.2);',
        'float wave=pow(.5+.5*sin(p.y*58.+sin(p.x*4.+t)+t*2.7),3.);',
        'vec3 base=mix(vec3(.12,.25,.32),vec3(.014,.054,.096),night);',
        'vec3 c=base+vec3(.021,.055,.086)*wave+vec3(1.,.51,.16)*exp(-2.2*u)*(.16+.96*wave)*(.25+.75*a/3.);',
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
      l(
        xAt(7) + 0.66 * sin(a + 0.39),
        12.54,
        -12 + 0.66 * cos(a + 0.39),
        0.28,
        0.97,
        0.18,
        0xffcc79,
        a + 0.39
      );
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
    const night = s.reduced ? 1 : ease(t / 13);
    s.sky.intensity = mix(1.86, 0.74, night);
    s.moon.intensity = mix(1.51, 1.06, night);
    s.sun.intensity = mix(1.34, 0.4, night);
    s.scene.fog.color.set(0x9e91a1).lerp(s.tint.set('#34496b').lerp(color(s.p.bg), 0.27), night);
    s.glowMaterial.opacity = 0.33 + 0.43 * night;
    s.ripples.clock.value = t;
    s.ripples.night.value = night;
    const b = s.mobile.put,
      l = s.bulbs.put;
    s.wheels.reset();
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
    const y = -0.22 + 0.031 * sin(t * 2.1);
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
      for (let j = -2; j <= 2; j++)
        b(x + j * w * 0.2, h * 0.46, z + d / 2 + 0.12, 0.18, h * 0.92, 0.28, trim);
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
          if (
            Math.abs(r.x - w.rect.x) < (r.w + w.rect.w) / 2 &&
            Math.abs(r.z - w.rect.z) < (r.d + w.rect.d) / 2
          )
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
    const avoid = s.options.widget && s.step.quadrant ? [widget(s, small)] : [];
    const full = s.options.caption && s.mode === 'fullscreen';
    const bottom = h - (full ? (small ? 79 : 64) : 10);
    if (full) {
      const q = s.step.quadrant,
        label = s.step.label;
      const prefix = q ? s.options.widgetLabels?.[q - 1] || roman[q] + '  /  ' + quadrant[q] : s.lesson.title;
      const cw = Math.min(w - 22, Math.max(240, label.length * 7.9 + 46)),
        ch = small ? 62 : 49;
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
        text(
          c,
          lens.title || lens.cfg.focus,
          x + W / 2,
          y + 15,
          p.course,
          small ? 11 : 13,
          740,
          'center',
          W - 12
        );
        avoid.push({ x, y, w: W, h: 30 });
      }
    }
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
          if (
            !avoid.some((a) => x < a.x + a.w + 5 && x + W + 5 > a.x && y < a.y + a.h + 4 && y + H + 4 > a.y)
          ) {
            box = { x, y, w: W, h: H };
            break;
          }
        }
      }
      if (!box) continue;
      avoid.push(box);
      placed.push({ box, tag });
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
  function snapshot(s, lesson, index, numbers) {
    const step = lesson.steps[index],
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
            op === 'tag' && b
              ? String(a).includes('{')
                ? String(a).replace('{', b + ' {')
                : b + ' ' + a
              : a;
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
      if (!used.has(key))
        tag(labels[0]?.lot ?? area[Math.floor(area.length / 2)], key + '  ' + val, 'course2');
    view.focus = cameraFor(s, view, step.camera, area, anchors);
    return { view, labels, pair: comparison(s, view, step.camera, anchors) };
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
  function transition(s, lesson, index, numbers, silent = false) {
    const target = snapshot(s, lesson, index, numbers);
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
    s.flight = null;
    s.pair = target.pair;
    s.motion = { from, to, changes, tags, effects, target, silent, duration, elapsed: 0 };
    s.view = { ...from, effects, focus: from.focus.slice(), lots: from.lots.slice() };
    for (const { n } of changes) s.view.lots[n] = { ...from.lots[n] };
    s.lesson = lesson;
    s.index = index;
    s.step = step;
    s.numbers = numbers;
    s.labels = tags;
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
  function advance(s, dt) {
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
        u = clamp((f.elapsed += dt) / f.duration);
      if (s.motion) s.motion.manual = true;
      interpolateCamera(s, f.from, f.dest, s.reduced ? +(u >= 0.5) : ease(u));
      if (u >= 1) s.flight = null;
    }
    return ended;
  }

  // 5. Public API and resource lifetime.

  function dispose(s) {
    stop(s);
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
    },
  });
})();
