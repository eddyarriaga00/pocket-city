# PocketCity 🏙️

A pixel-art city builder made for phones. Lay roads, grow cottages into skyscrapers, run factories and shops, fill delivery orders and keep your citizens happy, all in a crisp isometric pixel style.

**Play:** https://eddyarriaga00.github.io/pocket-city/

<p>
<img src="docs/day.png" width="200" alt="PocketCity by day">
<img src="docs/night.png" width="200" alt="PocketCity at night, with lamplight on the streets">
<img src="docs/sky.png" width="200" alt="Zoomed out: the island, clouds and a sailboat">
<img src="docs/goals.png" width="200" alt="Goals: the daily gift calendar and today's tasks">
</p>

## Add it to your home screen
- **iPhone (Safari):** Share → *Add to Home Screen*
- **Android (Chrome):** ⋮ → *Add to Home screen* / *Install app*

It then opens full screen like a normal app, and it keeps working offline after the first load. Your city saves on your device automatically.

## How to play
1. **Roads**: every building needs a road that links back to the highway.
2. **Homes**: zone cottages. They need ⚡ power, 💧 water and 🚽 sewage.
3. **Factories** make metal, wood, plastic and more, several at a time.
4. **Shops** (hardware, farmers market, furniture, donuts, sports...) turn those materials into goods.
5. **Upgrade homes** with goods. They grow through 8 levels, from cottage to tower.
6. **City Hall** collects taxes, and happier citizens pay more. Parks, police, fire, clinics, schools and the **Pocket Arena** keep people happy.
7. Fill **delivery orders**, sell at the **Trade Depot**, level up and buy more land.

Tap citizens to see who they are. Some of them have requests or gifts. The day and night cycle runs every 8 minutes.

### What keeps it interesting
- **Bonuses that stack smartly.** Parks, education, fun, landmarks and the beach each boost the homes nearby, and each kind tops out. A mix works better than lots of one thing. While you place something, chips over the homes show what it would add, and 😷 shows where it would pollute.
- **Trouble in town.** Homes outside a fire, police or clinic's reach can catch fire, be broken into or get sick. Tap them to send the truck with its siren, or build the service so it never happens there.
- **Map views** for happiness, bonuses, utilities, pollution and each service's coverage.
- **Goals:**
  - 30 goals with a *Show me* button
  - population milestones from Hamlet to Megacity, each with a front page and a choice of two rewards
  - three daily tasks, plus a 7-day gift calendar
  - 25 awards that pay gems
- **The Pocket Post** reports what happens in your city, and a *Welcome back* screen collects everything that built up while you were away.
- **Things to poke:** pop balloons for prizes, hammer a building site to finish it sooner, shake trees, wave at the banner plane, play free throws at the basketball court, and answer citizens' requests for timed boosts.
- **A living sky:**
  - pixel clouds and their shadows
  - the odd rain shower
  - birds, and a plane towing a banner
  - sailboats and a ferry
  - fireworks when you level up
  - pools of lamplight at night

## Tech
- Plain HTML, CSS and JS modules on a single `<canvas>`. No framework and no build step, so it serves straight from GitHub Pages.
- All buildings, cars, trees and terrain are pre-rendered by a small isometric pixel **ray tracer** (`tools/iso.mjs`, `tools/designs.mjs`). Run `node tools/bake-city.mjs` to rebuild the atlas, which comes with a glow layer for lit windows at night.
- The citizens are the **PocketBasketball** player model. It's baked to pixel sprites in headless Chromium + three.js (`tools/bake-people.mjs`) as a region map, then recolored at runtime, so every citizen gets their own skin, hair, outfit and shoes.
- It's a PWA, with a manifest and a service worker. Saves go to IndexedDB and are copied to localStorage. When a new version is ready, a toast offers to reload.
- The ground is drawn once into a cached canvas, so a frame stays well under 16 ms. The camera has momentum and rubber-band edges, and pinch zoom settles onto a crisp step.
- [`docs/PLAN.md`](docs/PLAN.md) has the research and the plan behind v2.

## Credits
Character model from PocketBasketball. Animations are from Quaternius (CC0). Fonts are Pixelify Sans and Jersey 10 (OFL).
