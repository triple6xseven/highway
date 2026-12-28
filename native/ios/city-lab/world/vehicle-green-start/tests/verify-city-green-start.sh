#!/bin/sh
# Real pinned City.step raw tapes plus direct original GreenStart method.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec bash "$here/../../vehicle-session/tests/verify-city-vehicle-session.sh" --green-start
