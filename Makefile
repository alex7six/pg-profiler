.PHONY: backend-install backend-dev backend-test backend-lint frontend-install frontend-dev frontend-build frontend-lint frontend-test dev

backend-install:
	cd backend && python -m venv .venv && .venv/bin/pip install -e .[dev]

backend-dev:
	cd backend && .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

backend-test:
	cd backend && .venv/bin/pytest

backend-lint:
	cd backend && .venv/bin/ruff check . && .venv/bin/mypy app

frontend-install:
	cd frontend && npm install

frontend-dev:
	cd frontend && npm run dev

frontend-build:
	cd frontend && npm run build

frontend-lint:
	cd frontend && npm run lint

frontend-test:
	cd frontend && npm run test

dev:
	@echo "Run 'make backend-dev' and 'make frontend-dev' in two terminals."
