# Checkpoint — проект BaoBab («Вырасти растение»)

Последнее обновление: 2026-12-29

## Текущий этап
**Фулстек-платформа (фронтенд + бэкенд `/api`, SQLite/PostgreSQL, `bcrypt` + JWT cookie, `/api/files`, 152-ФЗ, `SITE_DEMO`) завершена и влита в `main`** (`tesstika/BaoBab#5`, merge-коммит `568079e`, ветка `tesstika/backend-api` удалена, задача Item 50 закрыта). В работе — портфолийный `README.md` с анимированными `.webp`-клипами (Item 51).

## Лучшая проверенная версия (`main` @ `568079e`)
- **Полный стек (11 экранов ТЗ + 18 критериев приёмки + 5 доп. требований + сервер `/api`):**
  - **Бэкенд (`server/` → `build/server.mjs`, `74.1 KB`, пик `78.7 MiB RSS`):** настраивается полностью через `.env` (`PORT`, `CORS_ORIGINS`, `JWT_SECRET`, `COOKIE_SECURE`, `UPLOAD_DIR`, `DB_CLIENT=sqlite|postgres`, `DATABASE_URL` или отдельные `DB_*`, `TEACHER_INVITE_CODE`, `SEED_DEMO`, `SITE_DEMO`, `SERVE_STATIC`).
  - **Все 6 маршрутов клиентов + маршруты платформы:** `/api/auth/{register,login,me,logout}` (`bcryptjs` + `HttpOnly` JWT-cookie), `/api/files` и `/api/files/<hash>` (SHA-256, белый список MIME, `nosniff`), `/api/catalog`, `/api/observations` (серверный анти-дюп удобрений), `/api/teacher/students` (живой список с email студента и синхронизацией между вкладками/сессиями), `/api/teacher/observations/:id`, `/api/health`.
  - **Флаг `SITE_DEMO`:** кнопка «Режим жюри» и демо-вход скрыты по умолчанию и включаются только при `SITE_DEMO=true` (в `.env` сервера или при сборке Vite).
  - **Инструкция деплоя:** `docs/deploy.md` (под VPS 1 vCPU / 1 ГБ ОЗУ / 15 ГБ SSD, `systemd`, `Nginx` HTTPS, бэкапы, переход на PostgreSQL).
- **Визуал и фронтенд:** все 18 музейных гравюр (Ель `01–06`, Баобаб/Секвойя/Кофе `01–04`), полигональные маски субстратов (гидропоника, перлит, песок, суглинок, торф, гумус), 3 800-частичная 3D-орбита на мягких `24×24` спрайтах, офлайн-карта Natural Earth (`2.4×`), Инспектор ботаника (`2.6×` + лупа `2.5×`), 5 мини-игр, две темы, 100% офлайн-фолбэк, проверено на Honor 200 Pro (Waterfox) и ПК.
- **Тесты:** `68/68` тестов Vitest, `tsc --noEmit`, `0` уязвимостей `npm audit`, сквозной E2E в Chromium + Camoufox (Gecko).

## Запуск локально из `D:\Programming\BaoBab`
```bash
Copy-Item .env.example .env
npm ci
npm run build && npm run build:server && npm run start:server
```
(откроется на `http://localhost:3001`, проверка `/api/health`; для показа «Режима жюри» задайте `SITE_DEMO=true` в `.env` или запустите `npm run demo`).

## Что остаётся
- Портфолийный `README.md` для GitHub с 4 анимированными `.webp`-клипами (Item 51).
- Уточнение деталей с заказчиками после 31 декабря по вопросам в `docs/requirements.md` §7.
