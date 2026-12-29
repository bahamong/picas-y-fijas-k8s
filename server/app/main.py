"""Distributed Picas y Fijas (Bulls and Cows) API.

The routes, the JSON fields and the game states are in Spanish because that is the API's published contract:

    juego = game, jugar = play, rendirse = give up, salud = health
    nombre = name, numero = number, ficha = token, creador = creator, jugadores = players, turno = turn,
    ganador = winner, intentos = guesses, picas = cows, fijas = bulls, numeros_secretos = secret numbers
    por_iniciar = waiting, en_juego = playing, terminado = over
"""

import hmac
import random
import socket
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .messages import say, wants_spanish

app = FastAPI(title="Picas y Fijas (Bulls and Cows)", description="Turn-based game API. Routes and fields are in Spanish; see the README for a glossary.")

players = {}
games = {}
next_id = 1

lock = threading.Lock()

WAITING = "por_iniciar"
PLAYING = "en_juego"
OVER = "terminado"

# Everything lives in memory: without these limits it would grow until the pod runs out of it.
MAX_GAMES = 500
MAX_PLAYERS = 5000
GAME_LIFETIME = 6 * 60 * 60  # seconds without activity


class Login(BaseModel):
    nombre: str


class PlayerNumber(BaseModel):
    nombre: str
    numero: str
    # Optional key the client creates when entering a game. If it was sent then, it has to be
    # repeated on every move: that way nobody can play under somebody else's name.
    ficha: str | None = None


class Surrender(BaseModel):
    nombre: str
    ficha: str | None = None


class Speaker:
    """Answers in the language of the request."""

    def __init__(self, accept_language: Annotated[str | None, Header()] = None):
        self.spanish = wants_spanish(accept_language)

    def say(self, key, **data):
        return say(key, self.spanish, **data)

    def error(self, status, key, **data):
        return HTTPException(status_code=status, detail=self.say(key, **data))


Voice = Annotated[Speaker, Depends()]


def check_number(number, voice):
    number = number.strip()
    if number == "":
        raise voice.error(400, "number_empty")
    if any(c not in "0123456789" for c in number):
        raise voice.error(400, "number_digits")
    if len(number) != 4:
        raise voice.error(400, "number_length")
    if len(set(number)) != 4:
        raise voice.error(400, "number_repeated")
    return number


def score(secret, guess):
    """Returns (bulls, cows)."""
    bulls = 0
    cows = 0
    for i in range(4):
        if guess[i] == secret[i]:
            bulls += 1
        elif guess[i] in secret:
            cows += 1
    return bulls, cows


def check_player(name, voice):
    name = name.strip()
    if name not in players:
        raise voice.error(404, "player_unknown", name=name)
    return name


def find_game(game_id, voice):
    if game_id not in games:
        raise voice.error(404, "game_unknown", id=game_id)
    return games[game_id]


def check_token(game, name, token, voice):
    expected = game["tokens"].get(name)
    if expected is not None and not hmac.compare_digest(expected.encode(), (token or "").encode()):
        raise voice.error(403, "other_device", name=name)


def clean_up():
    """Deletes inactive games and, if there are still too many, the oldest ones. Call it with the lock held."""
    limit = time.monotonic() - GAME_LIFETIME
    for game_id in [i for i, g in games.items() if g["last_seen"] < limit]:
        del games[game_id]
    while len(games) >= MAX_GAMES:
        del games[min(games, key=lambda i: (games[i]["state"] != OVER, games[i]["last_seen"]))]


def view(game):
    """What anybody can see: the secret numbers only once the game is over."""
    data = {
        "id": game["id"],
        "creador": game["creator"],
        "estado": game["state"],
        "jugadores": game["players"],
        "turno": game["turn"],
        "ganador": game["winner"],
        "intentos": game["guesses"],
        "creado": game["created"],
    }
    if game["state"] == OVER:
        data["numeros_secretos"] = game["numbers"]
    return data


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


@app.post("/login", summary="Register a name")
def login(data: Login, voice: Voice):
    name = data.nombre.strip()
    if name == "":
        raise voice.error(400, "name_empty")
    if len(name) > 20:
        raise voice.error(400, "name_long")
    if not all(c.isalpha() or c == " " for c in name):
        raise voice.error(400, "name_letters")
    with lock:
        if name in players:
            return {"mensaje": voice.say("player_back", name=name), "nombre": name}
        while len(players) >= MAX_PLAYERS:
            del players[next(iter(players))]
        players[name] = now()
    return {"mensaje": voice.say("player_new", name=name), "nombre": name}


@app.post("/juego", status_code=201, summary="Create a game")
def create_game(data: PlayerNumber, voice: Voice):
    global next_id
    name = check_player(data.nombre, voice)
    number = check_number(data.numero, voice)
    with lock:
        clean_up()
        game_id = next_id
        next_id += 1
        games[game_id] = {
            "id": game_id,
            "creator": name,
            "state": WAITING,
            "players": [name],
            "numbers": {name: number},
            "turn": None,
            "winner": None,
            "guesses": [],
            "created": now(),
            "tokens": {name: data.ficha},
            "last_seen": time.monotonic(),
        }
        return {"mensaje": voice.say("game_created"), "juego": view(games[game_id])}


@app.put("/juego/{game_id}", summary="Join a game")
def join_game(game_id: int, data: PlayerNumber, voice: Voice):
    name = check_player(data.nombre, voice)
    number = check_number(data.numero, voice)
    with lock:
        game = find_game(game_id, voice)
        if game["state"] != WAITING:
            raise voice.error(409, "game_taken")
        if name == game["creator"]:
            raise voice.error(400, "game_own")
        game["players"].append(name)
        game["numbers"][name] = number
        game["tokens"][name] = data.ficha
        game["last_seen"] = time.monotonic()
        game["state"] = PLAYING
        game["turn"] = random.choice(game["players"])
        return {"mensaje": voice.say("game_starts", name=game["turn"]), "juego": view(game)}


@app.post("/juego/{game_id}/jugar", summary="Try a number on your turn")
def play(game_id: int, data: PlayerNumber, voice: Voice):
    name = check_player(data.nombre, voice)
    with lock:
        game = find_game(game_id, voice)
        if game["state"] == WAITING:
            raise voice.error(409, "game_not_started")
        if game["state"] == OVER:
            raise voice.error(409, "game_over")
        if name not in game["players"]:
            raise voice.error(403, "not_in_game", name=name)
        check_token(game, name, data.ficha, voice)
        if game["turn"] != name:
            raise voice.error(409, "not_your_turn", name=game["turn"])

        guess = check_number(data.numero, voice)
        opponent = next(p for p in game["players"] if p != name)

        game["last_seen"] = time.monotonic()
        bulls, cows = score(game["numbers"][opponent], guess)
        game["guesses"].append({"jugador": name, "numero": guess, "picas": cows, "fijas": bulls, "hora": now()})

        if bulls == 4:
            game["state"] = OVER
            game["winner"] = name
            game["turn"] = None
            message = voice.say("won", name=name)
        else:
            game["turn"] = opponent
            message = voice.say("scored", bulls=bulls, cows=cows, name=opponent)

        return {"mensaje": message, "picas": cows, "fijas": bulls, "juego": view(game)}


@app.post("/juego/{game_id}/rendirse", summary="Give up")
def give_up(game_id: int, data: Surrender, voice: Voice):
    name = data.nombre.strip()
    with lock:
        game = find_game(game_id, voice)
        if game["state"] != PLAYING:
            raise voice.error(409, "game_not_running")
        if name not in game["players"]:
            raise voice.error(403, "not_in_game", name=name)
        check_token(game, name, data.ficha, voice)
        game["state"] = OVER
        game["turn"] = None
        game["winner"] = next(p for p in game["players"] if p != name)
        return {"mensaje": voice.say("gave_up", name=name, winner=game["winner"]), "juego": view(game)}


@app.get("/juego/{game_id}", summary="See a game")
def game_state(game_id: int, voice: Voice):
    with lock:
        return view(find_game(game_id, voice))


@app.get("/juego", summary="List games")
def list_games(estado: str | None = None):
    with lock:
        found = [
            {
                "id": game["id"],
                "creador": game["creator"],
                "estado": game["state"],
                "jugadores": game["players"],
                "ganador": game["winner"],
            }
            for game in games.values()
            if estado is None or game["state"] == estado
        ]
        return {"total": len(found), "juegos": found}


@app.get("/salud", summary="Health check")
def health():
    return {"estado": "ok", "pod": socket.gethostname()}


# The interface is built in web/ and copied here. It goes last so it does not cover the API.
STATIC = Path(__file__).parent / "static"
if STATIC.is_dir():
    app.mount("/", StaticFiles(directory=STATIC, html=True), name="interface")
