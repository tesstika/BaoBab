# BaoBab на своём сервере

## Первый запуск

Установите Node.js 26 и npm. Команды запускайте из корня проекта. Скопируйте `.env.example` в `.env` (в PowerShell — `Copy-Item .env.example .env`). Уже настроенный файл сохраните.

```sh
npm ci
npm run build && npm run build:server && npm run start:server
```

Откройте http://localhost:3001 и проверьте http://localhost:3001/api/health. Ожидается `{"ok":true,"db":"sqlite","status":"ready","siteDemo":false}`. При `SERVE_STATIC=true` один процесс обслуживает API и собранный интерфейс с прямыми ссылками на экраны. Для разработки запустите `npm run dev:server` и `npm run dev` в разных терминалах. Vite пересылает `/api` на порт 3001. После правок сервера пересоберите его.

По умолчанию создаются четыре вида растений. При `SEED_DEMO=true` в пустую таблицу пользователей добавляются Анна, Павел, Мария и Елена с паролем `baobab`. Для проверки подойдут `anna@baobab.edu` и `teacher@baobab.edu`. Для работы с настоящими наблюдениями войдите под учётной записью преподавателя. Кабинет получает уведомления об изменениях, пока открыт. Для одновременной проверки двух серверных ролей используйте разные профили браузера, поскольку вкладки одного профиля используют общую cookie.

## Режим жюри

- При `SITE_DEMO=false` или без этой настройки скрыты кнопки «Режим жюри», «Открыть демо» и быстрый вход под демонстрационными ролями. Обычный вход и регистрация доступны. Флаг `SEED_DEMO` управляет созданием серверных аккаунтов отдельно.
- На сервере задайте `SITE_DEMO=true` в `.env`, перезапустите процесс и обновите страницу. Поле `siteDemo` в `GET /api/health` определяет видимость независимо от настроек сборки. Для отключения верните `false` и перезапустите процесс. Пересборка не требуется.
- Если API недоступен, приложение использует локальный архив браузера. Для статического сайта задайте `SITE_DEMO=true` или `VITE_SITE_DEMO=true` перед `npm run build` и опубликуйте `dist/`. Для Vite задайте переменную перед `npm run dev`. После изменения настроек перезапустите Vite или пересоберите статику.
- Команда `npm run demo` всегда собирает отдельную версию с режимом жюри в `tmp/demo/` и запускает её на http://127.0.0.1:4173. Папка `dist/` остаётся без изменений.

В режиме жюри демонстрационные роли используют только локальный архив. Выход из этого режима возвращает предыдущую серверную сессию. Серверные наблюдения и локальные данные не копируются между хранилищами.

## Перед публикацией

1. Создайте отдельный случайный секрет командой `openssl rand -hex 32`. Поместите результат в `JWT_SECRET`, затем повторите команду для кода преподавателей. Не публикуйте файл. Без секрета в разработке ключ меняется при каждом запуске.
2. **До первого запуска на сервере** задайте в `.env` следующие значения, заменив домен. Заполните оба секрета. Пустой код приглашения разрешает любому зарегистрироваться преподавателем. Выключение демо не удаляет уже созданных пользователей. Если тестовые аккаунты уже созданы, используйте для запуска чистую базу или предварительно закройте доступ к этим аккаунтам.

   ```dotenv
   NODE_ENV=production
   JWT_SECRET=
   TEACHER_INVITE_CODE=
   SEED_DEMO=false
   SITE_DEMO=false
   CORS_ORIGINS=https://plants.example.org
   COOKIE_SECURE=auto
   DB_CLIENT=sqlite
   SQLITE_PATH=./data/baobab.sqlite
   UPLOAD_DIR=./uploads
   MAX_UPLOAD_MB=10
   SERVE_STATIC=true
   PORT=3001
   ```
3. Зарегистрируйтесь через вкладку «Регистрация», выберите роль «Преподаватель» и введите код. Передайте его только сотрудникам. Несколько доверенных источников для CORS перечисляйте через запятую, указывая схему и порт, без завершающего слеша. Интерфейс и API проще разместить на одном домене.
4. Каталог и файлы по ссылке доступны без входа. Не размещайте в материалах персональные или закрытые данные. До сбора данных студентов согласуйте с учреждением текст согласия, сроки хранения и порядок удаления.

## VPS с 1 vCPU, 1 ГБ ОЗУ и SSD 15 ГБ

SQLite работает в процессе Node.js с WAL и ожиданием блокировки до 5 секунд. На небольшой демонстрационной нагрузке ориентир для процесса приложения — около 100 МБ. ОС, Nginx и сборка требуют дополнительной памяти. Для экономии ресурсов соберите проект заранее и перенесите в `/opt/baobab` каталоги `dist/`, `build/`, файлы `package.json` и `package-lock.json`. Установите зависимости на VPS через `npm ci --omit=dev`. Не копируйте Windows-папку `node_modules`.

Подготовьте непривилегированного системного пользователя `baobab` и конфигурацию из предыдущего раздела. В каталоге проекта выполните от администратора

```sh
install -d -o baobab -g baobab -m 750 data uploads
chown root:baobab .env
chmod 640 .env
```

Сохраните как `/etc/systemd/system/baobab.service`. Уточните путь к Node.js через `command -v node`.

```ini
[Unit]
Description=BaoBab
After=network.target

[Service]
User=baobab
Group=baobab
WorkingDirectory=/opt/baobab
ExecStart=/usr/bin/node build/server.mjs
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
UMask=0027

[Install]
WantedBy=multi-user.target
```

```sh
systemctl daemon-reload
systemctl enable --now baobab
curl http://127.0.0.1:3001/api/health
journalctl -u baobab -n 30
```

Разрешите входящие подключения к 80 и 443, сохраните административный доступ по SSH. Закройте порт 3001 извне. Настройте DNS и сертификат TLS. Пример для Nginx внутри блока `http` (например, в `/etc/nginx/conf.d/baobab.conf`) с уже выпущенным сертификатом

```nginx
limit_req_zone $binary_remote_addr zone=accounts:1m rate=10r/m;
server {
    listen 80;
    server_name plants.example.org;
    return 301 https://plants.example.org$request_uri;
}
server {
    listen 443 ssl;
    server_name plants.example.org;
    ssl_certificate /etc/letsencrypt/live/plants.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/plants.example.org/privkey.pem;
    client_max_body_size 11m;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    location ~ ^/api/auth/(login|register)$ {
        limit_req zone=accounts burst=10 nodelay;
        proxy_pass http://127.0.0.1:3001;
    }
    location / {
        proxy_pass http://127.0.0.1:3001;
    }
}
```

Выполните `nginx -t && systemctl reload nginx`. Для общего адреса сети учреждения подберите лимит входов с учётом одновременного начала занятий. Nginx перезаписывает протокол, по которому режим `auto` включает Secure на HTTPS. При изменении лимита файла оставьте запас для multipart. Контролируйте место через `df -h` и `du -sh data uploads`. Файлы остаются на диске после снятия материала с публикации.

Для согласованной резервной копии остановите службу, скопируйте целиком `data/` и `uploads/` на отдельный защищённый носитель и снова запустите службу. Сохраните конфигурацию отдельно. Проверяйте восстановление на тестовом сервере.

## Переход на PostgreSQL

Создайте базу и пользователя с правом создавать таблицы и индексы в рабочей схеме. Выберите один вариант в `.env`. Непустой URL имеет приоритет, в нём специальные символы пароля кодируются как компоненты URL.

```dotenv
DB_CLIENT=postgres
DATABASE_URL=postgresql://baobab:REPLACE_ME@db.example.org:5432/education?sslmode=verify-full
```

Или укажите отдельные параметры

```dotenv
DB_CLIENT=postgres
DATABASE_URL=
DB_HOST=db.example.org
DB_PORT=5432
DB_NAME=education
DB_USER=baobab
DB_PASSWORD=REPLACE_ME
DB_SSL=true
```

Проверьте доверие к сертификату БД. Выполните `systemctl restart baobab` и проверьте `db` в ответе `/api/health`. Сборка не требуется. Пул открывает до пяти соединений и освобождает простаивающие через 30 секунд. **Смена подключения создаёт схему, но не переносит существующие данные.** Если требуется история, перед переключением остановите запись, сделайте копии и перенесите строки таблиц `users`, `plants`, `observations`, `files` с сохранением идентификаторов и соответствующий каталог `uploads/`. PostgreSQL резервируйте средствами СУБД.

## Справочник API

Тела запросов передаются в JSON, кроме загрузки файла. Браузер отправляет cookie `baobab_token` (HttpOnly, SameSite=Lax, 7 дней) с `credentials: 'include'`. Ошибки 400, 401, 403, 404, 409, 413 и 415 означают соответственно ошибку данных, отсутствие входа, запрет доступа, отсутствие записи, конфликт, превышение размера и неверный формат.

| Метод и путь | Доступ | Запрос и результат |
|---|---|---|
| GET /api/health | Все | Готовность, тип БД, статус и флаг siteDemo |
| POST /api/auth/register | Все | name, email или login, password от 6 символов до 72 байт, role (student или teacher), consentAccepted=true, необязательные group и inviteCode. 201, user и cookie |
| POST /api/auth/login | Все | email или login, password. Возвращает user и cookie |
| GET /api/auth/me | Сессия | Текущий user |
| POST /api/auth/logout | Все | Очищает cookie, ok=true |
| POST /api/files | Сессия | multipart/form-data, поле file. PNG, JPEG, WebP, PDF, TXT или Markdown. 201, hash, url, mimeType, originalName, size |
| GET /api/files/:hash | Все | Содержимое по SHA-256, 64 строчные шестнадцатеричные цифры |
| GET /api/catalog | Все | plants с этапами и материалами |
| POST /api/catalog/plants | Преподаватель | Карточка формата plants из каталога с новым speciesId. 201, plant |
| PUT /api/catalog/plants/:id | Преподаватель | Полная карточка. Для вложений используйте url файла в materials[].body или stages[].image |
| GET /api/observations | Сессия | Собственные observations |
| POST /api/observations | Сессия | speciesId, необязательные id, timeMode, difficultyMode, habitat и soil (индексы от нуля). 201, observation |
| PATCH /api/observations/:id | Владелец | action — visit с target, submit со stageId и answers (строки), feed или tick. Возвращает observation. Сервер проверяет ответ, хранит завершённые этапы в done и начисляет награду однократно |
| GET /api/teacher/students | Преподаватель | groups, students с полем email и observations |
| GET /api/teacher/changes | Преподаватель | Поток SSE без персональных данных. После уведомления кабинет запрашивает актуальный список студентов и наблюдений |
| PATCH /api/teacher/observations/:id | Преподаватель | health (0–100), stageId, unlocked, event (объект с kind или null для отмены). Возвращает observation |

## Проверки и лицензии

Запустите `npm test`, `npx tsc --noEmit`, обе сборки и `npm run verify:fullstack` с установленным Chromium (`npx playwright install chromium`). Снимки сохраняются в `tmp/backend-e2e/`. Зависимости можно проверить через `npm audit`.

Прямые серверные зависимости по лицензиям установленных пакетов — MIT для express, cookie-parser, cors, jsonwebtoken, multer и pg, BSD-3-Clause для bcryptjs. Сборщик esbuild распространяется под MIT. Точные версии и сведения о транзитивных зависимостях приведены в `package-lock.json`, тексты лицензий поставляются с пакетами. SQLite и загрузка .env встроены в Node.js.
