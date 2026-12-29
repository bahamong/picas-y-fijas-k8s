import string

import pytest
from fastapi.testclient import TestClient

from app import main
from app.messages import MESSAGES, wants_spanish

api = TestClient(main.app)


@pytest.fixture(autouse=True)
def clean():
    main.games.clear()
    main.players.clear()


def register(*names):
    for n in names:
        assert api.post("/login", json={"nombre": n}).status_code == 200


def start_game(**tokens):
    register("ana", "beto")
    g = api.post("/juego", json={"nombre": "ana", "numero": "8135", "ficha": tokens.get("ana")}).json()["juego"]
    r = api.put(f"/juego/{g['id']}", json={"nombre": "beto", "numero": "4271", "ficha": tokens.get("beto")})
    assert r.status_code == 200
    return r.json()["juego"]


def play(g, name, number, token=None):
    return api.post(f"/juego/{g['id']}/jugar", json={"nombre": name, "numero": number, "ficha": token})


@pytest.mark.parametrize("number", ["", "12a4", "123", "1123", "12345", "١٢٣٤"])
def test_rejects_invalid_numbers(number):
    register("ana")
    assert api.post("/juego", json={"nombre": "ana", "numero": number}).status_code == 400


@pytest.mark.parametrize("name", ["", "   ", "x" * 21, "ana1", "<b>"])
def test_rejects_invalid_names(name):
    assert api.post("/login", json={"nombre": name}).status_code == 400


def test_whole_game():
    g = start_game()
    a = g["turno"]
    b = "beto" if a == "ana" else "ana"
    secret = {"ana": "8135", "beto": "4271"}
    assert play(g, b, "1234").status_code == 409
    r = play(g, a, "1234").json()
    assert (r["fijas"], r["picas"]) == main.score(secret[b], "1234")
    assert "numeros_secretos" not in r["juego"]
    assert play(g, b, "0679").status_code == 200
    final = play(g, a, secret[b]).json()["juego"]
    assert (final["estado"], final["ganador"]) == ("terminado", a)
    assert final["numeros_secretos"] == secret
    assert play(g, b, "1234").status_code == 409


def test_score():
    assert main.score("8310", "3815") == (1, 2)
    assert main.score("8310", "0138") == (0, 4)
    assert main.score("8310", "8310") == (4, 0)


def test_nobody_plays_under_another_name():
    g = start_game(ana="key-ana", beto="key-beto")
    t = g["turno"]
    assert play(g, t, "1234").status_code == 403
    assert play(g, t, "1234", "ñ").status_code == 403
    assert api.post(f"/juego/{g['id']}/rendirse", json={"nombre": t}).status_code == 403
    assert "key-" not in api.get(f"/juego/{g['id']}").text
    assert play(g, t, "1234", "key-" + t).status_code == 200


def test_give_up():
    g = start_game()
    r = api.post(f"/juego/{g['id']}/rendirse", json={"nombre": "ana"}).json()["juego"]
    assert (r["estado"], r["ganador"]) == ("terminado", "beto")


def test_join():
    g = start_game()
    register("carla")
    assert api.put(f"/juego/{g['id']}", json={"nombre": "carla", "numero": "1234"}).status_code == 409
    assert api.put("/juego/999", json={"nombre": "carla", "numero": "1234"}).status_code == 404
    own = api.post("/juego", json={"nombre": "carla", "numero": "1234"}).json()["juego"]["id"]
    assert api.put(f"/juego/{own}", json={"nombre": "carla", "numero": "1234"}).status_code == 400
    assert [x["id"] for x in api.get("/juego?estado=por_iniciar").json()["juegos"]] == [own]


def test_memory_does_not_grow_without_limit(monkeypatch):
    monkeypatch.setattr(main, "MAX_GAMES", 5)
    monkeypatch.setattr(main, "MAX_PLAYERS", 3)
    register("a", "b", "c", "d", "ana")
    assert len(main.players) == 3
    ids = [api.post("/juego", json={"nombre": "ana", "numero": "8135"}).json()["juego"]["id"] for _ in range(9)]
    assert sorted(main.games) == ids[-5:]
    main.games[ids[-1]]["last_seen"] -= main.GAME_LIFETIME + 1
    api.post("/juego", json={"nombre": "ana", "numero": "8135"})
    assert ids[-1] not in main.games


@pytest.mark.parametrize(
    "header, spanish",
    [("es", True), ("es-CO,es;q=0.9,en;q=0.8", True), ("ES", True), ("en-US,es;q=0.5", False), ("fr", False), ("est", False), ("", False), (None, False)],
)
def test_chooses_the_language(header, spanish):
    assert wants_spanish(header) is spanish


def test_answers_in_the_language_of_the_request():
    def error(language):
        return api.get("/juego/999", headers={"Accept-Language": language}).json()["detail"]

    assert error("en") == "Game 999 does not exist."
    assert error("es-CO") == "El juego 999 no existe."


def test_both_languages_use_the_same_data():
    def fields(text):
        return {f for _, f, _, _ in string.Formatter().parse(text) if f}

    for key, (english, spanish) in MESSAGES.items():
        assert fields(english) == fields(spanish), key
        assert english != spanish, key
