#!/bin/sh
# Actual original local City travel+recoverCity game-state transition.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec bash "$here/../../vehicle-session/tests/verify-city-vehicle-session.sh" --recover
