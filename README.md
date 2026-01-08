# EXSQ Challenge - Backend Service

A NestJS backend service that ingests XML data from NHTSA VPIC API, transforms it to JSON, stores it in PostgreSQL, and exposes it through a GraphQL endpoint.

## Features

- ✅ XML data ingestion from NHTSA VPIC API
- ✅ XML to JSON transformation
- ✅ PostgreSQL persistence with Prisma ORM
- ✅ GraphQL API with Apollo Server
- ✅ Comprehensive unit and integration tests
- ✅ TypeScript with full type safety
- ✅ Docker support

## Tech Stack

- **Framework:** NestJS
- **Language:** TypeScript
- **Database:** PostgreSQL
- **ORM:** Prisma
- **API:** GraphQL (Apollo Server) + REST
- **Testing:** Jest
- **HTTP Client:** Axios

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v15 or higher) or Docker
- npm or yarn

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Set Up Database

#### Option A: Docker (Recommended)

**First, make sure Docker Desktop is running:**
- On macOS: Open Docker Desktop application
- Wait until you see "Docker Desktop is running" in the menu bar
- If you see "Cannot connect to Docker daemon", Docker Desktop is not running

```bash
# Start PostgreSQL in Docker
docker run --name exsq-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=exsq_challenge \
  -p 5432:5432 \
  -d postgres:15

# Verify it's running
docker ps | grep exsq-postgres
```

**If you get "Cannot connect to Docker daemon" error:**
1. Open Docker Desktop application
2. Wait for it to fully start (whale icon in menu bar should be steady)
3. Try the command again

**To stop:**
```bash
docker stop exsq-postgres
```

**To start again:**
```bash
docker start exsq-postgres
```

#### Option B: Local PostgreSQL (Alternative if Docker is not available)

If you have PostgreSQL installed locally:

```bash
# Create the database
createdb exsq_challenge

# Or using psql
psql -U postgres -c "CREATE DATABASE exsq_challenge;"
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/exsq_challenge?schema=public"
PORT=3000
NODE_ENV=development
NHTSA_API_BASE_URL="https://vpic.nhtsa.dot.gov/api"
LOG_LEVEL=info
```

**Environment Variables:**

- **DATABASE_URL** (required): PostgreSQL connection string
  - Format: `postgresql://user:password@host:port/database?schema=public`
  - Adjust credentials according to your setup
- **PORT** (optional, default: 3000): Server port number (1-65535)
- **NODE_ENV** (optional, default: development): Environment mode
  - Options: `development`, `production`, `test`
- **NHTSA_API_BASE_URL** (optional, default: https://vpic.nhtsa.dot.gov/api): Base URL for NHTSA VPIC API
- **LOG_LEVEL** (optional, default: info): Logging level
  - Options: `error`, `warn`, `info`, `debug`, `trace`

### 4. Set Up Prisma (First time or after schema changes)

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations (creates tables)
npm run prisma:migrate

# When prompted, name the migration: "init"
```

### 5. Run the Server

#### Development Mode (with hot-reload)

```bash
npm run start:dev
```

The application will be available at:
- **REST API:** http://localhost:3000
- **GraphQL Playground:** http://localhost:3000/graphql

#### Production Mode

```bash
npm run build
npm run start:prod
```

### 6. Verify It's Working

```bash
# In another terminal, test the endpoint
curl http://localhost:3000/ingestion/data
```

## Running Tests

### Unit Tests (No database required)

```bash
npm test
```

### Unit Tests with Coverage

```bash
npm run test:cov
```

### Unit Tests in Watch Mode

```bash
npm run test:watch
```

### Integration Tests (E2E) - Requires Database

**IMPORTANT:** E2E tests require:
1. ✅ PostgreSQL running
2. ✅ Migrations executed
3. ✅ Server NOT running (or use a separate test database)

```bash
npm run test:e2e
```

## Complete Workflow

### First Time Setup

```bash
# 1. Install dependencies
npm install

# 2. Start PostgreSQL (Docker)
docker run --name exsq-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=exsq_challenge \
  -p 5432:5432 \
  -d postgres:15

# 3. Configure Prisma
npm run prisma:generate
npm run prisma:migrate

# 4. Start server
npm run start:dev
```

### Daily Development

```bash
# 1. Start PostgreSQL (if not running)
docker start exsq-postgres

# 2. Start server
npm run start:dev
```

### Running Tests

```bash
# Unit tests (no database required)
npm test

# E2E tests (requires database running)
npm run test:e2e
```

## API Endpoints

### REST API

#### Start Data Ingestion

```bash
POST http://localhost:3000/ingestion/start
```

This endpoint:
- Fetches all makes from NHTSA VPIC API
- Fetches vehicle types for each make
- Transforms XML to JSON
- Persists data to PostgreSQL

#### Get Transformed Data

```bash
GET http://localhost:3000/ingestion/data
```

Returns all makes with their vehicle types in JSON format.

### GraphQL

Access the playground at: http://localhost:3000/graphql

#### Query: Get All Makes

```graphql
query {
  makes {
    makeId
    makeName
    vehicleTypes {
      typeId
      typeName
    }
  }
}
```

#### Query: Get Specific Make

```graphql
query {
  make(makeId: "440") {
    makeId
    makeName
    vehicleTypes {
      typeId
      typeName
    }
  }
}
```

#### Query: Search Makes by Name

```graphql
query {
  searchMakes(searchTerm: "Ford") {
    makeId
    makeName
    vehicleTypes {
      typeId
      typeName
    }
  }
}
```