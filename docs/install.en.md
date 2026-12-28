# Installation

**[한국어](install.md)**

OpenKapell was made and checked on a Mac. It has not been tried on Windows or Linux yet.

## What you need
| To do this | Minimum | Recommended |
|---|---|---|
| Listen in a browser | Chrome or Edge 113, Firefox 121, Safari 16.4, iOS 16.4 | A recent Safari or Chrome |
| Install on your computer | A Mac, Node 18, 1GB of free space | |
| Fix or make pieces | 8GB of memory, 2GB of free space, Python 3.9 | 16GB of memory, 10GB of free space |

**What we measured** (December 2026, Mac with M4 Pro)
- Screen: with 10× CPU throttling in Chrome, the heaviest piece (20,887 notes) drew 60 frames per second. About 400MB of memory after opening every piece. We could not slow down the graphics chip.
- Server: about 50MB of memory.
- Making a 30-second piece: 5 seconds, 280MB of memory.
- Changing one passage of a 10-minute ensemble piece: 64 seconds, 3.2GB of memory, and about 210MB of space to keep the original.

**What we tried at the minimum versions**: Chrome 113, Firefox 121, Node 18.20, and the Python 3.9.6 that comes with the Mac with freshly installed packages. All on a Mac.

**What we have not tried**: Safari and iOS 16.4 and Edge 113 are worked out from the features the app uses. We have not tried real old devices or a computer with 8GB of memory.

## Only to listen
All you need is [Node.js](https://nodejs.org) 18 or later. No other packages are downloaded.
```bash
node server.js
```
Open `http://127.0.0.1:3890` in a browser. On a Mac you can also double-click `start.command`. If macOS blocks it, use the command above, or press "Open Anyway" in **System Settings → Privacy & Security**.

A few buttons call other tools. "Export as a piece file" and adding a piece file to your music need `python3`, "Change this part" needs `ffmpeg`, and turning a `.mid` score into sound needs everything in the table below.

## To fix or make pieces
| What you need | How to install it on a Mac | Used for |
|---|---|---|
| ffmpeg | `brew install ffmpeg` | Everything |
| fluidsynth | `brew install fluid-synth` | New pieces |
| Python 3.9 or later and packages | The two lines below | Everything |
| Sound library | See below | New pieces |

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

### Sound library
Create a `soundfonts/` folder and put **MuseScore_General.sf2** (about 216MB, MIT) in it.
Where to get it: <https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/>

You can use another SoundFont. Add `"soundfont": {"file": "soundfonts/name.sf2", "license": "…", "credit": "…", "source": "…", "note": "name"}` to `song.json`. Do not share pieces made with sounds whose terms you do not know.

## Opening it from other devices
At first the app opens only on this computer. To open it from a phone or tablet on a network you trust, such as your home Wi-Fi, start it like this.
```bash
HOST=0.0.0.0 node server.js
```
In a browser on the other device, open `http://<IP address of this computer>:3890`. To use a name instead of the number, write the name in `data/hosts.json`, in lowercase and without `http://` or the port. Example: `["my-mac.local"]`

On a device opened this way, saving pieces on the device is not available. Browsers allow it only on `https` addresses.

**There is no login.** Anyone on the same network can read, change and delete your memos. Do not start it this way on Wi-Fi in a café or at school, and do not put it on the internet as it is.

## When something goes wrong
The tools speak Korean.

| What you see | What to do |
|---|---|
| `소리 묶음이 없습니다` (there is no sound library) | See 'Sound library' above |
| `fluidsynth 가 멈췄습니다` (fluidsynth stopped), `No such file … 'fluidsynth'` | `brew install fluid-synth` |
| `No module named 'mido'` | Check that you called it with `.venv/bin/python` |
| The port is in use (EADDRINUSE) | It is already running. To use another port: `PORT=3999 node server.js` |
| A new piece does not show up | Reload the screen |
