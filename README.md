# Recipe Book

A Django application for keeping recipes in one place. The project includes a
custom email-based user model, database-backed sessions, a Django REST
Framework API, and interactive OpenAPI documentation.

## Contents

- [Requirements](#requirements)
- [Get the project running](#get-the-project-running)
- [Create a PostgreSQL database](#create-a-postgresql-database)
- [Run the application](#run-the-application)
- [Authentication and API documentation](#authentication-and-api-documentation)
- [Tests and quality checks](#tests-and-quality-checks)
- [Background jobs](#background-jobs)
- [Configuration and security](#configuration-and-security)
- [Troubleshooting](#troubleshooting)

## Requirements

- Git
- Python 3.13
- [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- PostgreSQL running locally

Redis is not required for the standard local development server. The local
settings use in-memory caching and run Celery tasks eagerly. Redis is used by
the production settings and by Celery workers.

## Get the project running

### 1. Clone the repository

```bash
git clone https://github.com/Cabrel-loic/recipe-book.git
cd recipe-book
```

### 2. Install Python and project dependencies

Install uv using its [official installation instructions](https://docs.astral.sh/uv/getting-started/installation/),
then run:

```bash
uv python install 3.13
uv sync --all-groups
```

`uv sync` creates the project virtual environment and installs the pinned
dependencies from `uv.lock`, including development and test tools.

### 3. Create your local environment file

Copy the safe template:

```bash
test -f .env || cp .env.example .env
```

`.env` is excluded from Git. Keep credentials and machine-specific values in
that file, never in `.env.example`.

Generate a development Django secret key:

```bash
uv run python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Put the generated value in `.env` as `DJANGO_SECRET_KEY`. Also set the
database values after completing the next step:

```dotenv
DJANGO_SETTINGS_MODULE=config.settings.local
DJANGO_READ_DOT_ENV_FILE=TRUE
DJANGO_DEBUG=True
DB_NAME=recipe
DB_USER=recipe_book
DB_PASSWORD=your-local-database-password
DB_HOST=localhost
DB_PORT=5432
DJANGO_EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend
```

Use the same database password in `.env` that you set for the PostgreSQL role.
The console email backend prints development emails to the terminal instead
of trying to use an external mail account. OAuth, SMTP, and Brevo credentials
are not needed for the local setup.

The six-digit signup code appears in the Django server terminal when using
the console backend. To deliver real email, configure a reachable SMTP host,
port, TLS mode, sender address, and provider credentials in `.env`, then
restart Django. A failed delivery returns a retryable error and does not
leave an unusable pending account.

The project reads `.env` by default. If you set `DATABASE_URL`, it takes
precedence over the individual `DB_*` values.

## Create a PostgreSQL database

Start PostgreSQL using your operating system's service manager. On a
Debian/Ubuntu development machine, for example:

```bash
sudo apt update
sudo apt install postgresql
sudo systemctl enable --now postgresql
```

Open a PostgreSQL administrator prompt:

```bash
sudo -u postgres psql
```

Create a separate local application role. `CREATEDB` lets the local test
runner create its test database; do not grant that privilege to a production
application role.

```sql
CREATE ROLE recipe_book LOGIN CREATEDB;
\password recipe_book
CREATE DATABASE recipe OWNER recipe_book;
\connect recipe
GRANT ALL PRIVILEGES ON SCHEMA public TO recipe_book;
\q
```

`\password` securely prompts for the role password. Use that password for
`DB_PASSWORD` in `.env`. The role owns the `recipe` database; the schema grant
allows Django to create and update the application's tables.

If you already created the database and role, confirm that `.env` uses the
correct database name, role, password, host, and port. The local connection
uses TCP to `localhost:5432` when configured as above.

## Run the application

Apply database migrations:

```bash
uv run python manage.py migrate
```

Create an administrator account:

```bash
uv run python manage.py createsuperuser
```

Start the development server:

```bash
uv run python manage.py runserver 9000
```

Then open:

- Django admin: <http://localhost:9000/admin/>
- Swagger UI: <http://localhost:9000/api/docs/>
- OpenAPI schema: <http://localhost:9000/api/schema/>

The React/Next.js frontend runs on port 3000 and proxies `/api/*` to Django.
Start it in a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. Keep the Django API on port 9000, or update
`DJANGO_API_INTERNAL_URL` in `frontend/.env.local` to match its port. The
Next.js proxy keeps browser requests same-origin and does not expose the
backend URL as a public frontend variable.

Stop either development server with `Ctrl+C`.

## Authentication and API documentation

The site and API use Django's server-side database sessions. The browser
receives an HttpOnly session cookie; unsafe API requests also require a CSRF
token. Swagger UI is served on the same origin as the API.

### Web sign-in

- Create an account at <http://localhost:3000/signup> and verify the six-digit
  code sent to your email.
- Sign in at <http://localhost:3000/login>.
- Sign out using **Log out** in the navigation and confirm in the dialog.

### Session API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/csrf/` | Get a CSRF token and initialize the CSRF cookie |
| `POST` | `/api/auth/register/` | Create an inactive account and send a six-digit email code |
| `POST` | `/api/auth/verify-email/` | Verify the six-digit code and start a session |
| `POST` | `/api/auth/resend-verification/` | Request another code (subject to cooldown) |
| `POST` | `/api/auth/login/` | Sign in and start a session |
| `GET` | `/api/auth/session/` | Get the current signed-in user |
| `POST` | `/api/auth/logout/` | End the current session |

For `POST` requests, include the CSRF token in the `X-CSRFToken` header and
send the cookies received from the server. Django rotates the CSRF token
after login and registration, so fetch a fresh token before the next unsafe
request.

Request bodies:

```json
{
  "email": "reader@example.com",
  "password": "your-password"
}
```

Registration accepts an optional `name` field. It does not create an
authenticated session until the email is verified. Enter the emailed
six-digit code at the signup page. Codes expire after 10 minutes, allow five
verification attempts, and can be resent after a 60-second cooldown.
In Swagger UI, execute `GET /api/auth/csrf/` first and use its `csrf_token`
response in the `X-CSRFToken` header. Fetch a fresh token after verifying the
email or signing in before testing another unsafe operation.

For scripted clients, keep the session cookie and CSRF token together and
send the token in the `X-CSRFToken` header. Treat both as credentials; avoid
putting real passwords, cookies, or tokens in shell history or shared logs.
Swagger UI is the recommended way to explore endpoints manually.

## Tests and quality checks

Run the full test suite:

```bash
uv run pytest
```

Frontend checks (run inside `frontend/`):

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The tests use the configured PostgreSQL database to create a separate test
database. The local role therefore needs `CREATEDB` as shown above.

Run common checks:

```bash
uv run python manage.py check
uv run ruff check .
uv run mypy recipe_book
```

Generate a coverage report:

```bash
uv run coverage run -m pytest
uv run coverage report
uv run coverage html
```

Open `htmlcov/index.html` in a browser to view the HTML report.

## Background jobs

Local development settings execute Celery tasks eagerly, so a worker is not
needed for the normal web workflow. To run tasks asynchronously, configure
Redis through `REDIS_URL`, start Redis, and run a worker from the repository
root:

```bash
uv run celery -A config.celery_app worker --loglevel=info
```

If scheduled tasks are needed, run Celery Beat in a separate terminal:

```bash
uv run celery -A config.celery_app beat --loglevel=info
```

Do not run multiple Beat schedulers against the same schedule.

## Troubleshooting

### PostgreSQL says `role "<your Linux username>" does not exist`

Django is connecting with PostgreSQL defaults instead of the configured role.
Check that `.env` exists, `DJANGO_READ_DOT_ENV_FILE` is not set to `False`,
and `DB_USER`, `DB_NAME`, `DB_HOST`, and `DB_PORT` are correct. Also check
whether `DATABASE_URL` is set: it overrides all the individual `DB_*` values.

To inspect the active connection settings without displaying the password:

```bash
uv run python -c "from django.conf import settings; db=settings.DATABASES['default']; print({key: db[key] for key in ('NAME', 'USER', 'HOST', 'PORT')})"
```

### PostgreSQL says `password authentication failed`

Reset the local role password with `\password recipe_book` in the
administrator `psql` prompt, then update `DB_PASSWORD` in `.env` to match.
Do not put the password directly into shell commands or commit it.

### Tests cannot create the test database

The local test runner needs PostgreSQL's `CREATEDB` permission. From an
administrator `psql` prompt, grant it to the local development role:

```sql
ALTER ROLE recipe_book CREATEDB;
```

Keep this privilege restricted to a local development role; production
application roles should not be able to create databases.

### Email delivery fails during local development

Set `DJANGO_EMAIL_BACKEND` in `.env` to
`django.core.mail.backends.console.EmailBackend`. Local development should
not need an external SMTP account. For actual delivery, verify the configured
SMTP host and port are reachable from your machine; a refused connection
usually means the server or network is rejecting that TCP connection.

## Configuration and security

- `config.settings.local` is the development configuration; `manage.py` uses
  it by default.
- `config.settings.test` is selected by the pytest configuration.
- `config.settings.production` expects production-grade secret, database,
  Redis, storage, and email configuration. The local `.env.example` is not a
  production deployment configuration.
- Set a unique secret key in `.env`; do not use a committed or shared key.
- Never commit `.env`, database passwords, API keys, or cookie files.
- Use HTTPS and secure, independently managed secrets in production.

## License

This project is distributed under the MIT License. See [LICENSE](LICENSE).
