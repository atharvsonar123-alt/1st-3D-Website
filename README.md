# Atharv Sonar — 3D Scroll Orbit Portfolio

An interactive scroll-driven 80-frame 3D camera orbit portfolio built with HTML, Tailwind CSS, Canvas rendering, and vanilla JavaScript.

## Structure

- `index.html` — Scroll orbit stage + portfolio sections (`About`, `Skills`, `Projects`, `Journey`, `Beyond`, `Contact`)
- `styles.css` — Frosted-glass left navigation, preloader, telemetry HUD, and beat transitions
- `app.js` — Priority frame preloader, Retina canvas renderer, damped scroll scrubber, skill filter, and project modal
- `frames/` — 80 sequential 1080p frames (`ezgif-frame-001.jpg` to `ezgif-frame-080.jpg`)
- `assets/` — Local 16:9 project visuals (`project-inspector.jpg`, `project-beyond-us.jpg`, `project-3d-portfolio.jpg`)
- `vercel.json` — Clean URLs and immutable CDN cache headers for `/frames/*` and `/assets/*`
- `server.ps1` — Zero-dependency local PowerShell static server for Windows preview

## Local Preview (Windows)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\server.ps1 -Port 8080
```

Then open `http://localhost:8080/`.

## Deploy on Vercel

This is a zero-build static site with relative asset paths and `vercel.json` preconfigured:

1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep **Framework Preset** as `Other` (no build command or output directory override needed — root `./` is served directly).
4. Click **Deploy**.
