#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
dotnet tool restore
# Each run merges only its two fresh collector outputs, even after a failed run.
results=$(mktemp -d)
trap 'rm -rf "$results"' EXIT
dotnet test backend/Portfolio.sln -c Release --collect:"XPlat Code Coverage" \
  --settings backend/coverage.runsettings --results-directory "$results"
dotnet reportgenerator "-reports:$results/**/coverage.cobertura.xml" \
  -targetdir:backend/coverage '-reporttypes:Html;TextSummary;Cobertura'
cat backend/coverage/Summary.txt
