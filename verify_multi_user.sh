#!/bin/bash

BASE_URL="http://localhost:5000/api"
TIMESTAMP=$(date +%s)
ADMIN_EMAIL="admin_multi_${TIMESTAMP}@test.com"
MEMBER1_EMAIL="member1_multi_${TIMESTAMP}@test.com"
MEMBER2_EMAIL="member2_multi_${TIMESTAMP}@test.com"

echo "Starting Multi-User Verification (3 Users)..."

# 1. Register 3 Users
echo "1. Registering Users..."
ADMIN_RES=$(curl -s -X POST "$BASE_URL/register" -H "Content-Type: application/json" -d "{\"name\":\"Admin User\",\"email\":\"$ADMIN_EMAIL\",\"password\":\"pass123\"}")
ADMIN_ID=$(echo $ADMIN_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

M1_RES=$(curl -s -X POST "$BASE_URL/register" -H "Content-Type: application/json" -d "{\"name\":\"Member One\",\"email\":\"$MEMBER1_EMAIL\",\"password\":\"pass123\"}")
M1_ID=$(echo $M1_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

M2_RES=$(curl -s -X POST "$BASE_URL/register" -H "Content-Type: application/json" -d "{\"name\":\"Member Two\",\"email\":\"$MEMBER2_EMAIL\",\"password\":\"pass123\"}")
M2_ID=$(echo $M2_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

echo "Admin ID: $ADMIN_ID"
echo "Member 1 ID: $M1_ID"
echo "Member 2 ID: $M2_ID"

# 2. Admin Creates Group
echo "2. Admin Creating Group..."
GROUP_RES=$(curl -s -X POST "$BASE_URL/groups" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID" \
  -d '{"name":"Multi-User ChitFund","contributionAmount":500,"totalCycles":3}')
GROUP_ID=$(echo $GROUP_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Group ID: $GROUP_ID"

# 3. Admin Adds Members
echo "3. Admin Adding Members..."
curl -s -X POST "$BASE_URL/groups/$GROUP_ID/members" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID" -d "{\"email\":\"$MEMBER1_EMAIL\"}" > /dev/null
curl -s -X POST "$BASE_URL/groups/$GROUP_ID/members" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID" -d "{\"email\":\"$MEMBER2_EMAIL\"}" > /dev/null
echo "Members added."

# 4. Admin Starts Group
echo "4. Admin Starting Group..."
curl -s -X POST "$BASE_URL/groups/$GROUP_ID/start" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID" > /dev/null
echo "Group started."

# Fetch Active Cycle ID
CYCLES_RES=$(curl -s -X GET "$BASE_URL/groups/$GROUP_ID/cycles" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID")
CYCLE_ID=$(echo $CYCLES_RES | grep -o '"_id":"[^"]*' | head -1 | cut -d'"' -f4)
echo "Active Cycle ID: $CYCLE_ID"

# 5. Member 1 Makes Payment (Simulating Tab 1)
echo "5. Member 1 Making Payment..."
TX_REF_1="TX_M1_${TIMESTAMP}"
curl -s -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $M1_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":500,\"transactionReference\":\"$TX_REF_1\"}" > /dev/null
echo "Member 1 paid."

# 6. Member 2 Makes Payment (Simulating Tab 2)
echo "6. Member 2 Making Payment..."
TX_REF_2="TX_M2_${TIMESTAMP}"
curl -s -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $M2_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":500,\"transactionReference\":\"$TX_REF_2\"}" > /dev/null
echo "Member 2 paid."

# 7. Admin Makes Payment (Simulating Tab 3)
echo "7. Admin Making Payment..."
TX_REF_A="TX_ADMIN_${TIMESTAMP}"
curl -s -X POST "$BASE_URL/payments" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE_ID\",\"amount\":500,\"transactionReference\":\"$TX_REF_A\"}" > /dev/null
echo "Admin paid."

# 8. Admin Verifies All Payments
echo "8. Admin Verifying Payments..."
# Fetch payments for the cycle
PAYMENTS_RES=$(curl -s -X GET "$BASE_URL/cycles/$CYCLE_ID/payments" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID")
# Extract payment IDs (simple grep approach)
PAYMENT_IDS=$(echo $PAYMENTS_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

for PID in $PAYMENT_IDS; do
  echo "Verifying Payment: $PID"
  curl -s -X POST "$BASE_URL/payments/$PID/verify" -H "Content-Type: application/json" -H "x-user-id: $ADMIN_ID" > /dev/null
done

# 9. Check Cycle Status
echo "9. Checking Cycle Status..."
FINAL_CYCLE_RES=$(curl -s -X GET "$BASE_URL/groups/$GROUP_ID/cycles" -H "Content-Type: application/json" -H "x-user-id: $M1_ID")
COLLECTED=$(echo $FINAL_CYCLE_RES | grep -o '"collectedAmount":[0-9]*' | head -1 | cut -d':' -f2)

echo "Total Collected Amount: $COLLECTED (Expected: 1500)"

if [ "$COLLECTED" == "1500" ]; then
  echo "SUCCESS: All 3 members participated and payments were verified!"
else
  echo "FAILURE: Collected amount mismatch."
fi
