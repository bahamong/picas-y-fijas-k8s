"""Everything the API says to people, in English and in Spanish."""

MESSAGES = {
    "number_empty": ("You must send a number.", "Debe enviar un número."),
    "number_digits": ("The number can only have digits from 0 to 9.", "El número solo puede tener dígitos del 0 al 9."),
    "number_length": ("The number must have exactly 4 digits.", "El número debe tener exactamente 4 dígitos."),
    "number_repeated": ("The number cannot have repeated digits.", "El número no puede tener dígitos repetidos."),
    "name_empty": ("The name cannot be empty.", "El nombre no puede estar vacío."),
    "name_long": ("Names cannot have more than 20 characters.", "El nombre no puede tener más de 20 caracteres."),
    "name_letters": ("Names can only have letters and spaces.", "El nombre solo puede tener letras y espacios."),
    "player_unknown": (
        "Player '{name}' does not exist. Please register first with /login.",
        "El jugador '{name}' no existe. Por favor, primero haga /login para registrarse.",
    ),
    "player_back": ("Welcome back, {name}.", "Bienvenido de nuevo {name}"),
    "player_new": ("Player {name} registered.", "Jugador {name} registrado correctamente."),
    "game_unknown": ("Game {id} does not exist.", "El juego {id} no existe."),
    "game_created": ("Game created, waiting for the other player.", "Juego creado, esperando al otro jugador."),
    "game_taken": ("The game has already started or finished.", "El juego ya ha comenzado o ha terminado."),
    "game_own": (
        "The creator of the game cannot join it as a player. If that is not you, use another name.",
        "El creador del juego no puede unirse como jugador. Si no eres esa persona, entra con otro nombre.",
    ),
    "game_starts": ("The game has started, {name} goes first.", "El juego ha comenzado, empieza {name}"),
    "game_not_started": (
        "The game has not started yet, wait for another player to join.",
        "El juego aún no ha comenzado, espera a que se una otro jugador.",
    ),
    "game_over": ("The game is already over.", "El juego ya ha terminado."),
    "game_not_running": ("The game is not in progress.", "El juego no está en curso."),
    "not_in_game": ("Player '{name}' is not in this game.", "El jugador '{name}' no está en este juego."),
    "other_device": (
        "This game was opened as '{name}' from another device.",
        "Este juego se abrió como '{name}' desde otro equipo.",
    ),
    "not_your_turn": ("It is not your turn, it is {name}'s turn.", "No es tu turno de jugar, es el turno de {name}."),
    "won": ("Congratulations, {name}! You won the game.", "¡Felicidades {name}! Has ganado el juego."),
    "scored": (
        "Bulls: {bulls}. Cows: {cows}. Now it is {name}'s turn.",
        "{cows} picas y {bulls} fijas. Ahora es el turno de {name}.",
    ),
    "gave_up": ("{name} gave up. {winner} wins.", "{name} se rindió. Gana {winner}."),
}


def wants_spanish(accept_language: str | None) -> bool:
    """English unless the first language of the Accept-Language header is Spanish."""
    first = (accept_language or "").split(",")[0].split(";")[0].strip().lower()
    return first == "es" or first.startswith("es-")


def say(key: str, spanish: bool, **data) -> str:
    return MESSAGES[key][spanish].format(**data)
