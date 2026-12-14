# Recipe Book frontend

Next.js 16 App Router frontend for the Recipe Book Django application.

## Local development

From the repository root, install frontend dependencies:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

In another terminal, run the Django API on the port configured in
`DJANGO_API_INTERNAL_URL` (9000 by default):

```bash
uv run python manage.py migrate
uv run python manage.py runserver 9000
```

Open <http://localhost:3000>. Browser requests use same-origin `/api/` paths;
Next.js rewrites those requests to Django. The private
`DJANGO_API_INTERNAL_URL` must not use a `NEXT_PUBLIC_` prefix.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```
