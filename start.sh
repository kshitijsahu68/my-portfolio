#!/usr/bin/env sh
set -eu
mkdir -p out
javac -encoding UTF-8 -d out $(find src -name "*.java")
exec java -cp out com.portfolio.Main "${PORT:-8080}"
