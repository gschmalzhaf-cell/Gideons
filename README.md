# Gideon's Projekte

GitHub-Pages-Übersicht über meine Projekte:

- 📚 [Gideon's Bücherwelt](https://github.com/gschmalzhaf-cell/Gideon-s-B-cherwelt) (`v2.0.0`)
- 🌐 [Gideon's Übersetzer](https://github.com/gschmalzhaf-cell/Gideon-s-bersetzer) (`v1.8.0`)
- 📝 [Gideon's Notizen](https://github.com/gschmalzhaf-cell/AutoDoc) (`v1.9.1`)
- 🌿 [Gideon's RömerPlant](https://github.com/gschmalzhaf-cell/PlanzenR-mer) (`v2.16.0`)
- 🛒 [Gideon's Einkaufsliste](https://github.com/gschmalzhaf-cell/Einkaufsliste) (`v2.4.0`)
- 🧹 [Gideon's Putzplan](https://github.com/gschmalzhaf-cell/putzplan) (`v2.7.0`)
- 🎵 [Gideon's Lieder-Editor](https://github.com/gschmalzhaf-cell/Lieder-Editor) (`v1.3.0`) · [Live-Demo](https://gschmalzhaf-cell.github.io/Lieder-Editor/)
- ✍️ [Gideon's Autorenwerkstatt](https://github.com/gschmalzhaf-cell/Autorenwerkstatt) (`app-v0.4.0`)
- 🌳 [Gideon's Stammbaum](https://github.com/gschmalzhaf-cell/Gideon-s-Stammbaum) (`v1.9.0`)
- ⛏️ [Gideon's Sylvan AE2](https://github.com/gschmalzhaf-cell/AE2-Resource-Packs-for-Minecraft) – Waldmagie-Resource-Pack (64×64) für AE2

## Live

👉 [gschmalzhaf-cell.github.io/Gideons](https://gschmalzhaf-cell.github.io/Gideons/)

## 2.0 Grafik-Update

Die Website nutzt im **2.0 Grafik-Update** maßgeschneiderte **Nano Banana 3 Realismus-Grafiken** für den Hero-Bereich und jedes einzelne Projekt (`assets/img/projects/<slug>.jpg`) in Kombination mit einer **dynamischen FX-Engine** (Subtle Parallax, Glow-/Licht-Effekte und flüssige Übergänge, respektiert `prefers-reduced-motion`).

## Aufbau

Die Seite wird mit Jekyll von GitHub Pages gebaut (Quelle: Branch `gh-pages`, Pfad `/`).
Änderungen auf `main` vornehmen und nach `gh-pages` pushen –
der Push löst automatisch einen neuen Pages-Build aus.

- `_data/projects.yml` – alle Projektdaten (inkl. `slug`, `app_icon`, `image`, `platform`, `tagline`, `privacy`, `long_description`, `features`, `release_version`, `download_url`)
- `_includes/head.html`, `header.html`, `footer.html` – gemeinsamer SEO-/OG-Header, Navigation mit Hell/Dunkel-Umschalter und Footer
- `_layouts/project.html` + `projekte/<slug>/index.html` – Detailseite pro Projekt mit Projekt-Artwork, Direkt-Download, Faktenleiste, Feature-Karten und Vor/Zurück-Navigation
- `assets/icons/<slug>/` – App-Icons der Projekte (aus den jeweiligen Repos)
- `assets/img/` – Hero-Illustration (`hero-atelier.jpg`), OG-Preview (`og-preview.jpg`), SVG-Favicon (`favicon.svg`) und Nano Banana 3 Projekt-Artworks unter `assets/img/projects/<slug>.jpg`
- `assets/js/main.js` – Plattform-Filter, Live-Suche (`/`-Shortcut), Hell/Dunkel-Modus und dynamische FX-Engine
- `index.html` – Startseite mit Editorial-Hero, Filterleiste, Projekt-Kacheln und Prinzipien

## Automatisierung

- `.github/workflows/update-projects.yml` – läuft **montags 07:00 UTC** (manuell via *Actions → Run workflow*):
  `scripts/update_projects.py` listet alle öffentlichen Repos des Users (via `gh` CLI mit automatischem `urllib.request`-Fallback gegen `https://api.github.com`), ergänzt neue automatisch
  in `_data/projects.yml`, legt fehlende Detailseiten unter `projekte/<slug>/` an, aktualisiert
  Release-Versionen sowie APK-/Installer-Downloadlinks und pusht nach `gh-pages`.
  Lokal testbar: `python scripts/update_projects.py --dry-run`
- `.github/workflows/optimization-suggestions.yml` – läuft **am 1. des Monats, 09:00 UTC**:
  `scripts/audit_site.py` prüft die Seite auf Lücken (fehlende Beschreibungen, Features, Icons,
  Projekt-Artworks, Release-Daten, OG-Image, Detailseiten) und legt das Ergebnis als Issue ab bzw. kommentiert
  das bestehende `[Optimierung]`-Issue
