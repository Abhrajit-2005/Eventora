# Eventora — Event Ticket Booking System

Eventora is a full-stack event discovery and ticket booking application built for the **Incubyte TDD Kata: Event Ticket Booking System** assessment. It enables customers to discover upcoming events, search and filter listings, book tickets, manage their bookings and cancel eligible reservations. Administrators can manage events and ticket inventory through a dedicated interface.

The application uses React and Tailwind CSS on the frontend, Express.js and TypeScript on the backend, and a persistent SQLite database. The backend was developed using a test-driven approach, with an emphasis on SOLID principles, transaction safety, clean architecture and automated continuous integration.

> **Project status:** Local full-stack application with GitHub Actions continuous integration. Production hosting and automated deployment are intentionally not configured; live deployment is optional for this assessment.


## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Backend Architecture](#backend-architecture)
- [Frontend Architecture](#frontend-architecture)
- [Database Design](#database-design)
- [Business Rules](#business-rules)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Administrator Provisioning](#administrator-provisioning)
- [Application Screenshots](#application-screenshots)
- [Testing and Quality Assurance](#testing-and-quality-assurance)
- [Continuous Integration](#continuous-integration)
- [Security and Reliability](#security-and-reliability)
- [Design Decisions and Trade-offs](#design-decisions-and-trade-offs)
- [Known Limitations and Future Improvements](#known-limitations-and-future-improvements)
- [Assessment Traceability](#assessment-traceability)
- [My AI Usage](#my-ai-usage)

## Features

### Customer Features

- Register a customer account and log in using email and password.
- Access protected application functionality using JWT authentication.
- Browse upcoming events and their details, including category, venue, date, ticket price and available seats.
- Search events by name, venue or category and filter by date and price ranges.
- Select a positive whole-number ticket quantity and review the booking total.
- Book tickets subject to event availability, start time and remaining inventory.
- View personal booking history and confirmed or cancelled booking statuses.
- Cancel eligible bookings before an event begins.
- Receive feedback through validation messages, loading states, error states and empty states.
- Use a responsive interface on desktop and mobile devices.

### Administrator Features

- Access administrator-only functionality through role-based authorization.
- Create events with unique event codes.
- Update event details and remove events through the event management interface.
- Add seats to existing event inventory.
- View and manage event availability.
- Provision administrator accounts through a dedicated backend script rather than public registration.

### Engineering Features

- Persistent, file-backed SQLite database with schema migrations.
- Layered backend with repository abstractions and dependency injection.
- Centralized validation and error handling.
- Atomic booking, cancellation and seat inventory operations.
- Historical booking price preservation and soft deletion of events.
- Automated unit and integration tests, including transaction rollback and concurrency scenarios.
- GitHub Actions workflow with parallel backend and frontend verification jobs, coverage reports, build artifacts and a quality gate.
- Public health check and environment-based CORS configuration.
- Graceful shutdown of the HTTP server and database connection.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, HTML5, CSS3, Tailwind CSS |
| Frontend tooling | Vite, ESLint |
| Routing and state | React Router, React Context API |
| HTTP client | Axios |
| Forms and validation | React Hook Form, Zod |
| Icons | Lucide React |
| Backend | Node.js, Express.js, TypeScript |
| Database | SQLite via the built-in `node:sqlite` module (`DatabaseSync`) |
| Authentication | JSON Web Tokens (JWT), jsonwebtoken |
| Password hashing | bcryptjs |
| HTTP middleware | Helmet, CORS |
| Backend testing | Vitest, Supertest, V8 coverage |
| Version control and CI | Git, GitHub, GitHub Actions |

## System Architecture

Eventora is organized as a monorepo with independently installable backend and frontend applications. The React SPA communicates with the REST API over HTTP. Business rules are enforced by the backend, and persistent state is stored in SQLite.

```mermaid
flowchart LR
    U[Customer / Administrator] --> F[React SPA]
    F -->|HTTP REST API + Bearer JWT| A[Express API]
    A --> M[Authentication, Authorization and Validation]
    M --> C[Controllers]
    C --> S[Services]
    S --> R[Repository Interfaces]
    R --> I[SQLite Repository Implementations]
    I --> D[(Persistent SQLite Database)]
    S --> T[Transaction Manager]
    T --> D
```

The frontend handles presentation and user interaction; the API is the authoritative source of authentication, authorization, validation, booking prices and inventory. Client-side checks improve usability but do not replace server-side enforcement.

## Backend Architecture

The backend uses a layered design to separate HTTP concerns, business rules and persistence.

| Layer | Responsibility |
| --- | --- |
| Routes | Map HTTP endpoints to middleware and controller handlers. |
| Middlewares | Authenticate JWTs, enforce roles, validate requests and handle errors centrally. |
| Controllers | Translate HTTP inputs into service calls and return HTTP responses. |
| Services | Implement domain rules for authentication, events, bookings, cancellation and inventory. |
| Interfaces | Define contracts for repositories, password hashing, tokens and transaction handling. |
| Repositories | Implement database access using SQLite and map persisted records to domain models. |
| Database | Manage connections, schema initialization, migrations and transactions. |
| Bootstrap | Construct dependencies and wire repositories, services, controllers and routes together. |

### SOLID and clean coding practices

- **Single Responsibility:** Controllers handle HTTP concerns; services handle business rules; repositories handle persistence.
- **Open/Closed:** Repository and utility contracts allow alternative implementations without requiring changes to business logic for every infrastructure change.
- **Liskov Substitution:** Service dependencies are designed around contracts so compatible implementations can be substituted.
- **Interface Segregation:** Focused interfaces separate responsibilities such as booking history, event access, token operations and transaction management.
- **Dependency Inversion:** Services receive abstractions and dependencies instead of constructing concrete database repositories themselves.

The project also applies separation of concerns, descriptive naming, DRY and KISS. Dependency injection through `bootstrap.ts` keeps service-level tests independent of HTTP and persistence where appropriate.

### Application lifecycle

`server.ts` loads environment configuration, resolves the database path and starts the HTTP server. The bootstrap layer initializes the database before constructing the application. The server handles `SIGINT` and `SIGTERM` to close the HTTP server and database cleanly. The health endpoint is exposed at `GET /api/health`.

## Frontend Architecture

The React application follows a feature-oriented organization, with authentication, events, bookings and administrator functionality separated into their own modules.

| Area | Responsibility |
| --- | --- |
| API client | Centralized Axios configuration and authenticated requests. |
| Authentication context | Shared authentication state and session management. |
| Routing | Navigation, protected routes and administrator route guards. |
| Features | Domain-specific event, booking, authentication and administrator components. |
| Shared components | Reusable navigation, dialogs, form controls and feedback states. |
| Types and utilities | Shared TypeScript models and formatting helpers for dates and prices. |

The application includes login and registration pages, an event discovery dashboard, a personal booking history page and administrator event management screens. Tailwind CSS provides the responsive styling system. Form validation and booking dialogs provide immediate feedback while the backend independently validates every operation.

## Database Design

SQLite stores application data on disk rather than exclusively in memory. The local database is configured with `DATABASE_PATH`. It is created and initialized automatically when the backend starts, and the database files are excluded from Git.

### Core entities

The following diagram describes the logical domain model (not literal SQL column names or a complete migration listing).

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : makes
    EVENTS ||--o{ BOOKINGS : receives

    USERS {
        identifier id PK
        string name
        string email UK
        string passwordHash
        string role
        datetime createdAt
    }
    EVENTS {
        identifier id PK
        string eventCode UK
        string name
        string venue
        string category
        datetime eventDateTime
        integer ticketPricePaise
        integer seatsAvailable
        datetime createdAt
        datetime deletedAt
    }
    BOOKINGS {
        identifier id PK
        identifier userId FK
        identifier eventId FK
        integer tickets
        integer totalPricePaise
        datetime bookedAt
        string status
    }
```

| Entity | Purpose |
| --- | --- |
| Users | Customer and administrator accounts, hashed passwords and roles. |
| Events | Unique event details, date and time, pricing, inventory and soft deletion state. |
| Bookings | Customer-event relationships, ticket quantities, original total prices, booking timestamps and status. |

Monetary domain values use integer paise to avoid floating-point rounding problems. For example, `50000` paise represents ₹500. A booking stores the total calculated at booking time, so future event price changes do not alter the historical booking price.

### Persistence and consistency

- Database initialization is organized through migrations for users, events and bookings.
- SQLite foreign-key enforcement is explicitly enabled.
- A SQLite busy timeout is configured to handle short periods of database contention.
- Related inventory and booking updates are executed within transactions.
- Failed operations roll back instead of leaving partial writes.
- Soft deletion preserves historical event relationships for existing bookings.

## Business Rules

| Rule | Enforcement |
| --- | --- |
| Unique event code | Duplicate codes are rejected when creating or updating events. |
| Ticket quantity | Must be a positive whole number and cannot exceed available seats. |
| Upcoming events | Booking is disallowed once an event has started or passed. |
| Sold-out events | New bookings cannot be made when no seats remain. |
| Invalid booking | Must not change available inventory or create a partial booking. |
| Booking price | Calculated by the backend from the current ticket price and requested quantity; the total is stored with the booking. |
| Booking ownership | Only the customer who made a booking can cancel it. |
| Cancellation deadline | Cancellation must occur before the event starts. |
| Repeated cancellation | A booking cannot be cancelled twice. |
| Seat restoration | Successful cancellation restores the booked tickets exactly once. |
| Inventory additions | Reserved for administrators and validated by the backend. |
| Administrator operations | Event creation, editing, deletion and seat addition require administrator authorization. |
| Historical bookings | Existing booking records and their original prices are preserved. |

### Booking transaction

```mermaid
flowchart TD
    A[Authenticated booking request] --> B[Validate event and ticket quantity]
    B --> C{Eligible event and sufficient seats?}
    C -->|No| X[Reject without inventory change]
    C -->|Yes| D[Transaction: deduct available seats and store booking]
    D --> E{All operations succeed?}
    E -->|Yes| F[Commit and return confirmed booking]
    E -->|No| G[Rollback and return error]
```

The backend also protects against concurrent booking and cancellation attempts through atomic inventory operations and transaction handling. The exact SQL and transaction boundaries are implemented in the repository and service layers.

## API Documentation

**Local API base URL:** `http://localhost:4000/api`

Requests with JSON bodies should include `Content-Type: application/json`. Protected endpoints require a valid token in the `Authorization` header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### Authentication and health

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Check application availability. |
| POST | `/api/auth/register` | Public | Create a customer account. |
| POST | `/api/auth/login` | Public | Authenticate and obtain a JWT. |

### Event management

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/events` | Authenticated | List upcoming events. |
| GET | `/api/events/search` | Authenticated | Search and filter events. |
| POST | `/api/events` | Administrator | Create an event. |
| PUT | `/api/events/:id` | Administrator | Update event details. |
| DELETE | `/api/events/:id` | Administrator | Remove an event from active listings. |

### Booking and inventory management

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/events/:id/book` | Authenticated | Book tickets for an event. |
| GET | `/api/bookings/me` | Authenticated | Retrieve the current user's bookings. |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel an eligible booking. |
| POST | `/api/events/:id/add-seats` | Administrator | Add available seats to an event. |

### Example requests

The following requests use illustrative data. Replace identifiers and tokens with values from your local application.

**Register a customer** — `POST /api/auth/register`

```json
{
  "name": "Demo Customer",
  "email": "customer@example.com",
  "password": "ExamplePassword123!"
}
```

**Log in** — `POST /api/auth/login`

```json
{
  "email": "customer@example.com",
  "password": "ExamplePassword123!"
}
```

Use the returned JWT for protected requests.

**Book tickets** — `POST /api/events/:id/book`

```json
{
  "tickets": 2
}
```

**Add inventory** — `POST /api/events/:id/add-seats`

```json
{
  "seats": 50
}
```

**Health check** — `GET /api/health`

```json
{
  "status": "ok"
}
```

Event creation and editing use the event details described in the database design. Event search supports name, venue, category, date range and price range. For the exact accepted event request fields, query parameter names, constraints and response envelopes, refer to the implementation in `backend/src/validators/`, `backend/src/controllers/` and the corresponding integration tests. This avoids documenting an unverified request schema.

### Error handling

The API uses centralized error handling to produce client-facing errors for invalid inputs, invalid or missing credentials, insufficient permissions, missing resources and domain conflicts. Protected operations do not rely solely on UI restrictions. See the controller, middleware and API integration tests for the precise status codes and error response contracts.

## Project Structure

The main application and documentation directories are organized as follows (selected paths):

```text
Event-Ticket-Booking-System/
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── database/
│   │   │   └── migrations/
│   │   ├── errors/
│   │   ├── interfaces/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.ts
│   │   ├── bootstrap.ts
│   │   ├── http-server.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── integration/
│   │   ├── unit/
│   │   └── setup.ts
│   ├── data/                  # Local runtime database (generated)
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   └── vitest.config.ts
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── features/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── docs/
│   ├── screenshots/
│   └── test-reports/
├── prompts/
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Git (if cloning the GitHub repository).
- Node.js **24 LTS** recommended, matching the GitHub Actions configuration.
- npm, included with Node.js.
- Two terminal windows to run the backend and frontend independently.

The application uses Node's built-in SQLite support. A separate database server or SQLite CLI installation is not required. A previous local verification run used Node.js 22.13.1 and npm 11.4.1; use the recommended Node 24 runtime for consistency with CI.

### 1. Obtain the repository

Clone this repository using the HTTPS URL available under **Code → HTTPS** on GitHub, or extract the submitted Git bundle if applicable.

```bash
git clone <repository-https-url>
cd <cloned-repository-directory>
```

Replace the placeholders with the actual repository URL and directory name. If the repository is already cloned, simply open its root directory.

### 2. Set up the backend

From the repository root, in PowerShell:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

For Bash or similar shells, use `cp .env.example .env` instead of `Copy-Item`.

Generate a random local JWT signing secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Copy the generated value into `backend/.env` as `JWT_SECRET`. Keep the value private and do not commit `.env`.

Set the remaining environment variables as described below. Then start the development server:

```bash
npm run dev
```

The backend is available by default at `http://localhost:4000`. Check the health endpoint in the browser or from another PowerShell terminal:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

Expected response: `{"status":"ok"}`.

### 3. Set up the frontend

Open a second terminal at the repository root:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

For Bash, use `cp .env.example .env`.

The frontend is available by default at **http://localhost:5173**. Ensure the backend is running before registering, logging in or accessing event and booking data.

### 4. Use the application

1. Provision an administrator using the instructions in the next sections.
2. Log in as that administrator and create one or more events with future dates, distinct event codes and available seats.
3. Register a separate customer account and log in.
4. Browse or search for events, choose a ticket quantity and complete a booking.
5. Open My Bookings to review and cancel an eligible booking.

The database persists between application restarts when the same `DATABASE_PATH` is used. Do not delete the local database file unless you intentionally want to remove the stored records.

### Production build (local verification)

Build and run the compiled backend in a terminal rooted at `backend/`:

```bash
npm run build
npm start
```

Build and preview the frontend in a separate terminal rooted at `frontend/`:

```bash
npm run build
npm run preview -- --port 5173 --strictPort
```

Stop the Vite development server before starting the preview on the same port. The backend must allow the frontend origin in `FRONTEND_URL`. Vite embeds `VITE_API_BASE_URL` into the bundle at build time, so set it before running the build.

## Environment Variables

### Backend — `backend/.env`

| Variable | Example / purpose |
| --- | --- |
| `PORT` | `4000` — HTTP server port. |
| `DATABASE_PATH` | `./data/events.sqlite` — local SQLite database path, resolved from the working directory. |
| `JWT_SECRET` | A private, cryptographically random signing secret. |
| `JWT_EXPIRES_IN` | `1h` — token lifetime. |
| `BCRYPT_SALT_ROUNDS` | `12` — password hashing cost. |
| `FRONTEND_URL` | `http://localhost:5173` — allowed browser origin, without a trailing slash. |
| `ADMIN_NAME` | Administrator name used by the provisioning script. |
| `ADMIN_EMAIL` | Administrator email used by the provisioning script. |
| `ADMIN_PASSWORD` | Strong administrator password used by the provisioning script. |

Safe template (replace placeholders privately):

```dotenv
PORT=4000
DATABASE_PATH=./data/events.sqlite
JWT_SECRET=replace-with-a-secure-random-secret
JWT_EXPIRES_IN=1h
BCRYPT_SALT_ROUNDS=12
FRONTEND_URL=http://localhost:5173

ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

Use the explicit `DATABASE_PATH` shown here for both server startup and administrator provisioning. The server has a different fallback filename (`./data/event-ticket-booking.sqlite`) when this variable is omitted; setting it explicitly avoids accidentally selecting another database.

### Frontend — `frontend/.env`

```dotenv
VITE_API_BASE_URL=http://localhost:4000/api
```

The frontend environment must not contain JWT signing secrets, administrator passwords or other confidential values. Vite exposes `VITE_` variables in the client bundle.

## Administrator Provisioning

Public customer registration is not a mechanism for assigning administrator privileges. An administrator should be created using the dedicated provisioning script.

1. Open `backend/.env` locally.
2. Set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` to your own demo administrator credentials. Ensure `DATABASE_PATH` is the same value used by the running backend.
3. From the backend directory, execute:

```bash
npm run seed:admin
```

4. Log in through the normal login interface using the provisioned credentials.
5. Remove administrator provisioning values from `.env` when they are no longer required, keeping the database and other runtime configuration intact.

No real administrator credentials are published in this README. Evaluators can create their own local administrator account by following these instructions.

## Application Screenshots

The following paths are the intended screenshot layout for the assessment. Capture the **actual running application** and add the files at these paths before submission. Do not use mockups or generated images as execution evidence.

### Customer experience

| Login | Registration |
| --- | --- |
| ![Login page](docs/screenshots/01-login.png) | ![Registration page](docs/screenshots/02-registration.png) |

### Event discovery

![Event discovery dashboard](docs/screenshots/03-event-dashboard.png)

![Event search and filtering](docs/screenshots/04-event-search.png)

### Booking and cancellation

| Booking dialog | Successful booking |
| --- | --- |
| ![Ticket booking dialog](docs/screenshots/05-book-ticket.png) | ![Successful booking](docs/screenshots/06-booking-success.png) |

![My Bookings page](docs/screenshots/07-my-bookings.png)

![Cancelled booking](docs/screenshots/08-cancelled-booking.png)

### Administrator experience

![Administrator dashboard](docs/screenshots/09-admin-dashboard.png)

![Manage events](docs/screenshots/10-manage-events.png)

| Create event | Edit event |
| --- | --- |
| ![Create event form](docs/screenshots/11-create-event.png) | ![Edit event form](docs/screenshots/12-edit-event.png) |

![Add seats dialog](docs/screenshots/13-add-seats.png)

### Responsive interface

![Mobile interface](docs/screenshots/14-mobile-view.png)

### Continuous integration

![GitHub Actions workflow](docs/screenshots/15-ci-pipeline.png)

## Testing and Quality Assurance

### Test-driven development

Backend development followed the RED–GREEN–REFACTOR cycle:

1. **RED:** Write a meaningful test that expresses a requirement and fails before the functionality exists.
2. **GREEN:** Implement the minimum functionality needed to make the test pass.
3. **REFACTOR:** Improve code structure and readability when necessary while maintaining passing tests.

The Git history preserves incremental development commits, including test and implementation phases. The assessment emphasizes meaningful backend tests rather than coverage figures alone.

### Testing strategy

| Test type | Scope |
| --- | --- |
| Unit tests | Services, controllers, validation, token handling, password hashing and business rules. |
| Integration tests | API routes, authentication, authorization, SQLite repositories, migrations, startup and middleware. |
| Transaction tests | Rollback behavior, inventory consistency and handling of transaction errors. |
| Concurrency tests | Last-seat competition, simultaneous bookings, repeated cancellation, concurrent seat additions and SQLite write-lock contention. |
| Frontend static verification | ESLint, TypeScript compilation and Vite production build. |
| Frontend manual verification | Customer and administrator flows, validation, responsive layout and feedback states. |

No automated frontend test suite is included. Frontend validation relies on static checks and manual functional verification; backend automated tests remain the primary regression suite. The final manual checklist and its results should be recorded in the test report.

### Run backend tests

From `backend/`:

```bash
npm test
npm run test:watch
npm run test:coverage
```

These are separate commands: `npm test` runs the suite once, `npm run test:watch` starts watch mode (exit with Ctrl+C), and `npm run test:coverage` runs the suite with V8 coverage.

### Generate coverage and JUnit reports

From `backend/` in PowerShell:

```powershell
New-Item -ItemType Directory -Force test-results
npx vitest run --coverage --reporter=default --reporter=junit --outputFile.junit=./test-results/junit.xml
```

The generated outputs include:

| Path (relative to `backend/`) | Contents |
| --- | --- |
| `coverage/index.html` | Interactive HTML coverage report. |
| `coverage/coverage-summary.json` | Machine-readable aggregate coverage metrics. |
| `test-results/junit.xml` | Machine-readable test execution report. |

Open the HTML coverage report locally from PowerShell:

```powershell
Start-Process (Resolve-Path coverage/index.html).Path
```

### Verified baseline results

The following values are taken from the local Vitest execution on **12 December 2026**, before the health check and CORS integration tests were added. They are a historical baseline, not a claim about the final post-change test count or coverage.

| Metric | Verified baseline |
| --- | ---: |
| Test files | 40 |
| Tests executed | 933 |
| Tests passed | 933 |
| Tests failed | 0 |
| Test pass rate | 100% |
| Execution duration | 3.22 seconds |
| Statement coverage | 96.88% |
| Branch coverage | 93.81% |
| Function coverage | 98.51% |
| Line coverage | 96.86% |

Selected baseline statement coverage by layer:

| Layer | Statement coverage |
| --- | ---: |
| Controllers | 100% |
| Services | 100% |
| Database and migrations | 100% |
| Routes | 100% |
| Validators | 100% |
| Repositories | 99.14% |
| Middleware | 97.26% |
| Utilities | 95.23% |

Coverage uses the configured V8 provider, includes backend `src/**/*.ts` and excludes the `src/server.ts` entry point. These figures do not represent frontend coverage.

The local backend build, frontend ESLint, TypeScript compilation and Vite production build also completed successfully. Both npm installations reported zero known vulnerabilities in that recorded run. This is not a guarantee that dependencies remain vulnerability-free over time.

The health check and CORS changes were subsequently implemented and their verification was confirmed during development; the final consolidated test count and coverage output are not included in this baseline. Refresh the table from the final execution before submission.

### Test evidence

The intended committed evidence is located in [`docs/test-reports/`](docs/test-reports/):

| File | Purpose |
| --- | --- |
| [`test-report.md`](docs/test-reports/test-report.md) | Detailed test report and manual verification results. |
| [`junit.xml`](docs/test-reports/junit.xml) | Snapshot of actual automated test results. |
| [`coverage-summary.json`](docs/test-reports/coverage-summary.json) | Snapshot of actual coverage results. |
| [`test-results.png`](docs/test-reports/test-results.png) | Screenshot of test execution summary. |
| [`coverage-report.png`](docs/test-reports/coverage-report.png) | Screenshot of the actual HTML coverage report. |

Populate or refresh these files using the same final test run; the original generated `coverage/` and `test-results/` directories remain ignored by Git. GitHub Actions also retains downloadable test and coverage artifacts.

### Frontend verification commands

From `frontend/`:

```bash
npm ci
npm run lint
npm run build
```

The frontend build executes `tsc -b && vite build`, combining TypeScript checking with production bundle generation.

## Continuous Integration

The GitHub Actions workflow is defined in [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It verifies changes on pushes to `main`, pull requests targeting `main` and manual workflow dispatches.

```mermaid
flowchart TD
    A[Push to main / Pull Request / Manual run] --> B[Backend Verification]
    A --> C[Frontend Verification]
    B --> D[CI Quality Gate]
    C --> D
    D --> E{Both jobs successful?}
    E -->|Yes| F[Verification successful]
    E -->|No| G[Workflow fails]
```

| Backend job | Frontend job |
| --- | --- |
| Install dependencies with `npm ci` | Install dependencies with `npm ci` |
| Execute backend tests with Vitest | Execute ESLint |
| Generate V8 coverage and JUnit XML | Verify TypeScript and build with Vite |
| Compile backend TypeScript | Verify static build output |
| Upload test, coverage and build artifacts | Upload frontend build artifact |

The workflow uses Node.js 24, an Ubuntu runner, npm dependency caching based on the separate lockfiles, limited repository permissions and cancellation of superseded runs for the same ref. The quality gate succeeds only if both verification jobs succeed.

### CI artifacts

| Artifact | Contents |
| --- | --- |
| `backend-test-results` | JUnit XML report. |
| `backend-coverage` | HTML and JSON coverage reports. |
| `backend-build` | Compiled backend files. |
| `frontend-build` | Compiled frontend static assets. |

The workflow is configured with 30-day artifact retention. A successful GitHub Actions execution and its artifacts were confirmed during development; see the repository's **Actions → Eventora CI** page for current run status and downloadable evidence. The frontend CI artifact is built with the local API URL and is not a production deployment artifact.

### Deployment status

Production deployment was evaluated but intentionally omitted due to free hosting limitations and the need for durable SQLite storage. The application can be run locally using the documented instructions. GitHub Actions provides continuous integration; it does **not** automatically deploy the application. A live deployment is an optional assessment enhancement, not a mandatory deliverable.

## Security and Reliability

- Passwords are hashed using bcryptjs rather than stored as plaintext.
- JWT authentication protects the event and booking APIs; role-based authorization protects administrator operations.
- Request validation is implemented using Zod and server-side domain checks.
- Helmet provides HTTP security-related middleware.
- CORS permits the configured frontend origin; CORS is not a replacement for authentication or authorization.
- Real environment files, database files and generated dependency/build directories are excluded from version control.
- Test credentials are used for test execution and are separate from runtime credentials.
- Booking and cancellation use transaction handling to avoid partial writes and inconsistent inventory.
- The health endpoint returns a minimal availability response without exposing credentials or internal paths.
- Graceful shutdown closes the HTTP server and database connection.

## Design Decisions and Trade-offs

| Decision | Rationale / trade-off |
| --- | --- |
| SQLite | Simple, persistent relational storage with minimal setup; suitable for a single-instance assessment application. Concurrent writes are constrained compared with a client/server database. |
| Express and TypeScript | Flexible REST architecture with explicit types and clear separation of concerns. |
| Repository abstractions | Business logic is easier to unit test and less coupled to SQLite implementation details, at the cost of additional interfaces and wiring. |
| Integer money values | Avoids floating-point rounding errors when calculating prices. |
| Transactions | Prioritizes atomic inventory and booking changes over simpler independent writes. |
| Soft event deletion | Preserves historical booking relationships while removing events from active discovery. |
| JWT authentication | Supports token-based API authentication with minimal server-side session infrastructure. |
| React SPA | Separates UI and backend development and supports responsive feature-based interfaces. |
| Backend-focused TDD | Concentrates automated testing on business rules, persistence and concurrency; frontend uses static and manual verification. |
| GitHub Actions CI | Provides repeatable, visible verification and downloadable evidence without requiring a paid hosting platform. |
| No live deployment | Avoids ephemeral SQLite storage and unnecessary hosting costs while meeting the mandatory local-run requirement. |

## Known Limitations and Future Improvements

- No hosted application or production CD pipeline is currently provided.
- SQLite is best suited to a single application instance for this design; horizontal scaling would require a considered database and deployment strategy.
- Automated browser/end-to-end frontend tests are not included.
- A prior Vite build reported a bundle-size warning (541.25 kB minified JavaScript, 164.60 kB gzipped); the build succeeded. Route-level code splitting can be considered later.
- The public health check confirms HTTP application availability, not database integrity or full dependency readiness.
- Additional production capabilities such as rate limiting, token revocation, observability, backup automation and recovery procedures can be considered if the project is extended beyond the assessment.
- Payment gateway integration and real payment processing are outside the assessment scope; ticket booking does not represent a financial transaction with a payment provider.

## Assessment Traceability

| Assessment requirement | Implementation / evidence |
| --- | --- |
| RESTful backend | Express API, controllers and route modules. |
| Persistent database | File-backed SQLite, schema migrations and database tests. |
| Authentication and authorization | Registration, login, JWT middleware and administrator authorization. |
| Event search and CRUD | Event routes, repository, services, validators and corresponding UI. |
| Booking and cancellation rules | Booking service, transaction manager, inventory logic and automated tests. |
| Required frontend technologies | React, HTML5, CSS3 and Tailwind CSS. |
| TDD and clean code | Incremental Git history, unit/integration tests and SOLID-oriented layering. |
| Local execution instructions | Getting Started, Environment Variables and Administrator Provisioning sections. |
| Application screenshots | `docs/screenshots/` (actual screenshots must be present at submission). |
| Test report | `docs/test-reports/test-report.md` and related evidence (refresh using final execution). |
| AI co-authorship | Co-author trailers in AI-assisted commit messages; final Git history audit required. |
| AI usage reflection | My AI Usage section below. |
| AI chat history | Root `prompts/` directory (verify every session is present before submission). |
| Public Git repository or Git bundle | Repository submission through the chosen assessment mechanism. |
| Optional deployment | Not included. |

## My AI Usage

### AI tools used

I used **ChatGPT** as an AI-assisted development partner throughout the Eventora assessment. The conversations were organized into separate sessions for project planning, database design, authentication, event management, booking management, frontend development and final CI/documentation work.

### How I used AI

| Development area | AI assistance |
| --- | --- |
| Requirement analysis | Interpreting the assessment, identifying mandatory business rules and planning the implementation sequence. |
| Architecture | Discussing the layered Express architecture, repository contracts, dependency injection, database structure and SOLID principles. |
| TDD | Generating and refining unit/integration test cases, anticipating edge cases and planning RED–GREEN–REFACTOR phases. |
| Database and authentication | Assisting with SQLite initialization, migrations, JWT authentication, password hashing and administrator provisioning. |
| Events and bookings | Suggesting implementations for event search, unique codes, ticket validation, cancellation, historical prices, atomic inventory updates and transaction safety. |
| Concurrency | Helping design tests for competing bookings, repeated cancellation, concurrent inventory additions and rollback behavior. |
| Frontend | Assisting with React component structure, routing, authentication state, API integration, responsive Tailwind styling and error/empty/loading states. |
| Debugging | Interpreting terminal output, identifying configuration issues and proposing targeted fixes. |
| CI and documentation | Assisting with GitHub Actions, dependency caching, JUnit/coverage artifacts, security considerations and drafting the README and assessment documentation. |

### AI-assisted development process

I used a step-by-step workflow in which requirements and tests were discussed before the corresponding backend implementation. The AI suggested code and commands, including test cases and conventional commit messages. I executed local test and build commands, shared terminal output when troubleshooting was needed, and used those results to determine the next steps. The Git history and original AI conversations provide a record of that process.

AI suggestions were not treated as execution evidence. For example, an initial command intended to generate JUnit results produced npm CLI warnings and did not demonstrate that the XML report had been created. The command was revised to invoke Vitest directly, and report generation was checked separately. The actual coverage and test counts in this README come from a real terminal run, not predicted figures.

### Impact on my workflow

AI helped break a large assessment into smaller, manageable implementation phases. It reduced the effort of drafting boilerplate, considering edge cases, planning tests and interpreting errors. It also provided explanations of transaction handling, dependency injection, authentication and CI design alongside the implementation suggestions.

The main benefit was a more structured development process rather than simply generating code quickly. AI was particularly useful for brainstorming test scenarios and identifying the kinds of failures that should be prevented, such as overselling inventory or restoring seats more than once.

### Limitations and responsibility

AI-generated suggestions can contain incorrect command syntax, assumptions about existing files, unsupported dependency versions or incomplete edge-case handling. Hosting recommendations can also change or be incompatible with persistent SQLite. During this assessment, deployment was reconsidered because of hosting constraints and was ultimately omitted rather than compromising database persistence.

I remain responsible for understanding the implementation, validating its behavior, reviewing AI-assisted changes and ensuring compliance with the assessment. Test success and coverage are established through actual execution; they do not prove the absence of all defects. No unverified deployment, final test count or screenshot is represented as completed evidence.

### AI co-authorship

The development workflow uses descriptive Git commits and the assessment's AI co-author trailer for AI-assisted changes:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

The final commit-history audit should verify that the trailer is present on every applicable commit, with the spacing specified in the assessment. The history should retain the original TDD progression rather than being squashed into a single implementation commit.

### AI conversation history

The root [`prompts/`](prompts/) directory is the location for original conversation exports or genuine public share links. The planned session organization is:

| Session | Topic |
| --- | --- |
| 01 | Project planning and initial setup |
| 02 | Database design and repository foundation |
| 03 | Authentication and authorization |
| 04 | Event management |
| 05 | Booking management and transaction safety |
| 06 | React frontend development |
| 07 | CI, deployment evaluation and final deliverables |

Every AI session used for the assessment, including additional conversations, must be included as an original export or genuine share link, without summarizing, editing or reconstructing the conversation. Credentials, personal information and local paths may be redacted as permitted by the assessment. This README's reflection is separate from the required conversation history.

---

**Eventora** — Incubyte TDD Kata: Event Ticket Booking System
