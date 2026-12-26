/**
 * Multi-village journey configuration:
 * 4 distinct kingdoms (Forest Village, Frost Town, Desert Oasis, Sky Kingdom),
 * 20 handcrafted buildings (5 per village × 3 stages = 60 total steps),
 * balanced star costs totaling 285 stars across all 100 levels (300 max stars) + Daily Challenges,
 * Lulu story lines, completion crowns/rewards, and daily revisit gifts.
 */

export const VILLAGES = [
  {
    id: 'forest',
    order: 0,
    name: 'Forest Village',
    subtitle: 'Emerald Meadow & Cobblestone Square',
    backdropKey: 'village_bg_forest',
    mapPos: { x: 210, y: 970 },
    accentHex: '#2f9e52',
    bannerColor: 0x2f9e52,
    particleTint: 0xfff3b0,
    silhouetteHint: 'A sunlit stone plaza nestled under ancient oaks…',
    lockedHint: 'Your journey begins here in the Emerald Meadow!',
    introLine:
      "Hi! I'm Lulu, keeper of Forest Village. Spend stars you earn on levels to bring our meadow back to life!",
    completionStory:
      'Every lantern, chime, and jewel in Forest Village glows again! Look across the snowy peaks — the mountain pass to Frost Town just opened!',
    crownName: 'Emerald Meadow Crown',
    crownColor: 0x2be374,
    completionReward: {
      boosters: ['hammer', 'shuffle', 'freeSwap'],
      bonusStars: 0,
    },
    dailyGift: {
      boosters: ['hammer'],
      stars: 1,
      label: '+1 ★ · +1 Hammer',
      luluLine:
        'The Forest Village bakers sent over a fresh gift basket for visiting today!',
    },
    buildings: [
      {
        id: 'fountain',
        name: 'Sunlit Fountain',
        subtitle: 'Heart of the Plaza',
        x: 226,
        y: 590,
        costs: [1, 2, 3],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Clear the Overgrown Basin',
            preview: 'Sweep away fallen ivy and polish the ancient marble rim.',
            luluReaction:
              'Splash! Clear spring water is flowing again — can you hear the plaza waking up?',
          },
          {
            title: 'Carve the Twin Dolphins',
            preview: 'Restore the joyful fountain spouts in warm sunlit stone.',
            luluReaction:
              'Look at those twin arcs shimmer! Even the meadow finches came to drink.',
          },
          {
            title: 'Awaken the Emerald Core',
            preview: 'Crown the fountain with a living prism jewel that lights the square.',
            luluReaction:
              'Magnificent! That prism spray sends tiny rainbows all across our village!',
          },
        ],
      },
      {
        id: 'bakery',
        name: 'Acorn Bakery',
        subtitle: 'Warm Hearth & Honey Loaves',
        x: 526,
        y: 536,
        costs: [2, 3, 4],
        completionGift: 'shuffle',
        steps: [
          {
            title: 'Patch the Shingle Roof',
            preview: 'Mend the crooked oak rafters and lay warm terracotta tiles.',
            luluReaction:
              'No more rain leaks! Wait until we light the brick oven inside.',
          },
          {
            title: 'Kindle the Hearth Oven',
            preview: 'Rebuild the stone chimney and bake the first batch of honey buns.',
            luluReaction:
              'Mmm, cinnamon and toasted acorns! I saved the warmest bun right for you.',
          },
          {
            title: 'Hang Amber Lanterns',
            preview: 'Adorn the porch with striped awnings and cozy golden lanterns.',
            luluReaction:
              'Now everyone knows the bakery is open — follow your nose anytime!',
          },
        ],
      },
      {
        id: 'greenhouse',
        name: 'Crystal Conservatory',
        subtitle: 'Botanical Glasshouse',
        x: 194,
        y: 356,
        costs: [3, 4, 5],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Mend the Glass Arches',
            preview: 'Fit gleaming brass ribs and crystal panes over the flowerbeds.',
            luluReaction:
              'The sunlight feels twice as gentle through clean glass! Ready to plant?',
          },
          {
            title: 'Plant Moonfern & Sunblossoms',
            preview: 'Sow rare glowing botanicals along the stone planter boxes.',
            luluReaction:
              'Ooh! The moonferns unfurled the moment they touched jewel-warmed soil!',
          },
          {
            title: 'Raise the Prism Dome',
            preview: 'Crown the conservatory with a skylight orb that nurtures eternal bloom.',
            luluReaction:
              'A living garden of light! Every petal here hums with quiet magic.',
          },
        ],
      },
      {
        id: 'clocktower',
        name: 'Starlight Clocktower',
        subtitle: 'Chimes of the Valley',
        x: 524,
        y: 318,
        costs: [4, 5, 6],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Brace the Timber Belfry',
            preview: 'Raise sturdy cedar beams and spiral stairs up the hillside.',
            luluReaction: 'You can see all the way to the Crystal Ridge from up here!',
          },
          {
            title: 'Mount the Brass Dial',
            preview: 'Install ticking golden gears and the moon-phase clock face.',
            luluReaction:
              'Tick-tock! Time in Forest Village feels steady and bright once more.',
          },
          {
            title: 'Hang the Golden Chime Bell',
            preview: 'Place a resonant star-shaped bell beneath a copper spire.',
            luluReaction:
              'Dong-ding! Hear that clear chime? It calls players back each new morning!',
          },
        ],
      },
      {
        id: 'observatory',
        name: 'Grand Jewel Vault',
        subtitle: 'Crown Sanctuary',
        x: 360,
        y: 234,
        costs: [5, 7, 9],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Erect the Gilded Pillars',
            preview: 'Set carved marble columns beside the hilltop sanctuary.',
            luluReaction:
              'The old sanctuary stands tall again! Only two more steps to crown it.',
          },
          {
            title: 'Craft the Crown Pedestal',
            preview: 'Inlay velvet and gold filigree at the heart of the vault.',
            luluReaction:
              'It feels like the entire valley is holding its breath for the final dome!',
          },
          {
            title: 'Unveil the Radiant Vault Dome',
            preview: 'Set the master rainbow dome to shine across the meadow.',
            luluReaction:
              'Incredible! Every corner of Forest Village sparkles with new life!',
          },
        ],
      },
    ],
  },
  {
    id: 'frost',
    order: 1,
    name: 'Frost Town',
    subtitle: 'Aurora Peaks & Evergreen Valley',
    backdropKey: 'village_bg_frost',
    mapPos: { x: 506, y: 764 },
    accentHex: '#2596be',
    bannerColor: 0x1d7ba3,
    particleTint: 0xc2f5ff,
    silhouetteHint: 'Snowy alpine spires shimmering beneath northern lights…',
    lockedHint: 'Restore every landmark in Forest Village to unlock the icy mountain pass!',
    introLine:
      'Brrr — welcome to Frost Town! Let’s warm up these snowy streets with hearth fires and aurora crystals!',
    completionStory:
      'The Aurora Borealis dances over a glowing Frost Town! Beyond the glaciers, the warm winds of Desert Oasis are calling!',
    crownName: 'Frost Sapphire Crown',
    crownColor: 0x5ce1ff,
    completionReward: {
      boosters: ['hammer', 'hammer', 'shuffle', 'freeSwap'],
      bonusStars: 0,
    },
    dailyGift: {
      boosters: ['shuffle'],
      stars: 1,
      label: '+1 ★ · +1 Shuffle',
      luluLine:
        'Frost Town’s icicle smiths forged a sparkling daily gift just for you!',
    },
    buildings: [
      {
        id: 'frost_hearth',
        name: 'Snowberry Lodge',
        subtitle: 'Cozy Timber Inn',
        x: 220,
        y: 588,
        costs: [2, 3, 4],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Clear the Snowdrifts',
            preview: 'Shovel away the frosted porch steps and brace the pine logs.',
            luluReaction:
              'Phew! Now we can step inside and thaw out the stone hearth.',
          },
          {
            title: 'Light the Cedar Hearth',
            preview: 'Stack dry birchwood and send warm smoke curling into the dusk.',
            luluReaction:
              'Crackling fire and spiced berry tea! My paws are warm already!',
          },
          {
            title: 'Hang Evergreen Garlands',
            preview: 'String festive gold lanterns and frosted berry wreaths across the eaves.',
            luluReaction:
              'Snowberry Lodge is glowing like a cozy jewel box in the snow!',
          },
        ],
      },
      {
        id: 'frost_forge',
        name: 'Icicle Forge',
        subtitle: 'Blue-Flame Smithy',
        x: 524,
        y: 540,
        costs: [3, 4, 4],
        completionGift: 'shuffle',
        steps: [
          {
            title: 'Rebuild the Stone Bellows',
            preview: 'Clear frozen ash from the hearth and repair the leather bellows.',
            luluReaction:
              'Whoosh! That blue crystal ember burns brighter than summer sun!',
          },
          {
            title: 'Set the Star-Crystal Anvil',
            preview: 'Hoist a tempered sapphire anvil beside the quenching trough.',
            luluReaction:
              'Clang-ting! Every strike sends silver sparks floating like snow!',
          },
          {
            title: 'Crown the Ice Chimney',
            preview: 'Raise sculpted frost vents to channel shimmering heat skyward.',
            luluReaction:
              'The Icicle Forge is roaring — Frost Town’s finest tools are made right here!',
          },
        ],
      },
      {
        id: 'frost_market',
        name: 'Glacier Market',
        subtitle: 'Winter Lantern Pavilion',
        x: 194,
        y: 362,
        costs: [3, 5, 5],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Raise the Timber Stalls',
            preview: 'Set sturdy cedar market counters along the frozen canal.',
            luluReaction:
              'Travelers from across the valley love trading gems at this plaza!',
          },
          {
            title: 'Stretch Velvet Canopies',
            preview: 'Drape royal blue and cream awnings over the cocoa and gem stalls.',
            luluReaction:
              'Ooh, steaming mugs and glistening crystals under striped canopies!',
          },
          {
            title: 'String Aurora Fairylights',
            preview: 'Hang glowing star lanterns from pole to pole across the market.',
            luluReaction:
              'Every evening feels like a winter festival in Glacier Market now!',
          },
        ],
      },
      {
        id: 'frost_spire',
        name: 'Borealis Belltower',
        subtitle: 'Crystal Chime Spire',
        x: 522,
        y: 318,
        costs: [4, 5, 7],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Carve the Frost Masonry',
            preview: 'Restore the white-marble tower blocks overlooking the valley.',
            luluReaction:
              'What a view! You can see frozen waterfalls sparkling for miles!',
          },
          {
            title: 'Fit the Frosted Rose Window',
            preview: 'Inlay stained ice-blue glass to catch the northern lights.',
            luluReaction:
              'When aurora light hits that glass, the whole square turns aquamarine!',
          },
          {
            title: 'Mount the Silver Chimes',
            preview: 'Hang crystalline wind-bells beneath the tall sapphire roof.',
            luluReaction:
              'Listen to those icy chimes ring — clear as mountain air!',
          },
        ],
      },
      {
        id: 'frost_palace',
        name: 'Crystal Ice Citadel',
        subtitle: 'Crown of the North',
        x: 360,
        y: 230,
        costs: [5, 6, 8],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Shape the Frozen Colonnade',
            preview: 'Carve towering ice-marble arches along the citadel terrace.',
            luluReaction:
              'Wait until we polish these crystal pillars to catch the starlight!',
          },
          {
            title: 'Raise the Sapphire Turrets',
            preview: 'Build twin faceted towers flanking the grand palace hall.',
            luluReaction:
              'One final jewel spire and all of Frost Town will awaken in glory!',
          },
          {
            title: 'Ignite the Aurora Crown Spire',
            preview: 'Set a radiant prism star atop the central ice dome.',
            luluReaction:
              'Breathtaking! The northern sky itself is cheering for Frost Town!',
          },
        ],
      },
    ],
  },
  {
    id: 'desert',
    order: 2,
    name: 'Desert Oasis',
    subtitle: 'Golden Dunes & Turquoise Springs',
    backdropKey: 'village_bg_desert',
    mapPos: { x: 214, y: 554 },
    accentHex: '#d9781e',
    bannerColor: 0xc26518,
    particleTint: 0xffe48f,
    silhouetteHint: 'A stepped golden pyramid framed by swaying palms…',
    lockedHint: 'Complete Frost Town to chart the caravan trail to Desert Oasis!',
    introLine:
      'Welcome to sun-drenched Desert Oasis! Let’s restore the cool springs, silk markets, and ancient sunstone pyramid!',
    completionStory:
      'Golden light gleams from the Sunstone Pyramid! Far above the palms, a rainbow ladder climbs into the clouds — Sky Kingdom awaits!',
    crownName: 'Sunstone Gold Crown',
    crownColor: 0xffc633,
    completionReward: {
      boosters: ['hammer', 'shuffle', 'shuffle', 'freeSwap'],
      bonusStars: 0,
    },
    dailyGift: {
      boosters: ['freeSwap'],
      stars: 1,
      label: '+1 ★ · +1 Free Swap',
      luluLine:
        'A caravan merchant left a shimmering Desert Oasis treasure for you today!',
    },
    buildings: [
      {
        id: 'oasis_well',
        name: 'Turquoise Wellspring',
        subtitle: 'Oasis Spring Pavilion',
        x: 222,
        y: 590,
        costs: [3, 4, 4],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Dredge the Shifting Sands',
            preview: 'Clear golden drift sand from the ancient turquoise pool.',
            luluReaction:
              'Look at that crystal-clear spring bubbling up from deep beneath the dunes!',
          },
          {
            title: 'Lay Lapis Mosaic Tiles',
            preview: 'Rim the pool with hand-glazed blue and gold desert tiles.',
            luluReaction:
              'Cool mist drifts right off the water — the whole oasis feels refreshed!',
          },
          {
            title: 'Build the Carved Shade Dome',
            preview: 'Raise four sandstone arches capped with an ornate copper dome.',
            luluReaction:
              'Every caravan traveler can rest in cool shade beside the wellspring now!',
          },
        ],
      },
      {
        id: 'oasis_bazaar',
        name: 'Saffron Bazaar',
        subtitle: 'Silk & Spice Market',
        x: 526,
        y: 538,
        costs: [3, 4, 6],
        completionGift: 'shuffle',
        steps: [
          {
            title: 'Patch the Adobe Archways',
            preview: 'Smooth sunlit sandstone vaults along the spice courtyard.',
            luluReaction:
              'Soon this square will hum with music, silk banners, and warm spices!',
          },
          {
            title: 'Drape Crimson Silk Canopies',
            preview: 'Hang richly woven desert tapestries and copper amphorae.',
            luluReaction:
              'What vibrant colors! Saffron, ruby, and gold fluttering in the breeze!',
          },
          {
            title: 'Light the Filigree Brass Lamps',
            preview: 'Suspend jeweled desert lanterns beneath the bazaar arches.',
            luluReaction:
              'As dusk settles over the dunes, Saffron Bazaar shines like a treasure chest!',
          },
        ],
      },
      {
        id: 'oasis_garden',
        name: 'Date Palm Terrace',
        subtitle: 'Hanging Oasis Garden',
        x: 194,
        y: 362,
        costs: [4, 5, 6],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Stack the Sandstone Terraces',
            preview: 'Build stepped garden walls fed by gentle spring channels.',
            luluReaction:
              'Water trickles from tier to tier — wait till we plant the palms!',
          },
          {
            title: 'Plant Tall Date Palms',
            preview: 'Root lush emerald palms and flowering lotus basins.',
            luluReaction:
              'Look at those feathery fronds swaying in the warm desert breeze!',
          },
          {
            title: 'Add Golden Waterfalls',
            preview: 'Set gilded spouts cascading softly between the emerald tiers.',
            luluReaction:
              'A shaded paradise right in the heart of the dunes!',
          },
        ],
      },
      {
        id: 'oasis_sundial',
        name: 'Solar Observatory',
        subtitle: 'Astrolabe Minaret',
        x: 522,
        y: 318,
        costs: [4, 6, 7],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Raise the Sandstone Tower',
            preview: 'Restore the spiral steps and warm ochre facade.',
            luluReaction:
              'From this terrace you can spot stars before dusk even finishes!',
          },
          {
            title: 'Inlay the Sun-Moon Dial',
            preview: 'Set turquoise star-charts around the upper balcony.',
            luluReaction:
              'Ancient desert astronomers mapped the Sky Kingdom from right here!',
          },
          {
            title: 'Mount the Brass Astrolabe',
            preview: 'Place spinning golden rings cradling a blazing amber gem.',
            luluReaction:
              'The brass rings catch every sunbeam and send golden glints skyward!',
          },
        ],
      },
      {
        id: 'oasis_pyramid',
        name: 'Sunstone Pyramid',
        subtitle: 'Golden Dune Sanctuary',
        x: 360,
        y: 234,
        costs: [5, 6, 7],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Uncover the Stepped Tiers',
            preview: 'Brush centuries of dune sand off the carved limestone steps.',
            luluReaction:
              'Look how grand those ancient sandstone steps are once revealed!',
          },
          {
            title: 'Gild the Temple Portal',
            preview: 'Frame the sanctuary entrance with lapis pillars and torch braziers.',
            luluReaction:
              'One final jewel capstone will reawaken the Desert Oasis!',
          },
          {
            title: 'Set the Sunstone Capstone',
            preview: 'Crown the pyramid apex with a gleaming golden ruby prism.',
            luluReaction:
              'A golden beam just pierced the clouds — it’s pointing straight to the Sky Kingdom!',
          },
        ],
      },
    ],
  },
  {
    id: 'sky',
    order: 3,
    name: 'Sky Kingdom',
    subtitle: 'Cloud Islands & Celestial Bridges',
    backdropKey: 'village_bg_sky',
    mapPos: { x: 496, y: 344 },
    accentHex: '#7d4cdb',
    bannerColor: 0x673ab7,
    particleTint: 0xffe6ff,
    silhouetteHint: 'Floating cloud islands crowned by a celestial citadel…',
    lockedHint: 'Complete Desert Oasis to ride the rainbow ascent to Sky Kingdom!',
    introLine:
      'Whoa, look at those floating islands! Welcome to the Sky Kingdom — our grandest restoration yet!',
    completionStory:
      'Every single realm from meadow to heavens shines in harmony! You are the Master Restorer of Jewel Vault!',
    crownName: 'Celestial Vault Crown',
    crownColor: 0xd966ff,
    completionReward: {
      boosters: ['hammer', 'hammer', 'shuffle', 'shuffle', 'freeSwap', 'freeSwap'],
      bonusStars: 0,
    },
    dailyGift: {
      boosters: ['hammer', 'shuffle'],
      stars: 1,
      label: '+1 ★ · +2 Boosters',
      luluLine:
        'The Sky Kingdom’s cloudkeepers showered down a celestial daily gift for you!',
    },
    buildings: [
      {
        id: 'sky_dock',
        name: 'Cloudship Harbor',
        subtitle: 'Sky Pier & Airship',
        x: 218,
        y: 586,
        costs: [3, 4, 5],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Anchor the Cloud Pier',
            preview: 'Mend the white-oak boardwalk overlooking the sea of clouds.',
            luluReaction:
              'Hold onto your scarf — the cloud breezes feel so fresh up here!',
          },
          {
            title: 'Stitch the Rainbow Balloon',
            preview: 'Inflate a bright jewel-striped airship beside the pier.',
            luluReaction:
              'Ooh! We can sail between every floating island in seconds!',
          },
          {
            title: 'Light the Sky Mooring Lamps',
            preview: 'Hang floating star-globes guiding cloudships smoothly home.',
            luluReaction:
              'Cloudship Harbor is open for celestial voyages!',
          },
        ],
      },
      {
        id: 'sky_windmill',
        name: 'Zephyr Windmill',
        subtitle: 'Cloud-Breeze Mill',
        x: 524,
        y: 538,
        costs: [4, 5, 5],
        completionGift: 'shuffle',
        steps: [
          {
            title: 'Raise the Marble Mill Tower',
            preview: 'Set gleaming pearlescent masonry on the eastern cloud isle.',
            luluReaction:
              'This hilltop catches the gentlest silver gusts in the kingdom!',
          },
          {
            title: 'Fit the Golden Wind Sails',
            preview: 'Attach four sweeping silk-and-brass blades to the rotor.',
            luluReaction:
              'Whoosh-whoosh! They spin effortlessly like giant butterfly wings!',
          },
          {
            title: 'Mount the Sky Crystal Vane',
            preview: 'Crown the conical roof with a glowing sapphire weathervane.',
            luluReaction:
              'Zephyr Windmill powers every floating lantern across the clouds!',
          },
        ],
      },
      {
        id: 'sky_aviary',
        name: 'Starlight Aviary',
        subtitle: 'Filigree Songbird Dome',
        x: 196,
        y: 362,
        costs: [4, 5, 7],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Polish the Ivory Terrace',
            preview: 'Restore delicate arched colonnades over a cloud garden.',
            luluReaction:
              'Skyfinches love perching where sunlight meets morning mist!',
          },
          {
            title: 'Weave the Golden Lattice Dome',
            preview: 'Raise airy gilded filigree arches overhead.',
            luluReaction:
              'Hear that? Rainbow songbirds are already returning to nest!',
          },
          {
            title: 'Place the Starlight Perch',
            preview: 'Hang glowing crystal chimes inside the celestial aviary.',
            luluReaction:
              'Music and feathers drifting across the clouds — pure magic!',
          },
        ],
      },
      {
        id: 'sky_lighthouse',
        name: 'Rainbow Beacon',
        subtitle: 'Prismatic Sky Spire',
        x: 522,
        y: 318,
        costs: [5, 6, 7],
        completionGift: 'hammer',
        steps: [
          {
            title: 'Stack the Spiral Spire',
            preview: 'Rebuild the tall white-and-sapphire beacon tower.',
            luluReaction:
              'Even travelers below in Forest Village can spot this spire on clear nights!',
          },
          {
            title: 'Install the Prism Lens',
            preview: 'Mount cut crystal mirrors in the lantern gallery.',
            luluReaction:
              'Ooh, look how it splits sunlight into seven bright beams!',
          },
          {
            title: 'Ignite the Rainbow Flame',
            preview: 'Kindle an eternal star-beacon shining across the horizon.',
            luluReaction:
              'Only one final palace left before the entire world is complete!',
          },
        ],
      },
      {
        id: 'sky_citadel',
        name: 'Celestial Crown Palace',
        subtitle: 'Pinnacle of Jewel Vault',
        x: 360,
        y: 228,
        costs: [6, 7, 7],
        completionGift: 'freeSwap',
        steps: [
          {
            title: 'Raise the Winged Marble Hall',
            preview: 'Restore the grand pearlescent arches floating above the clouds.',
            luluReaction:
              'Look at those sculpted marble wings — fit for a royal vault!',
          },
          {
            title: 'Span the Rainbow Archway',
            preview: 'Crown the palace facade with shimmering sapphire and amethyst domes.',
            luluReaction:
              'Just one more step to crown the entire Sky Kingdom!',
          },
          {
            title: 'Ascend the Eternal Vault Crown',
            preview: 'Place the master prismatic crown hovering above the grand palace.',
            luluReaction:
              'WE DID IT! Every kingdom across land, ice, desert, and sky shines because of you!',
          },
        ],
      },
    ],
  },
];

// Legacy default export preserved for any caller expecting Forest Village building list
export const VILLAGE_BUILDINGS = VILLAGES[0].buildings;

export const LULU_LINES = {
  firstWelcome:
    "Hi! I'm Lulu, keeper of Jewel Village. Spend stars you earn on levels to bring our realms back to life!",
  readyToBuild: [
    'Ooh, those stars in your pouch are glowing! Tap any glowing plot to build something wonderful.',
    'We have enough stars for a restoration! Pick a building and watch the magic happen.',
    'My hammer and sketchbook are ready — which landmark shall we restore next?',
  ],
  needMoreStars: [
    'Beat levels or try today’s Daily Challenge to gather more stars — every star counts!',
    'A few more stars from the map or Daily Challenge will unlock our next build!',
    'Take your time on the puzzle board — I’ll keep the teakettle warm until you return.',
  ],
  dailyWaiting:
    "Today's Daily Challenge has a fresh twist waiting! Complete it to keep your streak burning bright!",
  dailyDone:
    'Yay, you conquered today’s Daily Challenge! Come back tomorrow for a brand-new twist and bigger streak rewards.',
  villageComplete:
    'Every single landmark here is sparkling! Come back once a day for a free thank-you gift, or visit the next realm!',
  giftReady:
    'The townsfolk prepared a free daily gift for you! Tap the shimmering gift chest to claim it!',
  worldIntro:
    '4 magical kingdoms await along the Starlight Trail! Tap any unlocked village to build, or revisit completed ones for daily gifts!',
  tapChatter: [
    'Fun fact: Acorn Bakery loaves rise twice as fluffy near prism crystals!',
    'Look closely when you match 4 or 5 gems — specials make clearing tough levels a breeze!',
    'Your Daily Streak boosts your bonus stars every consecutive day you return!',
    'Completed villages reward you with a free daily gift whenever you drop by!',
    'Listen closely across each realm — every restored landmark changes the skyline!',
  ],
};

export function getVillageById(villageId = 'forest') {
  return VILLAGES.find((v) => v.id === villageId) || VILLAGES[0];
}

export function getNextVillage(villageId) {
  const idx = VILLAGES.findIndex((v) => v.id === villageId);
  if (idx < 0 || idx + 1 >= VILLAGES.length) return null;
  return VILLAGES[idx + 1];
}

export function getVillageBuildings(villageId = 'forest') {
  return getVillageById(villageId).buildings;
}

export function getBuildingById(buildingId, villageId = null) {
  if (villageId) {
    const v = getVillageById(villageId);
    const found = v.buildings.find((b) => b.id === buildingId);
    if (found) return found;
  }
  for (let i = 0; i < VILLAGES.length; i += 1) {
    const found = VILLAGES[i].buildings.find((b) => b.id === buildingId);
    if (found) return found;
  }
  return VILLAGES[0].buildings[0];
}

export function getVillageTotalSteps(villageId = 'forest') {
  return getVillageBuildings(villageId).reduce((sum, b) => sum + b.costs.length, 0);
}

export function getVillageCompletedSteps(villageId, buildingsState) {
  return getVillageBuildings(villageId).reduce(
    (sum, b) => sum + Math.min(b.costs.length, Number(buildingsState?.[b.id]) || 0),
    0
  );
}

export function getVillageStarCost(villageId = 'forest') {
  return getVillageBuildings(villageId).reduce(
    (sum, b) => sum + b.costs.reduce((s, c) => s + c, 0),
    0
  );
}

export function isVillageComplete(villageId, buildingsState) {
  return getVillageCompletedSteps(villageId, buildingsState) >= getVillageTotalSteps(villageId);
}

export function getTotalWorldSteps() {
  return VILLAGES.reduce((sum, v) => sum + getVillageTotalSteps(v.id), 0);
}

export function getCompletedWorldSteps(buildingsState) {
  return VILLAGES.reduce((sum, v) => sum + getVillageCompletedSteps(v.id, buildingsState), 0);
}

export function getTotalWorldStarCost() {
  return VILLAGES.reduce((sum, v) => sum + getVillageStarCost(v.id), 0);
}

export function getTotalRestorationSteps() {
  return getTotalWorldSteps();
}

export function getCompletedRestorationSteps(buildingsState) {
  return getCompletedWorldSteps(buildingsState);
}

export function getNextAffordableBuildingInVillage(villageId, buildingsState, availableStars) {
  const list = getVillageBuildings(villageId);
  for (let i = 0; i < list.length; i += 1) {
    const b = list[i];
    const stage = Number(buildingsState?.[b.id]) || 0;
    if (stage < b.costs.length && availableStars >= b.costs[stage]) {
      return b;
    }
  }
  return null;
}

/**
 * Checks whether any unlocked village has an affordable building step.
 * If called with a raw buildingsState, unlocks are inferred sequentially from completion.
 */
export function getNextAffordableBuilding(buildingsState, availableStars, unlockedVillages = null) {
  const unlockedSet = new Set(Array.isArray(unlockedVillages) ? unlockedVillages : ['forest']);
  if (!Array.isArray(unlockedVillages)) {
    for (let i = 0; i < VILLAGES.length - 1; i += 1) {
      if (isVillageComplete(VILLAGES[i].id, buildingsState)) {
        unlockedSet.add(VILLAGES[i + 1].id);
      } else {
        break;
      }
    }
  }

  for (let i = 0; i < VILLAGES.length; i += 1) {
    const v = VILLAGES[i];
    if (!unlockedSet.has(v.id)) continue;
    const found = getNextAffordableBuildingInVillage(v.id, buildingsState, availableStars);
    if (found) return found;
  }
  return null;
}

export function getActiveVillageId(buildingsState, unlockedVillages = null) {
  const unlockedSet = new Set(Array.isArray(unlockedVillages) ? unlockedVillages : ['forest']);
  for (let i = 0; i < VILLAGES.length - 1; i += 1) {
    if (isVillageComplete(VILLAGES[i].id, buildingsState)) {
      unlockedSet.add(VILLAGES[i + 1].id);
    }
  }
  for (let i = 0; i < VILLAGES.length; i += 1) {
    const v = VILLAGES[i];
    if (unlockedSet.has(v.id) && !isVillageComplete(v.id, buildingsState)) {
      return v.id;
    }
  }
  return VILLAGES[VILLAGES.length - 1].id;
}
