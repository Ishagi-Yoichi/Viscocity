# Crossline — Switchyard

Crossline is a first-person browser shooter for desktop keyboard and mouse. Switchyard is a three-lane freight arena with a north watchtower yard, a two-floor warehouse and catwalk bridge, and a south container lane with an underground maintenance route. The Three.js scenery, weapon, characters, textures, and audio are generated locally.

## Play locally

With Node.js 22 or newer installed, run:

```sh
npm install
npm run dev
```

Open **http://localhost:5173** in a desktop browser with WebGL 2. Pick **Volt** or **Rift** under **Operator Selection**, then click **Quick Deploy** under **Roam & Hunt**. Three Bastion-style sentinels patrol Switchyard, fire back, and respawn after two seconds. The compass shows your current sector. Press **Escape** to release the mouse and open the menu.

Choose the **VX-18 Carbine** or **SR-90 Sniper Rifle** in the lobby. Hold right mouse to aim down sights. The SR-90 uses a five-round magazine and deals 90 body damage or a lethal headshot.

For multiplayer, select **Create Room** and share the invite link or six-character code. New rooms default to **1v1 Duel**. Invite one opponent, then select **Start 1v1 Match** to play to 15 eliminations with two humans and no bots. The host can use **Match mode** to switch to **Free-for-All** or **4v4 Team Battleground**. For teams, join **Team Alpha** or **Team Bravo** and select **Start 4v4 Match**. Leave **Fill empty slots with AI** enabled to play with as few as one human. Teams play to 25 eliminations, with a three-minute time limit and friendly fire disabled. Hold **Tab** for the scoreboard. Each guest selects **Deploy** to capture the mouse. For LAN play, open the game on the host computer’s LAN address before copying an invite.

### Explore Switchyard

- **Warehouse 1F and 2F**. From the Solo Hunt spawn, walk through the west loading entrance. Look for the storage doorways and the stairs along either end of the warehouse.
- **Catwalk Bridge**. Follow the upstairs balcony along the north wall, then cross the bridge to the North Yard gallery. The yard has stairs at both ends of the gallery and an overlook at each flank.
- **Maintenance Tunnel**. Follow the south container lane toward either end of the yard. The striped concrete stair mouths lead down to the same corridor, which has three offset corners and an exit on the opposite flank.

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Space / Ctrl | Jump / sprint |
| Left mouse / R | Fire / reload |
| Hold right mouse / Tab | Aim down sights / scoreboard |
| Shift / E | Mobility / signature ability |

Volt’s **Surge** gives 3.8 seconds of steerable Overdrive with faster firing and reloads. Its cooldown starts when Overdrive ends. **Arc Line** follows your aim for up to 2.2 seconds. Press **E** again to cancel it.

With Rift, hold **Shift** to aim Phase Step or hold **E** to preview the Gravity Orb’s trajectory. Release the key to cast, or use right mouse or **Escape** to cancel. Phase Step can target clear elevated surfaces and pass through one cyan energy panel. Gravity Well leaves a 4.5 m field for five seconds. The field pulls opponents inward, slows movement, and suppresses jumps. The speaker button toggles procedural audio.

Select **Switchyard**, **Greenreach**, or **Neon Ward** before deploying; the room host controls the map for multiplayer. Neon Ward has a transit skywalk, night-market alleys, and cover shielding the opposing spawn pads.

**Ghostwire** uses **Shift** to slide with a lower profile and **E** to send a running decoy that produces footsteps and a temporary enemy radar signal. **Bulwark** uses **Shift** to brace against frontal damage and **E** to deploy a temporary Hardlight Wall. Fire, aim, or reload to leave the brace. Hardlight blocks shots and can be vaulted. Walls cannot overlap a pending Phase Step destination; if new cover blocks the teleport path during its windup, Rift stays at the starting position.

## Graphics

Choose a preset from **Graphics** in the lobby or pause menu. Render pixel ratio is also capped at the display’s device pixel ratio and by a viewport pixel budget.

| Preset | Pixel ratio cap | Sun shadow map | Lighting and effects |
| --- | --- | --- | --- |
| Low | 0.72× | 512² | Static shadows and reduced impact effects |
| Medium | 1× | 1024² | Light shafts and muzzle lighting |
| High | 1.5× | 2048² | Moving operator shadows, dust, and fuller combat effects |

Neon Ward keeps its emissive signs and pavement glow on every preset. Low disables the district’s local point lights and animated sparks; Medium enables three local lights; High enables all seven local lights and the spark light.

## Test locally

`npm test` runs the authoritative simulation checks for movement, cover, cross-floor abilities, bot patrols, respawns, and 4v4 scoring. `npm run build` type-checks the client and builds the production bundle.

For a browser smoke test, switch graphics presets and select each operator in the lobby. Quick Deploy, fire and reload, use **Shift** and **E**, then pause and end the hunt. Open a second tab, join a room with its code, and start a private match from the host tab.

## Production

```sh
npm run build
npm start
```

The production service listens at **http://localhost:3001** by default. Set `PORT` to change it. Deploy the same long-lived Node service behind TLS and forward WebSocket upgrades for internet play. Rooms are held in memory.

### Vercel frontend

Import the repository using its root directory. The checked-in Vercel configuration builds and serves `dist/client`. Set `VITE_ROOM_SOCKET_URL` in the Vercel project to the public room server endpoint, for example `wss://rooms.example.com/socket`, before deploying. The URL is included in the browser bundle, so use a public endpoint without credentials. Rebuild after changing it.

Run the room server as a single long-lived Node process on a service that supports WebSocket upgrades. On Render, use `npm ci --include=dev && npm exec -- tsc -p tsconfig.server.json` as the build command, `npm start` as the start command, and `/health` as the health check. Both Quick Deploy and private matches use this process. The first connection after idle time can take about a minute on Render’s Free plan.

`client/` contains the Three.js renderer and tactical HUD, `shared/` defines map geometry and movement used on both sides, and `server/` owns combat, bots, and rooms at 60 ticks per second.
