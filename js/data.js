/* PocketCity's numbers: what can be built, what it costs, what it does, and every item made in town.
   Times are in seconds of real time. */

export const TW = 64, TH = 32;          // a tile on screen, in world pixels
export const MAP = 48;                  // the map is MAP x MAP tiles
export const BLOCK = 8;                 // land is bought in BLOCK x BLOCK pieces

/* raw materials: made by factories, several at once (one per slot) */
export const RAW = ['metal', 'wood', 'plastic', 'seeds', 'minerals', 'chemicals', 'textiles', 'sugar', 'glass'];

/* every item: name, icon, where it is made, recipe, time, the level it unlocks at, value in coins */
export const ITEMS = {
  metal: { name: 'Metal', icon: '🔩', at: 'factory', time: 20, lvl: 1, value: 10 },
  wood: { name: 'Wood', icon: '🪵', at: 'factory', time: 40, lvl: 1, value: 20 },
  plastic: { name: 'Plastic', icon: '🧪', at: 'factory', time: 75, lvl: 3, value: 25 },
  seeds: { name: 'Seeds', icon: '🌱', at: 'factory', time: 110, lvl: 4, value: 30 },
  minerals: { name: 'Minerals', icon: '💎', at: 'factory', time: 150, lvl: 5, value: 40 },
  chemicals: { name: 'Chemicals', icon: '⚗️', at: 'factory', time: 240, lvl: 7, value: 60 },
  textiles: { name: 'Textiles', icon: '🧵', at: 'factory', time: 300, lvl: 9, value: 90 },
  sugar: { name: 'Sugar & Spice', icon: '🧂', at: 'factory', time: 360, lvl: 11, value: 110 },
  glass: { name: 'Glass', icon: '🪟', at: 'factory', time: 420, lvl: 13, value: 120 },

  nails: { name: 'Nails', icon: '📌', at: 'supplies', time: 45, lvl: 3, value: 80, needs: { metal: 2 } },
  planks: { name: 'Planks', icon: '🪚', at: 'supplies', time: 70, lvl: 3, value: 120, needs: { wood: 2 } },
  bricks: { name: 'Bricks', icon: '🧱', at: 'supplies', time: 100, lvl: 5, value: 190, needs: { minerals: 2 } },
  cement: { name: 'Cement', icon: '🪣', at: 'supplies', time: 150, lvl: 7, value: 440, needs: { minerals: 2, chemicals: 1 } },
  glue: { name: 'Glue', icon: '🧴', at: 'supplies', time: 180, lvl: 8, value: 440, needs: { plastic: 1, chemicals: 2 } },
  paint: { name: 'Paint', icon: '🎨', at: 'supplies', time: 210, lvl: 10, value: 320, needs: { metal: 2, minerals: 1, chemicals: 2 } },

  hammer: { name: 'Hammer', icon: '🔨', at: 'hardware', time: 80, lvl: 4, value: 90, needs: { metal: 1, wood: 1 } },
  tape: { name: 'Measuring Tape', icon: '📏', at: 'hardware', time: 100, lvl: 4, value: 110, needs: { metal: 1, plastic: 1 } },
  shovel: { name: 'Shovel', icon: '🪏', at: 'hardware', time: 130, lvl: 5, value: 150, needs: { metal: 1, wood: 1, plastic: 1 } },
  utensils: { name: 'Cooking Utensils', icon: '🍳', at: 'hardware', time: 170, lvl: 6, value: 250, needs: { metal: 2, wood: 2, plastic: 2 } },
  ladder: { name: 'Ladder', icon: '🪜', at: 'hardware', time: 190, lvl: 8, value: 420, needs: { planks: 2, metal: 2 } },
  drill: { name: 'Drill', icon: '🛠️', at: 'hardware', time: 240, lvl: 12, value: 590, needs: { metal: 2, plastic: 2, minerals: 1 } },

  veggies: { name: 'Vegetables', icon: '🥕', at: 'farmers', time: 120, lvl: 6, value: 160, needs: { seeds: 2 } },
  flour: { name: 'Flour Bag', icon: '🌾', at: 'farmers', time: 160, lvl: 9, value: 570, needs: { seeds: 2, textiles: 2 } },
  fruit: { name: 'Fruit & Berries', icon: '🍓', at: 'farmers', time: 200, lvl: 10, value: 730, needs: { seeds: 2, planks: 1 } },
  cream: { name: 'Cream', icon: '🥛', at: 'farmers', time: 250, lvl: 12, value: 440, needs: { sugar: 1, seeds: 1 } },
  corn: { name: 'Corn', icon: '🌽', at: 'farmers', time: 260, lvl: 14, value: 280, needs: { minerals: 1, seeds: 4 } },
  cheese: { name: 'Cheese', icon: '🧀', at: 'farmers', time: 300, lvl: 16, value: 660, needs: { sugar: 3, cream: 1 } },

  chairs: { name: 'Chairs', icon: '🪑', at: 'furniture', time: 120, lvl: 8, value: 300, needs: { wood: 2, nails: 1, hammer: 1 } },
  tables: { name: 'Tables', icon: '🛏️', at: 'furniture', time: 170, lvl: 9, value: 500, needs: { planks: 1, nails: 2, hammer: 1 } },
  textilesHome: { name: 'Home Textiles', icon: '🧺', at: 'furniture', time: 200, lvl: 11, value: 610, needs: { textiles: 2, tape: 1 } },
  cupboard: { name: 'Cupboard', icon: '🗄️', at: 'furniture', time: 260, lvl: 13, value: 900, needs: { planks: 2, glass: 2, paint: 1 } },
  couch: { name: 'Couch', icon: '🛋️', at: 'furniture', time: 320, lvl: 15, value: 1810, needs: { textiles: 3, drill: 1, glue: 1 } },

  grass: { name: 'Grass', icon: '🌿', at: 'garden', time: 120, lvl: 10, value: 310, needs: { seeds: 1, shovel: 1 } },
  saplings: { name: 'Tree Saplings', icon: '🌳', at: 'garden', time: 160, lvl: 10, value: 420, needs: { seeds: 2, shovel: 1 } },
  gardenFurn: { name: 'Garden Furniture', icon: '⛱️', at: 'garden', time: 200, lvl: 12, value: 820, needs: { planks: 2, plastic: 2, textiles: 2 } },
  firepit: { name: 'Fire Pit', icon: '🔥', at: 'garden', time: 260, lvl: 14, value: 1740, needs: { bricks: 2, shovel: 1, cement: 2 } },
  gnome: { name: 'Garden Gnome', icon: '🧙', at: 'garden', time: 300, lvl: 17, value: 1600, needs: { cement: 2, glue: 1 } },

  donuts: { name: 'Donuts', icon: '🍩', at: 'donut', time: 90, lvl: 11, value: 950, needs: { flour: 1, sugar: 1 } },
  smoothie: { name: 'Green Smoothie', icon: '🥤', at: 'donut', time: 120, lvl: 12, value: 1150, needs: { veggies: 1, fruit: 1 } },
  bread: { name: 'Bread Roll', icon: '🥐', at: 'donut', time: 150, lvl: 13, value: 1840, needs: { flour: 2, cream: 1 } },
  cake: { name: 'Cherry Cheesecake', icon: '🍰', at: 'donut', time: 200, lvl: 15, value: 2240, needs: { flour: 1, fruit: 1, cheese: 1 } },
  coffee: { name: 'Coffee', icon: '☕', at: 'donut', time: 120, lvl: 16, value: 2400, needs: { seeds: 2, cream: 1, sugar: 1 } },

  ball: { name: 'Basketball', icon: '🏀', at: 'sports', time: 110, lvl: 13, value: 520, needs: { plastic: 2, textiles: 1 } },
  sneakers: { name: 'Sneakers', icon: '👟', at: 'sports', time: 150, lvl: 13, value: 840, needs: { textiles: 2, glue: 1 } },
  jersey: { name: 'Jersey', icon: '🎽', at: 'sports', time: 180, lvl: 14, value: 760, needs: { textiles: 2, paint: 1 } },
  hoop: { name: 'Hoop & Net', icon: '🥅', at: 'sports', time: 240, lvl: 16, value: 1300, needs: { metal: 3, textiles: 1, drill: 1 } },

  cap: { name: 'Cap', icon: '🧢', at: 'fashion', time: 100, lvl: 15, value: 600, needs: { textiles: 2, tape: 1 } },
  shoes: { name: 'Shoes', icon: '👞', at: 'fashion', time: 140, lvl: 15, value: 980, needs: { textiles: 2, plastic: 1, glue: 1 } },
  watch: { name: 'Watch', icon: '⌚', at: 'fashion', time: 180, lvl: 17, value: 580, needs: { plastic: 2, glass: 1, chemicals: 1 } },
  suit: { name: 'Business Suit', icon: '👔', at: 'fashion', time: 240, lvl: 18, value: 1170, needs: { textiles: 3, tape: 1, glue: 1 } },
};
for (const [id, it] of Object.entries(ITEMS)) it.id = id;

/* what can be built. cat: home, road, util, service, park, land(mark), industry, shop, civic.
   w x d tiles; cost (grows with how many you have: cost * grow^n); lvl to unlock; max how many.
   power/water/sewer: what a utility supplies. r: radius (tiles) of a service or park; happy: what it gives the homes in
   reach; boost: population % for homes in reach; smog: pollution radius. */
export const BUILD = {
  road: { name: 'Road', cat: 'road', w: 1, d: 1, cost: 10, lvl: 1, desc: 'Connect buildings to the highway. Drag to draw.' },
  home: { name: 'Residential Zone', cat: 'home', w: 2, d: 2, cost: 100, grow: 1.12, lvl: 1, desc: 'Homes for your citizens. Upgrade them with goods to grow your population.' },

  wind: { name: 'Wind Turbine', cat: 'util', w: 1, d: 1, cost: 600, grow: 1.1, lvl: 1, power: 8, desc: 'Clean power. Spins in the breeze.' },
  watertower: { name: 'Water Tower', cat: 'util', w: 1, d: 1, cost: 800, grow: 1.1, lvl: 1, water: 8, desc: 'Fresh water for homes.' },
  sewpipe: { name: 'Sewage Outflow', cat: 'util', w: 1, d: 1, cost: 900, grow: 1.1, lvl: 1, sewer: 8, desc: 'Takes the sewage away.' },
  coal: { name: 'Coal Power Plant', cat: 'util', w: 2, d: 2, cost: 4000, grow: 1.2, lvl: 4, power: 45, smog: 5, desc: 'Lots of power. Pollutes homes nearby.' },
  pump: { name: 'Water Pumping Station', cat: 'util', w: 2, d: 2, cost: 4500, grow: 1.2, lvl: 5, water: 45, desc: 'Pumps plenty of water.' },
  sewplant: { name: 'Sewage Treatment', cat: 'util', w: 2, d: 2, cost: 6000, grow: 1.2, lvl: 7, sewer: 45, desc: 'Cleans a lot of sewage.' },
  solar: { name: 'Solar Farm', cat: 'util', w: 2, d: 2, cost: 9000, grow: 1.2, lvl: 9, power: 40, desc: 'Lots of clean power.' },

  fire: { name: 'Fire Station', cat: 'service', w: 2, d: 2, cost: 3000, grow: 1.3, lvl: 3, r: 9, happy: 12, desc: 'Keeps homes in reach safe from fire.' },
  police: { name: 'Police Station', cat: 'service', w: 2, d: 2, cost: 3500, grow: 1.3, lvl: 4, r: 9, happy: 12, desc: 'Keeps the streets in reach safe.' },
  clinic: { name: 'Health Clinic', cat: 'service', w: 2, d: 2, cost: 4000, grow: 1.3, lvl: 6, r: 8, happy: 12, desc: 'Care for the homes in reach.' },
  school: { name: 'School', cat: 'edu', w: 2, d: 2, cost: 6000, grow: 1.3, lvl: 8, r: 9, happy: 8, spec: 'edu', boost: 14, desc: 'Lessons, a running track, a playground.' },
  library: { name: 'Library', cat: 'edu', w: 2, d: 2, cost: 5000, grow: 1.25, lvl: 7, r: 8, happy: 6, spec: 'edu', boost: 10, desc: 'Quiet rooms full of books.' },
  university: { name: 'Pocket University', cat: 'edu', w: 3, d: 3, cost: 30000, lvl: 14, max: 1, r: 13, happy: 12, spec: 'edu', boost: 30, desc: 'A clock tower over a leafy quad. A big boost for a wide area.' },
  hospital: { name: 'Hospital', cat: 'service', w: 3, d: 3, cost: 15000, grow: 1.3, lvl: 12, r: 14, happy: 14, desc: 'Top care for a wide area.' },

  park: { name: 'Small Park', cat: 'park', w: 1, d: 1, cost: 500, grow: 1.08, lvl: 2, r: 3, happy: 6, spec: 'parks', boost: 5, desc: 'Trees, a bench, a lamp.' },
  playground: { name: 'Playground', cat: 'park', w: 1, d: 1, cost: 1200, grow: 1.1, lvl: 3, r: 4, happy: 7, spec: 'parks', boost: 6, desc: 'Swings, a slide and a sandbox.' },
  plaza: { name: 'Fountain Plaza', cat: 'park', w: 2, d: 2, cost: 2500, grow: 1.12, lvl: 5, r: 5, happy: 8, spec: 'parks', boost: 9, desc: 'A fountain to meet at.' },
  pond: { name: 'Duck Pond', cat: 'park', w: 2, d: 2, cost: 4500, grow: 1.12, lvl: 8, r: 6, happy: 10, spec: 'parks', boost: 12, desc: 'Ducks, cattails and quiet.' },
  beachhut: { name: 'Beach Hut', cat: 'park', w: 1, d: 1, cost: 1800, grow: 1.1, lvl: 5, on: 'sand', r: 5, happy: 8, spec: 'beach', boost: 10, desc: 'A lifeguard tower and umbrellas. Must stand on sand.' },
  court: { name: 'Basketball Court', cat: 'fun', w: 2, d: 2, cost: 3200, grow: 1.12, lvl: 6, r: 6, happy: 10, spec: 'fun', boost: 10, desc: 'Pickup games every day. Citizens come to play.' },
  foodstand: { name: 'Taco Stand', cat: 'fun', w: 1, d: 1, cost: 1500, grow: 1.15, lvl: 4, r: 4, happy: 6, spec: 'fun', boost: 6, desc: 'Lunch with a line around the block.' },
  pool: { name: 'Swimming Pool', cat: 'fun', w: 2, d: 2, cost: 7000, grow: 1.2, lvl: 8, r: 7, happy: 10, spec: 'fun', boost: 13, desc: 'Lanes, loungers and a diving board.' },
  cinema: { name: 'Cinema', cat: 'fun', w: 2, d: 2, cost: 9000, grow: 1.2, lvl: 9, r: 8, happy: 10, spec: 'fun', boost: 14, desc: 'A marquee of lights and tonight’s double feature.' },
  ferris: { name: 'Ferris Wheel', cat: 'fun', w: 2, d: 2, cost: 25000, lvl: 12, max: 1, r: 10, happy: 14, spec: 'fun', boost: 22, desc: 'Lights up the night skyline.' },
  arena: { name: 'Pocket Arena', cat: 'fun', w: 3, d: 3, cost: 40000, lvl: 10, max: 1, r: 12, happy: 16, spec: 'fun', boost: 30, desc: 'Home of the city’s pro basketball team. A huge boost for the area.' },
  statue: { name: 'Mayor Statue', cat: 'land', w: 1, d: 1, cost: 6000, grow: 1.3, lvl: 7, r: 5, happy: 8, spec: 'land', boost: 10, desc: 'You, in bronze, holding a ball.' },
  clocktower: { name: 'Clock Tower', cat: 'land', w: 1, d: 1, cost: 9000, lvl: 9, max: 1, r: 8, happy: 10, spec: 'land', boost: 14, desc: 'Everyone sets their watch by it.' },
  lighthouse: { name: 'Lighthouse', cat: 'land', w: 1, d: 1, cost: 12000, lvl: 11, max: 1, on: 'sand', r: 9, happy: 10, spec: 'land', boost: 18, desc: 'Red and white, lit all night. Must stand on sand.' },

  factory: { name: 'Factory', cat: 'industry', w: 2, d: 2, cost: 1000, grow: 2.2, lvl: 1, maxBy: [[1, 1], [3, 2], [6, 3], [10, 4], [15, 5]], smog: 3, desc: 'Makes raw materials, several at once.' },
  supplies: { name: 'Building Supplies Store', cat: 'shop', w: 2, d: 2, cost: 2000, lvl: 3, max: 1, desc: 'Nails, planks, bricks, cement, glue, paint.' },
  hardware: { name: 'Hardware Store', cat: 'shop', w: 2, d: 2, cost: 3000, lvl: 4, max: 1, desc: 'Hammers, tapes, shovels, utensils, ladders, drills.' },
  farmers: { name: 'Farmer’s Market', cat: 'shop', w: 2, d: 2, cost: 5000, lvl: 6, max: 1, desc: 'Vegetables, flour, fruit, cream, corn, cheese.' },
  furniture: { name: 'Furniture Store', cat: 'shop', w: 2, d: 2, cost: 8000, lvl: 8, max: 1, desc: 'Chairs, tables, textiles, cupboards, couches.' },
  garden: { name: 'Garden Center', cat: 'shop', w: 2, d: 2, cost: 11000, lvl: 10, max: 1, desc: 'Grass, saplings, garden furniture, fire pits, gnomes.' },
  donut: { name: 'Donut Shop', cat: 'shop', w: 2, d: 2, cost: 14000, lvl: 11, max: 1, desc: 'Donuts, smoothies, bread, cheesecake, coffee.' },
  sports: { name: 'Sports Shop', cat: 'shop', w: 2, d: 2, cost: 16000, lvl: 13, max: 1, desc: 'Basketballs, sneakers, jerseys, hoops.' },
  fashion: { name: 'Fashion Boutique', cat: 'shop', w: 2, d: 2, cost: 20000, lvl: 15, max: 1, desc: 'Caps, shoes, watches, suits.' },

  cityhall: { name: 'City Hall', cat: 'civic', w: 2, d: 2, cost: 0, lvl: 99, max: 1, desc: 'Collect your taxes here.' },
  storage: { name: 'City Storage', cat: 'civic', w: 2, d: 2, cost: 0, lvl: 99, max: 1, desc: 'Holds everything your city makes.' },
  market: { name: 'Trade Depot', cat: 'civic', w: 2, d: 2, cost: 2500, lvl: 5, max: 1, desc: 'Sell your goods to other cities.' },
};
for (const [id, b] of Object.entries(BUILD)) b.id = id;

export const CATS = [
  { id: 'home', name: 'Homes', icon: '🏠' }, { id: 'road', name: 'Roads', icon: '🛣️' }, { id: 'util', name: 'Utilities', icon: '⚡' },
  { id: 'industry', name: 'Industry', icon: '🏭' }, { id: 'shop', name: 'Shops', icon: '🏪' }, { id: 'service', name: 'Services', icon: '🚒' },
  { id: 'edu', name: 'Education', icon: '🎓' }, { id: 'park', name: 'Parks', icon: '🌳' }, { id: 'fun', name: 'Fun', icon: '🎬' }, { id: 'land', name: 'Landmarks', icon: '🗽' }, { id: 'civic', name: 'City', icon: '🏛️' },
];

/* homes: residents per level, and what a home needs from the utilities at each level */
export const HOME_POP = [0, 12, 30, 55, 90, 140, 210, 300, 420];
export const HOME_NEED = [0, 2, 3, 4, 5, 7, 9, 12, 15];
export const HOME_MAX = 8;
/* levels: total XP to reach each */
export const LEVEL_XP = [0, 0];
for (let l = 2; l <= 40; l++) LEVEL_XP.push(Math.round(LEVEL_XP[l - 1] + 60 * Math.pow(1.38, l - 2)));
export const levelReward = l => ({ coins: 400 + l * 150, gems: l % 2 ? 2 : 1 });

/* factory and shop slots by building level */
export const FACTORY_SLOTS = [0, 2, 3, 4];
export const FACTORY_UPGRADE = [0, { coins: 3000, lvl: 4 }, { coins: 12000, lvl: 9 }];
export const SHOP_SLOTS = 2, SHOP_SLOT_COST = [0, 0, 300, 900, 2500, 6000, 12000];

export const STORAGE_START = 60, STORAGE_STEP = 20;
export const storageUpgradeCost = n => Math.round(800 * Math.pow(1.45, n));

/* land: a block next to the city, cost by how many have been bought */
export const landCost = n => ({ coins: Math.round(3000 * Math.pow(1.7, n)), lvl: 2 + n * 2 });

/* first and last names for citizens */
export const FIRST = ['Ava', 'Marcus', 'Leah', 'Dante', 'Mia', 'Jalen', 'Sofia', 'Theo', 'Nia', 'Omar', 'Ruby', 'Kai', 'Zoe', 'Luis', 'Ivy', 'Malik', 'Elena', 'Noah', 'Priya', 'Andre', 'Hana', 'Jonah', 'Aisha', 'Mateo', 'Lily', 'Darius', 'Chloe', 'Felix', 'Imani', 'Hugo', 'Nora', 'Rafael', 'Tessa', 'Kofi', 'Maya', 'Desmond', 'Lena', 'Isaac', 'Rosa', 'Tariq', 'June', 'Victor', 'Amara', 'Eli', 'Gia', 'Bruno', 'Sana', 'Otis'];
export const LAST = ['Vale', 'Thornton', 'Reyes', 'Okafor', 'Kim', 'Moreau', 'Patel', 'Novak', 'Brooks', 'Santos', 'Berzins', 'Haddad', 'Nguyen', 'Carter', 'Ito', 'Mensah', 'Rossi', 'Diaz', 'Larsen', 'Ward', 'Chen', 'Hughes', 'Alvarez', 'Banks', 'Silva', 'Fischer', 'Owens', 'Duarte', 'Park', 'Quinn'];
export const JOBS = ['Teacher', 'Nurse', 'Baker', 'Engineer', 'Barista', 'Firefighter', 'Coder', 'Plumber', 'Artist', 'Mechanic', 'Chef', 'Librarian', 'Electrician', 'Gardener', 'Pro hooper', 'Bus driver', 'Architect', 'Florist', 'Student', 'Retired', 'Journalist', 'Carpenter', 'DJ', 'Coach'];

/* specializations: each raises the population of homes in reach. Within one kind the boosts stack with diminishing
   returns toward a cap, so a mix of kinds beats a pile of one. */
export const SPECS = {
  parks: { name: 'Parks', icon: '🌳', cap: 50 },
  edu: { name: 'Education', icon: '🎓', cap: 50 },
  fun: { name: 'Fun', icon: '🎬', cap: 50 },
  land: { name: 'Landmarks', icon: '🗽', cap: 50 },
  beach: { name: 'Beach', icon: '🏖️', cap: 40 },
};
export const specBoost = (spec, sum) => Math.round(SPECS[spec].cap * (1 - Math.exp(-sum / SPECS[spec].cap)));

/* incidents: a home outside a service's reach sometimes needs it. They only begin once that service can be built. */
export const INCIDENTS = {
  fire: { name: 'Fire!', icon: '🔥', svc: 'fire', car: 12, lvl: 3, say: 'Smoke is pouring out of a home!' },
  crime: { name: 'Break-in', icon: '🦹', svc: 'police', car: 11, lvl: 4, say: 'Someone broke into a home.' },
  sick: { name: 'Sick residents', icon: '🤒', svc: 'clinic', car: 13, lvl: 6, say: 'A family is sick and needs a doctor.' },
};
