# SM1GOAL

Dziennik treningów i odżywiania z panelem administratora, katalogiem Fitatu i obsługą PWA. Interfejs jest dostępny w języku polskim.

## Uruchomienie aplikacji

Z katalogu głównego repozytorium:

```sh
npm --prefix sm1goal-backend ci
npm --prefix sm1goal-frontend ci
npm --prefix sm1goal-backend run build
npm --prefix sm1goal-backend run dev
npm --prefix sm1goal-frontend run dev
```

Backend wymaga `DATABASE_URL`, `DIRECT_URL` oraz `JWT_SECRET`. Lokalny frontend używa `VITE_API_BASE_URL=http://localhost:3001/api`. Konfigurację CORS określa `CORS_ORIGINS`.

## Baza i testy

```sh
cd sm1goal-backend
npx prisma migrate deploy
npm test
```

Integracyjne testy zapisujące dane należy uruchamiać z oboma adresami połączenia skierowanymi na schemat `test`. `migrate deploy` stosuje migracje w schemacie wskazanym przez konfigurację procesu. Migracja `20261203010000_exercise_catalog_routes` dodaje katalog ćwiczeń i punkty GPS treningów.

## Katalogi i GPS

- Fitatu wymaga Pythona 3.11+, zależności `integrations/requirements.txt`, `FITATU_CATALOG_ENABLED=true` oraz sesji serwerowej. W produkcji używane jest `FITATU_SESSION_JSON`, a `FITATU_PYTHON` wskazuje interpreter. Odświeżane tokeny są zachowywane w prywatnym katalogu tymczasowym instancji. Po odtworzeniu instancji źródłem sesji ponownie jest konfiguracja hostingu.
- Ćwiczenia są pobierane przez backend z [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) i buforowane w PostgreSQL. Nazwy źródłowe są angielskie, filtry grup mięśniowych i obsługa interfejsu — polskie. Zestaw startowy można dostosować w formularzu treningu.
- Zapis GPS uruchamia użytkownik w formularzu biegu. Wymaga HTTPS lub localhost i zgody na geolokalizację. Aplikację należy pozostawić na ekranie. Backend wylicza dystans metodą haversine oraz tempo na podstawie czasu punktów. Podgląd pokazuje kształt trasy. Wpisanie parametrów ręcznie pozostaje dostępne przy utracie GPS.

## Wdrożenie

Backend jest budowany z `sm1goal-backend/Dockerfile`. Obraz zawiera Node.js, Python, klienta Prisma i katalog `integrations`. Frontend buduje się przez `npm run build`, a wynikiem jest `dist`. Na hostingu statycznym wymagane jest przekierowanie tras SPA do `index.html`.

PWA korzysta z HTTPS, polskiego manifestu i strony offline. Service worker buforuje stronę offline. Instalację oraz zachowanie GPS po wygaszeniu ekranu należy sprawdzić na docelowych urządzeniach.

## Konsola administratora

Administrator po zalogowaniu trafia do `/admin`. Osobny układ konsoli zawiera przegląd systemu, `/admin/users`, `/admin/products` i `/admin/tools`. Przycisk „Widok użytkownika” otwiera tracker; „Panel admina” umożliwia powrót do konsoli.

`GET /api/admin/overview` zwraca globalne liczniki, pięć ostatnich kont oraz czas obsługi zapytania do bazy. Konto aktywne oznacza konto niezablokowane. Wyszukiwanie i filtrowanie użytkowników odbywa się na serwerze. Produkty można tworzyć (`POST`), edytować (`PATCH /:id`) i usuwać (`DELETE /:id`); produkt używany w dziennikach zwraca `409` przy usunięciu. Edycja wartości produktu wpływa na powiązane wpisy żywieniowe.

Eksport CSV pobiera wszystkie strony danych, zabezpiecza komórki przed interpretacją jako formuły i generuje plik lokalnie w przeglądarce. Wszystkie trasy `/api/admin/*` wymagają aktualnej roli `ADMIN`; własnego konta administrator nie może zablokować ani obniżyć swojej roli. Zmiany konsoli nie wymagają migracji bazy danych.
