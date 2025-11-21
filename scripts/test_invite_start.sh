#!/usr/bin/env bash
set -euo pipefail

# Simple end-to-end test script for invite -> accept -> start
# Requires: curl, jq

API_BASE="http://localhost:5000/api"

echo "1) Login as admin"
ADMIN_TOKEN=$(curl -s -X POST "$API_BASE/auth/login" -H "Content-Type: application/json" -d '{"email":"admin@example.com","password":"password123"}' | jq -r .token)
if [ -z "$ADMIN_TOKEN" ] || [ "$ADMIN_TOKEN" = "null" ]; then
  echo "Failed to get admin token" >&2; exit 1
fi

echo "2) Create a new test group"
GROUP_NAME="E2E_TestGroup_$(date +%s)"
CREATE_RESP=$(curl -s -X POST "$API_BASE/groups" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d "{\"name\":\"$GROUP_NAME\",\"currency\":\"INR\",\"monthly_contribution\":1000,\"num_members\":4,\"duration_months\":4,\"start_month\":\"2025-12\",\"turn_order_policy\":\"randomized\"}")
echo "$CREATE_RESP" | jq -C '.'
GROUP_ID=$(echo "$CREATE_RESP" | jq -r '._id')
if [ -z "$GROUP_ID" ] || [ "$GROUP_ID" = "null" ]; then
  echo "Failed to create group" >&2; exit 1
fi

echo "3) Invite Asha (seeded member)"
INV_RESP=$(curl -s -X POST "$API_BASE/groups/$GROUP_ID/invite" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"email":"asha@example.com","expiresInDays":7}')
echo "$INV_RESP" | jq -C '.'
INV_TOKEN=$(echo "$INV_RESP" | jq -r .token)

echo "4) Login as Asha (seeded member)"
ASHA_TOKEN=$(curl -s -X POST "$API_BASE/auth/login" -H "Content-Type: application/json" -d '{"email":"asha@example.com","password":"member123"}' | jq -r .token)
echo "asha token len: ${#ASHA_TOKEN}"

echo "5) Asha accepts invite"
ASHA_ID=$(curl -s -H "Authorization: Bearer $ASHA_TOKEN" "$API_BASE/auth/me" | jq -r '._id')
ACCEPT_RESP=$(curl -s -X POST "$API_BASE/members/accept" -H "Authorization: Bearer $ASHA_TOKEN" -H "Content-Type: application/json" -d "{\"token\":\"$INV_TOKEN\",\"user_id\":\"$ASHA_ID\"}")
echo "$ACCEPT_RESP" | jq -C '.'

echo "6) Add remaining seeded members to reach num_members"
# Fetch desired num_members
NUM_MEMBERS=$(echo "$CREATE_RESP" | jq -r '.num_members // 0')
MAX_ITER=40
iter=0
while true; do
  # fetch current group to see who is already in turn_order
  CURRENT_GROUP=$(curl -s -H "Authorization: Bearer $ADMIN_TOKEN" "$API_BASE/groups/$GROUP_ID")
  CURRENT_COUNT=$(echo "$CURRENT_GROUP" | jq -r '.turn_order | length')
  echo "current members in turn_order: $CURRENT_COUNT / $NUM_MEMBERS"
  if [ "$CURRENT_COUNT" -ge "$NUM_MEMBERS" ]; then
    echo "Reached required member count"
    break
  fi

  # iterate over available seeded users and add one that is not already in turn_order
  USER_IDS=$(curl -s -H "Authorization: Bearer $ADMIN_TOKEN" "$API_BASE/users" | jq -r '.[] | select(.email!="admin@example.com") | ._id')
  ADDED=false
  # extract existing turn_order ids robustly (handles populated objects or raw ids)
  TURN_IDS=$(echo "$CURRENT_GROUP" | jq -r '[.turn_order[]?._id // .turn_order[]?] | join("\n")')
  for uid in $USER_IDS; do
    if echo "$TURN_IDS" | tr ' ' '\n' | grep -xq "$uid"; then
      continue
    fi
    echo "adding user $uid to group"
    curl -s -X POST "$API_BASE/groups/$GROUP_ID/members" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d "{\"user_id\":\"$uid\"}" | jq -C '.' || true
    ADDED=true
    break
  done

  if [ "$ADDED" = false ]; then
    echo "No available users to add; aborting" >&2
    break
  fi

  iter=$((iter+1))
  if [ $iter -ge $MAX_ITER ]; then
    echo "Reached max iterations ($MAX_ITER); aborting" >&2
    break
  fi
  sleep 0.2
done

echo "7) Start the group"
START_RESP=$(curl -s -X POST "$API_BASE/groups/$GROUP_ID/start" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{}')
echo "$START_RESP" | jq -C '.'

echo "8) Fetch final group and its cycles"
FINAL_GROUP=$(curl -s -H "Authorization: Bearer $ADMIN_TOKEN" "$API_BASE/groups/$GROUP_ID")
echo "$FINAL_GROUP" | jq -C '.'

# fetch cycles; if empty, print a message instead of piping to jq which may error
CYCLES_RAW=$(curl -s -H "Authorization: Bearer $ADMIN_TOKEN" "$API_BASE/cycles/group/$GROUP_ID" || true)
if [ -z "$CYCLES_RAW" ] || [ "$CYCLES_RAW" = "null" ]; then
  echo "No cycles returned"
else
  echo "$CYCLES_RAW" | jq -C '.' || echo "$CYCLES_RAW"
fi

echo "E2E script finished"