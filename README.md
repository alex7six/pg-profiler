# pg-profiler

Веб-профайлер трассировки запросов PostgreSQL для **Tantor BE**, по образу
SQL Server Profiler. Подключается к расширению **`pg_trace`**, читает события
трассировки в реальном времени и показывает их в браузере: таблица запросов,
детали по каждому событию, план запроса, фильтры, группировка с агрегацией и
выгрузка в CSV.

> `pg_trace` — расширение Tantor: оно пишет события в локальный Unix-сокет
> `/tmp/pg_trace.sock` (4 байта длины little-endian + UTF-8 JSON). Поэтому
> **бэкенд должен работать на том же хосте, что и СУБД** — сокет недоступен по
> сети.

## Возможности

- Трассировка в реальном времени через WebSocket (Start / Stop / Clear).
- Таблица событий: `timestamp · database_name · rows · duration (ms) · statement`, сортировка по колонкам, цветовая подсветка длительности.
- Инспектор по выбранному событию: **Details** (8 секций — Identity / Time / Rows / Shared buffers / Local buffers / I/O time / WAL), **Query** (полный текст запроса), **Query Plan** (JSON + визуализация).
- **Visualize plan** — план открывается через [explain.tensor.ru](https://explain.tensor.ru) прямо во вкладке (iframe).
- **Filters** — клиентские фильтры по полям таблицы (`=`, `like`, `>`, `<`, `≥`, `≤`).
- **Group & Aggregate** — группировка с агрегатами (COUNT / SUM / AVG / MIN / MAX), детальные строки сохраняются под заголовком группы (как в SQL Profiler).
- **Buffer** — лимит числа хранимых событий (FIFO-вытеснение): 1k / 5k / 10k / 50k / без лимита.
- **Auto-scroll** — «умная» автопрокрутка (пауза при прокрутке вверх).
- **Export to CSV** — выгрузка всех полей собранных событий.
- Поле **Base** с автоподстановкой списка баз кластера; пустое значение = трассировка всех баз.

## Архитектура

```
Браузер (ноутбук)                 Сервер с Tantor BE + pg_trace
-----------------                 ------------------------------
Vite dev :5173                    uvicorn 127.0.0.1:8000  (systemd, User=postgres)
  /api,/ws  ──SSH-туннель (-L 8000)──▶  :8000
                                       │
                                       ├─ asyncpg ──▶ PostgreSQL (unix-сокет, peer/trust)
                                       └─ subprocess ─▶ /tmp/pg_trace.sock (события)
```

- **Фронтенд** — React + Vite + TypeScript (Zustand, vitest). Запускается на машине пользователя.
- **Бэкенд** — Python (FastAPI + asyncpg + websockets). Запускается на сервере СУБД.
- Связь ноутбук↔сервер — через **SSH-туннель** (порты наружу открывать не нужно).

## Структура репозитория

```
backend/        FastAPI-бэкенд (app/), тесты (tests/), systemd-unit (deploy/)
frontend/       React+Vite фронтенд (src/), тесты рядом с компонентами
docs/deploy.md  Пошаговый деплой бэкенда + SSH-туннель
design_handoff_pg_profiler/   Исходный дизайн-хэндофф и reference-материалы pg_trace
Makefile        Удобные команды для локальной разработки
```

## Требования

- Сервер с **Tantor BE** (PostgreSQL-совместимая СУБД), ОС на базе Linux (тестировалось на Astra Linux SE 1.8 / Debian 12).
- Python **3.11+** на сервере.
- На машине пользователя — **Node.js 18+** и **npm**, SSH-клиент.

---

## 1. Установка Tantor BE + pg_trace

Расширение `pg_trace` ставится на сервер с Tantor. Доступно только для ОС Ubuntu 20, 22, AstraLinux 1.7, 1.8. Команды выполняются от пользователя с правами на установку пакетов и от `postgres`.

```bash
# 1. Установка пакета расширения
wget https://public.tantorlabs.ru/db_extension_installer.sh
chmod +x db_extension_installer.sh
export NEXUS_URL="nexus-public.tantorlabs.ru"
./db_extension_installer.sh --database-type=tantor --edition=be \
  --database-major-version=16 --extension=pg-trace

# 2. Включить в postgresql.conf
#    shared_preload_libraries = 'pg_trace'
#    затем перезапустить кластер (имя сервиса зависит от сборки):
sudo systemctl restart tantor-se-1c-server-16.service

# 3. Создать расширение в нужной базе и задать формат плана
sudo -u postgres psql -c "CREATE EXTENSION pg_trace;"
sudo -u postgres psql -c "ALTER SYSTEM SET pg_trace.plan_format = 'json'; SELECT pg_reload_conf();"
```

Проверка, что сокет отдаёт события:

```bash
sudo -u postgres psql -c "SELECT pg_trace_start(plan := TRUE, duration := '1ms');"
sudo -u postgres nc -U /tmp/pg_trace.sock | head -c 4096 | cat -v   # в другом терминале
sudo -u postgres psql -c "SELECT pg_sleep(0.2), generate_series(1,100);"  # нагрузка
sudo -u postgres psql -c "SELECT pg_trace_stop();"
```

Если в выводе `nc` появился JSON с полями события — pg_trace работает.

## 2. Развёртывание бэкенда

Полная пошаговая инструкция — в [`docs/deploy.md`](docs/deploy.md). Кратко:

```bash
# на ноутбуке: скопировать backend/ на сервер
scp -r ./backend <DEPLOY_USER>@<SERVER>:~/pg-profiler-backend

# на сервере:
sudo mv ~/pg-profiler-backend /opt/pg-profiler-backend
sudo chown -R postgres:postgres /opt/pg-profiler-backend
sudo -u postgres python3 -m venv /opt/pg-profiler-backend/venv
sudo -u postgres /opt/pg-profiler-backend/venv/bin/pip install /opt/pg-profiler-backend

# systemd-сервис (слушает 127.0.0.1:8000 под пользователем postgres)
sudo cp /opt/pg-profiler-backend/deploy/pg-profiler-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now pg-profiler-backend
curl -s http://127.0.0.1:8000/api/health      # -> {"status":"ok","version":"0.1.0"}
```

Сервис запускается под пользователем `postgres`, чтобы иметь доступ к сокету
`/tmp/pg_trace.sock` и подключаться к PostgreSQL по локальному unix-сокету
(peer/trust — без пароля).

## 3. Запуск фронтенда

На машине пользователя:

```bash
# SSH-туннель: laptop:8000 -> server:8000 (оставить открытым)
ssh -N -L 8000:127.0.0.1:8000 <DEPLOY_USER>@<SERVER>
```

В другом терминале:

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173/
```

Vite проксирует `/api` и `/ws` на `127.0.0.1:8000`, туннель доставляет их на сервер.

## 4. Использование

1. **Connect** — параметры подключения бэкенда к PostgreSQL (значения «как видит сервер»):

   | Поле     | Значение                                          |
   |----------|---------------------------------------------------|
   | Host     | `/var/run/postgresql` (путь к unix-сокету PG)     |
   | Port     | `5432`                                            |
   | User     | `postgres`                                        |
   | Password | *(пусто — при peer/trust аутентификации)*         |
   | SSL mode | `disable`                                         |

2. **Параметры трассировки**: `Base` (база; пусто = все), `backend_pid`, `Duration ≥ ms` (мин. длительность запроса, ≥ 1), `query_like` (LIKE-шаблон), `Plan`, `Timeout (s)`.
3. **Start** — начать трассировку, **Stop** — остановить, **Clear Data** — очистить таблицу.
4. **Filters / Group & Aggregate / Export to CSV** — фильтрация, группировка и выгрузка собранных данных (на стороне клиента).
5. Клик по строке открывает **Details / Query / Query Plan**; кнопка **Visualize plan** строит визуализацию плана.

## Разработка

Через `make` (см. `Makefile`):

```bash
make backend-install     # venv + зависимости бэкенда
make frontend-install    # npm install
make backend-test        # pytest
make frontend-test       # vitest
make backend-dev         # uvicorn локально (нужен доступ к pg_trace-сокету)
make frontend-dev        # vite dev-server
```

Или напрямую:

```bash
cd backend && python -m venv .venv && .venv/bin/pip install -e ".[dev]" && .venv/bin/pytest
cd frontend && npm install && npx vitest run && npx tsc --noEmit
```

## Примечания

- `Visualize plan` требует исходящего доступа с **сервера** к `explain.tensor.ru`. Если его нет — используйте кнопку **Copy plan JSON** и вставьте план на сайте вручную.
- Бэкенд рассчитан на одну активную сессию трассировки (повторное подключение получает `session_busy`).
- Аутентификация подключения к PG предполагает суперпользователя; обработки ошибок прав в этой версии нет.
