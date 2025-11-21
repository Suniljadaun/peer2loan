# Peer2Loan Comprehensive Test Plan

## Test Scenarios

### 1. User Management ✅
- [x] Register User 1 (test@example.com)
- [x] Login User 1
- [ ] Register User 2 (member2@example.com)
- [ ] Login User 2

### 2. Group Management ✅
- [x] Create Group (User 1 as admin)
- [ ] Add Member to Group (User 2)
- [ ] Start Group (generates cycles)

### 3. Cycle Management
- [ ] View all cycles for group
- [ ] Verify cycle dates and recipients
- [ ] Check current cycle status

### 4. Payment Management
- [ ] Record payment for User 1
- [ ] Record payment for User 2
- [ ] Verify payment (admin action)
- [ ] Check pot readiness

### 5. Dashboard & Ledger
- [ ] View group dashboard
- [ ] View payment ledger
- [ ] Verify cycle progress

### 6. Payout (if pot ready)
- [ ] Execute payout
- [ ] Verify payout status
- [ ] Check next cycle activation
