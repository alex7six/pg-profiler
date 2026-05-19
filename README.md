# pg-profiler

PostgreSQL trace profiler for Tantor (MVP).

See `docs/superpowers/specs/2026-05-18-pg-profiler-mvp-design.md` for design,
`docs/superpowers/plans/2026-05-18-pg-profiler-mvp.md` for implementation plan,
`design_handoff_pg_profiler/` for the source design handoff.

## Quick start (WSL2)

```bash
make backend-install
make frontend-install
make backend-dev      # terminal 1
make frontend-dev     # terminal 2
```

Open http://localhost:5173.
