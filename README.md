# my-test-project

A basic to-do application with a Go backend and a vanilla JavaScript frontend.

## Tech Stack

- **Backend**: Go 1.25 (standard library `net/http`, in-memory store)
- **Frontend**: Vanilla HTML / CSS / JavaScript (served by Nginx)
- **Containerization**: Docker + Docker Compose
- **CI/CD**: GitHub Actions (build → SonarCloud scan → quality gate → JFrog deploy)

## Prerequisites

- **Go** 1.25+
- **Node.js** 22+ (for frontend tooling/tests)
- **Docker** 20+ and Docker Compose v2

## Quick Start (Docker Compose)

```bash
# Clone the repository
git clone https://github.com/psalmsdove/my-test-project.git
cd my-test-project

# Build and start both services
docker-compose up --build
```

- Frontend: http://localhost:80
- Backend API: http://localhost:8080

## Running Locally (without Docker)

### Backend

```bash
cd backend
go mod download
go run .
```

The server starts on port 8080.

### Frontend

```bash
cd frontend
npm install
npm run serve
```

The dev server starts on port 3000. Update the API base URL in `app.js` if needed.

## API Endpoints

| Method   | Endpoint              | Description                        | Request Body                          |
|----------|-----------------------|------------------------------------|---------------------------------------|
| `GET`    | `/api/todos`          | List all to-dos                    | —                                     |
| `POST`   | `/api/todos`          | Create a new to-do                 | `{"title": "Buy groceries"}`          |
| `GET`    | `/api/todos/{id}`     | Get a single to-do by ID           | —                                     |
| `PUT`    | `/api/todos/{id}`     | Update an existing to-do           | `{"title": "...", "completed": true}` |
| `DELETE` | `/api/todos/{id}`     | Delete a to-do by ID               | —                                     |

### Example

```bash
# Create a to-do
curl -X POST http://localhost:8080/api/todos \
  -H "Content-Type: application/json" \
  -d '{"title": "Learn Go"}'

# List all to-dos
curl http://localhost:8080/api/todos
```

## Project Structure

```
my-test-project/
├── backend/
│   ├── Dockerfile              # Multi-stage Go build (golang:1.25-alpine → alpine)
│   ├── go.mod
│   ├── main.go                 # Entry point, CORS middleware, server setup
│   ├── handler/
│   │   ├── handler.go          # HTTP handlers for CRUD operations
│   │   └── handler_test.go
│   ├── model/                  # Data models
│   └── store/                  # In-memory data store
├── frontend/
│   ├── Dockerfile              # nginx:alpine serving static files
│   ├── nginx.conf              # Nginx config with gzip + SPA fallback
│   ├── index.html
│   ├── styles.css
│   ├── app.js                  # Frontend logic
│   ├── package.json            # Jest test configuration
│   ├── babel.config.json
│   └── tests/                  # Frontend unit tests
├── docker-compose.yml          # Orchestrates backend + frontend containers
├── .github/
│   └── workflows/
│       └── ci-cd.yml           # CI/CD pipeline (build → scan → deploy)
├── .gitignore
├── .env.example
└── README.md
```

## Testing

### Backend

```bash
cd backend
go test ./... -v -coverprofile=coverage.out
```

### Frontend

```bash
cd frontend
npm run test:coverage
```

## CI/CD Pipeline

The pipeline (`.github/workflows/ci-cd.yml`) runs automatically on every push to the `dev` branch:

1. **Build** — Installs dependencies and compiles both backend (Go) and frontend (Node.js)
2. **Sonar Scan** — Runs tests with coverage and performs SonarCloud static analysis
3. **Quality Gate** — Blocks deployment if SonarCloud Quality Gate fails
4. **Deploy to JFrog** — Builds Docker images and pushes to JFrog Artifactory
5. **Verify JFrog** — Confirms artifacts exist in the registry
