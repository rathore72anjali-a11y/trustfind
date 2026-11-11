# Local MySQL without Docker

`docker-compose.yml` is the shortest path to a MySQL 8 database, but Docker is
not always available. This workspace was developed and tested with a normal
MySQL 8.0.44 Windows installation whose **data directory lives inside the
repository** (`.devtools/mysql/data`) and which listens on **port 3307**.

Port 3307 is deliberate: it cannot collide with an existing MySQL on 3306, and
the instance can be deleted without touching any other database on the machine.

The `.devtools/` directory is development-only and is ignored by Git.

## 1. Initialise the data directory

Using the `bin` folder of a MySQL 8 installation (`<mysql-bin>` below):

```bash
mkdir -p .devtools/mysql/data .devtools/mysql/logs

"<mysql-bin>/mysqld" \
  --initialize-insecure \
  --datadir="$(pwd)/.devtools/mysql/data" \
  --console
```

`--initialize-insecure` creates a passwordless `root@localhost`, which is fine
for an instance that is bound to loopback and only used for development.

## 2. Start the server

```bash
"<mysql-bin>/mysqld" \
  --datadir="$(pwd)/.devtools/mysql/data" \
  --port=3307 \
  --bind-address=127.0.0.1 \
  --console \
  --log-error="$(pwd)/.devtools/mysql/logs/error.log"
```

Leave this running in its own terminal. On Windows a second copy of `mysqld`
is a separate instance; it does not register a service.

## 3. Create the database, application user, schema and seed

The API uses a **limited application account** (`trustfind`), not `root`. The
bootstrap script connects as an administrator once, creates that account, then
applies `database/schema.sql` and `database/seed.sql`.

From `backend/`:

```bash
DB_ADMIN_USER=root \
DB_ADMIN_PASSWORD= \
DB_HOST=127.0.0.1 \
DB_PORT=3307 \
node src/scripts/bootstrapDevDb.js
```

Then create the demo users, reports, organizations and QR codes:

```bash
npm run seed
```

`npm run seed` is idempotent enough to re-run: it recreates the demo data set.

## 4. Point the API at the instance

`backend/.env`:

```ini
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=trustfind
DB_PASSWORD=trustfind
DB_NAME=trustfind
```

Start the API with `npm run dev` and check:

```bash
curl http://localhost:5000/api/health
```

## 5. Shut down

```bash
"<mysql-bin>/mysqladmin" -h 127.0.0.1 -P 3307 -u root shutdown
```

or press Ctrl+C in the terminal running `mysqld`.

## Notes

- Bind to `127.0.0.1` only. This instance has no TLS and a passwordless root.
- To start over, stop the server and delete `.devtools/mysql/data`.
- MySQL does **not** support `ADD COLUMN IF NOT EXISTS` (that is MariaDB).
  Migrations under `database/migrations/` therefore use plain `ALTER TABLE`;
  re-running one fails harmlessly with a duplicate-column error.
- Tested on Windows with MySQL 8.0.44. The same commands work on macOS/Linux
  with `mysqld` / `mysqladmin` from `PATH`.
- Docker's MySQL 8 (`docker compose up -d mysql`, port 3306) is offered in the
  README but **was not exercised in this environment**.
