#!/bin/bash

# Peer2Loan API Test Script

API_URL="http://localhost:5000/api"

echo "=== Peer2Loan API Tests ==="
echo ""

# 1. Register User 1
echo "1. Registering User 1..."
USER1=$(curl -s -X POST $API_URL/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User One","email":"testuser1@example.com","password":"pass123"}')
echo "Response: $USER1"
echo ""

# 2. Login User 1
echo "2. Logging in User 1..."
LOGIN1=$(curl -s -X POST $API_URL/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser1@example.com","password":"pass123"}')
USER1_ID=$(echo $LOGIN1 | jq -r '.user._id')
echo "User1 ID: $USER1_ID"
echo ""

# 3. Create Group
echo "3. Creating Group..."
GROUP=$(curl -s -X POST $API_URL/groups \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER1_ID" \
  -d '{"name":"Test ChitFund","contributionAmount":5000,"totalCycles":3}')
GROUP_ID=$(echo $GROUP | jq -r '._id')
echo "Group ID: $GROUP_ID"
echo ""

# 4. Register User 2
echo "4. Registering User 2..."
USER2=$(curl -s -X POST $API_URL/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User Two","email":"testuser2@example.com","password":"pass123"}')
echo ""

# 5. Register User 3
echo "5. Registering User 3..."
USER3=$(curl -s -X POST $API_URL/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User Three","email":"testuser3@example.com","password":"pass123"}')
echo ""

# 6. Add User 2 to Group
echo "6. Adding User 2 to Group..."
ADD2=$(curl -s -X POST $API_URL/groups/$GROUP_ID/members \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER1_ID" \
  -d '{"email":"testuser2@example.com"}')
echo "Response: $ADD2"
echo ""

# 7. Add User 3 to Group
echo "7. Adding User 3 to Group..."
ADD3=$(curl -s -X POST $API_URL/groups/$GROUP_ID/members \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER1_ID" \
  -d '{"email":"testuser3@example.com"}')
echo ""

# 8. Get Group Details
echo "8. Getting Group Details..."
GROUP_DETAILS=$(curl -s $API_URL/groups/$GROUP_ID \
  -H "x-user-id: $USER1_ID")
echo $GROUP_DETAILS | jq .
echo ""

# 9. Start Group (Generate Cycles)
echo "9. Starting Group (Generating Cycles)..."
START=$(curl -s -X POST $API_URL/groups/$GROUP_ID/start \
  -H "x-user-id: $USER1_ID")
echo "Response: $START"
echo ""

# 10. Get Cycles
echo "10. Getting Cycles..."
CYCLES=$(curl -s $API_URL/groups/$GROUP_ID/cycles \
  -H "x-user-id: $USER1_ID")
echo $CYCLES | jq .
CYCLE1_ID=$(echo $CYCLES | jq -r '.[0]._id')
echo "First Cycle ID: $CYCLE1_ID"
echo ""

# 11. Login User 2
echo "11. Logging in User 2..."
LOGIN2=$(curl -s -X POST $API_URL/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser2@example.com","password":"pass123"}')
USER2_ID=$(echo $LOGIN2 | jq -r '.user._id')
echo "User2 ID: $USER2_ID"
echo ""

# 12. Record Payment from User 1
echo "12. Recording Payment from User 1..."
PAY1=$(curl -s -X POST $API_URL/payments \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER1_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE1_ID\",\"amount\":5000,\"transactionReference\":\"UPI123456\"}")
PAYMENT1_ID=$(echo $PAY1 | jq -r '._id')
echo "Payment 1 ID: $PAYMENT1_ID"
echo ""

# 13. Record Payment from User 2
echo "13. Recording Payment from User 2..."
PAY2=$(curl -s -X POST $API_URL/payments \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER2_ID" \
  -d "{\"groupId\":\"$GROUP_ID\",\"cycleId\":\"$CYCLE1_ID\",\"amount\":5000,\"transactionReference\":\"UPI789012\"}")
echo ""

# 14. Get Cycle Payments
echo "14. Getting Cycle Payments..."
PAYMENTS=$(curl -s $API_URL/cycles/$CYCLE1_ID/payments \
  -H "x-user-id: $USER1_ID")
echo $PAYMENTS | jq .
echo ""

# 15. Verify Payment 1
echo "15. Verifying Payment 1..."
VERIFY=$(curl -s -X POST $API_URL/payments/$PAYMENT1_ID/verify \
  -H "x-user-id: $USER1_ID")
echo "Response: $VERIFY"
echo ""

echo "=== Tests Complete ==="
