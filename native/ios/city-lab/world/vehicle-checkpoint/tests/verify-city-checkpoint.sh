#!/bin/sh
# Actual original source City.step raw tapes plus real recoveryPoint queries.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec bash "$here/../../vehicle-session/tests/verify-city-vehicle-session.sh" --checkpoint
