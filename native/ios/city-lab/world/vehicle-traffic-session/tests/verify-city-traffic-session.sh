#!/bin/sh
# Same existing fixed-step native session gate, explicit experimental policy.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
exec sh "$here/../../vehicle-session/tests/verify-city-vehicle-session.sh" --traffic
