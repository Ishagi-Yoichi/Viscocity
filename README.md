# Crossline — Switchyard

Crossline is a first-person browser shooter for desktop keyboard and mouse. Switchyard includes a central loading hall, two open cargo yards, shipping-container cover, and a north gallery with stairs. The Three.js scenery, weapon, characters, textures, and audio are generated locally.

## Play locally

With Node.js 22 or newer installed, run:

```sh
npm install
npm run dev
```

Open **http://localhost:5173**. Pick **Volt** or **Rift**, then click **Roam & Hunt** to deploy into Switchyard with three patrolling sentinels. They fire back and respawn after two seconds. Try the loading hall first, then search the east cargo yard and the south service yard. The compass names the sector you are in. Press **Escape** to free the mouse or adjust graphics quality.

For multiplayer, select **Create Room** and copy the invite link or six-character code. With 2–6 players, the host can start a private Free-for-All. First to 15 eliminations wins, or the player with the most at three minutes. If someone joins an active match, they click **Deploy** to capture their mouse. For LAN play, open the game on the host computer’s LAN address before copying an invite. A `localhost` link works only on the computer running the game.

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Space / Ctrl | Jump / sprint |
| Left mouse / R | Fire / reload |
| Shift / E | Mobility / signature ability |

Volt uses Surge and Arc Line. Rift uses Phase Step and Gravity Well. Rift can blink through one cyan energy panel. Solid cover stops the blink at the nearest legal point along the aim direction. Low quality reduces render resolution, and the speaker button toggles procedural audio.

## Production

```sh
npm run build
npm start
```

The production service listens at **http://localhost:3001** by default. Set `PORT` to change it. Deploy the same long-lived Node service behind TLS and forward WebSocket upgrades for internet play. Rooms are held in memory.

Run `npm test` for the authoritative simulation checks. `client/` contains the Three.js renderer and tactical HUD, `shared/` defines map geometry and movement used on both sides, and `server/` owns combat, bots, and rooms at 60 ticks per second.
