#!/bin/bash
# Plays a whole game through the API: smoke.sh [address]

BASE=${1:-http://localhost:8000}
JSON="Content-Type: application/json"

title() { echo; echo "=== $1 ==="; }

title "ana and beto register"
curl -s -X POST $BASE/login -H "$JSON" -d '{"nombre":"ana"}'; echo
curl -s -X POST $BASE/login -H "$JSON" -d '{"nombre":"beto"}'; echo

title "Number checks (all of them must fail)"
curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"ana","numero":"12a4"}'; echo
curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"ana","numero":"123"}'; echo
curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"ana","numero":"1123"}'; echo
curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"ana","numero":"12345"}'; echo
curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"pedro","numero":"1234"}'; echo

title "ana creates a game with the number 8135"
ANSWER=$(curl -s -X POST $BASE/juego -H "$JSON" -d '{"nombre":"ana","numero":"8135"}')
echo $ANSWER
ID=$(echo $ANSWER | python3 -c "import sys, json; print(json.load(sys.stdin)['juego']['id'])")
echo "Game ID: $ID"

title "List games"
curl -s $BASE/juego; echo

title "ana tries to join their own game (must fail)"
curl -s -X PUT $BASE/juego/$ID -H "$JSON" -d '{"nombre":"ana","numero":"4271"}'; echo

title "beto joins with the number 4271 (the game starts)"
ANSWER=$(curl -s -X PUT $BASE/juego/$ID -H "$JSON" -d '{"nombre":"beto","numero":"4271"}')
echo $ANSWER
TURN=$(echo $ANSWER | python3 -c "import sys, json; print(json.load(sys.stdin)['juego']['turno'])")
if [ "$TURN" = "ana" ]; then OTHER="beto"; OTHER_SECRET="4271"; else OTHER="ana"; OTHER_SECRET="8135"; fi
echo "Goes first: $TURN"

title "A third player tries to join (must fail, the game has started)"
curl -s -X POST $BASE/login -H "$JSON" -d '{"nombre":"carlos"}' > /dev/null
curl -s -X PUT $BASE/juego/$ID -H "$JSON" -d '{"nombre":"carlos","numero":"9876"}'; echo

title "$OTHER tries to play out of turn (must fail)"
curl -s -X POST $BASE/juego/$ID/jugar -H "$JSON" -d "{\"nombre\":\"$OTHER\",\"numero\":\"1234\"}"; echo

title "$TURN plays 1234"
curl -s -X POST $BASE/juego/$ID/jugar -H "$JSON" -d "{\"nombre\":\"$TURN\",\"numero\":\"1234\"}"; echo

title "$OTHER plays 1234"
curl -s -X POST $BASE/juego/$ID/jugar -H "$JSON" -d "{\"nombre\":\"$OTHER\",\"numero\":\"1234\"}"; echo

title "$TURN guesses the number $OTHER_SECRET and wins"
curl -s -X POST $BASE/juego/$ID/jugar -H "$JSON" -d "{\"nombre\":\"$TURN\",\"numero\":\"$OTHER_SECRET\"}"; echo

title "Play after the end (must fail)"
curl -s -X POST $BASE/juego/$ID/jugar -H "$JSON" -d "{\"nombre\":\"$OTHER\",\"numero\":\"1234\"}"; echo

title "Final state of the game"
curl -s $BASE/juego/$ID; echo

title "List only finished games"
curl -s "$BASE/juego?estado=terminado"; echo

title "Health and the pod that answered"
curl -s $BASE/salud; echo
