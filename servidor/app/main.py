import hmac
import random
import socket
import threading
import time
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

app = FastAPI(title="Picas y Fijas distribuido")

jugadores = {}
juegos = {}
siguiente_id = 1

candado = threading.Lock()

POR_INICIAR = "por_iniciar"
EN_JUEGO = "en_juego"
TERMINADO = "terminado"

# Los datos viven en memoria: sin estos topes crecerían hasta agotar la del pod.
MAX_JUEGOS = 500
MAX_JUGADORES = 5000
VIDA_JUEGO = 6 * 60 * 60  # segundos sin actividad

class Login(BaseModel):
    nombre: str

class JugadorNumero(BaseModel):
    nombre: str
    numero: str
    # Clave opcional que crea el cliente al entrar a un juego. Si la envió entonces,
    # tendrá que repetirla en cada jugada: así nadie puede jugar con su nombre.
    ficha: str | None = None

class Rendicion(BaseModel):
    nombre: str
    ficha: str | None = None

def validar_numero(numero):
    numero = numero.strip()
    if numero == "":
        raise HTTPException(status_code=400, detail="Debe enviar un número.")
    for c in numero:
        if c not in "0123456789":
            raise HTTPException(status_code=400, detail="El número solo puede tener dígitos del 0 al 9.")
    if len(numero) != 4:
        raise HTTPException(status_code=400, detail="El número debe tener exactamente 4 dígitos.")
    if len(set(numero)) != 4:
        raise HTTPException(status_code=400, detail="El número no puede tener dígitos repetidos.")
    return numero

def calcular_picas_fijas(secreto, intento):
    fijas = 0
    picas = 0
    for i in range(4):
        if intento[i] == secreto[i]:
            fijas += 1
        elif intento[i] in secreto:
            picas += 1
    return picas, fijas

def validar_jugador(nombre):
    nombre = nombre.strip()
    if nombre not in jugadores:
        raise HTTPException(status_code=404, detail="El jugador '" + nombre + "' no existe. Por favor, primero haga /login para registrarse.")
    return nombre

def buscar_juego(id_juego):
    if id_juego not in juegos:
        raise HTTPException(status_code=404, detail="El juego " + str(id_juego) + " no existe.")
    return juegos[id_juego]

def validar_ficha(juego, nombre, ficha):
    esperada = juego["fichas"].get(nombre)
    if esperada is not None and not hmac.compare_digest(esperada.encode(), (ficha or "").encode()):
        raise HTTPException(status_code=403, detail="Este juego se abrió como '" + nombre + "' desde otro equipo.")

def limpiar():
    """Borra los juegos sin actividad y, si aún hay demasiados, los más antiguos. Se llama con el candado puesto."""
    limite = time.monotonic() - VIDA_JUEGO
    for id_juego in [i for i, j in juegos.items() if j["visto"] < limite]:
        del juegos[id_juego]
    while len(juegos) >= MAX_JUEGOS:
        del juegos[min(juegos, key=lambda i: (juegos[i]["estado"] != TERMINADO, juegos[i]["visto"]))]

def ver_juego(juego):
    datos = {
        "id": juego["id"],
        "creador": juego["creador"],
        "estado": juego["estado"],
        "jugadores": juego["jugadores"],
        "turno": juego["turno"],
        "ganador": juego["ganador"],
        "intentos": juego["intentos"],
        "creado": juego["creado"],
    }
    if juego["estado"] == TERMINADO:
        datos["numeros_secretos"] = juego["numeros"]
    return datos

def hora_actual():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")

@app.post("/login")
def login(datos: Login):
    nombre = datos.nombre.strip()
    if nombre == "":
        raise HTTPException(status_code=400, detail="El nombre no puede estar vacío.")
    if len(nombre) > 20:
        raise HTTPException(status_code=400, detail="El nombre no puede tener más de 20 caracteres.")
    for c in nombre:
        if not (c.isalpha() or c == " "):
            raise HTTPException(status_code=400, detail="El nombre solo puede tener letras y espacios.")
    with candado:
        if nombre in jugadores:
            return {"mensaje": "Bienvenido de nuevo " + nombre, "nombre": nombre}
        while len(jugadores) >= MAX_JUGADORES:
            del jugadores[next(iter(jugadores))]
        jugadores[nombre] = hora_actual()
    return {"mensaje": "Jugador " + nombre + " registrado correctamente.",
            "nombre": nombre
            }

@app.post("/juego", status_code=201)
def crear_juego(datos: JugadorNumero):
    global siguiente_id
    nombre = validar_jugador(datos.nombre)
    numero = validar_numero(datos.numero)
    with candado:
        limpiar()
        id_juego = siguiente_id
        siguiente_id += 1
        juegos[id_juego] = {
            "id": id_juego,
            "creador": nombre,
            "estado": POR_INICIAR,
            "jugadores": [nombre],
            "numeros": {nombre: numero},
            "turno": None,
            "ganador": None,
            "intentos": [],
            "creado": hora_actual(),
            "fichas": {nombre: datos.ficha},
            "visto": time.monotonic(),
        }
        return {"mensaje": "Juego creado, esperando al otro jugador.",
                "juego": ver_juego(juegos[id_juego])
                }

@app.put("/juego/{id_juego}")
def unirse_juego(id_juego: int, datos: JugadorNumero):
    nombre = validar_jugador(datos.nombre)
    numero = validar_numero(datos.numero)
    with candado:
        juego = buscar_juego(id_juego)
        if juego["estado"] != POR_INICIAR:
            raise HTTPException(status_code=409, detail="El juego ya ha comenzado o ha terminado.")
        if nombre == juego["creador"]:
            raise HTTPException(status_code=400, detail="El creador del juego no puede unirse como jugador. Si no eres esa persona, entra con otro nombre.")
        juego["jugadores"].append(nombre)
        juego["numeros"][nombre] = numero
        juego["fichas"][nombre] = datos.ficha
        juego["visto"] = time.monotonic()
        juego["estado"] = EN_JUEGO
        juego["turno"] = random.choice(juego["jugadores"])
        return {"mensaje": "El juego ha comenzado, empieza " + juego["turno"],
                "juego": ver_juego(juego)}

@app.post("/juego/{id_juego}/jugar")
def jugar(id_juego: int, datos: JugadorNumero):
    nombre = validar_jugador(datos.nombre)
    with candado:
        juego = buscar_juego(id_juego)
        if juego["estado"] == POR_INICIAR:
            raise HTTPException(status_code=409, detail="El juego aún no ha comenzado, espera a que se una otro jugador.")
        if juego["estado"] == TERMINADO:
            raise HTTPException(status_code=409, detail="El juego ya ha terminado.")
        if nombre not in juego["jugadores"]:
            raise HTTPException(status_code=403, detail="El jugador '" + nombre + "' no está en este juego.")
        validar_ficha(juego, nombre, datos.ficha)
        if juego["turno"] != nombre:
            raise HTTPException(status_code=409, detail="No es tu turno de jugar, es el turno de " + juego["turno"] + ".")

        intento = validar_numero(datos.numero)

        if juego["jugadores"][0] == nombre:
            oponente = juego["jugadores"][1]
        else:
            oponente = juego["jugadores"][0]

        juego["visto"] = time.monotonic()
        picas, fijas = calcular_picas_fijas(juego["numeros"][oponente], intento)
        juego["intentos"].append({
            "jugador": nombre,
            "numero": intento,
            "picas": picas,
            "fijas": fijas,
            "hora": hora_actual(),
        })

        if fijas == 4:
            juego["estado"] = TERMINADO
            juego["ganador"] = nombre
            juego["turno"] = None
            mensaje = "¡Felicidades " + nombre + "! Has ganado el juego."
        else:
            juego["turno"] = oponente
            mensaje = str(picas) + " picas y " + str(fijas) + " fijas. Ahora es el turno de " + oponente + "."

        return {"mensaje": mensaje,
                "picas": picas,
                "fijas": fijas,
                "juego": ver_juego(juego)
        }

@app.post("/juego/{id_juego}/rendirse")
def rendirse(id_juego: int, datos: Rendicion):
    nombre = datos.nombre.strip()
    with candado:
        juego = buscar_juego(id_juego)
        if juego["estado"] != EN_JUEGO:
            raise HTTPException(status_code=409, detail="El juego no está en curso.")
        if nombre not in juego["jugadores"]:
            raise HTTPException(status_code=403, detail="El jugador '" + nombre + "' no está en este juego.")
        validar_ficha(juego, nombre, datos.ficha)
        juego["estado"] = TERMINADO
        juego["turno"] = None
        juego["ganador"] = next(j for j in juego["jugadores"] if j != nombre)
        return {"mensaje": nombre + " se rindió. Gana " + juego["ganador"] + ".", "juego": ver_juego(juego)}

@app.get("/juego/{id_juego}")
def estado_juego(id_juego: int):
    with candado:
        juego = buscar_juego(id_juego)
        return ver_juego(juego)

@app.get("/juego")
def listar_juegos(estado: str = None):
    with candado:
        lista = []
        for juego in juegos.values():
            if estado is not None and juego["estado"] != estado:
                continue
            lista.append({
                "id": juego["id"],
                "creador": juego["creador"],
                "estado": juego["estado"],
                "jugadores": juego["jugadores"],
                "ganador": juego["ganador"],
            })
        return {"total": len(lista),
                "juegos": lista}

@app.get("/salud")
def salud():
    return {"estado": "ok",
            "pod": socket.gethostname(),
    }

# La interfaz se compila en web/ y se copia aquí. Va de última para no tapar la API.
ESTATICOS = Path(__file__).parent / "static"
if ESTATICOS.is_dir():
    app.mount("/", StaticFiles(directory=ESTATICOS, html=True), name="interfaz")
