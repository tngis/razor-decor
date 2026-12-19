# DB smoke tests

Runs the migrations against plain Postgres (with a tiny stub of Supabase's
`auth`/`storage` schemas) and exercises the order RPCs.

```bash
createdb rd_test
cat supabase/tests/00_supabase_stub.sql supabase/migrations/*.sql supabase/seed.sql | psql -v ON_ERROR_STOP=1 -q -d rd_test
psql -q -d rd_test -f supabase/tests/rpc_smoke.sql
```
