# OpenKapell

**[한국어](README.ko.md)**

*"Haydn had Esterháza. Now anyone can command an orchestra from home."*

![In the Hall of the Mountain King: a stage where each seat lights up, the special stage, and the view from the conductor's place](docs/stage.en.webp)

### Why I Made This
Listening to classical orchestra music as a beginner, I could hear many instruments playing at once, yet I often had no idea which instrument I was hearing—or even what it was called. I made **OpenKapell** so I could watch which seats are playing on stage, click an instrument to recognize its sound, and follow a piece through short passage notes without reading a score.

Inspired by stories of Haydn working alongside the court orchestra at Esterháza, I built this with the help of AI agents to check public scores and refine the sound and the stage piece by piece. The web app runs in the browser with zero external JavaScript libraries and makes no AI calls at runtime.

### How to Use It
- **For listeners**: Open the web trial ([openkapell.app](https://openkapell.app/)), press play, and watch which seats light up. To switch between the same passage before and after conducting, open [openkapell.app/#before-after](https://openkapell.app/#before-after). Press an instrument to highlight its notes and read what to listen for—on ensemble pieces with separated tracks, you can also bring that instrument's audio forward. Follow the **Guide** as the music plays, leave personal marks or memos (stored only in your browser), or open `.orchestra` packages that bundle audio and score (rendering bare `.mid` files requires the local installed edition with `fluidsynth`).
- **As a seed to fork and grow**: OpenKapell is released as a **seed**—code meant to be forked and grown into your own instrument—rather than a centrally maintained service. This repository does not accept routine `Issues` or `Pull Requests`. Instead, you are warmly invited to fork the code, keep updating your own edition (please use a distinct name and credit OpenKapell if you publish a fork), refine the conducting scripts, share `.orchestra` packages whose components permit redistribution (with proper credits and license notices), or remix the stage for rock, metal, jazz, and new visual effects (an empty 80-line stage is in `specials/_template/`). Share what you build in `GitHub Discussions → Show & Tell`, and report security vulnerabilities privately on GitHub via `SECURITY.md`.
- **With an AI agent**: You can ask an AI agent on your own computer to fix the spots you marked or to make a short piece. See [docs/with-ai.en.md](docs/with-ai.en.md) for which model to use and [docs/install.en.md](docs/install.en.md) for setup.
- **Licenses**: Code is `MIT` (`Copyright (c) 2026 Jiwoong (OpenKapell)`), original commentary, piece and composer stories, and cover art are `CC BY 4.0` (`OpenKapell (Jiwoong)`), numeric timing tables are `CC0`, and each included score, recording, font, and photo follows the license listed on the credits page (`/credits/` in the web trial, `public/credits/` in this repository) and in its package manifest. [ASSET_LICENSES.md](ASSET_LICENSES.md) lists them one by one. Performances marked **Listening only** there (the Violin Concerto, the Piano Concerto and Happy Birthday) are not under `MIT`; please do not share their sound files on their own or modify them.
- **Also here**: [Privacy](PRIVACY.md) · [Changelog](CHANGELOG.md) · [Reporting a vulnerability](SECURITY.md)

— **Jiwoong · OpenKapell**
