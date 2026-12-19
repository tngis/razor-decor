#!/usr/bin/env bash
# Applies migrations + seed to a throwaway local Postgres DB and runs the RPC smoke test.
set -euo pipefail
DB=${DB:-rd_test}
dropdb --if-exists "$DB" && createdb "$DB"
cat supabase/tests/00_supabase_stub.sql supabase/migrations/*.sql supabase/seed.sql | psql -v ON_ERROR_STOP=1 -q -d "$DB"
psql -v ON_ERROR_STOP=1 -q -d "$DB" -f supabase/tests/rpc_smoke.sql
