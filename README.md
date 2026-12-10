# Recipe Book

All recipies in one place

[![Built with Cookiecutter Django](https://img.shields.io/badge/built%20with-Cookiecutter%20Django-ff69b4.svg?logo=cookiecutter)](https://github.com/cookiecutter/cookiecutter-django/)
[![Ruff](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/astral-sh/ruff/main/assets/badge/v2.json)](https://github.com/astral-sh/ruff)

License: MIT

## Settings

Moved to [settings](https://cookiecutter-django.readthedocs.io/en/latest/1-getting-started/settings.html).

The application reads `.env` by default. Configure PostgreSQL with `DB_NAME`,
`DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`. If `DATABASE_URL` is set,
it takes precedence over these individual settings.

## Basic Commands

### Authentication

User authentication uses Django's database-backed sessions. Sign up or sign in from the web navigation, or use the session-based API:

- `GET /api/auth/csrf/` to obtain a `csrf_token` before unsafe requests.
- `POST /api/auth/register/` with `email`, `name`, and `password`.
- `POST /api/auth/login/` with `email` and `password`.
- `GET /api/auth/session/` to inspect the signed-in user.
- `POST /api/auth/logout/` to end the session.

The browser stores the session in an HttpOnly cookie. For API requests, send
the CSRF token in the `X-CSRFToken` header; obtain a fresh token after login
because Django rotates the CSRF token during authentication. Swagger UI is
available at `/api/docs/`; the schema is at `/api/schema/`.

- To create a **superuser account**, use this command:

      uv run python manage.py createsuperuser

For convenience, you can keep your normal user logged in on Chrome and your superuser logged in on Firefox (or similar), so that you can see how the site behaves for both kinds of users.

### Type checks

Running type checks with mypy:

    uv run mypy recipe_book

### Test coverage

To run the tests, check your test coverage, and generate an HTML coverage report:

    uv run coverage run -m pytest
    uv run coverage html
    uv run open htmlcov/index.html

#### Running tests with pytest

    uv run pytest

### Live reloading and Sass CSS compilation

Moved to [Live reloading and SASS compilation](https://cookiecutter-django.readthedocs.io/en/latest/2-local-development/developing-locally.html#using-webpack-or-gulp).

### Celery

This app comes with Celery.

To run a celery worker:

```bash
cd recipe_book
uv run celery -A config.celery_app worker -l info
```

Please note: For Celery's import magic to work, it is important _where_ the celery commands are run. If you are in the same folder with _manage.py_, you should be right.

To run [periodic tasks](https://docs.celeryq.dev/en/stable/userguide/periodic-tasks.html), you'll need to start the celery beat scheduler service. You can start it as a standalone process:

```bash
cd recipe_book
uv run celery -A config.celery_app beat
```

or you can embed the beat service inside a worker with the `-B` option (not recommended for production use):

```bash
cd recipe_book
uv run celery -A config.celery_app worker -B -l info
```

## Deployment

The following details how to deploy this application.
# recipe-book
