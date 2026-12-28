#!/bin/sh
# Same independent City.session gate, explicit host-lab tower candidate.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec sh "$here/../../vehicle-session/tests/verify-city-vehicle-session.sh" --tower
