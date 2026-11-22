# Rendezvous

Базовый проект платформы организации мероприятий. Проект подготовлен для лабораторной работы №5 по управлению исходным кодом и отслеживанию метрик.

Подробное описание архитектуры, команд, ветвления, CI/CD и собранных метрик находится в [EXPLANATION.md](./EXPLANATION.md).

## Быстрый старт

```bash
npm install
npm run lint
npm run format:check
npm test
npm run test:coverage
npm run build
npm run metrics
```

Проект использует Node.js 20+, TypeScript, ESLint, Prettier и Vitest.

FastAPI-каркас находится в [backend/](./backend/). Он содержит API для мероприятий, пока использует временное in-memory хранилище и готов к замене на PostgreSQL-репозиторий. Команды запуска и описание слоев находятся в [EXPLANATION.md](./EXPLANATION.md).
