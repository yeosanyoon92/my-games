CHRONO - HOT

Itch.io upload package for the browser game. Upload index.html and README.txt
as an HTML game. The Three.js renderer and display fonts are loaded from CDNs,
so an internet connection is required when running the game.

Controls
  W / A / S / D   Move; movement speeds up the world
  Mouse            Aim; mouse movement also speeds up the world
  Left click       Fire or slash with the katana
  1 / 2 / 3 / 4    Pistol / shotgun / katana / recovered rifle
  E                Pick up a nearby object or dropped rifle
  G or right click Throw the object in hand
  Space            Katana slash, or throw a held object
  F                Reload the selected firearm
  Shift            Sprint
  R                Restart the current room

On touch screens, use the left joystick to move, drag the right side to aim,
and use the on-screen fire, blade, grab, throw, and reload buttons.

Chain eliminations for a higher score. Aim for the head for a bonus, use
thrown objects to disarm enemies, and reflect red projectiles with the katana.
The simulation now has ten rooms. Room 1 is the warm-up; rooms 2-6 add larger
arenas, extra hostiles, reinforcements, faster attacks, and moving cover. Rooms
7-10 are extreme endurance fights with runners, armored heavies, sharpshooters,
explosive bombers, shifting obstacles, repeated waves, and a multi-hit boss.
Hostile fire keeps a small chronal drift even while you stand still, so keep
moving and use cover.

Each cleared room shows a 3-second highlight reel selected from key moments
such as kills, bullet deflections, and incoming hits. At the end, click RUN IT
AGAIN or press Enter/Space; the pointer is released for the end screen.

To test locally, serve this folder over HTTP (ES modules do not run from
file:// URLs). For example:
  py -m http.server 8102
