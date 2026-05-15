# PLATINOV INDEX — Telegram Mini App frontend

Статичный фронтенд для публикации через GitHub Pages. Файлы не требуют сборки: `index.html`, `style.css`, `script.js`, `data.js`.

## Что внутри

- Строгий Forbes-style дизайн без использования бренда Forbes.
- Поддержка Telegram Mini Apps через `telegram-web-app.js`.
- Фильтры по проектам, поиск, сортировка.
- Данные продавцов вынесены в `data.js`.
- `Market Index` — оценочный индекс публичной витрины, не реальное состояние или доход.

## Как опубликовать на GitHub Pages

1. Скопируй эти файлы в корень репозитория.
2. GitHub → Settings → Pages.
3. Source: Deploy from a branch.
4. Branch: `main`, Folder: `/root`.
5. После публикации URL можно вставить в кнопку Telegram-бота как Web App.

## Как добавить продавца

Открой `data.js` и добавь объект в `window.SELLERS`. Минимально нужны: `id`, `name`, `platform`, `projects`, `description`, `source`.

## Важно

Публичные данные по продавцам неполные. Не называй `Market Index` реальным доходом, капиталом или состоянием без подтверждённых финансовых источников.
