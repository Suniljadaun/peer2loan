#!/bin/bash

BASE_URL="http://localhost:5000/api"
TIMESTAMP=$(date +%s)
ADMIN_EMAIL="admin_invite_${TIMESTAMP}@test.com"
NEW_USER_EMAIL="newuser_invite_${TIMESTAMP}@test.com"

echo "Starting Invite Flow Verification..."

# 1. Register Admin
echo "1. Registering Admin..."
ADMIN_RES=$(curl -s -X POST "$BASE_URL/register" -H "Content-Type: application/json" -d "{\"name\":\"Admin User\",\"email\":\"$ADMIN_EMAIL\",\"password\":\"pass123\"}")
ADMIN_ID=$(echo $ADMIN_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Admin ID: $ADMIN_ID"

# 2. Admin Creates Group
echo "2. Admin Creating Group..."
GROUP_RES=$(curl -s -X POST "$BASE_URL/groups" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID" \
  -d '{"name":"Invite Test Group","contributionAmount":500,"totalCycles":3}')
GROUP_ID=$(echo $GROUP_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "Group ID: $GROUP_ID"

# 3. Admin Generates Invite Link
echo "3. Admin Generating Invite Link..."
INVITE_RES=$(curl -s -X POST "$BASE_URL/groups/$GROUP_ID/invite" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID")
INVITE_TOKEN=$(echo $INVITE_RES | grep -o '"inviteToken":"[^"]*' | cut -d'"' -f4)
echo "Invite Token: $INVITE_TOKEN"

if [ -z "$INVITE_TOKEN" ]; then
  echo "FAILURE: Could not generate invite token"
  exit 1
fi

# 4. New User Registers (Simulating "Signup" after clicking link)
echo "4. New User Registering..."
USER_RES=$(curl -s -X POST "$BASE_URL/register" -H "Content-Type: application/json" -d "{\"name\":\"New User\",\"email\":\"$NEW_USER_EMAIL\",\"password\":\"pass123\"}")
USER_ID=$(echo $USER_RES | grep -o '"_id":"[^"]*' | cut -d'"' -f4)
echo "New User ID: $USER_ID"

# 5. New User Joins via Invite Token
echo "5. New User Joining via Token..."
JOIN_RES=$(curl -s -X POST "$BASE_URL/groups/join/$INVITE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $USER_ID")

# Check if join was successful
if echo "$JOIN_RES" | grep -q "Successfully joined group"; then
  echo "SUCCESS: User successfully joined via invite link!"
else
  echo "FAILURE: User could not join. Response: $JOIN_RES"
  exit 1
fi

# 6. Verify Membership
echo "6. Verifying Group Membership..."
GROUP_DETAILS=$(curl -s -X GET "$BASE_URL/groups/$GROUP_ID" \
  -H "Content-Type: application/json" \
  -H "x-user-id: $ADMIN_ID")

if echo "$GROUP_DETAILS" | grep -q "$NEW_USER_EMAIL"; then
  echo "SUCCESS: New user found in group member list."
else
  echo "FAILURE: New user NOT found in group member list."
fi
