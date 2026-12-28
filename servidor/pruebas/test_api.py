import pytest
from fastapi.testclient import TestClient

from app import main

api = TestClient(main.app)


@pytest.fixture(autouse=True)
def limpio():
    main.juegos.clear()
    main.jugadores.clear()


def entrar(*nombres):
    for n in nombres:
        assert api.post("/login", json={"nombre": n}).status_code == 200


def partida(**fichas):
    entrar("ana", "beto")
    j = api.post("/juego", json={"nombre": "ana", "numero": "8135", "ficha": fichas.get("ana")}).json()["juego"]
    r = api.put(f"/juego/{j['id']}", json={"nombre": "beto", "numero": "4271", "ficha": fichas.get("beto")})
    assert r.status_code == 200
    return r.json()["juego"]


def jugar(j, nombre, numero, ficha=None):
    return api.post(f"/juego/{j['id']}/jugar", json={"nombre": nombre, "numero": numero, "ficha": ficha})


@pytest.mark.parametrize("numero", ["", "12a4", "123", "1123", "12345", "١٢٣٤"])
def test_rechaza_numeros_invalidos(numero):
    entrar("ana")
    assert api.post("/juego", json={"nombre": "ana", "numero": numero}).status_code == 400


@pytest.mark.parametrize("nombre", ["", "   ", "x" * 21, "ana1", "<b>"])
def test_rechaza_nombres_invalidos(nombre):
    assert api.post("/login", json={"nombre": nombre}).status_code == 400


def test_partida_completa():
    j = partida()
    a = j["turno"]
    b = "beto" if a == "ana" else "ana"
    secreto = {"ana": "8135", "beto": "4271"}
    assert jugar(j, b, "1234").status_code == 409
    r = jugar(j, a, "1234").json()
    assert (r["picas"], r["fijas"]) == main.calcular_picas_fijas(secreto[b], "1234")
    assert "numeros_secretos" not in r["juego"]
    assert jugar(j, b, "0679").status_code == 200
    final = jugar(j, a, secreto[b]).json()["juego"]
    assert (final["estado"], final["ganador"]) == ("terminado", a)
    assert final["numeros_secretos"] == secreto
    assert jugar(j, b, "1234").status_code == 409


def test_nadie_juega_con_el_nombre_de_otro():
    j = partida(ana="clave-ana", beto="clave-beto")
    t = j["turno"]
    assert jugar(j, t, "1234").status_code == 403
    assert jugar(j, t, "1234", "ñ").status_code == 403
    assert api.post(f"/juego/{j['id']}/rendirse", json={"nombre": t}).status_code == 403
    assert "clave" not in api.get(f"/juego/{j['id']}").text
    assert jugar(j, t, "1234", "clave-" + t).status_code == 200


def test_rendirse():
    j = partida()
    r = api.post(f"/juego/{j['id']}/rendirse", json={"nombre": "ana"}).json()["juego"]
    assert (r["estado"], r["ganador"]) == ("terminado", "beto")


def test_unirse():
    j = partida()
    entrar("carla")
    assert api.put(f"/juego/{j['id']}", json={"nombre": "carla", "numero": "1234"}).status_code == 409
    assert api.put("/juego/999", json={"nombre": "carla", "numero": "1234"}).status_code == 404
    propio = api.post("/juego", json={"nombre": "carla", "numero": "1234"}).json()["juego"]["id"]
    assert api.put(f"/juego/{propio}", json={"nombre": "carla", "numero": "1234"}).status_code == 400
    assert [x["id"] for x in api.get("/juego?estado=por_iniciar").json()["juegos"]] == [propio]


def test_la_memoria_no_crece_sin_limite(monkeypatch):
    monkeypatch.setattr(main, "MAX_JUEGOS", 5)
    monkeypatch.setattr(main, "MAX_JUGADORES", 3)
    entrar("a", "b", "c", "d", "ana")
    assert len(main.jugadores) == 3
    ids = [api.post("/juego", json={"nombre": "ana", "numero": "8135"}).json()["juego"]["id"] for _ in range(9)]
    assert sorted(main.juegos) == ids[-5:]
    main.juegos[ids[-1]]["visto"] -= main.VIDA_JUEGO + 1
    api.post("/juego", json={"nombre": "ana", "numero": "8135"})
    assert ids[-1] not in main.juegos
