# Crossline — Switchyard

Crossline is a first-person browser shooter for desktop keyboard and mouse. Switchyard includes a central loading hall, two open cargo yards, shipping-container cover, and a north gallery with stairs. The Three.js scenery, weapon, characters, textures, and audio are generated locally.

## Play locally

With Node.js 22 or newer installed, run:

```sh
npm install
npm run dev
```

Open **http://localhost:5173** in a desktop browser with WebGL 2. Pick **Volt** or **Rift** under **Operator Selection**, then click **Quick Deploy** under **Roam & Hunt**. Three Bastion-style sentinels patrol Switchyard, fire back, and respawn after two seconds. The compass shows your current sector. Press **Escape** to release the mouse and open the menu.

For multiplayer, select **Create Room** under **Room / Party** and share the invite link or six-character code. Friends can enter the code and select **Join Room**. With 2–6 players, the host can select **Start Match** to begin a private Free-for-All. First to 15 eliminations wins, or the player with the most at three minutes. Each guest selects **Deploy** when prompted to capture the mouse. For LAN play, open the game on the host computer’s LAN address before copying an invite. A `localhost` link works only on the computer running the game.

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Space / Ctrl | Jump / sprint |
| Left mouse / R | Fire / reload |
| Shift / E | Mobility / signature ability |

Volt’s **Surge** gives 3.8 seconds of steerable Overdrive with faster firing and reloads. Its cooldown starts when Overdrive ends. **Arc Line** follows your aim for up to 2.2 seconds. Press **E** again to cancel it.

Rift’s **Phase Step** can blink through one cyan energy panel. Solid cover caps the destination. **Gravity Well** throws an orb that bounces off walls and leaves a 4.5 m field for five seconds. The field pulls opponents inward, slows movement, and suppresses jumps. The speaker button toggles procedural audio.

## Graphics

Choose a preset from **Graphics** in the lobby or pause menu. Render pixel ratio is also capped at the display’s device pixel ratio and by a viewport pixel budget.

| Preset | Pixel ratio cap | Sun shadow map | Lighting and effects |
| --- | --- | --- | --- |
| Low | 0.72× | 512² | Static shadows and reduced impact effects |
| Medium | 1× | 1024² | Light shafts and muzzle lighting |
| High | 1.5× | 2048² | Moving operator shadows, dust, and fuller combat effects |

## Test locally

`npm test` runs the authoritative simulation checks for movement, cover, abilities, bots, respawns, and match scoring. `npm run build` type-checks the client and builds the production bundle.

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
