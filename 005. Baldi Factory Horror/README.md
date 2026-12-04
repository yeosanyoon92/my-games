# Professor Gear: The Last Shift

A self-contained, first-person Canvas raycasting horror escape game. It requires no package installation, external assets, or network access.

## Gameplay

Recover the stage's batteries, avoid Professor Gear, hide in a cabinet when needed, then reach the emergency exit. No tapes or secondary puzzle objects are present. The factory grid is 220 x 200 world units (10 times the former 22 x 20 layout in each dimension).

| Stage | Batteries | Pursuers | Speed | Battery checks |
| --- | ---: | ---: | --- | --- |
| Practice | 3 | 1 | Slow | None |
| Night Shift | 6 | 2 | Medium | Increasing arithmetic difficulty |
| Nightmare | 10 | 3 | Fast | Hard arithmetic; final check glitches |

Picking up batteries wakes the pursuers, and each recovered battery makes them faster. When you hide, pursuers investigate the cabinet's last known location, then search elsewhere. The mini-map marks batteries, cabinets, pursuers, and the exit.

## Run

Open `index.html` in a modern desktop or mobile browser. To serve it locally on port 8106, run this from the game folder:

```powershell
python -m http.server 8106
```

Then visit `http://localhost:8106`.

## Controls

- **WASD** move, **mouse** look in both axes, **Shift** sprint.
- **Left click** launches the blue GrabPack hand; **right click** launches the red hand. Aim at a battery to recover it from a distance.
- **E** pick up a nearby battery; **F** hide in or exit a cabinet.
- If pointer lock is unavailable, click and drag the game view to look around.
- Mobile: use the on-screen movement pad, drag the view horizontally and vertically, and tap the hand/sprint buttons.
- Quiz popups release mouse lock. Click an answer or use arrow keys and **Enter/Space**.

## Build an itch.io archive

Run this in the project folder:

```powershell
Compress-Archive -Path index.html,README.md -DestinationPath baldi_factory_horror_itch.zip -Force
```
