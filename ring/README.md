# gush.best/ring — טבעת האש

A private party game, kept fully apart from the plugin site: own folder, own assets, noindex, never linked from the main page.
- `cards.js` rules and pictures, `net.js` realtime (two free public MQTT relays, encrypted with the table code), `app.js` ring, alarms, joining.
- No server. Alarm times come from a shared seed and a shared clock, so all phones ring together.
- After a change, raise `?v=` in `index.html`.
