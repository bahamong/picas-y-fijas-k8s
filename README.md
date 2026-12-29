# Picas y fijas (Bulls and Cows)

A logic game, known in Colombia as *picas y fijas*: there is a secret number made of different digits and you have to work it out. After each guess you are told how many digits are in the right place (**bulls**, or *fijas*) and how many are in the number but somewhere else (**cows**, or *picas*).

**Play: <https://bahamong.github.io/picas-y-fijas-k8s/>**

In English and Spanish. No accounts and no ads. It can be installed on a phone and works offline, except for live mode.

| Home | Playing solo | Against the machine | In Spanish |
|---|---|---|---|
| ![Home page with an example of bulls and cows](docs/home.png) | ![Game with three guesses and notes on the keypad](docs/solo.png) | ![Game against the machine in the dark theme](docs/machine.png) | ![Home page in Spanish, dark theme](docs/spanish.png) |

![Game on a computer, dark theme](docs/desktop.png)

## Ways to play

- **Solo,** with 3, 4 or 5 digits. Hints tell you if a guess contradicts your clues and how many numbers are left.
- **Number of the day:** the same one for everybody, changes at midnight.
- **Against the machine,** at three levels: it guesses your number while you guess its own.
- **Two on one phone,** taking turns.
- **Challenge by link:** everybody plays whenever they can.
- **Live:** each person on their own phone, at the same time.

It also keeps your stats and can be used by touch, with a physical keyboard or with a screen reader.

**Settings** has the language and the theme (light, dark or automatic). On the first visit the game opens in Spanish if the browser is in Spanish, and in English otherwise.

## Data and privacy

The game uses no external data. Your browser generates the secret numbers, and the number of the day is worked out from the date.

- Your name, games and stats are saved only in your browser. You can delete them in “My stats”.
- In a **challenge by link**, your name and your number travel inside the link. They are disguised, not encrypted: someone with technical knowledge could read them.
- In live mode the two phones connect directly. To find each other they use public servers (Nostr relays, and STUN from Google and Cloudflare) that see the IP address, and so does the other person. Some mobile or company networks do not allow direct connections; a challenge by link works there.
- GitHub Pages hosts the site and logs visits like any web page.

## Run it on your computer

You need Node 22 or later.

```bash
cd web
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Builds the site into `web/dist` |
| `npm test` | Tests the rules, links, live mode, storage and translations |
| `npm run size` | Fails if the site goes over its size limits |
| `npm run e2e` | Plays real games in a browser and checks both languages, accessibility and overflow |
| `npm run screenshots` | Takes the screenshots in this README again (after `npm run build`) |

`npm run e2e` also tests the server, so it needs the Python dependencies (`pip install -r server/requirements-dev.txt`). Without them: `NO_SERVER=1 npm run e2e`.

Size limits, compressed: 33 KB of initial JavaScript (with both languages), 85 KB for the complete first load and 70 KB for live mode, which is only downloaded when used.

On every change, GitHub runs all the tests, builds the image, deploys it to a test cluster and plays a game against it. The site is published only if everything passes.

### Translations

Every text is in `web/src/i18n/en.ts` and `web/src/i18n/es.ts`. English defines which texts exist: if a translation is missing, the build fails. To add a language, create its file and add it to `web/src/i18n/index.ts`, to the first script in `web/index.html` and to the prerendered-home rules in `web/src/styles/base.css`, along with its own `web/public/manifest.<language>.webmanifest`.

## Server version: Docker and Kubernetes

The project started as an assignment for Distributed Systems at Universidad de los Llanos, Colombia: a Python API (FastAPI) deployed on Kubernetes. It lives on in `server/`, with the same interface as the site. Here live mode goes through the server instead of external services.

### Docker

From the root of the repository:

```bash
docker build -f server/Dockerfile -t bahamong/picas-fijas:2.0 .
docker run --rm -p 8000:8000 bahamong/picas-fijas:2.0
```

It runs at <http://localhost:8000>, with the API documentation at `/docs`.

### Kubernetes

The cluster has to be able to find the image `bahamong/picas-fijas:2.0`: publish it with `docker push` or load it into the cluster (`kind load docker-image bahamong/picas-fijas:2.0`).

```bash
kubectl apply -f server/k8s/namespace.yml
kubectl apply -f server/k8s/
kubectl rollout status deployment/picas-fijas -n unillanos
kubectl port-forward -n unillanos service/picas-fijas-service 8080:80
```

With the port open, `bash server/tests/smoke.sh http://localhost:8080` plays a whole game through the API.

There is a single replica on purpose: games live in the memory of the process. With several, each pod would have its own, and a game created in one would not exist in the others. Scaling would mean keeping them in shared storage, such as Redis.

### Without Docker

```bash
cd web && npm ci && npm run build:server && cd ../server
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

### API

Routes and fields keep their original Spanish names, because changing them would break existing clients. Messages come in English, or in Spanish if the request says so (`Accept-Language: es`).

| Method | Route | What it does | Body |
|---|---|---|---|
| POST | `/login` | Registers a name | `{"nombre":"ana"}` |
| POST | `/juego` | Creates a game with your secret number | `{"nombre":"ana","numero":"8135"}` |
| PUT | `/juego/{id}` | Joins a game. Who goes first is random | `{"nombre":"beto","numero":"4271"}` |
| POST | `/juego/{id}/jugar` | Tries a number on your turn | `{"nombre":"beto","numero":"1234"}` |
| POST | `/juego/{id}/rendirse` | Gives up: the rival wins | `{"nombre":"beto"}` |
| GET | `/juego/{id}` | Shows a game | |
| GET | `/juego` | Lists the games. Optional filter: `?estado=terminado` | |
| GET | `/salud` | Health check, with the name of the pod | |

The number is a text of 4 different digits (`"0123"`), so the leading zero is not lost.

When creating or joining, you can also send `"ficha"`, a random text. If you do, the server requires the same one on every move, so nobody can play under somebody else's name.

| Spanish | English | Spanish | English |
|---|---|---|---|
| `juego` | game | `turno` | turn |
| `nombre` | name | `ganador` | winner |
| `numero` | number | `intentos` | guesses |
| `jugadores` | players | `fijas` | bulls |
| `creador` | creator | `picas` | cows |
| `estado` | state | `numeros_secretos` | secret numbers |
| `por_iniciar` | waiting to start | `mensaje` | message |
| `en_juego` | in progress | `ficha` | token |
| `terminado` | over | `hora`, `creado` | time, created |

## Folders

- `web/src/game`: rules, machine, number of the day and links, with nothing about the screen.
- `web/src/screens`, `web/src/components`, `web/src/styles`: the interface (Preact).
- `web/src/i18n`: the texts in each language.
- `web/src/live`: live games, direct or through the server.
- `server/`: API, image and Kubernetes manifests.

## Fonts

[Playwrite Colombia](https://github.com/TypeTogether/Playwrite) and [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), both under the SIL Open Font License. The licenses are in `web/src/fonts`.
