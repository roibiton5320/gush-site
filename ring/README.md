# gush.best/ring — טבעת האש

A private party game, kept fully apart from the plugin site: own folder, own assets, noindex, never linked from the main page.
- Two languages, chosen per phone: `lang.js` holds every screen text (he, zh), `cards.js` holds the rules in both (`RULES`, `RULES_ZH`, `SECRET`). Notes between phones travel as keys, so each phone shows its own language.
- `cards.js` rules and pictures, `net.js` realtime (two free public MQTT relays, encrypted with the table code), `app.js` ring, alarms, joining.
- No server. Alarm times come from a shared seed and a shared clock, so all phones ring together.
- After a change, raise `?v=` in `index.html`.
- Pictures: `../../ring-art/cards.py` (Blender 5, Cycles): `blender -b -P cards.py -- OUT all 110 760`, then saved as webp in `img/`. Sounds in `snd/` are synthesized; Carmit is the macOS Hebrew voice.
