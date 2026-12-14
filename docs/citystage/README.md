# CityStage 3 · Real Estate Economics

A classic-script 3D city for lesson backgrounds and fullscreen study. The engine is course-independent. The real estate pack registers **30 scenes and 119 steps**, preserving the original 14 scenes, all 51 of their step IDs, their labels and their order.

## Integrating the upgrade

**Replace only `citystage.js` and keep your CityStage 2 `scenes-re.js` unchanged.** The upgrade ZIP contains the engine and this guide. Free exploration is opt-in. The existing catalogue, actions and lesson controls remain available.

**Load the engine first and the pack second**, before querying the catalogue or starting a lesson. Existing calls keep their signatures. The engine alone provides an ambient city and an empty catalogue.

```html
<div style="position:relative;min-height:70vh">
  <div id="city" style="position:absolute;inset:0"></div>
  <article style="position:relative">
    <h1>How does a change in rent affect value?</h1>
    <p id="lesson-step" aria-live="polite"></p>
    <button id="advance">Next step</button>
  </article>
</div>
<script src="citystage.js" charset="utf-8"></script>
<script src="scenes-re.js" charset="utf-8"></script>
<script>
  (async () => {
    const city = window.CityStage;
    const ready = await city.mount(document.querySelector('#city'), {
      mode: 'background', caption: false, widget: true, tagScale: 1, blur: 0.55
    });
    if (!ready) return;
    city.onStep(({label}) => {
      document.querySelector('#lesson-step').textContent = label;
    });
    city.play('q4-demand-up', {step: 'arrivals', numbers: {rent: '€250/m²'}});
    document.querySelector('#advance').onclick = () => city.next();
  })();
</script>
```

Serve the files over HTTP or HTTPS. Give the container nonzero dimensions. Its two absolute canvases fill it. The host controls the actual browser fullscreen request and any HTML caption. Call `CityStage.setMode('fullscreen', {caption:false})` when entering your expanded layout, and `CityStage.setMode('background', {blur:false})` on return.

## API

| Method | Result or behaviour |
| --- | --- |
| `mount(containerEl, options)` | Returns a Promise resolving to a boolean. Starts in the ambient view. A detached WebGL check precedes the only dynamic import. If WebGL or Three is unavailable, the page remains untouched. A successful remount replaces the previous instance. |
| `setMode(mode, options?)` | Changes presentation and merges any caption, widget, tag or blur options. |
| `play(sceneId, {step, numbers}?)` | Accepts a step ID or zero-based index. Defaults to index 0. Invalid scene and step IDs are ignored. Interrupting a transition starts from its current state. Only the completed request emits a step event. |
| `next()`, `prev()` | Move within the scene, retaining number overrides. Stop at either end. |
| `scenes()` | Returns a fresh array of `{id, title, steps:[{id, label}]}` before or after mounting. |
| `current()` | Returns `{sceneId, stepId, index, quadrant}` for the requested step, including during its transition. Returns `null` without a mounted city. |
| `onStep(callback)` | Receives `{sceneId, stepId, label}` on completion. Returns an unsubscribe function. The initial mount does not fire it. |
| `focus(selector)` | Moves only the camera. Leaves the selected step and simulation intact and emits no step event. In scripted mode a subsequent play restores the scene camera. |
| `define(sceneDef)` | Registers a data-only scene and returns its ID. Reusing an ID replaces the definition at its original index. Play it again to see the revision. |
| `extend({buildingTypes, landmarks, districts})` | Registers reusable definitions by ID, before or after mount. Active geometry is refreshed without a step callback. |
| `actions` | Named functions returning serialisable action arrays. They perform no rendering themselves. |
| `idle()` | Returns to the ambient city. The real estate pack uses the single step `idle/evening`. |
| `destroy()` | Stops rendering, cancels pending mounts, disconnects listeners and observers, clears subscriptions, frees GPU resources and removes the canvases. Scene and extension registrations survive remounting. |

### Presentation options

| Option | Default | Effect |
| --- | --- | --- |
| `mode` | `"background"` | Background uses 35% city opacity, heavier fog and no pointer interception. Fullscreen uses full city opacity and enables canvas pointer events. The independent HUD remains at full opacity in both modes. |
| `minimap` | `false` | Show a clickable overview in the upper left during roaming. |
| `districtLabels` | `false` | Project district names onto the overview in a single camera view. |
| `roamControls` | `true` | Show Walk / Orbit and Reset buttons while roaming. |
| `caption` | `true` | Set to `false` to suppress the engine's entire fullscreen caption. |
| `widget` | `true` | The corner widget appears only for a numbered quadrant. Set to `false` to hide it. |
| `widgetLabels` | `null` | Four short strings in I, II, III, IV order, starting at top right and proceeding counterclockwise. For example, `["Actors","Power","Process","Outcome"]`. Use `null` to restore the original 4Q labels. |
| `tagScale` | `1` | Adjusts tag and meter text and box height. Range 0.55–2.5. |
| `blur` | `0.55` | Background CSS blur in pixels, from 0 to 12. Use `false` for no blur or `true` for the default. |

Pass presentation options to `mount`, or merge them later with `setMode` or `roam`. Only `mount` and `setMode` set the presentation mode.

The engine samples `--course`, `--course2`, `--good`, `--warn`, `--ink` and `--bg` from the container at mount. Use CSS colours such as hex or RGB and remount to resample them. Only the city canvas gets the blur filter.

## Exploring a lesson

Start with the mounted city above. Expand the container with your own layout or the browser Fullscreen API, then enter exploration from a button handler. Keep any host controls above the canvases and let pointer events reach the city everywhere else.

```js
const C = window.CityStage;
C.hotspots([
  { id: 'lecture-1', at: 'core#1', title: 'The shopping street',
    subtitle: 'Space market', icon: 'book', colour: 'course' },
  { id: 'quiz-1', at: 'bank', title: 'Office valuation',
    subtitle: 'Practice', icon: 'quiz', colour: '#ffc577' },
  { id: 'bridge', at: { x: 0, z: 0 }, title: 'Canal crossing', icon: 'pin' }
]);

const stopPins = C.onHotspot(async ({ id }) => {
  if (await C.flyTo(id, { duration: 1.4 })) console.log('Arrived', id);
});
const stopSelection = C.onSelect(info => {
  if (!info) return console.log('Selection cleared');
  console.log(info.label, info.tags, info.occupied);
});

async function explore() {
  C.setMode('fullscreen', { caption: false });
  C.atmosphere({ time: 'evening', snow: 0.8, fog: 0.3 });
  return C.roam(true, { minimap: true, districtLabels: true });
}

function resumeLesson() {
  C.select(null);
  return C.roam(false);
}

// Connect explore and resumeLesson to your buttons.
// When removing the host panel, call stopPins() and stopSelection().
```

### Navigation and course map API

| Method | Behaviour |
| --- | --- |
| `roam(on, options?)` | Returns a Promise resolving to `false` unless mounted in fullscreen mode. Resolves to `true` when accepted. A short flight enters exploration or returns to the current lesson. Repeating the same mode updates options. |
| `flyTo(selectorOrHotspotId, {duration}?)` | Works with either camera. Accepts a selector, a hotspot ID or world coordinates `{x,z}`. Returns a Promise resolving to `true` upon arrival, or `false` for an unknown destination, cancellation or destruction. Await it to chain flights. A hidden or offscreen flight waits for visibility. |
| `hotspots(list)` | Replaces all markers. Pass `[]` to remove them. May run before mount. Each item takes a unique string `id`, a selector or `{x,z}` in `at`, and a `title`. Optional fields are `subtitle`, `colour` and `icon`. Icons are `book`, `slides`, `quiz` and the default `pin`. Use a palette key or CSS colour. |
| `onHotspot(fn)` | Receives `{id}` on clicking a pin or its label in fullscreen. The host chooses how to handle it. Returns an unsubscribe function. |
| `select(selectorOrNull)` | Selects the first matching lot and returns its information. An unmatched selector returns `null`. Passing `null` explicitly clears the outline and emits `null`. |
| `onSelect(fn)` | Receives `{lotId, type, district, label, energyLabel, occupied, tags}` or `null` on clearing. Returns an unsubscribe function. Hover previews the outline without firing this handler. |
| `atmosphere({time, snow, fog})` | Updates only supplied fields. Choose `dusk`, `evening` or `night`. Snow and fog use 0–1, initially 0.46 and 0.43. Setting time overrides the initial 13-second dusk-to-night sequence. May also run before mount. |

`duration` uses seconds. The default is 1.55 for guided flights and about 0.85 for roam transitions. Values above 30 are interpreted as milliseconds, capped at 30 seconds. Reduced motion uses a quick fade, static ambient life and direct user controls. Switching to background ends roaming immediately.

A selected address is a snapshot. `occupied` is the current fraction from 0 to 1. `energyLabel` is A–G or `null`. `tags` contains current annotation strings attached to that lot. The built-in church and station hall have IDs `church` and `central-station` for navigation and selection, with `null` occupancy. Where districts overlap, the most recently registered matching custom district takes precedence over built-in groups. Use `lotId` for a stable key. Refresh with `select(lotId)` after a step if the card should follow changes.

### Controls

| Input | Effect while roaming |
| --- | --- |
| Drag or one finger | Orbit, or look around while walking |
| Shift-drag, right-drag or two-finger drag | Pan, or move along the ground while walking |
| Wheel or pinch | Zoom, or move forward and back while walking |
| WASD or arrows | Move relative to the camera |
| Q / E | Rotate |
| F or Walk / Orbit | Switch between the orbit camera and an eye height of about 1.7 m |
| R or Reset | Return to the initial orbit view for this roam session |
| Click or tap | Select a building, clear on empty space, or activate a marker |
| Double-tap the city | Fly to the tapped point |
| Click or tap the mini-map | Fly to that position or a nearby hotspot |

The mini-map is north-up. Its pale wedge shows the camera view projected onto the ground. Dots show hotspots. World coordinates increase east along X and south along Z. The central bridge is at `{x:0,z:0}`. Map clicks navigate directly. Pin clicks in the city emit an event so a course can open a lesson or quiz. Keep hotspot IDs distinct from selectors because navigation checks hotspot IDs first.

Roaming takes control of the camera only. Step changes continue to animate the city and emit `onStep`. Returning to the lesson restores its current framing, including an MPPC comparison. A manual flight via `focus` or `flyTo` in scripted mode uses a single view until the next play. During roaming, `focus` guides the exploration camera. Keyboard movement is suspended when a host form control has focus.

### Rendering and interaction limits

- Street movement checks building footprints, fences, canal bridges and rectangular flood areas. It slides along walls. A flight or a changing flood may place the observer on nearby dry ground. Moving traffic, individual pedestrians and small decorative details have no collision physics.
- Picking and outlines use building envelopes. Shadows come from one local moon map around the square and canal, with contact decals across the city. Water glints use nearby window occupancy and procedural ripples. Colour grading and the vignette run in existing materials. There is no full-screen post-processing chain.
- Pins are world-anchored. Labels are drawn at screen resolution, fade with distance and give priority to lesson annotations. District names fade in when zoomed out. Set a district's `label` to prefer a specific name over its ID. Dense groups can hide lower-priority labels. Provide equivalent HTML navigation for keyboard and screen-reader access.
- `destroy()` clears hotspots, weather settings and subscriptions. Scene definitions and extension registrations remain available.


## Authoring another course

This example runs after the engine with or without the real estate pack. Register it in a separate classic script. Wrap pack variables in a function so that only `window.CityStage` is exposed.

```js
(function (city) {
  const {crowd, banner, boundary, ghost, highlight, meter, build} = city.actions;

  city.extend({
    buildingTypes: {
      council: {floors: 5, colour: '#845846', trim: '#ead7ab', roof: 'civic'}
    },
    landmarks: {townHall: {lot: 'lot:5:4', type: 'council'}},
    districts: {ward: {lots: ['townHall', 'lot:4:4', 'lot:3:4']}}
  });

  city.define({
    id: 'governance-hearing',
    title: 'Who shapes the plan?',
    steps: [
      {
        id: 'hearing', label: 'Residents gather at the council chamber.',
        quadrant: null, camera: {focus: 'ward', zoom: 1, angle: 22},
        actions: [
          boundary('ward', 'Hearing area'), ghost('lot:4:4'),
          crowd('townHall', 'protest'), banner('townHall', '{voices} speakers')
        ],
        numbers: {voices: 16}
      },
      {
        id: 'vote', label: 'The council approves the first phase.',
        quadrant: null, camera: {focus: 'ward', zoom: 1.1, angle: 15},
        actions: [
          highlight('focal:2', 'good'), crowd('townHall', 'meeting'),
          build('lot:4:4', 'apartment', 0.45),
          meter('townHall', 0.64, 'Support {share}', 'good')
        ],
        numbers: {share: '64%'}
      }
    ]
  });
})(window.CityStage);
```

After mounting, call `CityStage.play('governance-hearing', {step:'hearing'})`. The protest, planned volume and boundary disappear when the vote step replaces them.

### Step rules

- Give each scene a unique ID and title. Give each step an ID unique within its scene, a label, a quadrant from 1 to 4 or `null`, a camera, an action list and a numbers object. Use plain JSON-compatible data.
- Every step describes a **complete destination** relative to the seeded city. Include an action again if its effect should persist. Actions execute in order. Later property changes take precedence, so put `lights` after `build` to override a new building's occupancy. Tags and independent effects can coexist.
- Camera focus accepts a district, landmark or lot ID. Zoom 1 uses the default fit, and higher values move closer. Angle sets the horizontal bearing in degrees. The camera looks down about 35° and widens to fit active anchors. An optional `camera.compare` array of two `{focus,title,zoom,angle}` objects opens paired views, as used in `mppc`.
- Optional `duration` is in seconds, clamped to 1.5–3. Reduced motion uses a short fade, a static camera between changes, fixed flow routes and no falling snow, smoke or moving tokens.
- Write `{rent}` or another key inside tag text. `step.numbers` supplies defaults, and `play(..., {numbers})` overrides them. Unused keys become extra tags. A meter can use a numeric placeholder for its value, such as `meter('bank','{ratio}','Share {share}')`. Keep that numeric ratio separate from formatted display text. A new play without overrides restores the defaults.

### Selectors and extensions

| Selector | Meaning |
| --- | --- |
| `centre`, `canal`, `offices`, `shopping`, `newbuild`, `edge`, `polder`, `station` | Districts. The polder and station have special camera views. Lot actions use their adjacent city lots. |
| `lot:5:4` | Column 5, row 4, zero-based. Columns 0–15 run west to east. Rows 0–11 run north to south. The main canal is between rows 5 and 6. |
| `type:office`, `type:apartment`, `type:council` | Match the current building type at that point in the step. Bare type names also work where no district or landmark takes precedence. |
| `label:F`, `F` | Select an office or explicitly labelled building by its current energy grade. |
| `focal:3` | First three lots of this step's original focus area. |
| `shopping#2` | The third matching lot, indexed from zero. Use ordered selector arrays for a union, such as `['bank','lot:5:4']`. |
| `all` | All 185 lots. Avoid drawing a text tag on every lot at once. |

Seven grid positions are reserved for the square, church and railway hall. They are `lot:7:5`, `lot:8:5`, `lot:7:4`, `lot:6:3`, and columns 0–2 on row 8. The engine also exposes groups such as `front`, `bank`, `homes`, `core`, `fringe`, `plots`, `plan`, `starts`, `known` and `surprise`. District membership is geographic and stays stable through conversions.

- Built-in types include `terrace`, `housing`, `apartment`, `office`, `bank`, `shop`, `new`, `site`, `vacant` and `demolished`. Custom types can set `floors`, `height`, `width`, `depth`, `colour`, `trim`, `window`, `occupancy` and `roof` (`flat`, `gable` or `civic`). The built-in geometry kit keeps each building inside a lot.
- Landmarks replace the default building on an existing lot and expose another selector for it. Specify `{lot,type}` or `{i,j,type}`. The real estate pack adds a municipal hall and project-specific building types.
- District definitions accept `{lots:[...]}`, `{selector:'homes'}` or inclusive `{bounds:[minColumn,minRow,maxColumn,maxRow]}`. Avoid cycles. Extensions are shared by all packs in a window, so choose distinct names. Unknown lot actions have no effect. Invalid camera targets and unknown building types throw when requested.

### Action vocabulary

Use the helper functions, tuples such as `['lights','offices',0.2]`, or objects such as `{type:'lights',selector:'offices',value:0.2}`. Object keys follow the argument names below. A colour can be a palette key or a CSS colour.

| Helper | Visual result |
| --- | --- |
| `highlight(selector, colour)` | Illuminated roof edges and façade bands. |
| `tag(selector, text, arrow, colour)` | Projected callout per selected lot. Use `'▲'`, `'▼'` or an empty string. |
| `sign(selector, text)` | High-contrast sale, rent or custom sign. |
| `lights(selector, value)` | Window occupancy from 0 to 1. |
| `people(zone, density)` | Add local foot traffic from 0 to 1. Use `all` for citywide density. |
| `traffic(level)` | Road vehicle density from 0 to 1. |
| `crane(selector, on)` | Use `true` or `false` to add or remove a crane, or `'stop'` to freeze its arm. |
| `build(selector, newType, progress?)` | Rebuild with the specified type. Progress defaults to 1. A partial structure has scaffolding and a crane. |
| `demolish(selector)` | Withdraw the building and leave rubble. |
| `convert(selector, newType)` | Change use and façade with a temporary scaffold. |
| `fence(selector, label)` | Fence each site and add one shared description. |
| `flows(from, to, kind, rate)` | Transfer `money`, `people` or `goods` between anchors. Rate 0–1 controls density. |
| `water(zone, level)` | Flood the zone's bounding area. Level is height in city units, from 0 to 15. |
| `label(selector, grade)` | Apply an A–G energy colour or use `'original'` for seeded grades. |
| `boundary(zone, label)` | Glowing rectangular plan outline with an optional label. |
| `meter(position, value, label, colour?)` | 3D vertical gauge and matching HUD bar, from 0 to 1. Positions can be selectors, `[x,z]`, `[x,y,z]` or `{x,y,z}`. |
| `ghost(selector)` | Translucent wireframe volumes for unbuilt plans. |
| `crowd(zone, kind)` | Placard-bearing gathering of type `'protest'` or `'meeting'`. |
| `banner(selector, text)` | Named organisation, event or project banner. |

Additional pack helpers include `scaffold(selector)`, `grey(selector,value)`, `queue(selector)`, `trace(value)` for the four sides of the equilibrium rectangle, `delay(selector,value)` for staggered effects and `stage(selector,height)` for the original building's height fraction.

## Scene catalogue

Each table gives the exact step ID, active quadrant, on-screen label and default numeric keys. Steps are in playback order. **I** is the space market, **II** the asset market, **III** construction and **IV** stock adjustment. A dash in the quadrant column means the step has no active quadrant.


### 1. `q4-demand-up` — Demand for space rises

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `arrivals` | I | More households and firms fill space. Rents rise. | `rent`, `occupancy` |
| `values` | II | Higher rent lifts asset prices at the same cap rate. | `price`, `yield` |
| `starts` | III | Higher values make new construction viable. | `starts` |
| `delivery` | IV | Completed buildings increase the available stock. | `stock` |
| `settle` | I | Rents ease back towards replacement cost. | `rent` |

### 2. `q4-demand-down` — Telework reduces office demand

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `telework` | I | Offices empty as firms take less space. Rents fall. | `rent` |
| `markdown` | II | Lower office rents reduce asset values. | `price` |
| `retreat` | III | Developers cancel starts and remove cranes. | `starts` |
| `sticky-stock` | IV | Stock barely shrinks. Vacant offices remain. | `vacancy`, `stock` |

### 3. `capital-qe` — Bond purchases and real estate prices

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `bids` | II | QE lowers cap rates. Investors bid up prices. | `yield`, `price` |
| `pipeline` | III | Cheaper capital brings more projects forward. | `starts` |
| `expansion` | IV | New supply arrives while demand stays flat. | `stock` |
| `oversupply` | I | Extra space raises vacancy and pushes rents down. | `vacancy`, `rent` |

### 4. `costs-up` — Construction costs rise

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `pause` | III | Higher costs stop cranes and deter new starts. | `cost`, `starts` |
| `withdrawals` | IV | Old buildings leave the stock faster than delivery. | `stock` |
| `scarcity` | I | Scarcer space commands higher rents. | `rent` |
| `repricing` | II | Rising rents lift the value of standing buildings. | `price` |

### 5. `energy-label` — A minimum energy label for offices

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `closure` | IV | D–G offices close. Only A–C space stays in use. | — |
| `compliant` | I | Tenants compete for A–C offices. Rents rise. | `rent`, `rentC` |
| `spread` | II | Values reflect a green premium and a brown discount. | `premium`, `discount` |
| `retrofit` | III | Retrofitting begins and new efficient offices rise. | — |

### 6. `zoning-inelastic` — Strict zoning and slow permits

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `pressure` | I | Demand rises against supply elasticity of 0.10. | `rent`, `elasticity` |
| `permits` | III | The plan boundary blocks starts. Permits queue. | `permits` |
| `limited` | IV | Only one site opens. Stock hardly grows. | `stock` |
| `gap` | II | Prices climb far above construction cost. | `price`, `cost` |

### 7. `stalled-sites` — Why zoned land can stay empty

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `zoned` | III | Zoning allows homes, but plots are still empty. | `capacity` |
| `barriers` | III | Protected species and site problems delay work. | — |
| `overpaid` | II | Land price exceeds residual value. The developer waits. | `landPrice`, `landValue` |
| `release` | III | Owners bank land and release one plot at a time. | — |

### 8. `hysteresis` — The lasting effects of a crisis

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `crash` | II | Prices fall and cranes leave quickly. | `price`, `starts` |
| `recovery` | II | Prices recover before the construction workforce. | `price` |
| `lag` | III | With workers gone, construction restarts slowly. | — |
| `shortage` | I | A lasting shortage keeps rents high. | `rent` |

### 9. `transformation` — From offices to homes

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `empty` | I | Vacant offices earn little rental income. | — |
| `convert` | II | Housing value covers office value plus conversion cost. | `home`, `office`, `cost` |
| `rebuild` | III | The second site is demolished and rebuilt. | — |
| `move-in` | IV | Residents move into both buildings. | `residents`, `occupancy` |

### 10. `retail-agglomeration` — The shopping street

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `footfall` | I | Shoppers cluster in the core. Edges are quieter. | — |
| `online` | I | Online shopping grows. Edge shops close first. | — |
| `adapt` | IV | The core survives. Edge shops become homes. | — |

### 11. `rental-sell-off` — Rental homes for sale

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `for-sale` | II | Investors list rental homes one by one. | — |
| `tenure` | IV | Sales to owner-occupiers shrink the rental stock. | `stock` |
| `remaining` | I | Rents rise on the remaining rental homes. | `rent`, `change` |

### 12. `flood-shock` — A flood reveals climate risk

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `inundation` | IV | Floodwater spreads beyond the mapped risk zone. | — |
| `new-news` | II | Prices fall most where flooding was unexpected. | `inside`, `outside` |
| `risk` | II | A risk premium raises cap rates and occupancy falls. | `yield`, `occupancy` |

### 13. `market-clearing` — Long-run equilibrium

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `rent` | I | Demand matches the space available at this rent. | `rent` |
| `capitalise` | II | Capitalised rent determines the asset price. | `rent`, `yield`, `price` |
| `replace` | III | Construction just replaces withdrawals. | — |
| `balance` | IV | Net stock change is zero. The 4Q rectangle closes. | `net` |

### 14. `idle` — December evening

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `evening` | — | Evening on the canal | — |

### 15. `special-good` — Why real estate is a special good

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `fixed` | IV | A canal house stays put for generations. Its location goes with it. | — |
| `asset` | II | Owners trade the right to future rents while the building stays put. | `rent`, `price` |
| `thin` | II | Only one similar sale is visible. A valuer estimates the rest. | `price` |
| `slow` | I | More households arrive before builders can add homes. | `rent`, `stock` |

### 16. `segmentation` — Local rents and global capital

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `submarkets` | I | Office, housing and retail tenants bid in different submarkets. | `office`, `shop`, `home` |
| `local` | I | Station commuters bid for nearby homes. The canal market changes little. | `rent`, `change` |
| `global` | II | A foreign fund and a Dutch bank compete for the same Utrecht office. | `price` |

### 17. `kinked-supply` — The asymmetry of supply

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `upswing` | I | Demand rises against fixed short-run stock. Rent jumps. | `rent`, `cost` |
| `delivery` | IV | Construction adds units until rent returns to replacement cost. | `stock`, `rent` |
| `downswing` | I | Demand falls. Rents crash below replacement cost. | `rent` |
| `kink` | IV | No new starts, yet the completed homes stay in place. | `stock`, `starts` |

### 18. `boom-bust` — Forecasts and the construction cycle

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `expectations` | II | Developers extrapolate rising prices into next year. | `price`, `forecast` |
| `reinforce` | II | Rising bids attract more capital. The boom reinforces itself. | `price` |
| `rush` | III | Builders all respond to the same signal. Delivery takes years. | `starts` |
| `late` | IV | The pipeline opens after demand has cooled. Vacancy rises. | `vacancy` |
| `correction` | II | Excess stock brings prices and starts down. This is negative feedback. | `price` |

### 19. `interest-up` — Interest rates and property values

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `baseline` | II | The office earns €200 per m². At 4%, its capital value is €5,000. | `rent`, `yield`, `price` |
| `reprice` | II | The cap rate rises to 5%. The same income now buys less value. | `rent`, `yield`, `price` |
| `halt` | III | Selling prices fall below delivery cost. New starts stop. | `price`, `cost` |
| `tight` | I | With fewer completions, occupancy and rent rise later. | `rent`, `occupancy` |

### 20. `valuation` — Three ways to value an office

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `visit` | I | A valuer inspects a Utrecht office and checks its rent roll. | `rent` |
| `income` | II | Subtract operating expenses, then divide net operating income by the cap rate. | `expenses`, `noi`, `yield`, `price` |
| `sales` | II | Three nearby transactions bracket the income estimate. | `a`, `b`, `c` |
| `cost` | II | Rebuild cost less depreciation plus land gives €4.7 million. | `cost`, `wear`, `land` |
| `report` | II | The report gives most weight to income and comparable sales. | `price`, `cost` |

### 21. `four-asset-markets` — Four routes into real estate

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `equity` | II | The fund buys buildings directly and REIT shares on an exchange. | — |
| `debt` | II | It also buys private bank loans and publicly traded bonds. | — |
| `mix` | II | The fund spreads its capital equally across the four markets. | — |
| `shock` | II | Only REITs fall. A quarter-weight exposure cushions the loss. | `shock`, `loss` |

### 22. `leverage` — Leverage magnifies gains and losses

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `purchase` | II | Equity of 30 and fixed debt of 70 finance a building worth 100. | `equity`, `debt`, `price` |
| `gross` | II | Before costs, a 10% price move changes equity by 10 ÷ 30, or ±33⅓%. | — |
| `terms` | II | Assume a 2.7 financing cost and 16% tax on gains with equal loss relief. | `cost`, `tax` |
| `upside` | II | A 10% rise nets 8.4 − 2.7 = 5.7 on 30 equity, a 19% return. | `price`, `gain` |
| `downside` | II | From the same starting value, a 10% fall nets −8.4 − 2.7, or −37%. | `price`, `loss` |

### 23. `regulated-marketization` — Amsterdam housing tenures

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `turnover` | I | In this Amsterdam example, an eligible regulated home is re-let at a market rent. | `regulated`, `market` |
| `buy-to-let` | II | Buy-to-let investors acquire homes and offer them to tenants. | — |
| `leasehold` | III | The municipality tenders a leasehold site with a required tenure mix. | — |
| `mix` | IV | The 100-home plan delivers 40 regulated, 40 middle-rent and 20 high-end homes. | `social`, `middle`, `high` |

### 24. `housing-obstacles` — Five obstacles on a Dutch housing site

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `grid` | III | A full substation leaves planned homes without a grid connection. | — |
| `nitrogen` | III | Nearby protected nature makes nitrogen deposition a planning issue. | — |
| `noise` | III | Road noise places part of the site inside a noise contour. | — |
| `spray` | III | A buffer from crop spraying further reduces the usable area. | — |
| `trust` | — | A broken agreement stalls the project even after technical fixes. | — |

### 25. `retail-vacancy-owners` — Owners and empty shopfronts

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `holdout` | I | An absentee owner waits for a higher rent while four shops stand empty. | `rent` |
| `relief` | II | In this scenario, tax relief lowers the cost of holding shops empty. | `vacancy`, `relief` |
| `temporary` | I | A pop-up and window art bring light and shoppers to a vacant unit. | — |
| `fee` | I | With a vacancy fee, owners accept two leases. Four vacancies become two. | `vacancy` |

### 26. `mppc` — Minimum profitable production cost

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `cost` | III | Two Dutch towns face the same minimum profitable production cost per home. | `cost` |
| `compare` | II | In A, price is near cost. In B, it is far higher on the same scale. | `cost`, `low`, `high` |
| `constraint` | III | A permits more homes. A restrictive plan keeps B scarce and expensive. | `cost`, `low`, `high` |

### 27. `builders-oversupply` — Consolidation and excess building

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `local` | III | Independent builders each control a few plots. | — |
| `merge` | II | A single group acquires the smaller builders and their sites. | — |
| `pipeline` | III | The merged group keeps crews working through the boom. | `homes` |
| `unsold` | II | Too many homes arrive together. Unsold inventory forces a price cut. | `unsold`, `price` |

### 28. `vertical-integration` — One developer across the value chain

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `land` | II | One firm banks land before the plan is approved. | — |
| `develop` | III | Its development team draws up a scheme and seeks permission. | — |
| `construct` | III | An in-house contractor builds on the same land. | — |
| `retain` | II | The firm retains the homes and collects rent over time. | `rent` |
| `specialists` | III | Specialists can instead buy just one link and contract out the rest. | — |

### 29. `land-residual` — Residual land value

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `sale` | II | Start with the expected sale price of a finished home. | `price` |
| `subtract` | III | Subtract all non-land costs, including required profit, to find the land budget. | `price`, `cost`, `residual` |
| `overbid` | II | A bid of €160k exceeds the €120k residual by €40k. | `price`, `cost`, `residual`, `bid` |
| `wait` | III | The developer fences the site and waits for the gap to close. | `residual`, `bid` |

### 30. `retail-drivers` — What reshapes the shopping street?

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `ageing` | I | An ageing neighbourhood supports nearby daily services. | — |
| `households` | I | Smaller households make more frequent convenience purchases. | `visits` |
| `online` | I | Online orders move spending towards delivery and collection points. | `footfall` |
| `experience` | I | Food, culture and events draw visitors back to the central street. | — |
| `anchor` | I | A supermarket anchors the neighbourhood centre and feeds nearby shops. | `visits` |

## Teaching assumptions and limits

- All amounts, mapped risks, investment returns and policy outcomes are hypothetical. The two MPPC towns are separate camera views of the same procedural city. Prices and costs use one €500,000 scale. The Amsterdam tenure mix and vacancy-fee response illustrate scenarios and do not establish local law or measured effects.
- In `leverage`, equity of 30 and fixed debt of 70 buy an asset worth 100. A change of ±10 gives a gross equity return of ±10/30, or ±33⅓%. To illustrate the requested net returns, both alternative cases use a financing cost of 2.7 and a hypothetical symmetric 16% tax or loss credit on the price change. The upside is (10 × 0.84 − 2.7) / 30 = 19%. The downside is (−10 × 0.84 − 2.7) / 30 = −37%. Both cases start from 100. They are separate scenarios.
- Number overrides change text and explicitly bound meter values. This engine does not solve a financial or spatial equilibrium model. When changing a lesson's assumptions, update related numbers, labels and meter ratios together.
- One active mount is supported per window. Scripts need a modern browser with WebGL and permission to import [Three.js r160](https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js). There are no external images, models, fonts, audio, add-ons or build steps. The engine is transparent outside city geometry. It temporarily makes a static container relative and restores positioning on destruction.
- Rendering pauses for hidden tabs and offscreen canvases, so completion events wait until visibility returns. The target is 60 fps. Pixel ratio is capped at 1.5. Sustained frame times above 25 ms lower resolution and agent counts and simplify particles. The lowest tier disables the moon shadow map and smoke, retaining ground contact decals. The paired comparison costs an extra scene pass. Actual speed depends on the device.
- Traffic and pedestrians are illustrative. Flood surfaces and plan outlines use rectangular extents. Very long text, tiny containers or large sets of overlapping labels can suppress some tags. Use a single lot or a small focal selection for important annotations. Keep your HTML caption or accessible live region for screen readers.

