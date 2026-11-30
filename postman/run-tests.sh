#!/usr/bin/env bash
# Runs the Relay Postman collections with Newman (the command-line runner for Postman collections).
# Usage:
#   read -s ADMIN_PW && export ADMIN_PW        # type the admin password once; nothing is echoed
#   ./run-tests.sh 6.2      # Table 6.2   CRUD-01 to CRUD-13b
#   ./run-tests.sh 6.3      # Tables 6.3-6.6  TC01-TC04
#   ./run-tests.sh 6.4      # Tables 6.7-6.9  TC05 (Atlas rows), C1/C2, TC07
#   ./run-tests.sh all      # all three, in order
#   ./run-tests.sh 13b <unitId>   # CRUD-13b only, after inserting the clean unit in Compass
set -u
cd "$(dirname "$0")"
: "${ADMIN_PW:?Set ADMIN_PW first:  read -s ADMIN_PW && export ADMIN_PW}"
mkdir -p results
ENV="Relay Atlas.postman_environment.json"
C62="Relay 6.2 CRUD Tests (CRUD-01 to CRUD-13b)"
C63="Relay 6.3 Security Tests (TC01-TC04)"
C64="Relay 6.4 Transactions Concurrency Availability (TC05-TC07)"

run() {  # run <collection name> <tag> [extra newman args...]
  local name="$1" tag="$2"; shift 2
  npx --yes newman run "$name.postman_collection.json" -e "$ENV" \
    --env-var "adminPassword=$ADMIN_PW" \
    --export-environment "results/env-$tag.json" \
    --reporters cli,json --reporter-json-export "results/$tag.json" \
    --reporter-cli-no-banner "$@"
}

case "${1:-}" in
  6.2) run "$C62" 6.2 ;;
  6.3) run "$C63" 6.3 ;;
  6.4) run "$C64" 6.4 ;;
  all) run "$C62" 6.2; run "$C63" 6.3; run "$C64" 6.4 ;;
  13b)
    [ -n "${2:-}" ] || { echo "Usage: ./run-tests.sh 13b <unitId>"; exit 1; }
    [ -f results/env-6.2.json ] || { echo "Run ./run-tests.sh 6.2 first (it saves the logins this step needs)."; exit 1; }
    npx --yes newman run "$C62.postman_collection.json" -e results/env-6.2.json \
      --env-var "deleteUnitId=$2" --folder "CRUD-13b delete clean Compass-inserted unit [admin]" \
      --reporters cli --reporter-cli-no-banner ;;
  *) sed -n 2,11p "$0"; exit 1 ;;
esac
