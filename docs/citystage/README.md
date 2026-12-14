# CityStage

## API

Keep `demo.html` beside `citystage.js` to try the controls. Open **Scenes** to select a lesson. Use the step buttons or left and right arrow keys to navigate.

For integration, load the UTF-8 classic script once. Give the container a nonzero height and put any lesson text in a separate layer above it. The engine adds a WebGL canvas and a transparent 2D overlay. It temporarily positions a static container relatively.

```html
<div id="city" style="position:relative;height:70vh"></div>
<script src="citystage.js" charset="utf-8"></script>
<script>
  (async () => {
    const city = window.CityStage;
    if (!(await city.mount(document.getElementById('city'), {mode: 'background'}))) return;

    const unsubscribe = city.onStep(({sceneId, stepId, label}) => {
      console.log(sceneId, stepId, label);
    });
    city.play('q4-demand-up', {
      step: 'arrivals',
      numbers: {rent: '€250/m²', yield: '4.8%'}
    });
    // When leaving the lesson, call unsubscribe() or city.destroy().
  })();
</script>
```

| Method | Behaviour |
| --- | --- |
| `mount(containerEl, {mode}) → Promise<boolean>` | Defaults to `background`. Lazily imports [Three.js r160](https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js). Resolves to `true` in ambient mode after setup. Resolves to `false` if WebGL or the module is unavailable, leaving the page intact. A successful remount replaces the previous instance. |
| `setMode("background")` | Sets 35% opacity, softer contrast, heavier fog and no pointer interception. |
| `setMode("fullscreen")` | Restores full opacity and detail, enables canvas pointer events and adds the caption. The host controls the actual viewport or browser fullscreen request. The demo does both and can fall back to an in-page view. |
| `play(sceneId, {step, numbers})` | Both options are optional. Pass an exact step ID or zero-based integer, defaulting to the first step. A new request interpolates from the current state and cancels any unfinished callback. Invalid IDs and out-of-range indices are ignored. |
| `next()` / `prev()` | Move one step within the current scene, keeping the supplied numbers. Stop at either end. |
| `scenes()` | Returns a new array of `{id, title, steps: [{id, label}]}` objects, also available before mounting. |
| `onStep(callback)` | Returns an unsubscribe function. Receives `{sceneId, stepId, label}` once a requested step finishes. The initial ambient mount emits no event. |
| `idle()` | Returns to the ambient city with no market overlay or economic tags. Equivalent to `play("idle")`. |
| `destroy()` | Cancels pending mounts and animation, removes both canvases, disconnects observers, clears subscriptions, restores container positioning and releases GPU resources. |

The engine reads `--course`, `--course2`, `--good`, `--warn`, `--ink` and `--bg` from the container at mount time. Use complete CSS colours. Defaults apply to missing properties. Remount to resample a changed theme.

Pass short, formatted strings or numbers in `numbers`. The table lists the keys used by each step's built-in tags. Additional keys appear as separate tags on the first focal building. A new `play()` call without `numbers` restores the illustrative values.

## Scenes and steps

The widget uses **I** for the space market and rent, **II** for the asset market and capitalisation, **III** for construction, and **IV** for stock adjustment. Each table follows playback order. The single ambient step has no active quadrant.


### `q4-demand-up` — Demand for space rises

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `arrivals` | I | More households and firms fill space. Rents rise. | `rent`, `occupancy` |
| `values` | II | Higher rent lifts asset prices at the same cap rate. | `price`, `yield` |
| `starts` | III | Higher values make new construction viable. | `starts` |
| `delivery` | IV | Completed buildings increase the available stock. | `stock` |
| `settle` | I | Rents ease back towards replacement cost. | `rent` |

### `q4-demand-down` — Telework reduces office demand

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `telework` | I | Offices empty as firms take less space. Rents fall. | `rent` |
| `markdown` | II | Lower office rents reduce asset values. | `price` |
| `retreat` | III | Developers cancel starts and remove cranes. | `starts` |
| `sticky-stock` | IV | Stock barely shrinks. Vacant offices remain. | `vacancy`, `stock` |

### `capital-qe` — Bond purchases and real estate prices

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `bids` | II | QE lowers cap rates. Investors bid up prices. | `yield`, `price` |
| `pipeline` | III | Cheaper capital brings more projects forward. | `starts` |
| `expansion` | IV | New supply arrives while demand stays flat. | `stock` |
| `oversupply` | I | Extra space raises vacancy and pushes rents down. | `vacancy`, `rent` |

### `costs-up` — Construction costs rise

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `pause` | III | Higher costs stop cranes and deter new starts. | `cost`, `starts` |
| `withdrawals` | IV | Old buildings leave the stock faster than delivery. | `stock` |
| `scarcity` | I | Scarcer space commands higher rents. | `rent` |
| `repricing` | II | Rising rents lift the value of standing buildings. | `price` |

### `energy-label` — A minimum energy label for offices

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `closure` | IV | D–G offices close. Only A–C space stays in use. | — |
| `compliant` | I | Tenants compete for A–C offices. Rents rise. | `rent`, `rentC` |
| `spread` | II | Values reflect a green premium and a brown discount. | `premium`, `discount` |
| `retrofit` | III | Retrofitting begins and new efficient offices rise. | — |

### `zoning-inelastic` — Strict zoning and slow permits

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `pressure` | I | Demand rises against supply elasticity of 0.10. | `rent`, `elasticity` |
| `permits` | III | The plan boundary blocks starts. Permits queue. | `permits` |
| `limited` | IV | Only one site opens. Stock hardly grows. | `stock` |
| `gap` | II | Prices climb far above construction cost. | `price`, `cost` |

### `stalled-sites` — Why zoned land can stay empty

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `zoned` | III | Zoning allows homes, but plots are still empty. | `capacity` |
| `barriers` | III | Protected species and site problems delay work. | — |
| `overpaid` | II | Land price exceeds residual value. The developer waits. | `landPrice`, `landValue` |
| `release` | III | Owners bank land and release one plot at a time. | — |

### `hysteresis` — The lasting effects of a crisis

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `crash` | II | Prices fall and cranes leave quickly. | `price`, `starts` |
| `recovery` | II | Prices recover before the construction workforce. | `price` |
| `lag` | III | With workers gone, construction restarts slowly. | — |
| `shortage` | I | A lasting shortage keeps rents high. | `rent` |

### `transformation` — From offices to homes

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `empty` | I | Vacant offices earn little rental income. | — |
| `convert` | II | Housing value covers office value plus conversion cost. | `home`, `office`, `cost` |
| `rebuild` | III | The second site is demolished and rebuilt. | — |
| `move-in` | IV | Residents move into both buildings. | `residents`, `occupancy` |

### `retail-agglomeration` — The shopping street

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `footfall` | I | Shoppers cluster in the core. Edges are quieter. | — |
| `online` | I | Online shopping grows. Edge shops close first. | — |
| `adapt` | IV | The core survives. Edge shops become homes. | — |

### `rental-sell-off` — Rental homes for sale

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `for-sale` | II | Investors list rental homes one by one. | — |
| `tenure` | IV | Sales to owner-occupiers shrink the rental stock. | `stock` |
| `remaining` | I | Rents rise on the remaining rental homes. | `rent`, `change` |

### `flood-shock` — A flood reveals climate risk

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `inundation` | IV | Floodwater spreads beyond the mapped risk zone. | — |
| `new-news` | II | Prices fall most where flooding was unexpected. | `inside`, `outside` |
| `risk` | II | A risk premium raises cap rates and occupancy falls. | `yield`, `occupancy` |

### `market-clearing` — Long-run equilibrium

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `rent` | I | Demand matches the space available at this rent. | `rent` |
| `capitalise` | II | Capitalised rent determines the asset price. | `rent`, `yield`, `price` |
| `replace` | III | Construction just replaces withdrawals. | — |
| `balance` | IV | Net stock change is zero. The 4Q rectangle closes. | `net` |

### `idle` — December evening

| Step ID | 4Q | Label | Number keys |
| --- | --- | --- | --- |
| `evening` | — | Evening on the canal | — |

## Known limitations

- The city is a deterministic teaching illustration. The default amounts, behavioural responses and flood boundaries are hypothetical. Values passed in `numbers` change the display only. Supply all related figures together when changing a calculation.
- One active container is supported per window. The host needs a modern browser with WebGL and dynamic import, network access to the pinned jsDelivr URL and a content security policy that allows it. Some browsers restrict local files. A static HTTP server works in that case.
- Standard transitions take 1.55–2.85 seconds of visible playback. Hidden tabs and offscreen canvases pause, delaying completion events. Reduced motion freezes ambient movement, suppresses particles and switches views with a short fade.
- Frame rate depends on the device. Pixel ratio is capped at 1.5. Sustained frames above 25 ms reduce resolution, snow, pedestrians and traffic and disable contact shadows. There are no real-time shadow maps. Very small containers or long lists of custom tags can leave too little room for every label.
- Tags, captions and the widget are drawn on canvas. For accessible lessons, mirror the current label in HTML using `onStep` or `scenes()`, as the demo does with its lesson panel.

