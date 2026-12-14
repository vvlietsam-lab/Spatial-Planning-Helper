/* Real Estate Economics · Utrecht study pack. Load after citystage.js.
   All prices, policy scenarios and rates are classroom examples. */
(function (C) {
  'use strict';
  if (!C) throw Error('Load citystage.js before scenes-re.js');
  const {
    highlight,
    tag,
    sign,
    lights,
    people,
    traffic,
    crane,
    build,
    demolish,
    convert,
    fence,
    flows,
    water,
    label,
    boundary,
    meter,
    ghost,
    crowd,
    banner,
    scaffold,
    grey,
    queue,
    trace,
    delay,
    stage,
  } = C.actions;
  function flatten(list) {
    return list.flatMap((a) => (Array.isArray(a[0]) ? flatten(a) : [a]));
  }
  function scene(id, title, ...steps) {
    if (id === 'mppc')
      for (const cue of steps)
        cue.camera.compare = [
          { focus: 'canalWest', title: 'Stad A · responsive', angle: 23, zoom: 0.85 },
          { focus: 'canalEast', title: 'Stad B · constrained', angle: 11, zoom: 0.85 },
        ];
    C.define({ id, title, steps });
  }
  function step(id, label, quadrant, focus, actions, numbers = {}, zoom = 1, angle = 19, duration = 2.1) {
    return {
      id,
      label,
      quadrant,
      camera: { focus, zoom, angle },
      actions: flatten(actions),
      numbers,
      duration,
    };
  }
  C.extend({
    buildingTypes: {
      transformer: { floors: 1, height: 2.1, colour: '#4d645e', trim: '#f9ba50', occupancy: 0.2 },
      civic: { floors: 4, roof: 'civic', colour: '#965344', trim: '#eeddb8' },
      midrise: { floors: 5, colour: '#bd9177', trim: '#b3c9ce' },
      affordable: { floors: 4, colour: '#58887d', trim: '#9ad8bf' },
      market: { floors: 7, colour: '#785e57', trim: '#edc193' },
    },
    landmarks: { gemeentehuis: { lot: 'lot:6:4', type: 'civic' } },
    districts: {
      centralBusiness: { bounds: [7, 3, 12, 4] },
      downturn: { lots: ['known', 'surprise'] },
      westPlan: { lots: ['lot:1:3', 'lot:2:3', 'lot:3:3', 'lot:1:4', 'lot:2:4', 'lot:3:4'] },
      west: { bounds: [0, 2, 4, 4] },
      rental: { selector: 'homes' },
      eastSite: { lots: ['plan#3', 'lot:4:3'] },
      canalWest: { bounds: [3, 5, 6, 6] },
      canalEast: { bounds: [9, 5, 12, 6] },
      twinCities: { bounds: [3, 5, 12, 6] },
      suburban: { bounds: [1, 0, 5, 1] },
      grid: { lots: ['lot:1:2'] },
      meadow: { bounds: [1, 0, 4, 0] },
      amstel: { lots: ['plan#0', 'plan#1', 'plan#2', 'plan#3', 'lot:4:3'] },
      comparables: { lots: ['front#0', 'front#3', 'front#5'] },
      cityCore: { bounds: [4, 4, 11, 5] },
      portfolio: { bounds: [7, 2, 13, 4] },
      landChain: { bounds: [1, 3, 6, 4] },
      housingSite: { bounds: [1, 1, 4, 4] },
      supply: { bounds: [1, 3, 5, 4] },
      southShops: { bounds: [4, 5, 12, 5] },
      eastBank: { bounds: [10, 5, 14, 6] },
      investors: { bounds: [7, 0, 12, 3] },
      shopEdges: { lots: ['fringe#0', 'fringe#1', 'fringe#4', 'fringe#5'] },
    },
  });
  const hot = (sel) => highlight(sel, 'warn'),
    fresh = (sel) => highlight(sel, 'good');
  const up = (sel, str) => tag(sel, str, '▲', 'warn'),
    fall = (sel, str) => tag(sel, str, '▼', 'course');
  const gain = (sel, str) => tag(sel, str, '▲', 'good');
  const vacancy = (sel) => sign(sel, 'TE HUUR / FOR RENT');
  const full = [
    lights('offices', 0.99),
    hot('offices'),
    people('offices', 0.9),
    people('shopping', 0.98),
    traffic(0.98),
  ];
  const empty = [lights('offices', 0.055), highlight('offices'), people('offices', 0.05), traffic(0.39)];
  const starts = [build('plots', 'new', 0.4), fresh('plots')];
  const built = [build('plots', 'new'), fresh('plots')];
  const paused = [crane('starts', 'stop'), hot('starts')];
  const closed = [
    label('offices', 'original'),
    grey('inefficient', 1),
    lights('inefficient', 0),
    lights('green', 0.9),
  ];
  const few = [people('shopping', 0.32), lights('fringe', 0.38), lights('core', 1), fresh('core')];
  const shut = [grey('fringe', 0.95), lights('fringe', 0), highlight('fringe')];
  const flood = [boundary('known', 'Mapped risk zone'), highlight('known'), hot('surprise')];
  const lull = [crane('starts', false), highlight('starts')];
  const stop = [stage('plots', 0), crane('starts', false)];
  const hold = [fence('plan', ''), ghost('plan')];
  const recovery = [lights('front', 0.95), hot('front'), people('offices', 0.86)];
  const refit = [convert('convert#0', 'apartment'), fresh('convert#0')];
  const vacant = [lights('convert', 0), grey('convert', 0.85), highlight('convert')];
  const infill = [...refit, build('convert#1', 'new'), fresh('convert#1')];
  const line = [boundary('westPlan', 'Plan boundary'), queue('plan'), crane('starts', 'stop')];
  const market = [people('core', 0.92), people('fringe', 0.12)];
  const sale = [delay('sell', 0.155), hot('sell')];
  const sold = [lights('sell', 0.85), highlight('keep')];
  const stock = [...built, lights('plots', 0.39)];
  const over = [...built, lights('plots', 0.19), lights('offices', 0.25), highlight('front')];

  // The original catalogue retains all identifiers, labels and navigation order.
  scene(
    'q4-demand-up',
    'Demand for space rises',
    step(
      'arrivals',
      'More households and firms fill space. Rents rise.',
      1,
      'centralBusiness',
      [full, up('front#1', 'Rent {rent}'), up('front#4', 'Occupied {occupancy}')],
      { rent: '€250/m²', occupancy: '98%' },
      0.88
    ),
    step(
      'values',
      'Higher rent lifts asset prices at the same cap rate.',
      2,
      'offices',
      [full, up('front#1', 'Price {price}'), tag('front#5', 'Cap rate  {yield}')],
      { price: '€5,000/m²', yield: '5%' }
    ),
    step(
      'starts',
      'Higher values make new construction viable.',
      3,
      'newbuild',
      [full, starts, gain('plan#1', 'Starts {starts}')],
      { starts: '8 sites' }
    ),
    step(
      'delivery',
      'Completed buildings increase the available stock.',
      4,
      'newbuild',
      [full, built, gain('plan#2', 'Stock {stock}')],
      { stock: '+8 buildings' }
    ),
    step(
      'settle',
      'Rents ease back towards replacement cost.',
      1,
      'centralBusiness',
      [
        build('plots', 'new'),
        lights('offices', 0.84),
        fresh('front'),
        tag('front#2', 'Rent {rent}', '▼', 'good'),
      ],
      { rent: '€218/m²' }
    )
  );
  scene(
    'q4-demand-down',
    'Telework reduces office demand',
    step(
      'telework',
      'Offices empty as firms take less space. Rents fall.',
      1,
      'offices',
      [empty, vacancy('front#1'), fall('front#4', 'Rent {rent}'), sign('front#6', 'TE HUUR')],
      { rent: '€155/m²' }
    ),
    step(
      'markdown',
      'Lower office rents reduce asset values.',
      2,
      'offices',
      [empty, fall('front#2', 'Value {price}'), sign('front#5', 'FOR RENT')],
      { price: '€3,100/m²' }
    ),
    step(
      'retreat',
      'Developers cancel starts and remove cranes.',
      3,
      'newbuild',
      [empty, lull, fall('starts#1', 'Starts {starts}')],
      { starts: '0' }
    ),
    step(
      'sticky-stock',
      'Stock barely shrinks. Vacant offices remain.',
      4,
      'offices',
      [
        empty,
        lull,
        grey('front', 0.56),
        stage('offices', 0.998),
        sign('front#0', 'TE HUUR'),
        up('front#3', 'Vacancy {vacancy}'),
        tag('front#6', 'Stock {stock}'),
      ],
      { vacancy: '29%', stock: '−0.2%' }
    )
  );
  scene(
    'capital-qe',
    'Bond purchases and real estate prices',
    step(
      'bids',
      'QE lowers cap rates. Investors bid up prices.',
      2,
      'offices',
      [
        hot('front'),
        flows('bank', 'front#1', 'money', 0.73),
        flows('bank', 'front#5', 'money', 1),
        banner('bank', 'Central bank · QE'),
        fall('front#3', 'Cap rate {yield}'),
        up('front#6', 'Price {price}'),
      ],
      { yield: '4%', price: '€5,500/m²' }
    ),
    step(
      'pipeline',
      'Cheaper capital brings more projects forward.',
      3,
      'newbuild',
      [starts, gain('plan#1', 'Starts {starts}')],
      { starts: '8 sites' }
    ),
    step(
      'expansion',
      'New supply arrives while demand stays flat.',
      4,
      'newbuild',
      [stock, gain('plan#3', 'Stock {stock}')],
      { stock: '+8 buildings' }
    ),
    step(
      'oversupply',
      'Extra space raises vacancy and pushes rents down.',
      1,
      'offices',
      [over, up('front#1', 'Vacancy {vacancy}'), fall('front#4', 'Rent {rent}'), sign('front#6', 'TE HUUR')],
      { vacancy: '18%', rent: '€182/m²' }
    )
  );
  scene(
    'costs-up',
    'Construction costs rise',
    step(
      'pause',
      'Higher costs stop cranes and deter new starts.',
      3,
      'newbuild',
      [paused, up('starts#1', 'Cost {cost}'), fall('plan#3', 'Starts {starts}')],
      { cost: '+22%', starts: '0' }
    ),
    step(
      'withdrawals',
      'Old buildings leave the stock faster than delivery.',
      4,
      'west',
      [paused, demolish('obsolete'), fall('obsolete#2', 'Stock {stock}')],
      { stock: '−7 buildings' },
      0.85
    ),
    step(
      'scarcity',
      'Scarcer space commands higher rents.',
      1,
      'offices',
      [paused, demolish('obsolete'), recovery, up('front#3', 'Rent {rent}')],
      { rent: '€260/m²' }
    ),
    step(
      'repricing',
      'Rising rents lift the value of standing buildings.',
      2,
      'offices',
      [paused, demolish('obsolete'), recovery, up('front#3', 'Value {price}')],
      { price: '€5,200/m²' }
    )
  );
  scene(
    'energy-label',
    'A minimum energy label for offices',
    step('closure', 'D–G offices close. Only A–C space stays in use.', 4, 'offices', [
      closed,
      sign('front#1', 'F · Closed'),
      sign('front#2', 'G · Closed'),
      sign('front#4', 'E · Closed'),
      sign('front#6', 'D · Closed'),
    ]),
    step(
      'compliant',
      'Tenants compete for A–C offices. Rents rise.',
      1,
      'offices',
      [closed, lights('green', 1), gain('green#0', 'A · Rent {rent}'), gain('green#1', 'C · Rent {rentC}')],
      { rent: '€270/m²', rentC: '€248/m²' }
    ),
    step(
      'spread',
      'Values reflect a green premium and a brown discount.',
      2,
      'offices',
      [
        closed,
        gain('green#1', 'C · Premium {premium}'),
        tag('brown#3', 'D · Discount {discount}', '▼', 'warn'),
      ],
      { premium: '+12%', discount: '−26%' }
    ),
    step('retrofit', 'Retrofitting begins and new efficient offices rise.', 3, 'offices', [
      closed,
      scaffold('brown'),
      grey('brown', 0.4),
      label('brown', 'B'),
      build('convert', 'office'),
      grey('convert', 0),
      label('convert', 'A'),
      crane('convert', true),
      tag('brown#1', 'Retrofit → B', '', 'good'),
      tag('convert#1', 'New · A', '', 'good'),
    ])
  );
  scene(
    'zoning-inelastic',
    'Strict zoning and slow permits',
    step(
      'pressure',
      'Demand rises against supply elasticity of 0.10.',
      1,
      'centralBusiness',
      [full, up('front#1', 'Rent {rent}'), tag('front#4', 'Elasticity {elasticity}')],
      { rent: '+24%', elasticity: '0.10' }
    ),
    step(
      'permits',
      'The plan boundary blocks starts. Permits queue.',
      3,
      'newbuild',
      [full, line, ghost('eastSite'), tag('plan#1', 'Permits · {permits}'), sign('plan#3', 'Outside plan')],
      { permits: '4 waiting' }
    ),
    step(
      'limited',
      'Only one site opens. Stock hardly grows.',
      4,
      'newbuild',
      [
        full,
        line,
        build('starts#0', 'new'),
        fresh('starts#0'),
        gain('starts#0', 'Stock {stock}'),
        sign('plan#3', 'Blocked'),
      ],
      { stock: '+1 building' }
    ),
    step(
      'gap',
      'Prices climb far above construction cost.',
      2,
      'offices',
      [
        full,
        boundary('westPlan', ''),
        build('starts#0', 'new'),
        meter('front#1', 0.94, 'Price ▲ {price}', 'warn'),
        meter('front#5', 0.47, 'Cost {cost}'),
      ],
      { price: '€6,800/m²', cost: '€3,400/m²' }
    )
  );
  scene(
    'stalled-sites',
    'Why zoned land can stay empty',
    step(
      'zoned',
      'Zoning allows homes, but plots are still empty.',
      3,
      'newbuild',
      [stop, ghost('plan'), boundary('plan', 'Zoned · {capacity}')],
      { capacity: '4 plots' }
    ),
    step('barriers', 'Protected species and site problems delay work.', 3, 'newbuild', [
      stop,
      hold,
      sign('plan#0', 'Protected habitat'),
      sign('plan#3', 'Site remediation'),
    ]),
    step(
      'overpaid',
      'Land price exceeds residual value. The developer waits.',
      2,
      'newbuild',
      [stop, hold, sign('plan#1', 'LP {landPrice} > LV {landValue}')],
      { landPrice: '€1.2m', landValue: '€0.9m' }
    ),
    step('release', 'Owners bank land and release one plot at a time.', 3, 'newbuild', [
      stop,
      build('plan#0', 'new', 0.42),
      fresh('plan#0'),
      fence(['plan#1', 'plan#2', 'plan#3'], 'Banked · 3'),
      tag('plan#0', 'Released · 1', '', 'good'),
    ])
  );
  scene(
    'hysteresis',
    'The lasting effects of a crisis',
    step(
      'crash',
      'Prices fall and cranes leave quickly.',
      2,
      'newbuild',
      [lull, empty, fall('starts#1', 'Price {price}'), fall('plan#3', 'Starts {starts}')],
      { price: '−32%', starts: '0' },
      1,
      19,
      1.55
    ),
    step(
      'recovery',
      'Prices recover before the construction workforce.',
      2,
      'offices',
      [lull, recovery, up('front#3', 'Price {price}')],
      { price: '€4,800/m²' }
    ),
    step(
      'lag',
      'With workers gone, construction restarts slowly.',
      3,
      'newbuild',
      [
        lull,
        recovery,
        build('starts#0', 'new', 0.49),
        tag('starts#0', 'Restart · 1 crew', '', 'good'),
        sign('plan#3', 'Workers needed'),
      ],
      {},
      1,
      19,
      2.85
    ),
    step(
      'shortage',
      'A lasting shortage keeps rents high.',
      1,
      'centralBusiness',
      [lull, recovery, build('starts#0', 'new', 0.49), up('front#2', 'Rent {rent}')],
      { rent: '€275/m²' }
    )
  );
  scene(
    'transformation',
    'From offices to homes',
    step('empty', 'Vacant offices earn little rental income.', 1, 'convert', [
      vacant,
      vacancy('convert#0'),
      tag('convert#1', 'Vacant'),
    ]),
    step(
      'convert',
      'Housing value covers office value plus conversion cost.',
      2,
      'convert',
      [
        refit,
        scaffold('convert#0'),
        lights('convert', 0),
        tag('convert#0', 'Home {home} ≥ office {office} + cost {cost}', '', 'good'),
        tag('convert#1', 'Alternative site'),
      ],
      { home: '€4k', office: '€2.5k', cost: '€1k' }
    ),
    step(
      'rebuild',
      'The second site is demolished and rebuilt.',
      3,
      'convert',
      [
        infill,
        lights('convert', 0),
        tag('convert#0', 'Converted', '', 'good'),
        banner('convert#1', 'Demolish + rebuild'),
      ],
      {},
      1,
      19,
      2.85
    ),
    step(
      'move-in',
      'Residents move into both buildings.',
      4,
      'convert',
      [
        infill,
        lights('convert', 0.98),
        people('convert', 0.76),
        gain('convert#0', 'Residents {residents}'),
        gain('convert#1', 'Occupied {occupancy}'),
      ],
      { residents: '+48', occupancy: '98%' }
    )
  );
  scene(
    'retail-agglomeration',
    'The shopping street',
    step('footfall', 'Shoppers cluster in the core. Edges are quieter.', 1, 'shopping', [
      few,
      market,
      tag('core#1', 'Busy core', '', 'good'),
      tag('fringe#3', 'Quiet edge'),
    ]),
    step('online', 'Online shopping grows. Edge shops close first.', 1, 'shopping', [
      few,
      shut,
      people('core', 0.74),
      sign('fringe#2', 'TE HUUR'),
      sign('fringe#4', 'Closed'),
    ]),
    step('adapt', 'The core survives. Edge shops become homes.', 4, 'shopping', [
      market,
      convert('fringe', 'apartment'),
      fresh('fringe'),
      tag('core#1', 'Retail cluster', '', 'good'),
      tag('fringe#4', 'New homes', '', 'good'),
    ])
  );
  scene(
    'rental-sell-off',
    'Rental homes for sale',
    step('for-sale', 'Investors list rental homes one by one.', 2, 'rental', [sale, sign('sell', 'TE KOOP')]),
    step(
      'tenure',
      'Sales to owner-occupiers shrink the rental stock.',
      4,
      'rental',
      [sold, tag('sell#0', 'Sold'), fall('keep#2', 'Rentals {stock}')],
      { stock: '−4' }
    ),
    step(
      'remaining',
      'Rents rise on the remaining rental homes.',
      1,
      'rental',
      [sold, lights('keep', 1), hot('keep'), up('keep#1', 'Rent {rent}'), up('keep#3', 'Rent {change}')],
      { rent: '€1,420/mo', change: '+12%' }
    )
  );
  scene(
    'flood-shock',
    'A flood reveals climate risk',
    step('inundation', 'Floodwater spreads beyond the mapped risk zone.', 4, 'downturn', [
      flood,
      water('downturn', 1.52),
      sign('surprise#0', 'Outside zone'),
    ]),
    step(
      'new-news',
      'Prices fall most where flooding was unexpected.',
      2,
      'downturn',
      [
        flood,
        water('downturn', 1.52),
        fall('known#0', 'Mapped {inside}'),
        tag('surprise#1', 'Unexpected {outside}', '▼', 'warn'),
      ],
      { inside: '−4%', outside: '−16%' }
    ),
    step(
      'risk',
      'A risk premium raises cap rates and occupancy falls.',
      2,
      'downturn',
      [
        flood,
        water('downturn', 0.33),
        lights('surprise', 0.07),
        grey('surprise', 0.6),
        lights('known', 0.38),
        up('surprise#0', 'Cap rate {yield}'),
        fall('known#1', 'Occupied {occupancy}'),
      ],
      { yield: '6.2%', occupancy: '78%' }
    )
  );
  scene(
    'market-clearing',
    'Long-run equilibrium',
    step(
      'rent',
      'Demand matches the space available at this rent.',
      1,
      'centre',
      [trace(1), tag('core#2', 'Rent {rent}')],
      { rent: '€200/m²' }
    ),
    step(
      'capitalise',
      'Capitalised rent determines the asset price.',
      2,
      'centre',
      [trace(2), tag('front#1', '{rent} ÷ {yield} = {price}')],
      { rent: '€200', yield: '5%', price: '€4,000' }
    ),
    step('replace', 'Construction just replaces withdrawals.', 3, 'centre', [
      trace(3),
      tag('core#0', 'Build = withdrawals', '', 'good'),
    ]),
    step(
      'balance',
      'Net stock change is zero. The 4Q rectangle closes.',
      4,
      'centre',
      [trace(4), tag('core#2', 'Δ stock = {net}', '', 'good')],
      { net: '0' }
    )
  );
  scene('idle', 'December evening', step('evening', 'Evening on the canal', null, 'centre', [], {}, 1, 23));

  // New lessons. Reuse action lists explicitly so every step remains independently seekable.
  const owner = 'front#3',
    investor = 'front#2',
    asset = 'front#4';
  const visit = [crowd(owner, 'meeting'), highlight(owner)];
  const thin = [grey('homes', 0.52), lights('homes', 0.6), fresh('homes#2')];
  const surge = [people('core', 1), hot('homes'), lights('homes', 1), traffic(0.98)];
  const boom = [hot('plots'), build('plots', 'midrise', 0.46), crane('plots', true)];
  const bust = [
    build('plots', 'midrise'),
    lights('plots', 0.09),
    grey('plots', 0.63),
    people('newbuild', 0.07),
  ];
  const debt = [
    meter('front#1', 0.3, 'Equity · {equity}', 'good'),
    meter('front#3', 0.7, 'Debt · {debt}', 'course2'),
  ];
  const priceBase = { equity: 30, debt: 70, price: 100 };
  const mkt = [fresh('comparables'), flows(investor, owner, 'money', 0.54)];
  const rented = [highlight('homes'), lights('homes', 0.94)];
  const plan = [stop, ghost('amstel'), boundary('amstel', 'Amsterdam · erfpacht')];
  const power = [
    stop,
    build('grid', 'transformer'),
    hot('grid'),
    fence('plan', 'Netcongestie'),
    ghost('plan'),
  ];
  const retailEmpty = [lights('shopEdges', 0), grey('shopEdges', 0.89), people('core', 0.83)];
  const emptyPair = ['fringe#0', 'fringe#5'];
  const priceCost = [
    meter('canalWest#1', 0.52, 'A · cost {cost}'),
    meter('canalWest#2', 0.55, 'A · price {low}', 'good'),
    meter('canalEast#0', 0.52, 'B · cost {cost}'),
    meter('canalEast#1', 0.96, 'B · price {high}', 'warn'),
  ];
  const mppcValues = { cost: '€260k', low: '€275k', high: '€480k' };
  const giant = [banner('plan#1', 'Delta Bouw · merged group'), highlight('plots', 'course2')];
  const land = [stage('plots', 0), crane('starts', false), ghost('plan'), boundary('plan', 'Bouwgrond')];
  const residual = [
    meter('plan#0', 1, 'Home {price}', 'good'),
    meter('plan#1', 0.7, 'Build {cost}'),
    meter('plan#2', 0.3, 'Land {residual}', 'course2'),
  ];
  const landValues = { price: '€400k', cost: '€280k', residual: '€120k' };

  scene(
    'special-good',
    'Why real estate is a special good',
    step('fixed', 'A canal house stays put for generations. Its location goes with it.', 4, 'canalWest', [
      fresh('homes#1'),
      banner('homes#1', 'Oudegracht · 1890'),
      people('canalWest', 0.48),
      traffic(0.32),
    ]),
    step(
      'asset',
      'Owners trade the right to future rents while the building stays put.',
      2,
      'canalWest',
      [
        flows('core#0', 'homes#1', 'money', 0.74),
        tag('homes#1', 'Annual rent {rent}'),
        tag('core#0', 'Buyer · {price}'),
      ],
      { rent: '€18,000', price: '€360,000' }
    ),
    step(
      'thin',
      'Only one similar sale is visible. A valuer estimates the rest.',
      2,
      'rental',
      [
        thin,
        crowd('homes#2', 'meeting'),
        banner('homes#2', 'Taxateur · 1 sale'),
        tag('homes#5', 'Estimate {price}'),
      ],
      { price: '€355,000' }
    ),
    step(
      'slow',
      'More households arrive before builders can add homes.',
      1,
      'rental',
      [surge, ghost('homes#3'), up('homes#1', 'Rent {rent}'), tag('homes#5', 'Stock {stock}')],
      { rent: '+9%', stock: 'unchanged' }
    )
  );

  scene(
    'segmentation',
    'Local rents and global capital',
    step(
      'submarkets',
      'Office, housing and retail tenants bid in different submarkets.',
      1,
      'centralBusiness',
      [
        highlight(owner),
        hot('core#2'),
        fresh('homes#4'),
        tag(owner, 'Office {office}'),
        tag('core#2', 'Retail {shop}', '', 'warn'),
        tag('homes#4', 'Home {home}', '', 'good'),
      ],
      { office: '€240/m²/yr', shop: '€420/m²/yr', home: '€195/m²/yr' },
      0.71
    ),
    step(
      'local',
      'Station commuters bid for nearby homes. The canal market changes little.',
      1,
      'station',
      [
        people('station', 0.93),
        traffic(0.89),
        hot('station'),
        up('station#1', 'Station {rent}'),
        tag('homes#1', 'Canal {change}'),
      ],
      { rent: '+8%', change: '+1%' },
      0.86
    ),
    step(
      'global',
      'A foreign fund and a Dutch bank compete for the same Utrecht office.',
      2,
      'investors',
      [
        flows('lot:10:0', owner, 'money', 1),
        flows('bank', owner, 'money', 0.66),
        banner('lot:10:0', 'Foreign fund'),
        tag('bank', 'Dutch bank'),
        up(owner, 'Bid {price}'),
      ],
      { price: '€8.2m' },
      0.81
    )
  );

  scene(
    'kinked-supply',
    'The asymmetry of supply',
    step(
      'upswing',
      'Demand rises against fixed short-run stock. Rent jumps.',
      1,
      'rental',
      [surge, up('homes#2', 'Rent {rent}'), tag('homes#5', 'Replacement rent {cost}')],
      { rent: '€1,500', cost: '€1,200' }
    ),
    step(
      'delivery',
      'Construction adds units until rent returns to replacement cost.',
      4,
      'newbuild',
      [built, people('newbuild', 0.7), gain('plan#0', 'Homes {stock}'), fall('plan#3', 'Rent {rent}')],
      { stock: '+80', rent: '€1,200' }
    ),
    step(
      'downswing',
      'Demand falls. Rents crash below replacement cost.',
      1,
      'newbuild',
      [
        built,
        lights('plots', 0.13),
        people('newbuild', 0.05),
        fall('plan#0', 'Rent {rent}'),
        vacancy('plan#2'),
      ],
      { rent: '€830' }
    ),
    step(
      'kink',
      'No new starts, yet the completed homes stay in place.',
      4,
      'newbuild',
      [
        built,
        lights('plots', 0.13),
        grey('plots', 0.64),
        vacancy('plan#2'),
        tag('plan#0', 'Stock {stock}'),
        tag('plan#3', 'Starts {starts}'),
      ],
      { stock: 'unchanged', starts: 0 }
    )
  );

  scene(
    'boom-bust',
    'Forecasts and the construction cycle',
    step(
      'expectations',
      'Developers extrapolate rising prices into next year.',
      2,
      'offices',
      [recovery, up(owner, 'Today {price}'), up('front#6', 'Forecast {forecast}')],
      { price: '€400k', forecast: '€460k' }
    ),
    step(
      'reinforce',
      'Rising bids attract more capital. The boom reinforces itself.',
      2,
      'centralBusiness',
      [
        recovery,
        flows('bank', owner, 'money', 1),
        flows(owner, investor, 'money', 0.82),
        banner(investor, 'Positive feedback'),
        up(owner, 'Bids {price}'),
      ],
      { price: '+15%' }
    ),
    step(
      'rush',
      'Builders all respond to the same signal. Delivery takes years.',
      3,
      'newbuild',
      [boom, traffic(1), gain('plan#1', 'Pipeline {starts}'), banner('plan#3', 'Two-year lag')],
      { starts: '8 projects' }
    ),
    step(
      'late',
      'The pipeline opens after demand has cooled. Vacancy rises.',
      4,
      'newbuild',
      [bust, up('plan#1', 'Vacancy {vacancy}'), vacancy('plan#3')],
      { vacancy: '21%' },
      1,
      19,
      2.85
    ),
    step(
      'correction',
      'Excess stock brings prices and starts down. This is negative feedback.',
      2,
      'newbuild',
      [bust, fall('plan#0', 'Price {price}'), banner('plan#3', 'Negative feedback')],
      { price: '€330k' }
    )
  );

  scene(
    'interest-up',
    'Interest rates and property values',
    step(
      'baseline',
      'The office earns €200 per m². At 4%, its capital value is €5,000.',
      2,
      'centralBusiness',
      [
        highlight(owner),
        tag(owner, 'NOI {rent}'),
        tag('bank', 'Cap {yield}'),
        meter(investor, 0.96, 'Value {price}', 'good'),
      ],
      { rent: '€200', yield: '4%', price: '€5,000' }
    ),
    step(
      'reprice',
      'The cap rate rises to 5%. The same income now buys less value.',
      2,
      'centralBusiness',
      [
        highlight(owner),
        tag(owner, 'NOI {rent}'),
        up('bank', 'Cap {yield}'),
        meter(investor, 0.768, 'Value ▼ {price}', 'warn'),
      ],
      { rent: '€200', yield: '5%', price: '€4,000' }
    ),
    step(
      'halt',
      'Selling prices fall below delivery cost. New starts stop.',
      3,
      'newbuild',
      [paused, meter('plan#0', 0.8, 'Price {price}'), meter('plan#2', 0.87, 'Cost {cost}', 'warn')],
      { price: '€4,000', cost: '€4,350' }
    ),
    step(
      'tight',
      'With fewer completions, occupancy and rent rise later.',
      1,
      'offices',
      [paused, recovery, up(owner, 'Rent {rent}'), up('front#6', 'Occupancy {occupancy}')],
      { rent: '€225', occupancy: '97%' }
    )
  );

  scene(
    'valuation',
    'Three ways to value an office',
    step(
      'visit',
      'A valuer inspects a Utrecht office and checks its rent roll.',
      1,
      'centralBusiness',
      [
        visit,
        flows('bank', owner, 'people', 0.42),
        banner(owner, 'Taxateur'),
        tag(investor, 'Gross rent {rent}'),
      ],
      { rent: '€300k/yr' }
    ),
    step(
      'income',
      'Subtract operating expenses, then divide net operating income by the cap rate.',
      2,
      'centralBusiness',
      [
        visit,
        tag('bank', 'Costs {expenses}'),
        tag(owner, 'NOI {noi} ÷ {yield}'),
        meter(investor, 0.8, 'Income {price}', 'good'),
      ],
      { expenses: '€60k', noi: '€240k', yield: '5%', price: '€4.8m' }
    ),
    step(
      'sales',
      'Three nearby transactions bracket the income estimate.',
      2,
      'offices',
      [mkt, tag('front#0', 'Sale A {a}'), tag('front#3', 'Sale B {b}'), tag('front#5', 'Sale C {c}')],
      { a: '€4.6m', b: '€4.8m', c: '€5.0m' }
    ),
    step(
      'cost',
      'Rebuild cost less depreciation plus land gives €4.7 million.',
      2,
      'offices',
      [
        visit,
        meter('front#1', 0.84, 'Rebuild {cost}'),
        meter('front#3', 0.14, '− Wear {wear}', 'warn'),
        meter('front#5', 0.24, '+ Land {land}', 'good'),
      ],
      { cost: '€4.2m', wear: '€0.7m', land: '€1.2m' }
    ),
    step(
      'report',
      'The report gives most weight to income and comparable sales.',
      2,
      'centralBusiness',
      [
        visit,
        banner(owner, 'Taxatierapport'),
        meter(investor, 0.8, 'Opinion {price}', 'good'),
        tag('bank', 'Cost check {cost}'),
      ],
      { price: '€4.8m', cost: '€4.7m' }
    )
  );

  const assetLines = [
    flows(investor, 'front#0', 'money', 0.46),
    flows(investor, 'front#3', 'money', 0.5),
    flows(investor, 'bank', 'money', 0.54),
    flows(investor, 'front#5', 'money', 0.61),
  ];
  scene(
    'four-asset-markets',
    'Four routes into real estate',
    step('equity', 'The fund buys buildings directly and REIT shares on an exchange.', 2, 'offices', [
      banner(investor, 'Investor'),
      assetLines[0],
      assetLines[1],
      tag('front#0', 'Private equity · buildings'),
      tag('front#3', 'Public equity · REITs'),
    ]),
    step('debt', 'It also buys private bank loans and publicly traded bonds.', 2, 'offices', [
      banner(investor, 'Investor'),
      assetLines[2],
      assetLines[3],
      tag('bank', 'Private debt · loans'),
      tag('front#5', 'Public debt · bonds'),
    ]),
    step('mix', 'The fund spreads its capital equally across the four markets.', 2, 'offices', [
      assetLines,
      tag('front#0', 'Property 25%'),
      tag('front#3', 'REITs 25%'),
      tag('bank', 'Loans 25%'),
      tag('front#5', 'Bonds 25%'),
    ]),
    step(
      'shock',
      'Only REITs fall. A quarter-weight exposure cushions the loss.',
      2,
      'offices',
      [
        hot('front#3'),
        fresh(investor),
        meter('front#3', 0.8, 'REIT loss {shock}', 'warn'),
        meter(investor, 0.2, 'Portfolio loss {loss}', 'good'),
      ],
      { shock: '20%', loss: '5%' }
    )
  );

  scene(
    'leverage',
    'Leverage magnifies gains and losses',
    step(
      'purchase',
      'Equity of 30 and fixed debt of 70 finance a building worth 100.',
      2,
      'offices',
      [debt, flows('bank', asset, 'money', 0.53), tag(asset, 'Price {price}')],
      priceBase
    ),
    step('gross', 'Before costs, a 10% price move changes equity by 10 ÷ 30, or ±33⅓%.', 2, 'offices', [
      meter('front#1', 0.4, 'At 110 · equity 40', 'good'),
      meter('front#3', 0.2, 'At 90 · equity 20', 'warn'),
      tag('front#5', 'Debt fixed · 70'),
    ]),
    step(
      'terms',
      'Debt costs 6% interest, so after a year the bank is owed 74.2.',
      2,
      'offices',
      [
        tag('bank', 'Financing cost {cost}'),
        tag(owner, 'Owed after a year {owed}'),
        tag('front#6', 'Initial equity 30'),
      ],
      { cost: '6%', owed: '74.2' }
    ),
    step(
      'upside',
      'Value rises 10% to 110: 110 − 74.2 = 35.8 equity on 30 invested, about +19% (positive leverage).',
      2,
      'offices',
      [
        fresh(asset),
        meter(asset, 0.88, 'Value {price}', 'good'),
        gain(investor, 'Net equity return {gain}'),
        tag('bank', 'Debt 70'),
      ],
      { price: 110, gain: '+19%' }
    ),
    step(
      'downside',
      'Value falls 10% to 90: 90 − 74.2 = 15.8 equity on 30 invested, about −47% (losses magnified too).',
      2,
      'offices',
      [
        hot(asset),
        meter(asset, 0.72, 'Value {price}', 'warn'),
        tag(investor, 'Net equity return {loss}', '▼', 'warn'),
        tag('bank', 'Debt 70'),
      ],
      { price: 90, loss: '−47%' }
    )
  );

  scene(
    'regulated-marketization',
    'Amsterdam housing tenures',
    step(
      'turnover',
      'In this Amsterdam example, an eligible regulated home is re-let at a market rent.',
      1,
      'rental',
      [
        rented,
        flows('homes#1', 'homes#5', 'people', 0.49),
        tag('homes#0', 'Regulated {regulated}'),
        up('homes#5', 'New lease {market}'),
      ],
      { regulated: '€800', market: '€1,350' }
    ),
    step('buy-to-let', 'Buy-to-let investors acquire homes and offer them to tenants.', 2, 'rental', [
      rented,
      flows('homes#0', 'homes#6', 'money', 0.8),
      sign('homes#6', 'TE HUUR'),
      banner('homes#0', 'Buy-to-let fund'),
    ]),
    step(
      'leasehold',
      'The municipality tenders a leasehold site with a required tenure mix.',
      3,
      'newbuild',
      [plan, flows('gemeentehuis', 'plan#1', 'people', 0.34), banner('gemeentehuis', 'Gemeente')]
    ),
    step(
      'mix',
      'The 100-home plan delivers 40 regulated, 40 middle-rent and 20 high-end homes.',
      4,
      'newbuild',
      [
        build(['plan#0', 'plan#1'], 'affordable'),
        build(['plan#2', 'plan#3'], 'midrise'),
        build('lot:4:3', 'market'),
        tag('plan#0', 'Regulated {social}', '', 'good'),
        tag('plan#2', 'Middle {middle}'),
        tag('lot:4:3', 'High end {high}', '', 'warn'),
      ],
      { social: '40%', middle: '40%', high: '20%' }
    )
  );

  const nature = [boundary('meadow', 'Nature reserve'), highlight('meadow', 'good')];
  const noise = [boundary('westPlan', 'Noise contour'), traffic(1)];
  const buffer = [boundary('eastSite', 'Spray buffer'), hot('eastSite')];
  scene(
    'housing-obstacles',
    'Five obstacles on a Dutch housing site',
    step(
      'grid',
      'A full substation leaves planned homes without a grid connection.',
      3,
      'housingSite',
      [power, banner('grid', 'Substation · 0 MW spare')],
      {},
      0.83
    ),
    step(
      'nitrogen',
      'Nearby protected nature makes nitrogen deposition a planning issue.',
      3,
      'housingSite',
      [power, nature, banner('lot:3:2', 'Nitrogen assessment')],
      {},
      0.71
    ),
    step('noise', 'Road noise places part of the site inside a noise contour.', 3, 'newbuild', [
      power,
      noise,
      banner('plan#3', 'Noise study'),
    ]),
    step('spray', 'A buffer from crop spraying further reduces the usable area.', 3, 'newbuild', [
      power,
      noise,
      buffer,
    ]),
    step(
      'trust',
      'A broken agreement stalls the project even after technical fixes.',
      null,
      'landChain',
      [
        stop,
        ghost('plan'),
        fence('plan', 'No agreement'),
        crowd('plan', 'protest'),
        crowd('gemeentehuis', 'meeting'),
        banner('gemeentehuis', 'Municipality'),
        sign('plan#0', 'Developer · trust lost'),
      ],
      {},
      0.87
    )
  );

  scene(
    'retail-vacancy-owners',
    'Owners and empty shopfronts',
    step(
      'holdout',
      'An absentee owner waits for a higher rent while four shops stand empty.',
      1,
      'shopping',
      [
        retailEmpty,
        sign('fringe#0', 'TE HUUR'),
        banner('fringe#5', 'Absentee owner'),
        up('fringe#4', 'Asking {rent}'),
      ],
      { rent: '€460/m²' }
    ),
    step(
      'relief',
      'In this scenario, tax relief lowers the cost of holding shops empty.',
      2,
      'shopping',
      [retailEmpty, tag('fringe#1', 'Vacant units {vacancy}'), tag('fringe#4', 'Tax relief {relief}')],
      { vacancy: 4, relief: '€3,000/yr' }
    ),
    step('temporary', 'A pop-up and window art bring light and shoppers to a vacant unit.', 1, 'eastBank', [
      retailEmpty,
      lights('fringe#4', 1),
      grey('fringe#4', 0),
      fresh('fringe#4'),
      people('fringe#4', 0.51),
      banner('fringe#4', 'Pop-up · window art'),
      vacancy('fringe#5'),
    ]),
    step(
      'fee',
      'With a vacancy fee, owners accept two leases. Four vacancies become two.',
      1,
      'shopping',
      [
        lights(emptyPair, 0),
        grey(emptyPair, 0.88),
        sign(emptyPair, 'TE HUUR'),
        fresh(['fringe#1', 'fringe#4']),
        fall('core#1', 'Vacancy {vacancy}'),
        banner('core#3', 'Vacancy fee'),
      ],
      { vacancy: '4 → 2' }
    )
  );

  const cityA = [
    'lot:2:5',
    'lot:3:5',
    'lot:4:5',
    'lot:5:5',
    'lot:6:5',
    'lot:3:6',
    'lot:4:6',
    'lot:5:6',
    'lot:6:6',
  ];
  const cityB = [
    'lot:9:5',
    'lot:10:5',
    'lot:11:5',
    'lot:12:5',
    'lot:13:5',
    'lot:9:6',
    'lot:10:6',
    'lot:11:6',
    'lot:12:6',
  ];
  const twins = [
    highlight(cityA, 'good'),
    highlight(cityB, 'warn'),
    boundary(cityA, ''),
    boundary(cityB, ''),
  ];
  scene(
    'mppc',
    'Minimum profitable production cost',
    step(
      'cost',
      'Two Dutch towns face the same minimum profitable production cost per home.',
      3,
      'twinCities',
      [twins, meter('canalWest#1', 0.52, 'A · MPPC {cost}'), meter('canalEast#1', 0.52, 'B · MPPC {cost}')],
      { cost: mppcValues.cost },
      1,
      6
    ),
    step(
      'compare',
      'In A, price is near cost. In B, it is far higher on the same scale.',
      2,
      'twinCities',
      [twins, priceCost],
      mppcValues,
      1,
      6
    ),
    step(
      'constraint',
      'A permits more homes. A restrictive plan keeps B scarce and expensive.',
      3,
      'twinCities',
      [
        twins,
        priceCost,
        crane('canalWest#0', true),
        ghost('canalEast#2'),
        fence('canalEast#2', 'Zoning cap'),
      ],
      mppcValues,
      1,
      6
    )
  );

  scene(
    'builders-oversupply',
    'Consolidation and excess building',
    step('local', 'Independent builders each control a few plots.', 3, 'newbuild', [
      banner('plan#0', 'Bouw A'),
      banner('plan#1', 'Bouw B'),
      banner('plan#3', 'Bouw C'),
      ghost('plan'),
    ]),
    step('merge', 'A single group acquires the smaller builders and their sites.', 2, 'newbuild', [
      giant,
      flows('plan#0', 'plan#1', 'money', 0.63),
      flows('plan#3', 'plan#1', 'money', 0.62),
    ]),
    step(
      'pipeline',
      'The merged group keeps crews working through the boom.',
      3,
      'newbuild',
      [giant, boom, flows('starts#0', 'plan#3', 'goods', 0.68), gain('starts#1', 'Pipeline {homes}')],
      { homes: '120 homes' }
    ),
    step(
      'unsold',
      'Too many homes arrive together. Unsold inventory forces a price cut.',
      2,
      'newbuild',
      [
        bust,
        sign('plan#0', 'TE KOOP'),
        sign('plan#3', 'TE KOOP'),
        up('starts#0', 'Unsold {unsold}'),
        fall('plan#1', 'Price {price}'),
      ],
      { unsold: 36, price: '−14%' }
    )
  );

  scene(
    'vertical-integration',
    'One developer across the value chain',
    step('land', 'One firm banks land before the plan is approved.', 2, 'newbuild', [
      stop,
      fence('plan', 'Land bank · Rijn BV'),
      hot('plan'),
    ]),
    step('develop', 'Its development team draws up a scheme and seeks permission.', 3, 'landChain', [
      land,
      banner('plan#1', 'Rijn · development'),
      crowd('gemeentehuis', 'meeting'),
    ]),
    step('construct', 'An in-house contractor builds on the same land.', 3, 'newbuild', [
      starts,
      banner('plan#1', 'Rijn · construction'),
      flows('starts#1', 'plan#2', 'goods', 0.8),
    ]),
    step(
      'retain',
      'The firm retains the homes and collects rent over time.',
      2,
      'newbuild',
      [
        built,
        flows('plan#3', 'starts#1', 'money', 0.76),
        people('plan', 0.58),
        banner('starts#1', 'Rijn · investment'),
        tag('plan#2', 'Rent {rent}'),
      ],
      { rent: '€1,250/mo' }
    ),
    step(
      'specialists',
      'Specialists can instead buy just one link and contract out the rest.',
      3,
      'newbuild',
      [
        build('plan#0', 'midrise'),
        build('plan#1', 'new', 0.47),
        ghost('plan#3'),
        banner('plan#0', 'Investor'),
        banner('plan#1', 'Contractor'),
        banner('plan#3', 'Land trader'),
        flows('plan#0', 'plan#1', 'money', 0.42),
      ]
    )
  );

  scene(
    'land-residual',
    'Residual land value',
    step(
      'sale',
      'Start with the expected sale price of a finished home.',
      2,
      'newbuild',
      [land, meter('plan#0', 1, 'Sale {price}', 'good')],
      { price: landValues.price }
    ),
    step(
      'subtract',
      'Subtract all non-land costs, including required profit, to find the land budget.',
      3,
      'newbuild',
      [land, residual],
      landValues
    ),
    step(
      'overbid',
      'A bid of €160k exceeds the €120k residual by €40k.',
      2,
      'newbuild',
      [land, residual, meter('plan#3', 0.4, 'Bid {bid}', 'warn')],
      { ...landValues, bid: '€160k' }
    ),
    step(
      'wait',
      'The developer fences the site and waits for the gap to close.',
      3,
      'newbuild',
      [
        stop,
        fence('plan', 'LP > LV · wait'),
        meter('plan#0', 0.3, 'Residual {residual}'),
        meter('plan#3', 0.4, 'Paid {bid}', 'warn'),
      ],
      { residual: '€120k', bid: '€160k' }
    )
  );

  scene(
    'retail-drivers',
    'What reshapes the shopping street?',
    step('ageing', 'An ageing neighbourhood supports nearby daily services.', 1, 'canalWest', [
      people('canalWest', 0.63),
      fresh('core#0'),
      banner('core#0', 'Apotheek · pharmacy'),
      traffic(0.25),
    ]),
    step(
      'households',
      'Smaller households make more frequent convenience purchases.',
      1,
      'shopping',
      [people('core', 0.9), banner('core#1', 'Small baskets'), gain('core#2', 'Visits {visits}')],
      { visits: '+16%' }
    ),
    step(
      'online',
      'Online orders move spending towards delivery and collection points.',
      1,
      'shopping',
      [
        lights('fringe', 0.19),
        flows('fringe#2', 'homes#5', 'goods', 1),
        banner('fringe#2', 'Pakketpunt'),
        fall('core#2', 'Footfall {footfall}'),
      ],
      { footfall: '−20%' }
    ),
    step('experience', 'Food, culture and events draw visitors back to the central street.', 1, 'shopping', [
      lights('core', 1),
      people('core', 1),
      crowd('centre', 'meeting'),
      banner('core#1', 'Cinema'),
      banner('core#2', 'Eetcafé'),
    ]),
    step(
      'anchor',
      'A supermarket anchors the neighbourhood centre and feeds nearby shops.',
      1,
      'eastBank',
      [
        fresh('fringe#3'),
        banner('fringe#3', 'Supermarkt'),
        flows('fringe#3', 'core#3', 'people', 0.68),
        people('fringe#3', 0.55),
        gain('core#3', 'Linked visits {visits}'),
      ],
      { visits: '+12%' }
    )
  );
})(window.CityStage);
