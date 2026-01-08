# API Documentation

## Internal Ingestion Pipeline

### Overview

The ingestion pipeline processes vehicle data from the NHTSA VPIC API through four main stages:

1. **Data Fetching** - Retrieves XML data from external APIs
2. **XML Parsing** - Converts XML to JavaScript objects
3. **Data Transformation** - Transforms to unified JSON structure
4. **Persistence** - Stores data in PostgreSQL database

### Pipeline Flow

```
External API (NHTSA VPIC)
    ↓
[1] Fetch All Makes (XML)
    ↓
[2] Parse XML Response
    ↓
[3] For Each Make:
    ├─ Fetch Vehicle Types (XML)
    ├─ Parse XML Response
    └─ Transform to JSON
    ↓
[4] Persist to Database
    ├─ Upsert Make
    ├─ Delete Existing Vehicle Types
    └─ Insert New Vehicle Types
```

### Error Handling in Pipeline

Each stage implements specific error handling:

- **Network Failures**: Logged with request context, individual failures don't stop the process
- **XML Parsing Errors**: Logged with XML context and stack traces
- **Transformation Errors**: Logged with data context, malformed data is skipped
- **Database Errors**: Logged per make, process continues with remaining makes

## Error Handling Strategy

### Network Error Handling

Network errors are handled gracefully:

- HTTP request timeouts are caught and logged
- Connection failures include retry context
- Individual API call failures don't abort the entire ingestion
- Errors include URL, makeId, and error details

**Example:**
```typescript
try {
  const response = await firstValueFrom(this.httpService.get(url));
} catch (error) {
  this.logger.error({
    url,
    makeId,
    error: error.message,
  }, 'Network request failed');
  throw error;
}
```

### XML Parsing Error Handling

XML parsing errors are caught and logged with context:

- Invalid XML structure errors include the problematic data
- Parsing failures include stack traces
- Missing expected XML elements are handled gracefully

**Example:**
```typescript
parseString(xmlData, (err, result) => {
  if (err) {
    this.logger.error({
      error: err.message,
      stack: err.stack,
    }, 'XML parsing failed');
    reject(err);
  }
});
```

### Transformation Error Handling

Data transformation errors are handled per make:

- Missing required fields result in empty vehicle types array
- Type conversion errors are logged and handled
- Malformed data structures are skipped with warnings

**Example:**
```typescript
try {
  const transformedMake = {
    makeId: make.Make_ID[0],
    makeName: make.Make_Name[0],
    vehicleTypes: vehicleTypes.map((vt) => ({
      typeId: vt.VehicleTypeId[0],
      typeName: vt.VehicleTypeName[0],
    })),
  };
} catch (error) {
  this.logger.warn({
    makeId: make.Make_ID[0],
    error: error.message,
  }, 'Transformation failed, continuing with empty types');
}
```

### Database Error Handling

Database operations include comprehensive error handling:

- Connection failures prevent application startup
- Unique constraint violations are handled via upsert
- Transaction errors are logged with affected data
- Individual make persistence failures don't stop the process

**Example:**
```typescript
try {
  await this.prisma.make.upsert({...});
} catch (error) {
  this.logger.error({
    makeId: make.makeId,
    error: error.message,
    stack: error.stack,
  }, 'Database persistence failed');
}
```

### Global Exception Filter

All unhandled exceptions are caught by `AllExceptionsFilter`:

- Logs errors with structured format
- Returns appropriate HTTP status codes
- Includes error context (timestamp, path, message)
- Prevents sensitive information leakage in production

## Logging Strategy

### Structured Logging

All logs use structured format (JSON in production):

```json
{
  "level": 30,
  "time": 1704729600000,
  "makeId": 440,
  "url": "https://...",
  "error": "Network timeout",
  "msg": "Failed to fetch vehicle types for make 440"
}
```

### Log Levels

- **error**: Critical errors, exceptions, system failures
- **warn**: Warnings, recoverable errors, degraded functionality
- **info**: General information, process milestones, startup/shutdown
- **debug**: Detailed debugging information, API requests
- **trace**: Very detailed tracing (not used in production)

### Logged Events

#### Application Lifecycle
- Application startup with configuration
- Database connection establishment
- Application shutdown

#### API Operations
- External API request failures
- Request URLs and parameters
- Response processing errors

#### Data Processing
- XML parsing errors
- Transformation errors
- Data extraction failures

#### Database Operations
- Connection failures
- Query errors
- Constraint violations
- Transaction failures

#### Unexpected Exceptions
- Unhandled errors with full stack traces
- Error context (request path, parameters)
- Error classification (network, parsing, database)

### Log Format

**Development:**
```
[12:25:03 PM] LOG [IngestionService] Starting data ingestion process
[12:25:30 PM] LOG [IngestionService] Fetched 12071 makes
```

**Production (JSON):**
```json
{"level":30,"time":1704729600000,"msg":"Starting data ingestion process","context":"IngestionService"}
{"level":30,"time":1704729630000,"count":12071,"msg":"Fetched 12071 makes","context":"IngestionService"}
```

## Configuration Approach

### Configuration Validation

Configuration is validated on application startup using Zod:

- **Type Safety**: All configuration values are type-checked
- **Range Validation**: Numeric values are validated (e.g., PORT: 1-65535)
- **Format Validation**: URLs and enums are validated
- **Required Fields**: Missing required configuration prevents startup
- **Default Values**: Sensible defaults for optional configuration

### Configuration Schema

Defined in `src/config/config.schema.ts`:

```typescript
{
  NODE_ENV: 'development' | 'production' | 'test',
  PORT: number (1-65535),
  DATABASE_URL: string (required),
  NHTSA_API_BASE_URL: string (valid URL),
  LOG_LEVEL: 'error' | 'warn' | 'info' | 'debug' | 'trace'
}
```

### Environment Support

- **development**: Pretty logs, detailed errors, hot-reload
- **production**: JSON logs, minimal error exposure, optimized
- **test**: Test-specific configuration, mock-friendly

### Configuration Sources (Priority Order)

1. Environment variables (highest priority)
2. `.env.local` file
3. `.env` file
4. Default values from schema (lowest priority)

### Configuration Validation Errors

Invalid configuration results in clear error messages:

```
Configuration validation failed:
DATABASE_URL: Required
PORT: Expected number, received string
LOG_LEVEL: Invalid enum value. Expected 'error' | 'warn' | 'info' | 'debug' | 'trace'
```

## GraphQL Schema Documentation

### Types

#### MakeDto

Represents a vehicle manufacturer with its vehicle types.

```graphql
type MakeDto {
  makeId: ID!
  makeName: String!
  vehicleTypes: [VehicleTypeDto!]!
}
```

#### VehicleTypeDto

Represents a vehicle type for a specific make.

```graphql
type VehicleTypeDto {
  typeId: ID!
  typeName: String!
}
```

### Queries

#### makes

Retrieves all vehicle makes with their associated vehicle types.

**Returns:** `[MakeDto!]!`

**Example:**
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

#### make

Retrieves a specific vehicle make by its ID.

**Arguments:**
- `makeId: ID!` - The unique identifier of the make

**Returns:** `MakeDto` (nullable)

**Example:**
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

#### searchMakes

Searches vehicle makes by name (case-insensitive partial match).

**Arguments:**
- `searchTerm: String!` - The search term to match against make names

**Returns:** `[MakeDto!]!`

**Example:**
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

