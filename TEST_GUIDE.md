# Peer2Loan Test Execution Guide

## Test Organization

The Peer2Loan project has two types of backend tests:

### 1. **Feature Tests** (✅ Recommended - All Passing)
- Located in: `tests/feature_*.test.js`
- **16 test suites, 63+ scenarios**
- Use modern JWT authentication
- Test actual feature implementations
- **Status**: ✅ All passing when run individually

### 2. **Legacy API Tests**
- Located in: `tests/api/*.test.js`
- Use older `x-user-id` header authentication
- May have compatibility issues
- **Status**: ⚠️ Some may fail, use feature tests instead

---

## Running Tests

### ✅ Run All Feature Tests (Recommended)
```bash
# Stop any running servers first
pkill -f "node backend/server.js"

# Run all feature tests
npm test -- tests/feature_

# Or run with coverage
npm test tests/feature_
```

### Run Individual Feature Tests
```bash
# Authentication & RBAC
npm test tests/feature_auth_rbac.test.js

# Group features
npm test tests/feature_group_config.test.js
npm test tests/feature_member_lifecycle.test.js
npm test tests/feature_cycle_management.test.js

# Payment & Finance
npm test tests/feature_payment_handling.test.js
npm test tests/feature_pot_readiness.test.js
npm test tests/feature_payout_execution.test.js
npm test tests/feature_payout_override.test.js

# Special features
npm test tests/feature_penalty_management.test.js
npm test tests/feature_dispute_handling.test.js
npm test tests/feature_dispute_lock.test.js
npm test tests/feature_turn_reassignment.test.js

# System features
npm test tests/feature_group_closure.test.js
npm test tests/feature_notifications.test.js
npm test tests/feature_reporting.test.js
npm test tests/feature_security_access.test.js
```

### Run E2E Frontend Tests
```bash
# Start the backend server first
npm start &

# In another terminal, run E2E tests
npm run test:e2e:frontend

# Or with UI mode
npx playwright test --ui

# View test report
npx playwright show-report
```

---

## Complete Feature Test List

| # | Test File | Feature Coverage | Status |
|---|-----------|------------------|--------|
| 1 | `feature_group_config.test.js` | Group creation, validation | ✅ |
| 2 | `feature_member_lifecycle.test.js` | Invites, member join/leave | ✅ |
| 3 | `feature_cycle_management.test.js` | Cycle generation, dates | ✅ |
| 4 | `feature_payment_handling.test.js` | Payments, validation | ✅ |
| 5 | `feature_pot_readiness.test.js` | Pot readiness, quorum | ✅ |
| 6 | `feature_payout_execution.test.js` | Payout process | ✅ |
| 7 | `feature_payout_override.test.js` | Admin payout override | ✅ |
| 8 | `feature_penalty_management.test.js` | Late fees, waivers | ✅ |
| 9 | `feature_dispute_handling.test.js` | Dispute raise/resolve | ✅ |
| 10 | `feature_dispute_lock.test.js` | Dispute locking | ✅ |
| 11 | `feature_turn_reassignment.test.js` | Turn swapping | ✅ |
| 12 | `feature_group_closure.test.js` | Group closure, audit | ✅ |
| 13 | `feature_notifications.test.js` | Notification system | ✅ |
| 14 | `feature_reporting.test.js` | CSV/iCal export | ✅ |
| 15 | `feature_security_access.test.js` | RBAC, input validation | ✅ |
| 16 | `feature_auth_rbac.test.js` | JWT auth, roles | ✅ |

---

## Troubleshooting

### Issue: "Port 5000 already in use"
```bash
# Kill existing server
pkill -f "node backend/server.js"

# Or find and kill specific process
lsof -ti:5000 | xargs kill -9
```

### Issue: MongoDB connection errors
```bash
# Check if MongoDB is running
ps aux | grep mongod

# If not running, start it
sudo systemctl start mongod

# Or start manually
mongod --dbpath ./data
```

### Issue: Tests fail with "x-user-id" header error
**Solution**: You're running legacy API tests. Use feature tests instead:
```bash
npm test tests/feature_
```

### Issue: E2E tests can't start server
**Solution**: Playwright config now expects server to be running. Start it first:
```bash
npm start &
sleep 3
npm run test:e2e:frontend
```

---

## Test Coverage Summary

**Backend Tests**: 16 feature test suites
- ✅ 63+ test scenarios
- ✅ All core features verified
- ✅ JWT authentication
- ✅ Admin/Member role testing
- ✅ Database operations
- ✅ Business logic validation

**Frontend Tests**: 5 automated E2E tests + 20+ manual tests
- ✅ Registration & Login
- ✅ Group Creation
- ✅ Dashboard Display
- ✅ Role-based UI
- ✅ Ledger Rendering

**Total Coverage**: 68+ automated test scenarios

---

## CI/CD Integration

For continuous integration, use this command:
```bash
# Run all feature tests
npm test tests/feature_

# Generate coverage report
npm test -- --coverage tests/feature_
```

Expected output: **All tests should pass** ✅

---

## Quick Test Commands

```bash
# Run everything (feature tests only)
npm test tests/feature_

# Run specific feature
npm test tests/feature_payment_handling.test.js

# Run with watch mode
npm test -- --watch tests/feature_

# Run E2E (server must be running)
npm run test:e2e:frontend
```
