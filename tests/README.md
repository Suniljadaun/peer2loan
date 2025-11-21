# Peer2Loan Test Suite

## Running Tests

### All Tests
```bash
npm test
```

### Specific Test Suites
```bash
# API tests only
npm run test:api

# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Watch mode (re-run on file changes)
npm run test:watch
```

### With Coverage
```bash
npm test -- --coverage
```

## Test Structure

```
tests/
├── api/                    # API integration tests
│   ├── group.test.js      # Group lifecycle tests
│   ├── payment.test.js    # Payment flow tests
│   ├── concurrency.test.js # Concurrency & race condition tests
│   └── security.test.js   # Security & auth tests
├── unit/                   # Unit tests
│   ├── services/          # Service layer tests
│   └── models/            # Model validation tests
├── integration/            # Full integration tests
└── load/                   # Performance & load tests
```

## Test Categories

### ✅ Implemented Tests

1. **Group Lifecycle Tests** (`tests/api/group.test.js`)
   - Create group (happy & unhappy paths)
   - Add members
   - Start group and generate cycles
   - Authorization checks

2. **Payment Flow Tests** (`tests/api/payment.test.js`)
   - Record on-time payments
   - Prevent duplicate payments
   - Verify payments (admin only)
   - Data integrity checks

3. **Concurrency Tests** (`tests/api/concurrency.test.js`)
   - Concurrent payment submissions (10 members)
   - Duplicate payment prevention
   - Concurrent payout execution

4. **Security Tests** (`tests/api/security.test.js`)
   - Authentication enforcement
   - Role-based access control
   - Input validation (SQL/NoSQL injection)
   - Data leakage prevention
   - Rate limiting

### 🔄 Pending Tests

5. **Edge Cases**
   - Late payments & penalties
   - Partial payments
   - Insufficient pot for payout
   - Replacement members
   - Dispute flagging

6. **Performance Tests**
   - Load testing (100+ concurrent users)
   - Response time benchmarks
   - Database query optimization

7. **E2E Tests**
   - Full user journeys (Cypress/Playwright)
   - UI interaction tests

## Test Data

Tests use a separate test database: `peer2loan-test`

Each test suite:
- Creates fresh test data in `beforeEach`
- Cleans up in `afterEach`
- Closes connections in `afterAll`

## Coverage Goals

- **Unit Tests**: 80% code coverage
- **Integration Tests**: All API endpoints
- **E2E Tests**: Critical user journeys

## CI/CD Integration

Tests run automatically on:
- Every commit (GitHub Actions)
- Pull requests
- Pre-deployment

## Debugging Tests

Run specific test file:
```bash
npx jest tests/api/group.test.js
```

Run specific test:
```bash
npx jest -t "should create group with valid data"
```

Enable verbose output:
```bash
npm test -- --verbose
```

## Known Issues

- Mock authentication (x-user-id header) - Replace with JWT in production
- No file upload tests yet (payment proofs)
- Rate limiting not implemented (tests expect 200, not 429)
