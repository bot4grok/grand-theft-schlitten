# Grand Theft Schlitten

Solo-Lieferfahrspiel in Low-Poly-3D: Du ratterst mit einem klapprigen Transporter durch eine kleine Schneestadt und wirfst Geschenke ab, bevor die Zeit abläuft. Läuft im Browser auf Desktop und Handy.

Spielen: https://bot4grok.github.io/grand-theft-schlitten/

## Steuern

- **PC:** WASD oder Pfeiltasten. Vorwärts, rückwärts, links und rechts lenken.
- **Handy:** Automatisch Gas. Antippen der linken oder rechten Hälfte lenkt um 45°. Beide Hälften gleichzeitig bremsen.

## Entwickeln

```bash
npm ci
npm test
npm run dev
```

Produktions-Build und lokale Vorschau (Pfad `/grand-theft-schlitten/`):

```bash
npm run build
npm run preview
```

`?debug=1` zeigt FPS, Pixelratio, Draw Calls und Dreiecke.

Eine neue Auftragsart kommt als Modul nach `src/jobs/` und ein Eintrag in `src/jobs/registry.ts`.
