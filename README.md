# Picas y fijas

Un juego de lógica: hay un número secreto de cifras distintas y tienes que adivinarlo. Después de cada intento sabes cuántas cifras están en su puesto (**fijas**) y cuántas están, pero en otro lado (**picas**).

**Jugar: <https://bahamong.github.io/picas-y-fijas-k8s/>**

No pide cuenta ni tiene anuncios. Se puede instalar en el celular y funciona sin internet, menos el modo en vivo.

| Inicio | Jugar solo | Contra la máquina |
|---|---|---|
| ![Portada con un ejemplo de fijas y picas](docs/inicio.png) | ![Partida con tres intentos y notas sobre el teclado](docs/solo.png) | ![Partida contra la máquina en el tema oscuro](docs/maquina.png) |

![Partida en el computador, con el tema oscuro](docs/computador.png)

## Formas de jugar

- **Solo**, con 3, 4 o 5 cifras. Las ayudas avisan si un intento contradice tus pistas y cuántos números quedan.
- **El número del día:** el mismo para todo el mundo, cambia a medianoche.
- **Contra la máquina,** en tres niveles: ella saca tu número mientras tú sacas el de ella.
- **Dos en un celular,** por turnos.
- **Reto por enlace:** cada quien juega cuando puede.
- **En vivo:** cada persona en su celular, al mismo tiempo.

También guarda tus marcas, tiene tema claro y oscuro, y se maneja con toque, teclado físico o lector de pantalla.

## Datos y privacidad

El juego no usa datos externos. Los números secretos los genera tu navegador, y el del día se calcula a partir de la fecha.

- Nombre, partidas y marcas se guardan solo en tu navegador. Se borran en «Mis marcas».
- En un **reto por enlace**, tu nombre y tu número viajan dentro del enlace. Están disfrazados, no cifrados: alguien con conocimientos técnicos podría leerlos.
- En vivo, los dos celulares se conectan directamente. Para encontrarse usan servidores públicos (relevos Nostr, y STUN de Google y Cloudflare) que ven la dirección IP, igual que la otra persona. En algunas redes móviles o de empresa la conexión directa no es posible; ahí sirve el reto por enlace.
- GitHub Pages aloja el sitio y registra las visitas como cualquier página web.

## Ejecutar en tu computador

Necesitas Node 22 o más reciente.

```bash
cd web
npm ci
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run build` | Construye el sitio en `web/dist` |
| `npm test` | Pruebas de las reglas, los enlaces, el modo en vivo y el guardado |
| `npm run peso` | Falla si el sitio pasa los límites de peso |
| `npm run e2e` | Juega partidas reales en un navegador, revisa accesibilidad y desbordes |
| `npm run capturas` | Vuelve a sacar las capturas de este README (después de `npm run build`) |

`npm run e2e` también prueba el servidor, así que necesita las dependencias de Python (`pip install -r servidor/requirements-dev.txt`). Sin ellas: `SIN_SERVIDOR=1 npm run e2e`.

Límites de peso, comprimido: 30 KB de JavaScript inicial, 85 KB la primera carga completa y 70 KB el modo en vivo, que solo se descarga al usarlo.

En cada cambio, GitHub corre todas las pruebas, construye la imagen, la despliega en un clúster de prueba y juega una partida contra ella. El sitio se publica solo si todo pasa.

## Versión con servidor: Docker y Kubernetes

El proyecto nació como trabajo de Sistemas Distribuidos en la Universidad de los Llanos: una API en Python (FastAPI) desplegada en Kubernetes. Sigue en `servidor/`, con la misma interfaz del sitio. Aquí el modo en vivo pasa por el servidor y no por servicios externos.

### Docker

Desde la raíz del repositorio:

```bash
docker build -f servidor/Dockerfile -t bahamong/picas-fijas:2.0 .
docker run --rm -p 8000:8000 bahamong/picas-fijas:2.0
```

Queda en <http://localhost:8000>, y la documentación de la API en `/docs`.

### Kubernetes

El clúster debe poder encontrar la imagen `bahamong/picas-fijas:2.0`: publícala con `docker push` o cárgala en el clúster (`kind load docker-image bahamong/picas-fijas:2.0`).

```bash
kubectl apply -f servidor/k8s/namespace.yml
kubectl apply -f servidor/k8s/
kubectl rollout status deployment/picas-fijas -n unillanos
kubectl port-forward -n unillanos service/picas-fijas-service 8080:80
```

Con el puerto abierto, `bash servidor/pruebas/pruebas.sh http://localhost:8080` juega una partida completa por la API.

Hay una sola réplica a propósito: las partidas viven en la memoria del proceso. Con varias, cada pod tendría las suyas y una partida creada en uno no existiría en los otros. Para escalar habría que guardarlas en un almacenamiento compartido, como Redis.

### Sin Docker

```bash
cd web && npm ci && npm run build:servidor && cd ../servidor
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

### API

| Método | Ruta | Qué hace | Cuerpo |
|---|---|---|---|
| POST | `/login` | Registra un nombre | `{"nombre":"ana"}` |
| POST | `/juego` | Crea una partida con tu número secreto | `{"nombre":"ana","numero":"8135"}` |
| PUT | `/juego/{id}` | Se une a una partida. Quién empieza es al azar | `{"nombre":"beto","numero":"4271"}` |
| POST | `/juego/{id}/jugar` | Prueba un número en tu turno | `{"nombre":"beto","numero":"1234"}` |
| POST | `/juego/{id}/rendirse` | Termina la partida y gana el rival | `{"nombre":"beto"}` |
| GET | `/juego/{id}` | Estado: `por_iniciar`, `en_juego` o `terminado` | |
| GET | `/juego` | Lista las partidas. Filtro opcional: `?estado=terminado` | |
| GET | `/salud` | Revisión de salud, con el nombre del pod | |

El número es un texto de 4 cifras distintas (`"0123"`), para no perder el cero inicial.

Al crear o unirse se puede mandar también `"ficha"`, un texto al azar. Si se manda, el servidor exige el mismo en cada jugada, y así nadie puede jugar con el nombre de otra persona.

## Carpetas

- `web/src/juego`: reglas, máquina, número del día y enlaces, sin nada de pantalla.
- `web/src/pantallas`, `web/src/piezas`, `web/src/estilos`: la interfaz (Preact).
- `web/src/vivo`: partidas en vivo, directas o por el servidor.
- `servidor/`: API, imagen y manifiestos de Kubernetes.

## Letras

[Playwrite Colombia](https://github.com/TypeTogether/Playwrite) y [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), ambas con licencia SIL Open Font. Las licencias están en `web/src/letras`.
