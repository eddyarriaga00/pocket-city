# PocketCity 🏙️

A pixel-art city builder made for phones. Lay roads, grow cottages into skyscrapers, run factories and shops, fill delivery orders and keep your citizens happy, all in a crisp isometric pixel style.

**Play:** https://eddyarriaga00.github.io/pocket-city/

<p>
<img src="docs/day.png" width="280" alt="PocketCity by day">
<img src="docs/night.png" width="280" alt="PocketCity at night">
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

## Tech
- Plain HTML, CSS and JS modules on a single `<canvas>`. No framework and no build step, so it serves straight from GitHub Pages.
- All buildings, cars, trees and terrain are pre-rendered by a small isometric pixel **ray tracer** (`tools/iso.mjs`, `tools/designs.mjs`). Run `node tools/bake-city.mjs` to rebuild the atlas, which comes with a glow layer for lit windows at night.
- The citizens are the **PocketBasketball** player model. It's baked to pixel sprites in headless Chromium + three.js (`tools/bake-people.mjs`) as a region map, then recolored at runtime, so every citizen gets their own skin, hair, outfit and shoes.
- It's a PWA, with a manifest and a service worker.

## Credits
Character model from PocketBasketball. Animations are from Quaternius (CC0). Fonts are Pixelify Sans and Jersey 10 (OFL).
