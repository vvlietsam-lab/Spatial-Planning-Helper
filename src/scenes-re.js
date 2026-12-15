/* Real Estate Economics · Utrecht study pack. Load after citystage.js.
   Guided edition · use CityStage 4. All source labels refer to the supplied course brief. */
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
  C.extend({
    buildingTypes: {
      logistics: { floors: 2, height: 2.55, colour: '#486070', trim: '#93e4da' },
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
  // Chapter data below use short location aliases to keep nearby addresses consistent.
  const O = 'front#2',
    D = 'front#1',
    B = 'bank',
    G = 'gemeentehuis',
    H = 'homes#3',
    L = 'homes#0',
    R = 'homes#7',
    U = 'plan#1',
    V = 'plan#3',
    W = 'starts#1',
    K = 'core#2',
    E = 'fringe#1',
    F = 'fringe#4',
    T = 'convert#0',
    Y = 'lot:4:3';
  const { popup, arrow, counter, pulse, spotlight, stamp, tint, pie, bars, legend } = C.callouts;
  const pop = (a, title, body = '') => popup(a, { title, body, icon: 'book' });
  const link = (a, b, label, kind = 'cause') => arrow(a, b, { label, kind });
  const count = (a, to, suffix = '', decimals = 0, prefix = '', from = 0) =>
    counter(a, { from, to, prefix, suffix, decimals });
  const shade = (a, colour, legendLabel) => tint(a, colour, { legendLabel });
  const items = (...rows) =>
    rows.map(([label, value, display, colour], i) => ({
      label,
      value,
      display,
      colour: colour || ['course', 'good', 'warn', 'course2'][i % 4],
    }));
  const inflow = flows(B, O, 'money', 0.8),
    rush = build('plots', 'new', 0.47),
    finish = build('plots', 'new'),
    halt = crane('starts', false),
    dark = lights('offices', 0.12),
    active = lights('offices', 0.98),
    plan = ghost('plan'),
    limits = boundary('westPlan', 'Plan'),
    glow = (a) => highlight(a, 'good'),
    vacant = sign(E, 'TE HUUR'),
    wet = water('downturn', 1.04),
    zone = boundary('known', 'Official floodplain');
  let lesson;
  function chapter(id, title, source, summary) {
    if (lesson) C.define(lesson);
    lesson = { id, title, source, summary, steps: [] };
  }
  // Each line is a narration string followed by callouts and optional beat actions.
  function step(id, label, quadrant, focus, actions, ...lines) {
    const camera = { focus, angle: 19, zoom: 1 };
    if (lesson.id === 'mppc')
      camera.compare = [
        { focus: 'canalWest', title: 'Near MPPC', angle: 23, zoom: 0.85 },
        { focus: 'canalEast', title: 'Regulated coast', angle: 11, zoom: 0.85 },
      ];
    const beats = lines.map(([text, ...parts], i) => ({
      text,
      callouts: parts.filter((a) => Object.hasOwn(C.callouts, a[0])),
      actions: parts.filter((a) => Object.hasOwn(C.actions, a[0])),
      camera: { track: true, angle: [19, 14, 21, 17, 22][i], zoom: [1, 1.1, 1.04, 1.12, 1][i] },
      duration: Math.min(7, Math.max(4.5, text.split(' ').length * 0.34)),
    }));
    lesson.steps.push({ id, label, quadrant, camera, actions, numbers: {}, beats });
  }
  const g07 = 'Geltner et al. 2007',
    g14 = 'Geltner et al. 2014',
    l6 = 'Lecture 6',
    l4 = 'Lecture 4',
    l2 = 'Lecture 2';

  chapter(
    'q4-demand-up',
    'Demand for space rises',
    g07,
    'Follow a rent increase through prices, building and the eventual expansion of supply.'
  );
  step(
    'arrivals',
    'Demand for space',
    1,
    'centralBusiness',
    [people('offices', 0.95), active],
    ['More users want space here. Watch the space market in quadrant I.', pulse(O)],
    ['The existing stock has to meet that extra demand first.', spotlight(O), pop(O, 'Existing space')],
    ['With more demand for the same space, rents rise.', stamp(O, 'RENT ↑'), highlight('front', 'warn')]
  );
  step(
    'values',
    'Capitalising rent',
    2,
    'offices',
    [active, inflow],
    ['In the asset market, buyers value the rent the property can earn.', pulse(O)],
    ['Divide rent by the cap rate to get price.', pop(O, 'Price', 'Rent ÷ cap rate')],
    ['At the same cap rate, higher rent raises the price.', link(O, B, 'Higher value'), highlight(O, 'warn')]
  );
  step(
    'starts',
    'Construction responds',
    3,
    'newbuild',
    [plan],
    ['Higher property prices reach the construction market in III.', link(B, U, 'Price signal')],
    ['Building becomes more attractive as prices rise.', spotlight(U), pop(U, 'New construction'), crane(U, true)],
    ['More projects start, but the new space is still being built.', stamp(U, 'UNDER CONSTRUCTION'), rush]
  );
  step(
    'delivery',
    'Stock adjustment',
    4,
    'newbuild',
    [],
    ['Follow the new construction into the stock adjustment quadrant.', pulse('plan'), rush],
    ['Completion turns construction into additional space.', link(U, V, 'Completion', 'move'), finish],
    ['The available stock has grown in response to demand.', stamp(V, 'STOCK ↑'), finish, glow('plots')]
  );
  step(
    'settle',
    'Replacement-cost rent',
    1,
    'centralBusiness',
    [finish],
    ['The extra stock changes the space market in I.', link(U, O, 'More space')],
    ['The larger supply takes pressure off rents.', pop(O, 'Rent pressure eases'), pulse(O)],
    ['In the long run rent moves back towards replacement-cost rent.', stamp(O, 'TOWARDS REPLACEMENT COST')]
  );

  chapter(
    'q4-demand-down',
    'Telework and office demand',
    'Bergeaud et al. 2023',
    'Telework reduced office demand while transactions stayed unchanged.'
  );
  step(
    'telework',
    'Office demand shifts',
    1,
    'offices',
    [dark, people('offices', 0.1)],
    ['Telework reduces the demand for office space in I.', spotlight(O), pop(O, 'Less office demand')],
    ['More offices stand vacant as users need less space.', stamp(D, 'VACANT'), sign(O, 'TE HUUR')],
    [
      'Retail was unaffected. The demand shift was specific to offices.',
      shade('front', 'course', 'Offices'),
      pop(K, 'Retail unchanged'),
    ]
  );
  step(
    'markdown',
    'Office valuations',
    2,
    'offices',
    [dark],
    ['Office valuations fell as demand for space weakened.', stamp(O, 'VALUE ↓')],
    ['The price fall fits an expected shock lasting about 16 years.', count(O, 16, ' years', 0, '≈ ')],
    [
      'Transaction volume stayed unchanged, consistent with a demand shift.',
      pop(B, 'Transactions', 'Unchanged'),
      spotlight(B),
    ]
  );
  step(
    'retreat',
    'Fewer starts',
    3,
    'newbuild',
    [halt],
    ['Lower office values weaken the incentive to build in III.', link(O, U, 'Lower valuations')],
    ['Office construction fell by about 20%.', count(W, -20, '%', 0, '≈ ')],
    [
      'The contraction concerns construction, while transaction volume held steady.',
      stamp(W, 'LESS BUILDING'),
      pulse('starts'),
    ]
  );
  step(
    'sticky-stock',
    'Vacant office stock',
    4,
    'offices',
    [dark, halt, sign(O, 'TE HUUR')],
    ['Stock adjustment concerns the space already standing here.', spotlight(O)],
    ['Lower construction means fewer additions to that stock.', link(U, O, 'Fewer additions')],
    ['The office demand shock shows up in higher vacancy.', stamp(D, 'VACANCY ↑'), lights(D, 0)]
  );

  chapter(
    'capital-qe',
    'Bond purchases and property values',
    'Lecture 4 · Lizieri',
    'Bond buying can raise asset prices even when demand for space stays the same.'
  );
  step(
    'bids',
    'Search for yield',
    2,
    'offices',
    [inflow],
    [
      'The ECB buys bonds. Bond yields fall as more capital and credit become available.',
      pop(B, 'ECB', 'Bond purchases'),
      pulse(B),
    ],
    [
      'Investors search for yield. Lizieri links excess global capital to lower rates and higher asset prices.',
      link(B, O, 'Search for yield', 'flow'),
    ],
    [
      'In II the cap rate falls, so dividing the same rent by that rate gives a higher price.',
      pop(O, 'Price ↑', 'Same rent ÷ lower cap rate'),
      highlight(O, 'warn'),
    ]
  );
  step(
    'pipeline',
    'Investment and building',
    3,
    'newbuild',
    [plan],
    ['Higher prices make construction more attractive.', link(B, U, 'Capital', 'flow')],
    ['The asset market now stimulates new building in III.', pulse(U), crane(U, true)],
    ['Construction increases even though space demand is stable.', stamp(U, 'BUILDING ↑'), rush]
  );
  step(
    'expansion',
    'More stock',
    4,
    'newbuild',
    [],
    ['Construction feeds the stock adjustment process in IV.', pulse(W), rush],
    ['Completed buildings add to the existing stock.', link(W, U, 'Delivery', 'move'), finish],
    ['Space supply has grown without a matching increase in demand.', stamp(U, 'STOCK ↑'), finish, glow('plots')]
  );
  step(
    'oversupply',
    'Excess space',
    1,
    'offices',
    [finish, dark],
    ['More space competes for unchanged demand in I.', link(U, O, 'Extra supply')],
    ['A larger share of space stands vacant.', stamp(O, 'VACANCY ↑'), sign(D, 'TE HUUR')],
    [
      'Oversupply pushes rents down, reversing the initial upward pressure on values.',
      pop(O, 'Rent ↓', 'More space for the same demand'),
    ]
  );

  chapter(
    'costs-up',
    'Construction costs rise',
    'Lecture 6 · Exam example',
    'Higher costs reduce building at every price and eventually raise rents and prices.'
  );
  step(
    'pause',
    'Cost shock',
    3,
    'newbuild',
    [crane('starts', 'stop')],
    [
      'Dutch construction costs roughly doubled between 2000 and 2023.',
      pop(W, '2000–2023', 'Costs roughly doubled'),
    ],
    ['At a given property price, higher costs leave less scope to build.', spotlight(W)],
    ['In III, less construction takes place at every price.', stamp(U, 'BUILDING ↓'), halt]
  );
  step(
    'withdrawals',
    'Stock shrinks',
    4,
    'west',
    [halt],
    ['Less construction reaches the stock adjustment quadrant.', pulse(W)],
    ['New building no longer replaces all the withdrawn space.', link(W, Y, 'Too little replacement'), demolish(Y)],
    ['Withdrawals exceed additions, so total stock shrinks.', stamp(Y, 'STOCK ↓'), demolish(Y)]
  );
  step(
    'scarcity',
    'Scarcity rent',
    1,
    'offices',
    [halt, demolish(Y)],
    ['The space market now has less stock to offer.', link(Y, O, 'Less space')],
    ['Scarcer space puts upward pressure on rent.', pulse(O, 'warn')],
    ['Rent rises in I after the cost shock in III.', stamp(O, 'RENT ↑')]
  );
  step(
    'repricing',
    'Value of existing space',
    2,
    'offices',
    [halt, demolish(Y)],
    ['Higher rents enter the asset market in II.', link(O, B, 'Rent ↑')],
    ['Value depends on rent divided by the cap rate.', pop(B, 'Capitalisation', 'Price = rent ÷ cap rate')],
    [
      'At an unchanged cap rate, the rent increase raises property prices.',
      stamp(O, 'PRICE ↑'),
      highlight(O, 'warn'),
    ]
  );

  const grade = label('offices', 'original');
  chapter(
    'energy-label',
    'Office energy labels',
    'Lecture 5 · Kok & Jennen 2012',
    'Energy standards affect which offices can be used, while labels and location relate to rent.'
  );
  step(
    'closure',
    'Minimum label C',
    4,
    'offices',
    [grade],
    ['Since 2023, offices of at least 100 m² need label C or better.', pop(O, '≥ 100 m²', 'Minimum C since 2023')],
    ['A label D or worse falls below that minimum.', shade('inefficient', 'warn', 'D–G · below minimum')],
    [
      'The rule limits usable office stock in IV.',
      stamp(D, 'BELOW C'),
      grey('inefficient', 1),
      lights('inefficient', 0),
    ]
  );
  step(
    'compliant',
    'Rent and efficiency',
    1,
    'offices',
    [grade],
    [
      'Compare office rents across energy labels in the space market.',
      shade('efficient', 'good', 'A–C'),
      shade('inefficient', 'warn', 'D–G'),
    ],
    [
      'Kok and Jennen found rents about 6–6.5% lower for offices rated D or worse.',
      pop(D, 'D or worse', 'Rent ≈ 6–6.5% lower'),
    ],
    [
      'Each extra kilometre from a train station was associated with about 13% lower rent.',
      pop(O, 'Station distance', '≈ 13% lower rent per km'),
    ]
  );
  step(
    'spread',
    'Rent and asset value',
    2,
    'offices',
    [grade],
    ['A rent difference matters when buyers capitalise income in II.', pulse('brown', 'warn')],
    ['Compare the offices at the same cap rate.', link(D, 'green#1', 'Compare rents')],
    [
      'Lower rent then implies a lower value. The measured discount was on rent.',
      pop(D, 'Rent ≈ 6–6.5% lower', 'Value = rent ÷ cap rate'),
    ]
  );
  step(
    'retrofit',
    'Energy standards over time',
    3,
    'offices',
    [grade],
    ['EPBD IV dates from 2024. Follow the minimum standards over time.', pop(O, 'EPBD IV', '2024')],
    ['The minimums for 2030 and 2033 matter for construction planning.', link(D, O, '2030 → 2033')],
    ['The longer-term target is emission-free buildings by 2050.', stamp(O, '2050 TARGET'), scaffold(O)]
  );

  chapter(
    'zoning-inelastic',
    'Housing supply and regulation',
    'CPB 2017 · Glaeser & Gyourko 2018',
    'When supply responds weakly, regulation can leave less housing and more volatile prices.'
  );
  step(
    'pressure',
    'Supply elasticity',
    1,
    'centralBusiness',
    [],
    [
      'Supply elasticity describes how strongly supply responds to prices.',
      pop(O, 'Supply elasticity', 'How much does supply respond?'),
    ],
    ['The Netherlands had a supply elasticity of 0.10 over 1995–2007.', count(O, 0.1, '', 2, 'NL ')],
    ['That weak response limits how much extra space can meet demand.', spotlight(O), stamp(O, 'LOW ELASTICITY')]
  );
  step(
    'permits',
    'Institutional constraints',
    3,
    'newbuild',
    [limits, plan],
    [
      'CPB attributes the Dutch supply response to institutions.',
      pop(G, 'Institutions', 'Rules shape construction'),
    ],
    [
      'Compare supply elasticities in the Netherlands, the UK and Germany for 1995–2007.',
      bars(U, items(['Netherlands', 0.1, '0.10'], ['UK', 0.93], ['Germany', 1.54])),
    ],
    ['The Dutch construction response was the weakest of the three.', stamp(U, 'NL · 0.10'), queue('plan')]
  );
  step(
    'limited',
    'A smaller stock',
    4,
    'newbuild',
    [limits, plan],
    ['Regulation can restrict additions to housing stock.', pulse('plan')],
    [
      'The outlines show space that has yet to become stock.',
      pop(V, 'Potential space', 'Unbuilt volume'),
      spotlight(V),
    ],
    ['Glaeser and Gyourko link regulation to a smaller housing stock.', stamp(U, 'SMALLER STOCK')]
  );
  step(
    'gap',
    'Higher and more volatile prices',
    2,
    'offices',
    [],
    ['A smaller stock leaves less scope to absorb demand changes.', pulse(O)],
    ['Regulated markets have higher housing prices.', stamp(H, 'HIGHER PRICES'), highlight('homes', 'warn')],
    [
      'Prices are also more volatile when supply responds weakly.',
      pop(H, 'Price volatility', 'Larger price swings'),
    ]
  );
  chapter(
    'stalled-sites',
    'Why zoned land can stay empty',
    l6,
    'Planning capacity alone cannot turn a site into completed homes.'
  );
  step(
    'zoned',
    'Plan capacity',
    3,
    'newbuild',
    [limits, plan],
    ['This site has space for housing in the plan.', spotlight(U), pop(U, 'Plan capacity')],
    ['Construction needs that capacity before it can proceed.', pulse('plan')],
    ['Capacity alone cannot guarantee that homes will be built.', stamp(U, 'PLANNED ONLY')]
  );
  step(
    'barriers',
    'Procedures and site problems',
    3,
    'newbuild',
    [plan],
    ['Policies and procedures can hold up construction.', pop(U, 'Procedural delay'), queue(U)],
    ['Protected species are one example of a procedural barrier.', stamp(U, 'PROTECTED SPECIES'), fence(U, '')],
    [
      'A problem with the site itself can also prevent a start.',
      link(U, V, 'Another barrier'),
      fence(V, 'Site problem'),
    ]
  );
  step(
    'overpaid',
    'Financial feasibility',
    2,
    'newbuild',
    [plan],
    ['A project also needs to be financially feasible.', pop(U, 'Feasibility', 'Can the project cover its costs?')],
    ['Compare the land price with the residual land value.', link(U, V, 'Land price vs value')],
    [
      'Overbidding leaves the land price above that value and can stall development.',
      stamp(V, 'LP > LV'),
      fence(V, ''),
    ]
  );
  step(
    'release',
    'Land banking',
    3,
    'newbuild',
    [plan],
    ['A landowner may be unwilling to build, or willing but unable.', pop(U, 'Landowner', 'Willing and able?')],
    [
      'In Rijnenburg, Utrecht, BPD owns 18%, Amvest 8% and Bouwinvest 7%.',
      bars(U, items(['BPD', 18, '18%'], ['Amvest', 8, '8%'], ['Bouwinvest', 7, '7%'])),
    ],
    [
      'Land banking lets owners release sites gradually, slowing construction.',
      link(U, V, 'Gradual release', 'move'),
      build(U, 'new', 0.3),
    ]
  );

  chapter(
    'hysteresis',
    'The lasting effects of a crisis',
    l6,
    'Construction capacity can fall quickly and take much longer to recover.'
  );
  step(
    'crash',
    'The post-2008 shock',
    2,
    'newbuild',
    [halt],
    ['After 2008, permits fell by more than half.', pop(W, 'Permits', 'Down by more than half')],
    ['A sharp contraction can damage construction capacity.', spotlight(W), crane(W, 'stop')],
    ['This loss of capacity helps explain hysteresis, a lasting effect of the shock.', stamp(W, 'CAPACITY LOST')]
  );
  step(
    'recovery',
    'A slow recovery',
    2,
    'newbuild',
    [halt, plan],
    ['Permit numbers recovered only slowly after the fall.', pop(U, 'Permit recovery', 'Slow after the fall')],
    ['A recovery in the market still faces the loss of construction capacity.', pulse(W)],
    ['Hysteresis means the earlier downturn still shapes what can be built.', stamp(U, 'CAPACITY CONSTRAINT')]
  );
  step(
    'lag',
    'Construction capacity',
    3,
    'newbuild',
    [plan],
    ['Construction needs workers to restore capacity.', pulse(W)],
    [
      'Job vacancies and higher wages signal the strain on capacity.',
      pop(W, 'Construction labour', 'Vacancies and higher wages'),
    ],
    ['Supply therefore recovers more slowly than it fell.', stamp(U, 'SLOW RETURN'), build(U, 'new', 0.28)]
  );
  step(
    'shortage',
    'Asymmetric elasticity',
    1,
    'newbuild',
    [plan],
    ['A sharp fall in supply can leave less space available.', spotlight(U)],
    ['A recovery in demand meets supply that is still slow to respond.', link(W, U, 'Capacity lags')],
    [
      'This difference between contraction and recovery is asymmetric elasticity.',
      pop(U, 'Asymmetry', 'Fast fall · slow recovery'),
    ]
  );

  chapter(
    'transformation',
    'From offices to homes',
    l6,
    'Compare what housing can sell for with the value and costs of each conversion route.'
  );
  step(
    'empty',
    'A change of use',
    1,
    'convert',
    [lights(T, 0)],
    ['Consider this office as a candidate for housing.', spotlight(T), pop(T, 'Office or housing?')],
    ['The building and its location shape the transformation decision.', pulse(T)],
    ['Compare the two uses in their respective markets.', link(T, 'convert#1', 'Alternative use', 'move')]
  );
  step(
    'convert',
    'Conversion threshold',
    2,
    'convert',
    [],
    ['Start with the value of the office in the asset market.', pop(T, 'Office value')],
    [
      'Add the cost of transforming the building into homes.',
      pop(T, 'Required price', 'Office value + transformation cost'),
      scaffold(T),
    ],
    [
      'Conversion is feasible when the house price meets or exceeds this sum.',
      stamp(T, 'CONVERT'),
      convert(T, 'housing'),
    ]
  );
  step(
    'rebuild',
    'Demolition and construction',
    3,
    'convert',
    [],
    ['A second route removes the office before building housing.', spotlight(T), demolish(T)],
    [
      'Add demolition and construction costs to the office value.',
      pop(T, 'Rebuild threshold', 'Office value + demolition + construction'),
      build(T, 'housing', 0.34),
    ],
    [
      'The house price must cover that full sum for rebuilding to be feasible.',
      stamp(T, 'REBUILD'),
      build(T, 'housing'),
    ]
  );
  step(
    'move-in',
    'Change in the stock',
    4,
    'convert',
    [convert(T, 'housing')],
    ['A completed transformation changes the mix of space in IV.', pulse(T)],
    [
      'The same location now supplies housing in place of office space.',
      pop(T, 'Office → housing'),
      people('convert', 0.9),
    ],
    ['Which route works depends on the building, the location and the market.', stamp(T, 'HOUSING'), glow(T)]
  );

  chapter(
    'retail-agglomeration',
    'The geography of shop closures',
    'Kickert et al. 2020',
    'Closures concentrate in less central, less connected locations with fewer shops nearby.'
  );
  step(
    'footfall',
    'Retail agglomeration',
    1,
    'shopping',
    [people('core', 1), people('fringe', 0.1)],
    ['Agglomeration describes the clustering of shops in a place.', shade('core', 'good', 'Clustered shops')],
    ['Compare that central cluster with more isolated shops.', link(K, E, 'Less clustering', 'move')],
    ['Closures concentrate where shops are less clustered.', stamp(E, 'CLOSURE RISK')]
  );
  step(
    'online',
    'Centrality and connections',
    1,
    'shopping',
    [lights('fringe', 0.2)],
    ['Location matters in the retail space market.', spotlight(E)],
    ['Closures concentrate in less central locations.', stamp(E, 'LESS CENTRAL'), lights(E, 0)],
    ['Less connected locations also face more closures.', pop(F, 'Connectivity', 'Fewer connections'), lights(F, 0)]
  );
  step(
    'adapt',
    'The changing retail stock',
    4,
    'shopping',
    [lights('fringe', 0)],
    ['In The Hague, the number of establishments fell by 50%.', count(E, -50, '%', 0, 'The Hague ')],
    [
      'The fall was 68% in Birmingham and 87% in Detroit.',
      bars(K, items(['The Hague', 50, '−50%'], ['Birmingham', 68, '−68%'], ['Detroit', 87, '−87%'])),
    ],
    [
      'Across the retail stock, centrality, clustering and connections help explain where closures concentrate.',
      shade('core', 'good', 'More clustered'),
      shade('fringe', 'warn', 'Less clustered'),
    ]
  );

  chapter(
    'rental-sell-off',
    'Rental homes for sale',
    'Capital Value 2026 · Lecture 2',
    'Individual sales move homes between tenures and change the supply available to renters.'
  );
  step(
    'for-sale',
    'Investor sales',
    2,
    'rental',
    [sign('sell', 'TE KOOP')],
    ['The Dutch housing stock totals 8.27 million homes.', count(H, 8.27, ' million', 2)],
    [
      'Owner-occupiers account for 57%, housing associations 28.2% and investors 14%.',
      bars(H, items(['Owner-occupied', 57, '57%'], ['Associations', 28.2, '28.2%'], ['Investors', 14, '14%'])),
    ],
    ['Investors sold 26,180 homes one by one on the asset market.', count(H, 26180, ' sold'), pulse('sell')]
  );
  step(
    'tenure',
    'Rental supply',
    4,
    'rental',
    [],
    [
      'A sale to an owner-occupier removes a home from rental supply.',
      link(L, H, 'Tenure change', 'move'),
      stamp(L, 'SOLD'),
    ],
    ['Among developers, 44% switched from rental to owner-occupied homes.', count(H, 44, '% of developers')],
    ['Meanwhile, €27 billion of investor capital was waiting.', count(B, 27, ' billion', 0, '€')]
  );
  step(
    'remaining',
    'Non-regulated rents',
    1,
    'rental',
    [glow('keep')],
    ['In 2025 supply fell by 22% in the non-regulated rental market.', count(H, -22, '% supply')],
    ['Fewer homes were available to renters in this segment.', spotlight('keep')],
    ['Non-regulated rents rose by 7.7% in 2025.', count(H, 7.7, '% rent', 1, '+')]
  );

  chapter(
    'flood-shock',
    'Flood risk and new information',
    'Holtermans et al. 2024',
    'A flood can reveal risk even outside the official floodplain.'
  );
  step(
    'inundation',
    'Exposure of existing stock',
    4,
    'downturn',
    [zone],
    ['Locate the official floodplain within the existing stock.', pulse('known')],
    [
      'Floodwater can also reach properties outside the mapped zone.',
      link('known', 'surprise', 'Beyond the line', 'move'),
      wet,
    ],
    ['Unexpected exposure gives the market new information about risk.', stamp('surprise', 'NEW NEWS'), wet]
  );
  step(
    'new-news',
    'Price effects after flooding',
    2,
    'downturn',
    [wet, zone],
    ['Prices fell 4.9% after Hurricane Harvey.', count('known', -4.9, '%', 1, 'Harvey ')],
    [
      'After Hurricane Sandy the fall was 8.1%.',
      bars('surprise', items(['Harvey', 4.9, '−4.9%'], ['Sandy', 8.1, '−8.1%'])),
    ],
    [
      'The largest falls were outside the official floodplain, where the risk was new news.',
      spotlight('surprise'),
      pop('surprise', 'Outside', 'Largest price fall'),
    ]
  );
  step(
    'risk',
    'Two transmission channels',
    2,
    'downturn',
    [zone],
    ['In New York the risk premium raised cap rates.', stamp('known', 'CAP RATE ↑')],
    [
      'A higher cap rate reduces asset value at the same rent.',
      pop('known', 'New York', 'Same rent ÷ higher cap rate'),
    ],
    [
      'In Texas the space demand channel showed up in lower occupancy.',
      stamp('surprise', 'TEXAS · OCCUPANCY ↓'),
      lights('surprise', 0.13),
    ]
  );

  chapter(
    'market-clearing',
    'Long-run equilibrium',
    g14,
    'The four markets fit together when construction just replaces withdrawals.'
  );
  step(
    'rent',
    'Space market feedback',
    1,
    'centre',
    [trace(1)],
    ['Start the four-quadrant model with rent in the space market.', pop(K, 'I · Rent')],
    ['When supply exceeds demand, rents fall.', stamp(K, 'RENT ↓')],
    ['This rent adjustment starts a negative feedback loop.', link(K, B, 'Lower rent')]
  );
  step(
    'capitalise',
    'The asset market link',
    2,
    'centre',
    [trace(2)],
    ['The asset market translates rent into price.', link(K, B, 'Capitalisation')],
    [
      'Divide the rent by the cap rate to close this side of the rectangle.',
      pop(B, 'II · Price', 'Rent ÷ cap rate'),
    ],
    ['At a fixed cap rate, lower rent gives a lower price.', stamp(B, 'PRICE ↓')]
  );
  step(
    'replace',
    'Replacement construction',
    3,
    'centre',
    [trace(3)],
    ['Lower prices lead to less construction in III.', link(B, U, 'Less building')],
    [
      'Less building helps correct oversupply. That is negative feedback.',
      pop(U, 'Negative feedback', 'The imbalance shrinks'),
    ],
    ['Positive feedback instead reinforces the change and can create a spiral.', stamp(U, 'REINFORCING LOOP')]
  );
  step(
    'balance',
    'The rectangle closes',
    4,
    'centre',
    [trace(4)],
    ['In equilibrium, construction just replaces withdrawals.', pop(K, 'Additions = withdrawals')],
    ['The two flows cancel, keeping the stock constant.', stamp(K, 'CONSTANT STOCK')],
    [
      'The unchanged stock links back to rent and closes the four-quadrant rectangle.',
      pulse(K),
      pop(K, 'IV → I', 'Equilibrium'),
    ]
  );

  chapter('idle', 'December evening', '', '');
  step('evening', 'Evening on the canal', null, 'centre', []);

  chapter(
    'special-good',
    'Why real estate is a special good',
    'Lecture 1',
    'Immobility and longevity shape how property is traded and supplied.'
  );
  step(
    'fixed',
    'Immobility and heterogeneity',
    4,
    'canalWest',
    [],
    ['A building is fixed to a particular location.', spotlight(L), stamp(L, 'IMMOBILE')],
    [
      'A building elsewhere has a different location, even if it looks similar.',
      link(L, H, 'Different sites', 'move'),
    ],
    ['That makes the property stock heterogeneous.', pop(H, 'Heterogeneity', 'Locations differ')]
  );
  step(
    'asset',
    'Longevity and ownership',
    2,
    'canalWest',
    [],
    ['Real estate lasts a long time.', spotlight(L)],
    ['A long-lived building can change owners while remaining in place.', stamp(L, 'SOLD')],
    ['Trading ownership of that durable property creates an asset market.', link(B, L, 'Ownership', 'flow')]
  );
  step(
    'thin',
    'A thin market',
    2,
    'rental',
    [],
    [
      'Few transactions make the property market thin and less transparent.',
      pop(L, 'Thin market', 'Few observed prices'),
    ],
    ['When sale prices are scarce, participants rely on valuations and intermediaries.', link(L, H, 'Valuation')],
    ['Limited transparency also leaves room for opportunism.', stamp(H, 'LIMITED INFORMATION')]
  );
  step(
    'slow',
    'Inelastic supply',
    1,
    'rental',
    [],
    ['Space is tied to its location, so buildings cannot move to meet demand elsewhere.', pulse(L)],
    ['Long-lived buildings also remain part of the existing stock.', spotlight('homes')],
    ['These features make the supply of space inelastic.', pop(H, 'Inelastic supply', 'A weak supply response')]
  );

  chapter(
    'segmentation',
    'Local rents and capital markets',
    g07,
    'The space market is segmented by place and use, while assets trade within the capital market.'
  );
  step(
    'submarkets',
    'Functional segmentation',
    1,
    'cityCore',
    [],
    [
      'Housing and offices meet different needs in the space market.',
      shade('homes', 'good', 'Housing'),
      shade('front', 'course', 'Offices'),
    ],
    [
      'Retail and logistics are distinct functional segments too.',
      pop(K, 'Other segments', 'Retail and logistics'),
    ],
    ['A space market therefore depends on the use of the property.', stamp(K, 'FUNCTION MATTERS')]
  );
  step(
    'local',
    'Geographic segmentation',
    1,
    'rental',
    [],
    ['A space market is also local.', spotlight(L)],
    [
      'Compare housing at different locations to isolate geographic segmentation.',
      link(L, R, 'Same use, different place', 'move'),
    ],
    ['Location and function together define the relevant space market.', pop(R, 'Local segment', 'Place + use')]
  );
  step(
    'global',
    'Capital market integration',
    2,
    'investors',
    [inflow],
    ['Switch from using the space to investing in the asset.', pulse(B)],
    ['The property asset market is integrated with the capital market.', link(B, O, 'Investment', 'flow')],
    ['Capital can connect properties across local space markets.', link(B, H, 'Capital', 'flow')]
  );
  chapter(
    'kinked-supply',
    'The kink in housing supply',
    'Geltner et al. 2007, p. 8',
    'Growth and decline have very different effects on rents because the existing stock persists.'
  );
  step(
    'upswing',
    'The replacement-cost threshold',
    1,
    'rental',
    [],
    ['When demand grows against a fixed stock, rent rises.', stamp(H, 'RENT ↑')],
    [
      'The flat part of the supply curve is at replacement-cost rent.',
      pop(H, 'Supply curve', 'Flat at replacement-cost rent'),
    ],
    [
      'For a cost of $200/SF and a rate of 8%, replacement-cost rent is $16/SF.',
      pop(H, '$200/SF × 8%', 'Replacement rent = $16/SF'),
    ]
  );
  step(
    'delivery',
    'Construction absorbs growth',
    4,
    'newbuild',
    [],
    ['At replacement-cost rent, new buildings can add space.', pulse(U), rush],
    ['New construction increases the stock available to meet demand.', link(W, U, 'New space', 'move'), finish],
    [
      'Growth therefore brings little long-run increase in real rent.',
      pop(U, 'Rent settles', 'Towards replacement-cost rent'),
      finish,
    ]
  );
  step(
    'downswing',
    'Demand declines',
    1,
    'newbuild',
    [finish],
    ['Now demand falls while the buildings remain.', pulse('plan')],
    ['At the existing stock the supply curve is vertical.', pop(U, 'Vertical supply', 'Existing stock stays')],
    ['Rent absorbs the shock and can fall quickly and severely.', stamp(U, 'RENT ↓'), lights('plots', 0.1)]
  );
  step(
    'kink',
    'Asymmetric supply',
    4,
    'newbuild',
    [finish],
    [
      'The kink joins vertical supply at the existing stock to flat supply at replacement-cost rent.',
      pop(U, 'The kink', 'Vertical meets horizontal'),
    ],
    ['Growth can bring new construction and a larger stock.', pulse('plots')],
    ['Decline leaves that stock in place, so rents fall much more sharply.', stamp(V, 'STOCK REMAINS')]
  );

  chapter(
    'boom-bust',
    'How a boom sets up a bust',
    g14,
    'Myopic forecasts can turn capital inflows into more building than the space market can absorb.'
  );
  step(
    'expectations',
    'Capital inflow',
    2,
    'offices',
    [inflow],
    ['Capital enters the property asset market.', link(B, O, 'Inflow', 'flow')],
    ['An inflow can push property prices higher.', stamp(O, 'PRICE ↑')],
    [
      'Myopic forecasts project the current boom forward.',
      pop(O, 'Myopic forecast', 'The boom continues in the forecast'),
    ]
  );
  step(
    'reinforce',
    'Positive feedback',
    2,
    'centralBusiness',
    [inflow],
    ['Rising prices make the optimistic forecast look plausible.', pulse(O)],
    ['Optimism encourages more investment in the boom.', link(B, D, 'More investment', 'flow')],
    ['The response reinforces the initial change. This is positive feedback.', stamp(D, 'REINFORCING LOOP')]
  );
  step(
    'rush',
    'Building boom',
    3,
    'newbuild',
    [rush],
    ['The capital inflow now affects construction in III.', link(B, U, 'Finance', 'flow')],
    ['Builders act on forecasts that extend the boom.', pulse('plots')],
    [
      'If many projects go ahead, construction can exceed what users need.',
      pop(U, 'Oversupply risk', 'Many projects under way'),
    ]
  );
  step(
    'late',
    'Supply arrives',
    4,
    'newbuild',
    [finish],
    ['Completed projects enter the stock together.', glow('plots'), pulse('plan')],
    ['The expanded stock can exceed demand for space.', stamp(U, 'EXCESS SPACE')],
    ['Oversupply puts downward pressure on rent.', pop(U, 'Rent pressure', 'Too much space'), lights('plots', 0.2)]
  );
  step(
    'correction',
    'Negative feedback',
    2,
    'newbuild',
    [finish],
    ['Falling rents reduce asset prices at the same cap rate.', link(U, B, 'Lower rent')],
    [
      'Lower prices weaken the incentive to build. This is negative feedback.',
      pop(U, 'Negative feedback', 'Less new building'),
    ],
    ['Myopic investment during the boom helped create the bust.', stamp(U, 'CORRECTION')]
  );

  chapter(
    'interest-up',
    'A higher cap rate',
    l4,
    'A rise in the cap rate can stop building even before rents change.'
  );
  step(
    'baseline',
    'Hold rent constant',
    2,
    'centralBusiness',
    [],
    ['Start with a fixed rent in the asset market.', spotlight(O), stamp(O, 'RENT HELD FIXED')],
    ['The cap rate is the denominator in the price calculation.', pop(O, 'Price', 'Rent ÷ cap rate')],
    ['Raise the cap rate while leaving the rent unchanged.', stamp(B, 'CAP RATE ↑')]
  );
  step(
    'reprice',
    'Price falls',
    2,
    'centralBusiness',
    [],
    ['The property still earns the same rent.', pop(O, 'Rent unchanged')],
    ['Dividing by a larger cap rate produces a smaller value.', link(B, O, 'Higher cap rate')],
    ['The price drop starts in the asset market in II.', stamp(O, 'PRICE ↓')]
  );
  step(
    'halt',
    'The construction threshold',
    3,
    'newbuild',
    [plan],
    ['Compare the lower property price with the cost of construction.', link(O, U, 'Lower price')],
    ['Below cost the price cannot cover new building.', pop(W, 'Price < cost'), crane(W, 'stop')],
    ['Construction stops in III.', stamp(W, 'STOPPED'), halt]
  );
  step(
    'tight',
    'Later rent pressure',
    1,
    'offices',
    [halt],
    ['With building at a standstill the stock stagnates.', stamp(W, 'STOCK STAGNATES')],
    ['The space market has no extra supply from construction.', link(W, O, 'No additions')],
    ['Rents rise later, after the initial asset market shock.', stamp(O, 'RENT ↑')]
  );

  chapter(
    'valuation',
    'Three approaches to value',
    'Lecture 5',
    'A valuer can examine income, transactions or replacement costs to assess market value.'
  );
  step(
    'visit',
    'The market value test',
    1,
    'centralBusiness',
    [],
    [
      'Start at the property and identify the rent it earns in the space market.',
      spotlight(O),
      pop(O, 'Rental income'),
    ],
    ['Market value assumes a willing buyer and seller dealing at arm’s length.', link(D, O, 'Willing parties')],
    ['The property must be properly marketed and neither party compelled to transact.', stamp(O, 'NO COMPULSION')]
  );
  step(
    'income',
    'Income approach',
    2,
    'centralBusiness',
    [],
    [
      'Direct capitalisation divides net operating income, or NOI, by the cap rate.',
      pop(O, 'Value', 'NOI ÷ cap rate'),
    ],
    ['An NOI of 500,000 divided by 5% gives a value of 10,000,000.', count(O, 10000000, '', 0, 'Value ')],
    [
      'The discounted cash flow approach also accounts for the exit value.',
      pop(O, 'DCF', 'Cash flows + exit value'),
    ]
  );
  step(
    'sales',
    'Comparative approach',
    2,
    'offices',
    [glow('comparables')],
    ['The comparative approach uses transactions as evidence of value.', pulse('comparables')],
    ['Look for transactions involving comparable properties.', stamp('front#0', 'COMPARABLE SALE')],
    ['Compare those transactions with the office being valued.', link('front#3', O, 'Sales evidence')]
  );
  step(
    'cost',
    'Cost approach',
    2,
    'offices',
    [],
    ['The cost approach starts with the cost of rebuilding the property.', spotlight(O), pop(O, 'Rebuild cost')],
    ['Deduct technical, economic and functional depreciation.', stamp(O, '− DEPRECIATION')],
    [
      'Add land value to complete the cost approach, used for special or incourant property.',
      pop(O, 'Special property', 'Rebuild cost − depreciation + land'),
    ]
  );
  step(
    'report',
    'Price, cost, value and worth',
    2,
    'centralBusiness',
    [],
    ['Keep the observed transaction price separate from the cost of rebuilding.', link(D, O, 'Price vs cost')],
    [
      'Market value asks what willing parties would agree after proper marketing.',
      pop(O, 'Market value', 'Arm’s length · no compulsion'),
    ],
    [
      'Distinguish that market value from what the property is worth to a particular buyer.',
      stamp(O, 'VALUE ≠ WORTH'),
    ]
  );

  chapter(
    'four-asset-markets',
    'Four routes into real estate',
    'Lecture 4 · Hudson-Wilson et al. 2005 · Van Gool 2016',
    'Investors can hold real estate through private or public equity and debt.'
  );
  step(
    'equity',
    'Equity investments',
    2,
    'offices',
    [inflow],
    [
      'Private equity means investing in real property itself.',
      spotlight(O),
      pop(O, 'Private equity', 'Real property'),
    ],
    ['Public equity gives exposure through REIT shares.', pop(D, 'Public equity', 'REIT shares')],
    [
      'Both routes are equity investments in the asset market.',
      shade(O, 'good', 'Private equity'),
      shade(D, 'course', 'Public equity'),
    ]
  );
  step(
    'debt',
    'Debt investments',
    2,
    'offices',
    [],
    ['Bank loans are the private debt route into real estate.', link(B, O, 'Bank loan', 'flow')],
    ['Public debt includes CMBS, RMBS and bonds.', pop(B, 'Public debt', 'CMBS · RMBS · bonds')],
    [
      'Combining the equity and debt routes gives four real estate asset markets.',
      legend(items(['Private equity'], ['Public equity'], ['Private debt'], ['Public debt'])),
    ]
  );
  step(
    'mix',
    'Reasons to hold property',
    2,
    'offices',
    [inflow],
    [
      'Hudson-Wilson and colleagues identify lower portfolio risk and competitive returns as reasons to hold real estate.',
      pop(B, 'Portfolio goals', 'Risk reduction · competitive return'),
    ],
    [
      'Inflation hedging and reflecting the investment universe are two more motives.',
      link(B, O, 'Portfolio allocation', 'flow'),
    ],
    ['Strong cash flow completes the five reasons.', stamp(O, 'CASH FLOW')]
  );
  step(
    'shock',
    'Portfolio risk and return',
    2,
    'offices',
    [],
    ['Diversification depends on how returns move together.', pulse('front')],
    [
      'Real estate’s correlation was −0.050 with stocks and 0.375 with bonds.',
      bars(O, items(['Stocks', -0.05, '−0.050'], ['Bonds', 0.375, '0.375'])),
    ],
    [
      'For 1995–2015, Van Gool reports Sharpe ratios of 0.9 for real estate, 0.7 for bonds and 0.3 for stocks.',
      bars(O, items(['Real estate', 0.9], ['Bonds', 0.7], ['Stocks', 0.3])),
    ]
  );

  const debtMix = pie(O, items(['Equity', 30], ['Debt', 70]));
  chapter(
    'leverage',
    'Leverage magnifies gains and losses',
    l4,
    'Subtract the same debt obligation from two alternative property values to see what equity receives.'
  );
  step(
    'purchase',
    'Financing the purchase',
    2,
    'offices',
    [inflow],
    ['Start with 30 of equity in the investment.', count(O, 30, ' equity')],
    ['Borrow another 70 to complete the purchase.', link(B, O, 'Debt 70', 'flow')],
    ['Debt and equity together finance a property worth 100.', debtMix]
  );
  step(
    'gross',
    'Two possible values',
    2,
    'offices',
    [],
    ['Compare two outcomes with the same initial purchase of 100.', debtMix],
    ['In the rising market the building is worth 110.', pie(O, items(['Equity', 35.8], ['Debt', 74.2]))],
    ['In the alternative falling market it is worth 90.', pie(O, items(['Equity', 15.8], ['Debt', 74.2]))]
  );
  step(
    'terms',
    'Debt service',
    2,
    'offices',
    [],
    ['The lender charges 6% interest on the 70 borrowed.', pop(B, 'Loan', '70 at 6%')],
    ['Principal plus interest leaves 74.2 owed in either market.', count(B, 74.2, ' owed', 1, '', 70)],
    ['Leverage is positive when the return exceeds the interest rate.', stamp(O, 'RETURN > INTEREST')]
  );
  step(
    'upside',
    'Positive leverage',
    2,
    'offices',
    [],
    ['Start with the higher property value of 110.', pie(O, items(['Equity', 35.8], ['Debt', 74.2]))],
    ['Paying the lender 74.2 leaves equity of 35.8.', pop(O, 'Equity', '110 − 74.2 = 35.8')],
    ['Relative to the original 30, the equity gain is about 19%.', count(O, 19, '%', 0, '≈ +')]
  );
  step(
    'downside',
    'Negative leverage',
    2,
    'offices',
    [],
    ['Restart from the same purchase and let the value fall to 90.', count(O, 90, '', 0, 'Value ', 100)],
    ['The same 74.2 is owed, leaving just 15.8 of equity.', pop(O, 'Equity', '90 − 74.2 = 15.8')],
    ['Measured against the original 30, that is an equity loss of about 47%.', count(O, -47, '%', 0, '≈ ')]
  );
  const social = '#83e7cb',
    middle = '#92c6ff',
    high = '#ffd084',
    owned = '#e4acf7';
  const housingMix = pie(
    U,
    items(['Social', 40, '40%', social], ['Middle', 40, '40%', middle], ['High end', 20, '20%', high])
  );
  const tenures = [
    shade(['homes#0', 'homes#1'], social, 'Social · association'),
    shade('homes#2', middle, 'Private · regulated'),
    shade('homes#3', high, 'Private · liberalised'),
    shade('homes#4', owned, 'Owner-occupied'),
  ];
  const lease = [
    build('plan#0', 'affordable'),
    build(U, 'affordable'),
    build('plan#2', 'midrise'),
    build(V, 'market'),
  ];
  const leaseColours = [
    shade(['plan#0', U], social, 'Social'),
    shade('plan#2', middle, 'Middle'),
    shade(V, high, 'High end'),
  ];
  chapter(
    'regulated-marketization',
    'Amsterdam housing tenures',
    'Hochstenbach & Ronald 2020',
    'Follow how changes in tenancy, ownership and leasehold policy reshape Amsterdam’s housing market.'
  );
  step(
    'turnover',
    'Liberalisation at turnover',
    1,
    'rental',
    [],
    ['Amsterdam has social housing association rentals, private rentals and owner-occupied homes.', ...tenures],
    [
      'Private renting includes regulated and liberalised homes. A change of tenant can allow liberalisation.',
      link('homes#2', H, 'Tenant turnover', 'move'),
      shade('homes#2', middle, 'Regulated'),
    ],
    [
      'Liberalised renting grew from 4.8% to 15.4% between 2007 and 2019.',
      count(H, 15.4, '%', 1, '', 4.8),
      shade('homes#2', high, 'Liberalised'),
    ]
  );
  step(
    'buy-to-let',
    'Ownership changes',
    2,
    'rental',
    [],
    [
      'Housing associations can sell homes from their social stock.',
      shade(L, social, 'Social rental'),
      stamp(L, 'FOR SALE'),
    ],
    [
      'Buy-to-let moves a purchased property into private renting.',
      link('homes#4', H, 'Buy-to-let', 'move'),
      shade('homes#4', owned, 'Owner-occupied'),
      shade(H, high, 'Private rental'),
    ],
    [
      'Private renting grew from about 22% to more than 28%.',
      bars(H, items(['Earlier', 22, '≈ 22%'], ['Later', 28, '> 28%'])),
    ]
  );
  step(
    'leasehold',
    'Leasehold on new housing',
    3,
    'newbuild',
    [limits, plan],
    ['Amsterdam uses leasehold to shape the mix of new housing.', link(G, U, 'Leasehold rules')],
    ['The new-build split assigns 40% to social rent and 40% to the middle segment.', housingMix],
    [
      'The remaining 20% is high end. The middle segment is about €700–1,000.',
      housingMix,
      pop('plan#2', 'Middle segment', 'About €700–1,000'),
    ]
  );
  step(
    'mix',
    'The tenure mix',
    4,
    'newbuild',
    lease,
    ['Compare the social, middle and high-end parts of the new stock.', ...leaseColours],
    ['Read the leasehold shares from the chart. The buildings mark categories.', housingMix],
    [
      'Existing homes can still change tenure at turnover or sale.',
      link(U, H, 'Existing stock', 'move'),
      stamp(H, 'TENURE CHANGE'),
    ]
  );
  step(
    'rules',
    'State promotion and rental rules',
    1,
    'rental',
    [],
    ['The state promoted the growth of liberalised renting.', shade(H, high, 'Liberalised private rent')],
    [
      'The points system includes WOZ value when assessing housing.',
      pop('homes#2', 'Points system', 'Includes WOZ value'),
    ],
    ['The landlord levy also formed part of the rules affecting the rental sector.', link(G, H, 'Landlord levy')]
  );
  step(
    'tensions',
    'Three policy tensions',
    4,
    'rental',
    [],
    [
      'The first tension is between national politics and local housing policy.',
      link(G, H, 'National and local policy'),
    ],
    [
      'The second concerns new construction versus changes in existing homes.',
      link(U, H, 'New vs existing', 'move'),
    ],
    [
      'The third is timing: re-regulation follows years after liberalisation.',
      pop(H, 'Timing', 'Turnover and delivery'),
    ]
  );

  chapter(
    'housing-obstacles',
    'Obstacles to Dutch housing',
    l2,
    'Government stimulates housing construction while restrictions, site conditions and fragile trust can hold it back.'
  );
  step(
    'grid',
    'Grid congestion',
    3,
    'housingSite',
    [plan, build('grid', 'transformer')],
    [
      'Government aims to stimulate about one million homes over 2022–2030.',
      pop(G, '2022–2030', 'About one million homes'),
    ],
    ['Two thirds of that housing target should be affordable.', stamp(U, '⅔ AFFORDABLE')],
    [
      'Grid congestion can still block a housing site from proceeding.',
      link('grid', U, 'Grid congestion'),
      fence(U, ''),
    ]
  );
  step(
    'nitrogen',
    'Nitrogen constraints',
    3,
    'housingSite',
    [plan],
    ['The construction target meets another constraint at this site.', spotlight(U)],
    ['Nitrogen can restrict the planned development.', link('meadow', U, 'Nitrogen'), fence(U, '')],
    ['This is one way restrictions can coexist with government support for housing.', stamp(U, 'SITE ON HOLD')]
  );
  step(
    'noise',
    'Noise constraints',
    3,
    'newbuild',
    [plan],
    ['Noise can also restrict the use of land for homes.', pulse('plan')],
    [
      'Compare the planned homes with the illustrated noise contour.',
      pop(U, 'Noise contour'),
      boundary('westPlan', 'Noise'),
    ],
    ['The affected site faces a constraint on construction in III.', stamp(U, 'NOISE CONSTRAINT'), fence(U, '')]
  );
  step(
    'spray',
    'Spray zones and climate',
    3,
    'newbuild',
    [plan],
    ['A spray zone can limit where homes can be built.', boundary('westPlan', 'Spray zone'), pulse(U)],
    ['Climate is a further consideration for housing development.', pop(V, 'Climate constraint')],
    [
      'Both can restrict construction even when the site is planned for housing.',
      stamp(U, 'CONSTRAINED'),
      fence('plan', ''),
    ]
  );
  step(
    'trust',
    'Trust and housing policy',
    null,
    'landChain',
    [plan],
    [
      'Trust between the parties involved in building housing can be fragile.',
      crowd(U, 'meeting'),
      link(G, U, 'Cooperation'),
    ],
    ['A loss of trust can hold up the project.', stamp(U, 'TRUST BREAKS DOWN'), fence(U, '')],
    [
      'Policy also works in both directions. The Affordable Rents Act and indexation caps restrict the market alongside government support.',
      pop(G, 'Rental restrictions', 'Affordable Rents Act · indexation caps'),
    ]
  );

  chapter(
    'retail-vacancy-owners',
    'Owners and empty shopfronts',
    'Talen & Park 2022',
    'An owner’s incentive to wait can keep a shop empty even when policies aim to reduce vacancy.'
  );
  step(
    'holdout',
    'Holding out for rent',
    1,
    'shopping',
    [vacant, lights(E, 0)],
    ['Demographic change and too much retail space can contribute to vacancy.', spotlight(E)],
    [
      'Property owner behaviour stands out as the main mechanism.',
      pop(E, 'Owner behaviour', 'Who decides to wait?'),
    ],
    ['An absentee owner can keep a shop vacant while holding out for high rent.', stamp(E, 'WAITING FOR HIGH RENT')]
  );
  step(
    'relief',
    'Vacancy tax relief',
    2,
    'shopping',
    [vacant, lights(E, 0)],
    ['Consider the owner’s incentive to leave this storefront empty.', pulse(E)],
    ['Vacancy tax relief rewards keeping the shop vacant.', link(G, E, 'Tax relief', 'flow')],
    ['The relief makes holding out for high rent more attractive.', stamp(E, 'STILL VACANT')]
  );
  step(
    'temporary',
    'Why vacancy can persist',
    1,
    'shopping',
    [vacant, lights(E, 0)],
    ['A vacant shop still forms part of the available retail space.', pop(E, 'Empty storefront')],
    ['Waiting for higher rent can keep that space unused.', spotlight(E), stamp(E, 'OWNER WAITS')],
    ['A vacancy fee changes the incentive by attaching a cost to waiting.', link(E, G, 'Vacancy fee', 'flow')]
  );
  step(
    'fee',
    'The Arlington vacancy fee',
    1,
    'shopping',
    [],
    ['Arlington charged a $400 vacancy fee.', count(E, 400, ' fee', 0, '$'), lights('fringe', 0)],
    [
      'Charging for vacancy changes the payoff to the owner of an empty shop.',
      link(E, G, 'Cost of vacancy', 'flow'),
    ],
    ['Vacancies in Arlington halved in a year.', stamp(E, 'HALVED IN A YEAR'), lights(E, 1)]
  );

  chapter(
    'mppc',
    'Minimum profitable production cost',
    'Glaeser & Gyourko 2018',
    'Compare the cost of producing housing profitably with prices in regulated coastal markets.'
  );
  step(
    'cost',
    'Building the benchmark',
    3,
    'twinCities',
    [],
    [
      'Minimum profitable production cost, or MPPC, starts with construction cost.',
      pop(L, 'MPPC', 'Start with construction'),
    ],
    [
      'Add land at no more than 20% and the builder’s margin.',
      pop(L, 'Cost components', 'Construction + land + margin'),
    ],
    ['Together these amount to about 1.5 times construction cost.', count(L, 1.5, ' × construction', 1, '≈ ')]
  );
  step(
    'compare',
    'Prices relative to MPPC',
    2,
    'twinCities',
    [],
    ['In 2013, 73.6% of US housing was near or below MPPC.', count(L, 73.6, '%', 1)],
    [
      'Compare that benchmark with prices in regulated coastal markets.',
      pulse(R, 'warn'),
      pop(L, 'Near or below MPPC'),
    ],
    ['Coastal prices in those regulated markets were far above MPPC.', stamp(R, 'FAR ABOVE MPPC')]
  );
  step(
    'constraint',
    'Regulation and production',
    3,
    'twinCities',
    [],
    ['MPPC indicates the cost at which producing a home is profitable.', spotlight(L), stamp(L, 'MPPC')],
    [
      'Regulation can constrain construction even when prices exceed that benchmark.',
      stamp(R, 'CONSTRAINED'),
      pulse(R, 'warn'),
    ],
    [
      'The comparison shows why the gap between price and production cost matters.',
      pop(R, 'Regulated coast', 'Price well above MPPC'),
    ]
  );

  chapter(
    'builders-oversupply',
    'Consolidation and excess building',
    'Wissoker 2016',
    'Finance, mergers and debt helped large US homebuilders expand into oversupply.'
  );
  step(
    'local',
    'US homebuilders',
    3,
    'newbuild',
    [plan],
    ['Start with the firms supplying new homes in the US.', pulse('plan')],
    ['Separate homebuilders can combine through mergers.', link(U, V, 'Merger', 'move')],
    [
      'The combined firms account for a larger share of homebuilding.',
      pop(V, 'Consolidation', 'Larger homebuilders'),
    ]
  );
  step(
    'merge',
    'Mergers and debt',
    2,
    'newbuild',
    [],
    [
      'Finance pushed the expansion of large builders through a focus on shareholder value.',
      link(B, U, 'Finance', 'flow'),
    ],
    [
      'Builders used debt as well as mergers to expand.',
      pop(U, 'Expansion', 'Mergers and debt'),
      flows(B, U, 'money', 0.75),
    ],
    ['By 2006 the ten largest US homebuilders had reached a 42% share.', count(U, 42, '%', 0, 'Top ten · ')]
  );
  step(
    'pipeline',
    'Finance and construction',
    3,
    'newbuild',
    [rush],
    ['Expansion by large builders feeds the construction pipeline.', pulse('plots')],
    ['The pressure to deliver shareholder value encouraged continued expansion.', link(B, W, 'Shareholder value')],
    ['New building can continue beyond what the market can absorb.', stamp(V, 'OVERSUPPLY RISK')]
  );
  step(
    'unsold',
    'Excess housing supply',
    2,
    'newbuild',
    [finish],
    ['Completed homes add to the housing stock.', pulse('plots')],
    ['Building more than demand can absorb creates excess supply.', lights('plan', 0.1), stamp(U, 'EXCESS SUPPLY')],
    [
      'Wissoker links this US oversupply in the 2000s to the financial pressure on builders.',
      link(B, U, 'Financial pressure'),
    ]
  );

  chapter(
    'vertical-integration',
    'One developer across the chain',
    'Meijer & Buitelaar 2023',
    'Developers decide which activities to perform themselves and which to buy from others.'
  );
  step(
    'land',
    'Land banking',
    2,
    'newbuild',
    [plan],
    ['Land is the first link in the developer’s make-or-buy decision.', spotlight(U), pop(U, 'Land')],
    ['A developer can secure land through land banking.', stamp(U, 'LAND BANK')],
    ['Control of land can serve a strategic goal of continuity.', link(U, V, 'Continuity')]
  );
  step(
    'develop',
    'Development',
    3,
    'landChain',
    [plan],
    ['Development is a separate activity in the chain.', pulse(U)],
    [
      'The developer can organise this work internally or buy it from another party.',
      link(U, V, 'Make or buy', 'move'),
    ],
    ['Keeping activities together is vertical integration.', pop(V, 'Vertical integration', 'Land + development')]
  );
  step(
    'construct',
    'Construction',
    3,
    'newbuild',
    [rush],
    ['Construction brings another make-or-buy decision.', spotlight(W)],
    ['Price advantages play only a minor role in integration.', pop(W, 'Price advantage', 'Minor motive')],
    ['Transaction costs argue against integrating construction.', stamp(W, 'BUY CONSTRUCTION')]
  );
  step(
    'retain',
    'Long-term investment',
    2,
    'newbuild',
    [finish],
    ['Investment is another link in the development chain.', pulse(U)],
    [
      'The developer can retain the finished property as an investment.',
      pop(U, 'Retain', 'Development + investment'),
    ],
    [
      'An external investor offers an alternative to integrating that activity.',
      link(U, B, 'Outside investor', 'move'),
    ]
  );
  step(
    'specialists',
    'The make-or-buy decision',
    3,
    'newbuild',
    [finish],
    [
      'Compare land, development, construction and investment as separate links.',
      legend(items(['Land'], ['Development'], ['Construction'], ['Investment'])),
    ],
    ['Land banking and continuity are strategic motives for integration.', link(U, V, 'Strategic control')],
    ['A developer can integrate some links and buy construction from a specialist.', stamp(W, 'SPECIALIST')]
  );

  chapter(
    'land-residual',
    'Residual land value',
    'Lecture 6 · Ricardo',
    'The sale price and construction cost determine the residual amount available for land.'
  );
  step(
    'sale',
    'Start with the house price',
    2,
    'newbuild',
    [plan],
    ['Start with the price P of the completed home.', pop(U, 'P', 'House price')],
    ['This price sets the amount available to cover construction and land.', link(V, U, 'Sale price')],
    ['In Ricardo’s reasoning, high house prices make land expensive.', stamp(U, 'HOUSE PRICE → LAND VALUE')]
  );
  step(
    'subtract',
    'The residual calculation',
    3,
    'newbuild',
    [plan],
    ['Identify construction cost, written as CC.', pop(W, 'CC', 'Construction cost')],
    ['Subtract construction cost from the house price.', link(W, U, 'Subtract CC')],
    ['The residual is the land value LV that the project can support.', stamp(U, 'LV = P − CC')]
  );
  step(
    'overbid',
    'Price above residual value',
    2,
    'newbuild',
    [plan],
    ['Competition can push the land price LP above residual land value LV.', stamp(U, 'LP > LV')],
    [
      'Timing can create the same gap. Consider land bought in 2008 before prices fell to 2013.',
      pop(U, '2008 → 2013', 'House prices fell'),
    ],
    ['With lower house prices, less remains for land after construction costs.', link(V, U, 'Lower residual')]
  );
  step(
    'wait',
    'Write down or wait',
    3,
    'newbuild',
    [plan, fence(U, '')],
    ['When LP exceeds LV the developer can write down the land.', pop(U, 'LP > LV', 'Write down the land')],
    ['The alternative is to wait and speculate on a recovery.', stamp(U, 'WAIT'), crane(U, false)],
    ['Waiting delays construction and reduces supply elasticity.', link(U, W, 'Slower response')]
  );

  chapter(
    'retail-drivers',
    'What reshapes the shopping street?',
    'Lecture 3',
    'Demographics, consumer behaviour and technology change where retailers want to be.'
  );
  step(
    'ageing',
    'Demographic change',
    1,
    'canalWest',
    [people('shopping', 0.45)],
    ['Ageing changes the population served by shops.', spotlight(L)],
    ['Demographics are one driver of demand for retail space.', link(L, K, 'Local demand', 'move')],
    ['Retailers respond to changing demand by choosing fewer, better locations.', stamp(K, 'LOCATION CHOICE')]
  );
  step(
    'households',
    'Households and shopping',
    1,
    'shopping',
    [people('core', 0.8)],
    ['Household patterns are another part of demographic change.', pop(H, 'Demographics', 'Households and ageing')],
    ['Consumer behaviour also matters for retail locations.', link(H, K, 'Shopping trip', 'move')],
    [
      'Distinguish recreational trips, targeted purchases and grocery shopping.',
      legend(items(['Recreational'], ['Targeted'], ['Grocery'])),
    ]
  );
  step(
    'online',
    'Technology and turnover',
    1,
    'shopping',
    [],
    ['Technology shifts part of retail turnover online.', pulse(K)],
    ['Online sales accounted for about 21% of turnover in 2024.', count(K, 21, '%', 0, '≈ ')],
    [
      'The projection for 2030 is about 30% of turnover.',
      bars(K, items(['2024', 21, '≈ 21%'], ['2030 forecast', 30, '≈ 30%'])),
    ]
  );
  step(
    'experience',
    'Shopping purposes',
    1,
    'shopping',
    [people('core', 0.9)],
    ['Recreational shopping makes the visit itself part of the experience.', spotlight(K)],
    ['A targeted trip has a particular purchase in mind.', link(H, K, 'Targeted trip', 'move')],
    ['With retailers concentrating on fewer locations, mid-sized cities struggle.', stamp(E, 'LOCATION PRESSURE')]
  );
  step(
    'anchor',
    'Local centres and outer rings',
    1,
    'eastBank',
    [],
    ['A supermarket can anchor a local shopping centre.', pop(F, 'Supermarket', 'Local anchor'), glow(F)],
    ['Grocery trips bring shoppers to that centre.', link(R, F, 'Groceries', 'move'), people('fringe', 0.8)],
    ['In outer rings housing can replace retail space.', stamp(F, 'HOUSING'), convert(F, 'housing')]
  );

  const hub = build(Y, 'logistics'),
    parcels = flows(Y, H, 'goods', 0.9);
  chapter(
    'logistics-city-hub',
    'The last mile into the city',
    'CBRE 2022',
    'Fast delivery makes proximity valuable just as industrial land competes with housing.'
  );
  step(
    'delivery',
    'Online spending and delivery',
    1,
    'shopping',
    [],
    ['Online orders accounted for 19.8% of Dutch retail spending in 2021.', count(K, 19.8, '%', 1)],
    [
      'The share was expected to exceed 30.4% by 2030.',
      bars(K, items(['2021', 19.8, '19.8%'], ['2030 forecast', 30.4, '> 30.4%'])),
    ],
    [
      'About half of Dutch consumers expect next-day delivery when ordering before 9 PM.',
      link(K, H, 'Next day', 'move'),
    ]
  );
  step(
    'scarcity',
    'Logistical scarcity',
    4,
    'landChain',
    [hub],
    [
      'Fast delivery requires logistics close to consumers. DHL is building 26 city hubs.',
      count(Y, 26, ' city hubs'),
      parcels,
    ],
    [
      'Municipalities also convert industrial land into housing.',
      link(Y, U, 'Housing', 'move'),
      convert(U, 'housing'),
    ],
    [
      'Competing uses squeeze the stock of nearby logistics space. This is logistical scarcity.',
      stamp(Y, 'LOGISTICAL SCARCITY'),
    ]
  );
  step(
    'reach',
    'Accessibility and rent',
    1,
    'landChain',
    [hub, parcels],
    ['Look at how many consumers a hub can reach in a short drive.', link(Y, H, 'Short drive', 'move')],
    ['Logistics rent reflects that reach in the local space market.', pop(Y, 'Rent', 'Consumers within reach')],
    ['Logistics space accounts for only 3–6% of total supply cost.', stamp(Y, '3–6% OF SUPPLY COST')]
  );
  step(
    'dark-stores',
    'Dark stores and physical shops',
    1,
    'shopping',
    [],
    ['Dark stores grew to nearly 100 locations in 35 cities.', pop(E, 'Dark stores', 'Nearly 100 in 35 cities')],
    [
      'Amsterdam and Rotterdam paused new dark stores over nuisance and zoning.',
      stamp(E, 'NEW STORES PAUSED'),
      boundary('shopEdges', 'Zoning'),
    ],
    [
      'E-retailers also opened nearly 140 physical shops for returns and loyalty.',
      pop(K, 'Physical shops', 'Nearly 140 · returns and loyalty'),
    ]
  );
  step(
    'reuse',
    'From peripheral retail to a hub',
    2,
    'shopEdges',
    [],
    ['Rents of peripheral retail and city hubs are converging.', link(E, F, 'Similar rents')],
    [
      'Since 2010 logistics yields fell to about half, so similar rent implies roughly double the value.',
      pop(E, 'Rent ÷ yield', 'About half the yield → double the value'),
    ],
    [
      'The conversion requires a zoning change.',
      boundary('fringe#1', 'Zoning change'),
      convert(E, 'logistics'),
      stamp(E, 'CITY HUB'),
    ]
  );

  C.define(lesson);
})(window.CityStage);
