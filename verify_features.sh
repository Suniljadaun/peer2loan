#!/bin/bash

BASE_URL="http://localhost:5000/api"
TIMESTAMP=$(date +%s)
ADMIN_EMAIL="admin_${TIMESTAMP}@test.com"
MEMBER_EMAIL="member_${TIMESTAMP}@test.com"

echo "Starting Feature Verification..."

# 1. Register Admin
echo "1. Registering Admin..."
ADMIN_RES=$(curl -s -X POST "$BASE_URL/register" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Admin User\",\"email\":\"$ADMIN_EMAIL\",\"password\":\"pass123\"}")
ADMIN_ID=$(echo $ADMIN_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Admin ID: $ADMIN_ID"

if [ -z "$ADMIN_ID" ]; then
  echo "Failed to register admin"
  exit 1
fi

# 2. Register Member
echo "2. Registering Member..."
MEMBER_RES=$(curl -s -X POST "$BASE_URL/register" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Member User\",\"email\":\"$MEMBER_EMAIL\",\"password\":\"pass123\"}")
MEMBER_ID=$(echo $MEMBER_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Member ID: $MEMBER_ID"

# 3. Create Group (Admin)
echo "3. Creating Group..."
GROUP_RES=$(curl -s -X POST "$BASE_URL/groups" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID" \
  -d '{"name":"Test Group","contributionAmount":1000,"totalCycles":3}')
GROUP_ID=$(echo $GROUP_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Group ID: $GROUP_ID"

# 4. Add Member to Group (Admin)
echo "4. Adding Member to Group..."
curl -s -X POST "$BASE_URL/groups/$GROUP_ID/members" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID" \
  -d "{\"email\":\"$MEMBER_EMAIL\"}"
echo ""

# 5. Start Group (Admin)
echo "5. Starting Group..."
START_RES=$(curl -s -X POST "$BASE_URL/groups/$GROUP_ID/start" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID")
echo "$START_RES"

# Fetch Active Cycle ID
echo "Fetching Active Cycle ID..."
CYCLES_RES=$(curl -s -X GET "$BASE_URL/groups/$GROUP_ID/cycles" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $MEMBER_ID")
CYCLE_ID=$(echo $CYCLES_RES | grep -o '"_id":"[^"]*' | head -1 | cut -d'"' -f4)
echo "Cycle ID: $CYCLE_ID"

# 6. Make Payment (Member)
echo "6. Making Payment..."
TX_REF="TX_${TIMESTAMP}"
PAYMENT_RES=$(curl -s -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $MEMBER_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":1000,\"transactionReference\":\"$TX_REF\"}")
echo "$PAYMENT_RES"

# 7. Verify Duplicate Payment Prevention
echo "7. Testing Duplicate Payment Prevention..."
DUP_RES=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $MEMBER_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":1000,\"transactionReference\":\"$TX_REF\"}")

if [ "$DUP_RES" == "409" ]; then
  echo "SUCCESS: Duplicate payment rejected (409)"
else
  echo "FAILURE: Duplicate payment not rejected (Status: $DUP_RES)"
fi

# 8. Verify Negative Amount Validation
echo "8. Testing Negative Amount Validation..."
NEG_RES=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $MEMBER_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":-100,\"transactionReference\":\"TX_NEG_${TIMESTAMP}\"}")

if [ "$NEG_RES" == "400" ]; then
  echo "SUCCESS: Negative amount rejected (400)"
else
  echo "FAILURE: Negative amount not rejected (Status: $NEG_RES)"
fi

echo "Verification Complete!"
