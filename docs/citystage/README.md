# CityStage 4 · Guided real estate economics

Load **both files** from this release. The engine is a classic browser script. The real estate pack registers **31 scenes, 126 steps and 375 beats**. Every teaching step has three beats. The `idle` scene remains ambient. The release preserves all 30 earlier scene IDs and all 119 existing step IDs at their original indices. The Amsterdam lesson appends two steps and the logistics lesson follows the original catalogue.

Existing scene packs without beats can use this engine unchanged. The new pack requires the new engine. Some labels, illustrations, quadrants and teaching examples have changed to match the supplied facts. Use IDs for navigation. The old illustrative prices and tax assumptions are gone.

## Start a walkthrough

Serve the files over HTTP or HTTPS. Give the container nonzero dimensions. Three.js r160 loads lazily on mount. No build step or other assets are required.

```html
<div id="city" style="position:relative;height:85vh;background:#101b28"></div>
<button id="step">Next step</button>
<script src="citystage.js" charset="utf-8"></script>
<script src="scenes-re.js" charset="utf-8"></script>
<script>
  (async () => {
    const C = window.CityStage;
    const ready = await C.mount(document.querySelector('#city'), {
      mode: 'fullscreen', narration: true, autoAdvance: false
    });
    if (!ready) return;
    C.play('regulated-marketization', { step: 'turnover' });
    document.querySelector('#step').onclick = () => C.next();
  })();
</script>
```

The host controls browser fullscreen. CityStage's `fullscreen` mode uses the container at full opacity. Choose `mode:'background'` for a lesson behind text. No engine controls intercept pointer events in that mode.

## Beat playback

| Method | Behaviour |
| --- | --- |
| `beat(i)` | Seek to a zero-based beat in the current step. Returns `true` for a valid seek and `false` otherwise. A paused seek shows the requested beat immediately and stays paused. |
| `pause()` | Holds the walkthrough clock, including the current step transition. Ambient city life and manual exploration remain available. |
| `resume()` | Continues playback. At the end of a held step, replays its beats from the start. |
| `setSpeed(x)` | Set the mounted lesson clock to `0.5`, `1` or `1.5`. Default 1. Invalid speeds throw a RangeError. The chapter introduction remains three seconds. |
| `onBeat(fn)` | Returns an unsubscribe function. On entering a beat, including a seek or replay, calls `fn({sceneId, stepId, beatIndex, beatCount, text})` with the resolved narration. The first event follows the chapter card when one is shown. |
| `callouts` | Named factories returning JSON-compatible tuples. Use them inside `beats[].callouts`. |

Use **‹** and **›** for beats, **Play / Pause** to hold or continue and the speed button to cycle rates. Select the chapter card to start immediately. `next()` and `prev()` still move by whole steps. A new play starts at beat zero. The paused state carries over between guided steps until resumed. A step without beats runs normally.

By default, the final beat stays visible. With `autoAdvance:true`, playback continues to the next step of the same scene. At the last step it stops. An ordinary step without beats has no automatic progression. `onStep` retains its existing role as the completion event for the initial step animation. It fires once, independently of later beat changes. Use `onBeat` for the text. Do not advance the lesson from both callbacks.

### Host-drawn narration

Register before calling `play`. This example uses an existing HTML live region and keeps the original title bar and the new narration panel hidden. Use your own keyboard-accessible buttons for the playback methods.

```js
const C = window.CityStage;
C.setMode('fullscreen', { caption: false, narration: false });
const region = document.querySelector('#lesson-step');
const off = C.onBeat(({ beatIndex, beatCount, text }) => {
  region.textContent = [beatIndex + 1, '/', beatCount, '·', text].join(' ');
});
C.play('logistics-city-hub', { step: 'reach' });
// Call off() when the host panel is removed.
```

### Author a complete step

This example uses only base-engine selectors. Call `define` before playing the scene. The supplied leverage calculation comes from Lecture 4.

```js
(function (C) {
  const { lights, highlight, flows } = C.actions;
  const { popup, counter, arrow, stamp, pie } = C.callouts;
  C.define({
    id: 'example-equity',
    title: 'What remains for equity?',
    summary: 'Follow the loan through a rise in property value.',
    source: 'Lecture 4',
    steps: [{
      id: 'equity-return',
      label: 'Positive leverage',
      quadrant: 2,
      camera: { focus: 'offices', zoom: 1, angle: 19 },
      actions: [lights('bank', 1)],
      numbers: {},
      beats: [
        {
          text: 'Equity of 30 and debt of 70 finance the property.',
          duration: 5,
          camera: { focus: 'bank', zoom: 0.9 },
          actions: [flows('bank', 'front#0', 'money', 0.8)],
          callouts: [pie('bank', [
            { label: 'Equity', value: 30, colour: 'good' },
            { label: 'Debt', value: 70, colour: 'course' }
          ])]
        },
        {
          text: 'With interest at 6%, the borrower owes 74.2.',
          duration: 5,
          camera: { angle: 14 },
          actions: [highlight('bank', 'course')],
          callouts: [
            arrow('front#0', 'bank', { label: 'Debt service', kind: 'flow' }),
            counter('bank', { from: 70, to: 74.2, decimals: 1, suffix: ' owed' })
          ]
        },
        {
          text: 'At a property value of 110, equity is 35.8. The gain on 30 is about 19%.',
          duration: 6,
          camera: { focus: 'front#0', angle: 20 },
          actions: [highlight('front#0', 'good')],
          callouts: [
            popup('front#0', { title: 'Equity', body: '110 − 74.2 = 35.8', icon: 'book' }),
            stamp('bank', '≈ +19%')
          ]
        }
      ]
    }]
  });
})(window.CityStage);
```

`beats` is optional. Each beat needs nonempty `text`. The optional `duration` is in seconds of lesson time and defaults to 5. The camera merges with the step camera. Set `track:true` to reframe towards active annotations, as in the pack. Beat actions run after step actions, in order, from the same baseline each time. Include a beat action again if it must remain on the next beat. This makes seeking reversible. Narration, popup text, arrow labels, stamps and numeric counter endpoints can use `{key}` placeholders from the step's numbers and play overrides. Pass numeric endpoints without currency symbols and use prefixes or suffixes for units.

### Callout reference

Write a factory call or its tuple equivalent, for example `['stamp','bank','SOLD']`. Objects with `type` and an `args` array are also accepted. All selectors follow the rules below. A group anchor uses a representative lot near its centre. Positions also accept `[x,z]`, `[x,y,z]` or `{x,y,z}`. Colours are palette keys or CSS colours.

| Factory | What it draws |
| --- | --- |
| `popup(selector,{title,body,icon})` | A scaling, fading card with wrapped body text and a leader line. Optional icons are `book`, `slides`, `quiz` and `pin`. |
| `arrow(from,to,{label,kind})` | A dashed, curved world-space arrow with a midpoint label. Choose `flow`, `cause` or `move`. |
| `counter(selector,{from,to,prefix,suffix,decimals})` | An animated number with optional units and 0–8 decimal places. |
| `pie(position,items)` | A ring chart sized by nonnegative values. Each item takes `{label,value,colour}`. Use `display` for an exact formatted label. |
| `bars(position,items)` | Horizontal bars with the same item format. Negative values extend left. Charts at the same anchor interpolate categories matched by label. |
| `pulse(selector,colour)` | Pulsing outlines across the selected lots. |
| `spotlight(selector)` | Dims the city around selected buildings and keeps the HUD readable. |
| `legend([{colour,label}])` | A compact label key. Multiple keys within a beat are combined. |
| `stamp(selector,text)` | A short, angled status stamp such as `SOLD`. |
| `tint(selector,colour,{legendLabel})` | A translucent building overlay with an optional numbered label and matching legend entry. |

The canvas draws explanatory text separately from the city opacity. Place important conclusions in narration as well. Numeric animation frames, the number of buildings, light intensity, agents and camera distances illustrate change. Only the stated figures and chart labels represent course data.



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
| `narration` | follows `caption` | In fullscreen, show the guided panel, step label and controls. Set to `false` for host text. A guided step replaces the classic caption. Background mode always delegates narration to the host. |
| `chapter` | `true` | Show a skippable three-second chapter card on entering a different guided scene with the panel enabled. |
| `autoAdvance` | `false` | Continue to the next step after the last beat while playing. |
| `minimap` | `false` | Show a clickable overview in the upper left during roaming. |
| `districtLabels` | `false` | Project district names onto the overview in a single camera view. |
| `roamControls` | `true` | Show Walk / Orbit and Reset buttons while roaming. |
| `caption` | `true` | Controls the original caption for steps without beats and the default for narration. |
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

### Step rules

- Give each scene a unique ID and title. Give each step an ID unique within its scene, a label, a quadrant from 1 to 4 or `null`, a camera, an action list and a numbers object. Use plain JSON-compatible data.
- Every step describes a **complete destination** relative to the seeded city. Include an action again if its effect should persist. Actions execute in order. Later property changes take precedence, so put `lights` after `build` to override a new building's occupancy. Tags and independent effects can coexist.
- Camera focus accepts a district, landmark or lot ID. Zoom 1 uses the default fit, and higher values move closer. Angle sets the horizontal bearing in degrees. The camera looks down about 35° and widens to fit active anchors. An optional `camera.compare` array of two `{focus,title,zoom,angle}` objects opens paired views, as used in `mppc`.
- An ordinary step transition uses `duration` in seconds, clamped to 1.5–3. Within a guided step, movement is kept shorter than the beat. Reduced motion uses a short fade, a static camera between changes, fixed flow routes and no falling snow, smoke or moving tokens.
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
- Landmarks replace the default building on an existing lot and expose another selector for it. Specify `{lot,type}` or `{i,j,type}`. The real estate pack adds a municipal hall and project-specific building types, including `logistics`.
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

**I** covers space and rent, **II** asset prices, **III** construction and **IV** changes in stock. Steps appear in playback order. Each row gives the exact label and the focus of the walkthrough. Source labels and figures come from the supplied course brief. The city is schematic. The buildings do not identify actual locations in the cited studies.

### 1. `q4-demand-up` — Demand for space rises

Follow a rent increase through prices, building and the eventual expansion of supply.  
Geltner et al. 2007

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `arrivals` | I | Demand for space | More users want space here. Watch the space market in quadrant I. The existing stock has to meet that extra demand first. With more demand for the same space, rents rise. |
| `values` | II | Capitalising rent | In the asset market, buyers value the rent the property can earn. Divide rent by the cap rate to get price. At the same cap rate, higher rent raises the price. |
| `starts` | III | Construction responds | Higher property prices reach the construction market in III. Building becomes more attractive as prices rise. More projects start, but the new space is still being built. |
| `delivery` | IV | Stock adjustment | Follow the new construction into the stock adjustment quadrant. Completion turns construction into additional space. The available stock has grown in response to demand. |
| `settle` | I | Replacement-cost rent | The extra stock changes the space market in I. The larger supply takes pressure off rents. In the long run rent moves back towards replacement-cost rent. |

### 2. `q4-demand-down` — Telework and office demand

Telework reduced office demand while transactions stayed unchanged.  
Bergeaud et al. 2023

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `telework` | I | Office demand shifts | Telework reduces the demand for office space in I. More offices stand vacant as users need less space. Retail was unaffected. The demand shift was specific to offices. |
| `markdown` | II | Office valuations | Office valuations fell as demand for space weakened. The price fall fits an expected shock lasting about 16 years. Transaction volume stayed unchanged, consistent with a demand shift. |
| `retreat` | III | Fewer starts | Lower office values weaken the incentive to build in III. Office construction fell by about 20%. The contraction concerns construction, while transaction volume held steady. |
| `sticky-stock` | IV | Vacant office stock | Stock adjustment concerns the space already standing here. Lower construction means fewer additions to that stock. The office demand shock shows up in higher vacancy. |

### 3. `capital-qe` — Bond purchases and property values

Bond buying can raise asset prices even when demand for space stays the same.  
Lecture 4 · Lizieri

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `bids` | II | Search for yield | The ECB buys bonds. Bond yields fall as more capital and credit become available. Investors search for yield. Lizieri links excess global capital to lower rates and higher asset prices. In II the cap rate falls, so dividing the same rent by that rate gives a higher price. |
| `pipeline` | III | Investment and building | Higher prices make construction more attractive. The asset market now stimulates new building in III. Construction increases even though space demand is stable. |
| `expansion` | IV | More stock | Construction feeds the stock adjustment process in IV. Completed buildings add to the existing stock. Space supply has grown without a matching increase in demand. |
| `oversupply` | I | Excess space | More space competes for unchanged demand in I. A larger share of space stands vacant. Oversupply pushes rents down, reversing the initial upward pressure on values. |

### 4. `costs-up` — Construction costs rise

Higher costs reduce building at every price and eventually raise rents and prices.  
Lecture 6 · Exam example

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `pause` | III | Cost shock | Dutch construction costs roughly doubled between 2000 and 2023. At a given property price, higher costs leave less scope to build. In III, less construction takes place at every price. |
| `withdrawals` | IV | Stock shrinks | Less construction reaches the stock adjustment quadrant. New building no longer replaces all the withdrawn space. Withdrawals exceed additions, so total stock shrinks. |
| `scarcity` | I | Scarcity rent | The space market now has less stock to offer. Scarcer space puts upward pressure on rent. Rent rises in I after the cost shock in III. |
| `repricing` | II | Value of existing space | Higher rents enter the asset market in II. Value depends on rent divided by the cap rate. At an unchanged cap rate, the rent increase raises property prices. |

### 5. `energy-label` — Office energy labels

Energy standards affect which offices can be used, while labels and location relate to rent.  
Lecture 5 · Kok & Jennen 2012

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `closure` | IV | Minimum label C | Since 2023, offices of at least 100 m² need label C or better. A label D or worse falls below that minimum. The rule limits usable office stock in IV. |
| `compliant` | I | Rent and efficiency | Compare office rents across energy labels in the space market. Kok and Jennen found rents about 6–6.5% lower for offices rated D or worse. Each extra kilometre from a train station was associated with about 13% lower rent. |
| `spread` | II | Rent and asset value | A rent difference matters when buyers capitalise income in II. Compare the offices at the same cap rate. Lower rent then implies a lower value. The measured discount was on rent. |
| `retrofit` | III | Energy standards over time | EPBD IV dates from 2024. Follow the minimum standards over time. The minimums for 2030 and 2033 matter for construction planning. The longer-term target is emission-free buildings by 2050. |

### 6. `zoning-inelastic` — Housing supply and regulation

When supply responds weakly, regulation can leave less housing and more volatile prices.  
CPB 2017 · Glaeser & Gyourko 2018

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `pressure` | I | Supply elasticity | Supply elasticity describes how strongly supply responds to prices. The Netherlands had a supply elasticity of 0.10 over 1995–2007. That weak response limits how much extra space can meet demand. |
| `permits` | III | Institutional constraints | CPB attributes the Dutch supply response to institutions. Compare supply elasticities in the Netherlands, the UK and Germany for 1995–2007. The Dutch construction response was the weakest of the three. |
| `limited` | IV | A smaller stock | Regulation can restrict additions to housing stock. The outlines show space that has yet to become stock. Glaeser and Gyourko link regulation to a smaller housing stock. |
| `gap` | II | Higher and more volatile prices | A smaller stock leaves less scope to absorb demand changes. Regulated markets have higher housing prices. Prices are also more volatile when supply responds weakly. |

### 7. `stalled-sites` — Why zoned land can stay empty

Planning capacity alone cannot turn a site into completed homes.  
Lecture 6

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `zoned` | III | Plan capacity | This site has space for housing in the plan. Construction needs that capacity before it can proceed. Capacity alone cannot guarantee that homes will be built. |
| `barriers` | III | Procedures and site problems | Policies and procedures can hold up construction. Protected species are one example of a procedural barrier. A problem with the site itself can also prevent a start. |
| `overpaid` | II | Financial feasibility | A project also needs to be financially feasible. Compare the land price with the residual land value. Overbidding leaves the land price above that value and can stall development. |
| `release` | III | Land banking | A landowner may be unwilling to build, or willing but unable. In Rijnenburg, Utrecht, BPD owns 18%, Amvest 8% and Bouwinvest 7%. Land banking lets owners release sites gradually, slowing construction. |

### 8. `hysteresis` — The lasting effects of a crisis

Construction capacity can fall quickly and take much longer to recover.  
Lecture 6

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `crash` | II | The post-2008 shock | After 2008, permits fell by more than half. A sharp contraction can damage construction capacity. This loss of capacity helps explain hysteresis, a lasting effect of the shock. |
| `recovery` | II | A slow recovery | Permit numbers recovered only slowly after the fall. A recovery in the market still faces the loss of construction capacity. Hysteresis means the earlier downturn still shapes what can be built. |
| `lag` | III | Construction capacity | Construction needs workers to restore capacity. Job vacancies and higher wages signal the strain on capacity. Supply therefore recovers more slowly than it fell. |
| `shortage` | I | Asymmetric elasticity | A sharp fall in supply can leave less space available. A recovery in demand meets supply that is still slow to respond. This difference between contraction and recovery is asymmetric elasticity. |

### 9. `transformation` — From offices to homes

Compare what housing can sell for with the value and costs of each conversion route.  
Lecture 6

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `empty` | I | A change of use | Consider this office as a candidate for housing. The building and its location shape the transformation decision. Compare the two uses in their respective markets. |
| `convert` | II | Conversion threshold | Start with the value of the office in the asset market. Add the cost of transforming the building into homes. Conversion is feasible when the house price meets or exceeds this sum. |
| `rebuild` | III | Demolition and construction | A second route removes the office before building housing. Add demolition and construction costs to the office value. The house price must cover that full sum for rebuilding to be feasible. |
| `move-in` | IV | Change in the stock | A completed transformation changes the mix of space in IV. The same location now supplies housing in place of office space. Which route works depends on the building, the location and the market. |

### 10. `retail-agglomeration` — The geography of shop closures

Closures concentrate in less central, less connected locations with fewer shops nearby.  
Kickert et al. 2020

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `footfall` | I | Retail agglomeration | Agglomeration describes the clustering of shops in a place. Compare that central cluster with more isolated shops. Closures concentrate where shops are less clustered. |
| `online` | I | Centrality and connections | Location matters in the retail space market. Closures concentrate in less central locations. Less connected locations also face more closures. |
| `adapt` | IV | The changing retail stock | In The Hague, the number of establishments fell by 50%. The fall was 68% in Birmingham and 87% in Detroit. Across the retail stock, centrality, clustering and connections help explain where closures concentrate. |

### 11. `rental-sell-off` — Rental homes for sale

Individual sales move homes between tenures and change the supply available to renters.  
Capital Value 2026 · Lecture 2

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `for-sale` | II | Investor sales | The Dutch housing stock totals 8.27 million homes. Owner-occupiers account for 57%, housing associations 28.2% and investors 14%. Investors sold 26,180 homes one by one on the asset market. |
| `tenure` | IV | Rental supply | A sale to an owner-occupier removes a home from rental supply. Among developers, 44% switched from rental to owner-occupied homes. Meanwhile, €27 billion of investor capital was waiting. |
| `remaining` | I | Non-regulated rents | In 2025 supply fell by 22% in the non-regulated rental market. Fewer homes were available to renters in this segment. Non-regulated rents rose by 7.7% in 2025. |

### 12. `flood-shock` — Flood risk and new information

A flood can reveal risk even outside the official floodplain.  
Holtermans et al. 2024

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `inundation` | IV | Exposure of existing stock | Locate the official floodplain within the existing stock. Floodwater can also reach properties outside the mapped zone. Unexpected exposure gives the market new information about risk. |
| `new-news` | II | Price effects after flooding | Prices fell 4.9% after Hurricane Harvey. After Hurricane Sandy the fall was 8.1%. The largest falls were outside the official floodplain, where the risk was new news. |
| `risk` | II | Two transmission channels | In New York the risk premium raised cap rates. A higher cap rate reduces asset value at the same rent. In Texas the space demand channel showed up in lower occupancy. |

### 13. `market-clearing` — Long-run equilibrium

The four markets fit together when construction just replaces withdrawals.  
Geltner et al. 2014

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `rent` | I | Space market feedback | Start the four-quadrant model with rent in the space market. When supply exceeds demand, rents fall. This rent adjustment starts a negative feedback loop. |
| `capitalise` | II | The asset market link | The asset market translates rent into price. Divide the rent by the cap rate to close this side of the rectangle. At a fixed cap rate, lower rent gives a lower price. |
| `replace` | III | Replacement construction | Lower prices lead to less construction in III. Less building helps correct oversupply. That is negative feedback. Positive feedback instead reinforces the change and can create a spiral. |
| `balance` | IV | The rectangle closes | In equilibrium, construction just replaces withdrawals. The two flows cancel, keeping the stock constant. The unchanged stock links back to rent and closes the four-quadrant rectangle. |

### 14. `idle` — December evening

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `evening` | — | Evening on the canal | Ambient city life without narration. |

### 15. `special-good` — Why real estate is a special good

Immobility and longevity shape how property is traded and supplied.  
Lecture 1

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `fixed` | IV | Immobility and heterogeneity | A building is fixed to a particular location. A building elsewhere has a different location, even if it looks similar. That makes the property stock heterogeneous. |
| `asset` | II | Longevity and ownership | Real estate lasts a long time. A long-lived building can change owners while remaining in place. Trading ownership of that durable property creates an asset market. |
| `thin` | II | A thin market | Few transactions make the property market thin and less transparent. When sale prices are scarce, participants rely on valuations and intermediaries. Limited transparency also leaves room for opportunism. |
| `slow` | I | Inelastic supply | Space is tied to its location, so buildings cannot move to meet demand elsewhere. Long-lived buildings also remain part of the existing stock. These features make the supply of space inelastic. |

### 16. `segmentation` — Local rents and capital markets

The space market is segmented by place and use, while assets trade within the capital market.  
Geltner et al. 2007

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `submarkets` | I | Functional segmentation | Housing and offices meet different needs in the space market. Retail and logistics are distinct functional segments too. A space market therefore depends on the use of the property. |
| `local` | I | Geographic segmentation | A space market is also local. Compare housing at different locations to isolate geographic segmentation. Location and function together define the relevant space market. |
| `global` | II | Capital market integration | Switch from using the space to investing in the asset. The property asset market is integrated with the capital market. Capital can connect properties across local space markets. |

### 17. `kinked-supply` — The kink in housing supply

Growth and decline have very different effects on rents because the existing stock persists.  
Geltner et al. 2007, p. 8

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `upswing` | I | The replacement-cost threshold | When demand grows against a fixed stock, rent rises. The flat part of the supply curve is at replacement-cost rent. For a cost of $200/SF and a rate of 8%, replacement-cost rent is $16/SF. |
| `delivery` | IV | Construction absorbs growth | At replacement-cost rent, new buildings can add space. New construction increases the stock available to meet demand. Growth therefore brings little long-run increase in real rent. |
| `downswing` | I | Demand declines | Now demand falls while the buildings remain. At the existing stock the supply curve is vertical. Rent absorbs the shock and can fall quickly and severely. |
| `kink` | IV | Asymmetric supply | The kink joins vertical supply at the existing stock to flat supply at replacement-cost rent. Growth can bring new construction and a larger stock. Decline leaves that stock in place, so rents fall much more sharply. |

### 18. `boom-bust` — How a boom sets up a bust

Myopic forecasts can turn capital inflows into more building than the space market can absorb.  
Geltner et al. 2014

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `expectations` | II | Capital inflow | Capital enters the property asset market. An inflow can push property prices higher. Myopic forecasts project the current boom forward. |
| `reinforce` | II | Positive feedback | Rising prices make the optimistic forecast look plausible. Optimism encourages more investment in the boom. The response reinforces the initial change. This is positive feedback. |
| `rush` | III | Building boom | The capital inflow now affects construction in III. Builders act on forecasts that extend the boom. If many projects go ahead, construction can exceed what users need. |
| `late` | IV | Supply arrives | Completed projects enter the stock together. The expanded stock can exceed demand for space. Oversupply puts downward pressure on rent. |
| `correction` | II | Negative feedback | Falling rents reduce asset prices at the same cap rate. Lower prices weaken the incentive to build. This is negative feedback. Myopic investment during the boom helped create the bust. |

### 19. `interest-up` — A higher cap rate

A rise in the cap rate can stop building even before rents change.  
Lecture 4

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `baseline` | II | Hold rent constant | Start with a fixed rent in the asset market. The cap rate is the denominator in the price calculation. Raise the cap rate while leaving the rent unchanged. |
| `reprice` | II | Price falls | The property still earns the same rent. Dividing by a larger cap rate produces a smaller value. The price drop starts in the asset market in II. |
| `halt` | III | The construction threshold | Compare the lower property price with the cost of construction. Below cost the price cannot cover new building. Construction stops in III. |
| `tight` | I | Later rent pressure | With building at a standstill the stock stagnates. The space market has no extra supply from construction. Rents rise later, after the initial asset market shock. |

### 20. `valuation` — Three approaches to value

A valuer can examine income, transactions or replacement costs to assess market value.  
Lecture 5

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `visit` | I | The market value test | Start at the property and identify the rent it earns in the space market. Market value assumes a willing buyer and seller dealing at arm’s length. The property must be properly marketed and neither party compelled to transact. |
| `income` | II | Income approach | Direct capitalisation divides net operating income, or NOI, by the cap rate. An NOI of 500,000 divided by 5% gives a value of 10,000,000. The discounted cash flow approach also accounts for the exit value. |
| `sales` | II | Comparative approach | The comparative approach uses transactions as evidence of value. Look for transactions involving comparable properties. Compare those transactions with the office being valued. |
| `cost` | II | Cost approach | The cost approach starts with the cost of rebuilding the property. Deduct technical, economic and functional depreciation. Add land value to complete the cost approach, used for special or incourant property. |
| `report` | II | Price, cost, value and worth | Keep the observed transaction price separate from the cost of rebuilding. Market value asks what willing parties would agree after proper marketing. Distinguish that market value from what the property is worth to a particular buyer. |

### 21. `four-asset-markets` — Four routes into real estate

Investors can hold real estate through private or public equity and debt.  
Lecture 4 · Hudson-Wilson et al. 2005 · Van Gool 2016

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `equity` | II | Equity investments | Private equity means investing in real property itself. Public equity gives exposure through REIT shares. Both routes are equity investments in the asset market. |
| `debt` | II | Debt investments | Bank loans are the private debt route into real estate. Public debt includes CMBS, RMBS and bonds. Combining the equity and debt routes gives four real estate asset markets. |
| `mix` | II | Reasons to hold property | Hudson-Wilson and colleagues identify lower portfolio risk and competitive returns as reasons to hold real estate. Inflation hedging and reflecting the investment universe are two more motives. Strong cash flow completes the five reasons. |
| `shock` | II | Portfolio risk and return | Diversification depends on how returns move together. Real estate’s correlation was −0.050 with stocks and 0.375 with bonds. For 1995–2015, Van Gool reports Sharpe ratios of 0.9 for real estate, 0.7 for bonds and 0.3 for stocks. |

### 22. `leverage` — Leverage magnifies gains and losses

Subtract the same debt obligation from two alternative property values to see what equity receives.  
Lecture 4

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `purchase` | II | Financing the purchase | Start with 30 of equity in the investment. Borrow another 70 to complete the purchase. Debt and equity together finance a property worth 100. |
| `gross` | II | Two possible values | Compare two outcomes with the same initial purchase of 100. In the rising market the building is worth 110. In the alternative falling market it is worth 90. |
| `terms` | II | Debt service | The lender charges 6% interest on the 70 borrowed. Principal plus interest leaves 74.2 owed in either market. Leverage is positive when the return exceeds the interest rate. |
| `upside` | II | Positive leverage | Start with the higher property value of 110. Paying the lender 74.2 leaves equity of 35.8. Relative to the original 30, the equity gain is about 19%. |
| `downside` | II | Negative leverage | Restart from the same purchase and let the value fall to 90. The same 74.2 is owed, leaving just 15.8 of equity. Measured against the original 30, that is an equity loss of about 47%. |

### 23. `regulated-marketization` — Amsterdam housing tenures

Follow how changes in tenancy, ownership and leasehold policy reshape Amsterdam’s housing market.  
Hochstenbach & Ronald 2020

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `turnover` | I | Liberalisation at turnover | Amsterdam has social housing association rentals, private rentals and owner-occupied homes. Private renting includes regulated and liberalised homes. A change of tenant can allow liberalisation. Liberalised renting grew from 4.8% to 15.4% between 2007 and 2019. |
| `buy-to-let` | II | Ownership changes | Housing associations can sell homes from their social stock. Buy-to-let moves a purchased property into private renting. Private renting grew from about 22% to more than 28%. |
| `leasehold` | III | Leasehold on new housing | Amsterdam uses leasehold to shape the mix of new housing. The new-build split assigns 40% to social rent and 40% to the middle segment. The remaining 20% is high end. The middle segment is about €700–1,000. |
| `mix` | IV | The tenure mix | Compare the social, middle and high-end parts of the new stock. Read the leasehold shares from the chart. The buildings mark categories. Existing homes can still change tenure at turnover or sale. |
| `rules` | I | State promotion and rental rules | The state promoted the growth of liberalised renting. The points system includes WOZ value when assessing housing. The landlord levy also formed part of the rules affecting the rental sector. |
| `tensions` | IV | Three policy tensions | The first tension is between national politics and local housing policy. The second concerns new construction versus changes in existing homes. The third is timing. Tenant turnover and new construction change the stock at different moments. |

### 24. `housing-obstacles` — Obstacles to Dutch housing

Government stimulates housing construction while restrictions, site conditions and fragile trust can hold it back.  
Lecture 2

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `grid` | III | Grid congestion | Government aims to stimulate about one million homes over 2022–2030. Two thirds of that housing target should be affordable. Grid congestion can still block a housing site from proceeding. |
| `nitrogen` | III | Nitrogen constraints | The construction target meets another constraint at this site. Nitrogen can restrict the planned development. This is one way restrictions can coexist with government support for housing. |
| `noise` | III | Noise constraints | Noise can also restrict the use of land for homes. Compare the planned homes with the illustrated noise contour. The affected site faces a constraint on construction in III. |
| `spray` | III | Spray zones and climate | A spray zone can limit where homes can be built. Climate is a further consideration for housing development. Both can restrict construction even when the site is planned for housing. |
| `trust` | — | Trust and housing policy | Trust between the parties involved in building housing can be fragile. A loss of trust can hold up the project. Policy also works in both directions. The Affordable Rents Act and indexation caps restrict the market alongside government support. |

### 25. `retail-vacancy-owners` — Owners and empty shopfronts

An owner’s incentive to wait can keep a shop empty even when policies aim to reduce vacancy.  
Talen & Park 2022

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `holdout` | I | Holding out for rent | Demographic change and too much retail space can contribute to vacancy. Property owner behaviour stands out as the main mechanism. An absentee owner can keep a shop vacant while holding out for high rent. |
| `relief` | II | Vacancy tax relief | Consider the owner’s incentive to leave this storefront empty. Vacancy tax relief rewards keeping the shop vacant. The relief makes holding out for high rent more attractive. |
| `temporary` | I | Why vacancy can persist | A vacant shop still forms part of the available retail space. Waiting for higher rent can keep that space unused. A vacancy fee changes the incentive by attaching a cost to waiting. |
| `fee` | I | The Arlington vacancy fee | Arlington charged a $400 vacancy fee. Charging for vacancy changes the payoff to the owner of an empty shop. Vacancies in Arlington halved in a year. |

### 26. `mppc` — Minimum profitable production cost

Compare the cost of producing housing profitably with prices in regulated coastal markets.  
Glaeser & Gyourko 2018

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `cost` | III | Building the benchmark | Minimum profitable production cost, or MPPC, starts with construction cost. Add land at no more than 20% and the builder’s margin. Together these amount to about 1.5 times construction cost. |
| `compare` | II | Prices relative to MPPC | In 2013, 73.6% of US housing was near or below MPPC. Compare that benchmark with prices in regulated coastal markets. Coastal prices in those regulated markets were far above MPPC. |
| `constraint` | III | Regulation and production | MPPC indicates the cost at which producing a home is profitable. Regulation can constrain construction even when prices exceed that benchmark. The comparison shows why the gap between price and production cost matters. |

### 27. `builders-oversupply` — Consolidation and excess building

Finance, mergers and debt helped large US homebuilders expand into oversupply.  
Wissoker 2016

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `local` | III | US homebuilders | Start with the firms supplying new homes in the US. Separate homebuilders can combine through mergers. The combined firms account for a larger share of homebuilding. |
| `merge` | II | Mergers and debt | Finance pushed the expansion of large builders through a focus on shareholder value. Builders used debt as well as mergers to expand. By 2006 the ten largest US homebuilders had reached a 42% share. |
| `pipeline` | III | Finance and construction | Expansion by large builders feeds the construction pipeline. The pressure to deliver shareholder value encouraged continued expansion. New building can continue beyond what the market can absorb. |
| `unsold` | II | Excess housing supply | Completed homes add to the housing stock. Building more than demand can absorb creates excess supply. Wissoker links this US oversupply in the 2000s to the financial pressure on builders. |

### 28. `vertical-integration` — One developer across the chain

Developers decide which activities to perform themselves and which to buy from others.  
Meijer & Buitelaar 2023

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `land` | II | Land banking | Land is the first link in the developer’s make-or-buy decision. A developer can secure land through land banking. Control of land can serve a strategic goal of continuity. |
| `develop` | III | Development | Development is a separate activity in the chain. The developer can organise this work internally or buy it from another party. Keeping activities together is vertical integration. |
| `construct` | III | Construction | Construction brings another make-or-buy decision. Price advantages play only a minor role in integration. Transaction costs argue against integrating construction. |
| `retain` | II | Long-term investment | Investment is another link in the development chain. The developer can retain the finished property as an investment. An external investor offers an alternative to integrating that activity. |
| `specialists` | III | The make-or-buy decision | Compare land, development, construction and investment as separate links. Land banking and continuity are strategic motives for integration. A developer can integrate some links and buy construction from a specialist. |

### 29. `land-residual` — Residual land value

The sale price and construction cost determine the residual amount available for land.  
Lecture 6 · Ricardo

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `sale` | II | Start with the house price | Start with the price P of the completed home. This price sets the amount available to cover construction and land. In Ricardo’s reasoning, high house prices make land expensive. |
| `subtract` | III | The residual calculation | Identify construction cost, written as CC. Subtract construction cost from the house price. The residual is the land value LV that the project can support. |
| `overbid` | II | Price above residual value | Competition can push the land price LP above residual land value LV. Timing can create the same gap. Consider land bought in 2008 before prices fell to 2013. With lower house prices, less remains for land after construction costs. |
| `wait` | III | Write down or wait | When LP exceeds LV the developer can write down the land. The alternative is to wait and speculate on a recovery. Waiting delays construction and reduces supply elasticity. |

### 30. `retail-drivers` — What reshapes the shopping street?

Demographics, consumer behaviour and technology change where retailers want to be.  
Lecture 3

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `ageing` | I | Demographic change | Ageing changes the population served by shops. Demographics are one driver of demand for retail space. Retailers respond to changing demand by choosing fewer, better locations. |
| `households` | I | Households and shopping | Household patterns are another part of demographic change. Consumer behaviour also matters for retail locations. Distinguish recreational trips, targeted purchases and grocery shopping. |
| `online` | I | Technology and turnover | Technology shifts part of retail turnover online. Online sales accounted for about 21% of turnover in 2024. The projection for 2030 is about 30% of turnover. |
| `experience` | I | Shopping purposes | Recreational shopping makes the visit itself part of the experience. A targeted trip has a particular purchase in mind. With retailers concentrating on fewer locations, mid-sized cities struggle. |
| `anchor` | I | Local centres and outer rings | A supermarket can anchor a local shopping centre. Grocery trips bring shoppers to that centre. In outer rings housing can replace retail space. |

### 31. `logistics-city-hub` — The last mile into the city

Fast delivery makes proximity valuable just as industrial land competes with housing.  
CBRE 2022

| Step ID | 4Q | Step title | Walkthrough |
| --- | --- | --- | --- |
| `delivery` | I | Online spending and delivery | Online orders accounted for 19.8% of Dutch retail spending in 2021. The share was expected to exceed 30.4% by 2030. About half of Dutch consumers expect next-day delivery when ordering before 9 PM. |
| `scarcity` | IV | Logistical scarcity | Fast delivery requires logistics close to consumers. DHL is building 26 city hubs. Municipalities also convert industrial land into housing. Competing uses squeeze the stock of nearby logistics space. This is logistical scarcity. |
| `reach` | I | Accessibility and rent | Look at how many consumers a hub can reach in a short drive. Logistics rent reflects that reach in the local space market. Logistics space accounts for only 3–6% of total supply cost. |
| `dark-stores` | I | Dark stores and physical shops | Dark stores grew to nearly 100 locations in 35 cities. Amsterdam and Rotterdam paused new dark stores over nuisance and zoning. E-retailers also opened nearly 140 physical shops for returns and loyalty. |
| `reuse` | II | From peripheral retail to a hub | Peripheral retail sites can become city hubs because the rents are similar. Since 2010 logistics yields fell to about half, so similar rent implies roughly double the value. The conversion requires a zoning change. |

## Integration limits

- One active mount is supported per window. The only network dependency is [Three.js r160](https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js). WebGL and permission to load the module are required. The engine restores the container's original positioning on destruction.
- The city pauses while hidden or offscreen. With reduced motion, automatic camera movement becomes a quick fade, counters and charts show their destination values, and the engine sleeps between changes. Manual navigation remains available. The pixel ratio is capped at 1.5. Sustained frame times above 25 ms lower resolution and agent counts. The lowest tier disables the moon shadow map and smoke. Actual speed depends on hardware.
- The interactive HUD uses canvas hit areas. For keyboard access and screen readers, mirror course controls in HTML and send `onBeat` text to an accessible live region. On very small screens, off-camera callouts and labels that cannot fit are suppressed. Pausing before roaming can help when inspecting one beat.
- This is a guided illustration. The two MPPC panels show different views of the same city. Tenure colours identify categories, while the pie gives the actual leasehold shares. The national tenure shares are shown as separate bars with the supplied rounding. The two online retail projections refer to different measures and sources. The leverage outcomes are alternatives using the same initial equity and debt.
- `play` number overrides remain available for tags and declared placeholders. They do not recalculate course prose or the economic relationships. Update associated narration, charts and callouts together when revising a case.
