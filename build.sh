#!/bin/sh
# Builds the installable zip in the project folder.
set -e
cd "$(dirname "$0")"
gnome-extensions pack --force \
    --extra-source=convert.js \
    --extra-source=LICENSE \
    .
