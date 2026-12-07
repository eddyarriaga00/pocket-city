# PocketCity v2: research notes and plan

## What the research says

**City builders** (SimCity BuildIt, Township, Hay Day, Pocket City, TheoTown, Islanders, Townscaper, Two Point):
- The loop that works is *make → craft → upgrade homes → coins and XP → unlock*. It runs on two session lengths:
  - a 2-minute check-in: collect, refill queues, hand in an order
  - a 20-minute build session: plan a district, chase a level or goal
- Players come back for **order boards**, **daily tasks with streaks**, **milestones**, and an **offline accrual cap with a welcome-back summary**.
- Depth that stays simple on mobile:
  - capacity utilities (power, water, sewage)
  - radius services (fire, police, health)
  - **specialization boosts capped per category**, so mixing parks, education and landmarks beats spamming one kind
  - **placement previews that show bonuses before you commit**, as Islanders does
- Charm comes from Townscaper's "every tap feels good" and Two Point's jokes, headlines and reacting people.
- What reviewers hate:
  - wait walls
  - storage pain
  - opaque simulations ("why are they unhappy?")
  - vague, repetitive quests
  - problems you can't fix yet, e.g. TheoTown gating the fix behind population
  - lag in big cities

**Mobile game feel** (iOS/Android PWA, Canvas2D):
- Tap vs. drag: 8–10 px slop, tap under 300 ms, and a second finger cancels the tap.
- Pinch keeps the point under your fingers fixed. Panning has momentum (about 325 ms decay) and rubber-band edges.
- Pixels stay crisp when the zoom snaps to whole steps once the pinch ends.
- **Cache the ground** instead of redrawing it tile by tile, and cap the device pixel ratio at 2.
- Placing should feel physical: drop, squash and stretch, dust, a "thock" sound, light haptics, and coins that fly to the counter.
- iOS: unlock audio on the first touch and set the audio session to *ambient*. Save to IndexedDB with `persist()` plus a localStorage mirror. Show an "update ready" prompt for the service worker. Keep safe areas, `100dvh`, no callouts, and use the haptic-switch trick.

## What the audit found in v1
- **Performance:** a zoomed-out frame takes 24 ms (it should be under 16), because about 2,300 ground tiles are drawn every frame.
- **Camera:** zoom only moves in whole steps while pinching, panning has no momentum, and the default view is small.
- **Economy:** taxes are almost nothing (48 people pay about 2 coins a minute), so early play stalls.
- **Simulation:** services only add flat happiness. Nothing ever happens in town, the tutorial stops at "build a factory", and there are no goals, achievements or daily reasons to return.
- **Feel:** buildings simply appear. Collecting has no sense of flow, and clouds are flat ellipses.

## The plan

### Phase 1: engine and feel
1. **Ground cache:** draw the whole ground into a day canvas and a night canvas and redraw them only when roads, land or terrain change. Water becomes an animated repeating pattern. Cap the device pixel ratio at 2.
2. **Camera:**
   - smooth pinch zoom that eases to the nearest crisp step when you let go, anchored under your fingers
   - momentum panning and rubber-band edges
   - a 10 px tap slop, with a second finger cancelling the tap
   - a closer default zoom
3. **Juice:**
   - Buildings drop in with a squash-and-stretch and a dust puff when placed, upgraded or finished.
   - Coins, XP and items fly from the building to the HUD, which bounces as it counts up.
   - Collecting several things in a row raises the pitch.
   - Level-ups get confetti.
   - Shake stays gentle and turns off with reduced motion.
   - Haptics on Android and iOS.
4. **Sound:** audio unlocks on the first touch, uses an *ambient* audio session, and varies pitch slightly. Add new sounds for drop, dust, whoosh and fanfare.
5. **PWA:** saves go to IndexedDB with `persist()` and keep the localStorage copy. Show an "update ready" toast that reloads the game. Block callouts and selection.

### Phase 2: a city that's alive and readable
6. **Specializations:** parks, education, entertainment, landmarks and beach (a new boardwalk). Each category's boost on a home is capped and has diminishing returns. The home panel shows the bonuses as bars.
7. **Placement preview:** while you place a service or park, homes in reach show +😊 or +% chips. A factory or coal plant shows 😷 on the homes it would pollute. If a spot isn't allowed, the place bar says why in one line.
8. **Incidents:**
   - small fires 🔥, break-ins 🦹 and illness 🤒 at homes without that service nearby
   - each one only once the matching service is unlocked, so the fix always exists first
   - the home loses residents until you tap it, which sends the fire truck, police car or ambulance (with its siren) and the incident clears
   - building the service makes incidents in its reach stop for good
9. **Map views:** a picker for happiness, land value (boost), pollution, and coverage for each service, with face icons as well as colors.
10. **Economy rebalance:** taxes become a real passive income (about 15× v1), and City Hall shows coins per hour. Order rewards and building costs are tuned by a pacing simulation, aiming for a new unlock every 2–4 minutes early on.

### Phase 3: goals and reasons to come back
11. **Goals:** a quest chain of about 30 steps after the tutorial, each with a clear target, a "Show me" button that moves the camera, and a reward.
12. **Milestones:** Hamlet → Village → Town → City → Metropolis → Megacity. Each comes with a newspaper headline and a **choice of 1 of 2 rewards**.
13. **Daily tasks:** 3 per day, plus a 7-day streak calendar. Missing a day only resets the streak.
14. **Achievements:** about 24, each paying gems.
15. **Welcome back:** "While you were away…" sums up taxes, finished goods and finished buildings, with one button to collect.
16. **The Pocket Post:** a scrolling headline bar that reacts to what you do (new buildings, incidents, milestones, the weather).

### Phase 4: visual life
17. **Sky:** pixel clouds with shadows, sometimes rain with dark clouds, and fireworks at milestones.
18. **Water and air:** boats on the sea and the lake, a plane trailing a banner, and birds.
19. **Night:** street-lamp light pools along the roads, and car headlights.
20. **Building in progress:** scaffolding with a progress ring and sparkles. Finishing triggers the drop-in.

### Out of scope (decided)
Rotating buildings (the sprites are baked in one orientation), multiplayer and trading, and anything paid. Gems are earned only by playing.

## How it gets tested
- After each phase, a scripted playthrough runs in headless Chromium on an iPhone 13 profile: screenshots, a console-error check and frame timing.
- A Node pacing simulation plays the economy for 2 hours of game time and reports when each unlock arrives.
- Saves from v1 keep working (a migration fills in the new fields).
