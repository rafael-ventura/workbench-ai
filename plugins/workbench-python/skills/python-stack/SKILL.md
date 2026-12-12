---
name: python-stack
description: Python specifics for the workbench core skills - environment and dependency managers (uv, poetry, pip), pytest, ruff, type checking. Use when working in a repository with pyproject.toml or requirements files and a core skill (develop, unit-tests, debug, review) needs Python detail.
---

# Python notes for the core skills

## Environment: follow what the repo uses
`uv.lock` → uv (`uv sync`, `uv run <cmd>`), `poetry.lock` → poetry (`poetry install`, `poetry run <cmd>`), `requirements*.txt` → a venv with pip (`python -m venv .venv`, then `pip install -r ...`). Never install into the global interpreter; run every command inside the project's environment.

## Commands
- Tests: `pytest` (one test: `pytest path::test_name -x`); see `[tool.pytest.ini_options]` in `pyproject.toml` for markers and paths.
- Lint/format: `ruff check --fix` and `ruff format` (or black/isort if that's what the repo has). In `guardians.json > afterEdit`: `["ruff", "format", "{file}"]`.
- Types: `mypy` or `pyright`, whichever the repo configures. The official `pyright-lsp` plugin reports type errors right after each edit.
- Vulnerabilities: `pip-audit`.

## Traps
- Mutable default arguments; naive vs aware datetimes; float for money (use `Decimal`).
- Import side effects and circular imports; tests passing only because of import order.
- An `async` function called without `await` returns a coroutine silently.
