#!/bin/bash
# scripts/test-api.sh
# Integration tests for the LoginUser REST API using curl.
# Usage:  bash scripts/test-api.sh [BASE_URL]
# Default BASE_URL: http://localhost:3000

set -euo pipefail

BASE="${1:-http://localhost:3000}"
PASS=0; FAIL=0

GREEN='\033[0;32m'; RED='\033[0;31m'; CYAN='\033[0;36m'; NC='\033[0m'; BOLD='\033[1m'

pass() { echo -e "  ${GREEN}✓${NC} $1"; PASS=$((PASS+1)); }
fail() { echo -e "  ${RED}✗${NC} $1"; FAIL=$((FAIL+1)); }

assert_status() {
  local label="$1" expected="$2" actual="$3"
  [[ "$actual" == "$expected" ]] && pass "$label (HTTP $actual)" || fail "$label — expected $expected, got $actual"
}

echo -e "\n${BOLD}${CYAN}LoginUser API Tests${NC}"
echo -e "Base URL: ${CYAN}$BASE${NC}\n"

# ── Health ─────────────────────────────────────────────────────────────────────
echo -e "${BOLD}Health${NC}"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/health")
assert_status "GET /health" "200" "$STATUS"

# ── Auth ───────────────────────────────────────────────────────────────────────
echo -e "\n${BOLD}Auth${NC}"

# Valid login
RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@loginuser.dev","password":"admin123"}')
STATUS=$(echo "$RESP" | tail -1)
BODY=$(echo "$RESP" | head -1)
assert_status "POST /auth/login (valid)" "200" "$STATUS"

TOKEN=$(echo "$BODY" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
if [[ -z "$TOKEN" ]]; then fail "Token returned from login"; else pass "Token returned from login"; fi

# Invalid login
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@loginuser.dev","password":"wrongpass"}')
assert_status "POST /auth/login (invalid)" "401" "$STATUS"

# Missing fields
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" -d '{}')
assert_status "POST /auth/login (missing body)" "400" "$STATUS"

# ── Users (auth required) ─────────────────────────────────────────────────────
echo -e "\n${BOLD}Users${NC}"
AUTH_HEADER="Authorization: Bearer $TOKEN"

# GET without auth → 401
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/user")
assert_status "GET /user (no auth)" "401" "$STATUS"

# GET with auth
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH_HEADER" "$BASE/user")
assert_status "GET /user (authenticated)" "200" "$STATUS"

# CREATE user
TIMESTAMP=$(date +%s)
TEST_EMAIL="test_${TIMESTAMP}@example.com"
RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE/user" \
  -H "Content-Type: application/json" -H "$AUTH_HEADER" \
  -d "{\"name\":\"Test User\",\"email\":\"$TEST_EMAIL\",\"role\":\"user\",\"password\":\"test1234\"}")
STATUS=$(echo "$RESP" | tail -1)
BODY=$(echo "$RESP" | head -1)
assert_status "POST /user (create)" "201" "$STATUS"

USER_ID=$(echo "$BODY" | grep -o '"id":[0-9]*' | cut -d: -f2)
if [[ -n "$USER_ID" ]]; then pass "New user ID: $USER_ID"; else fail "User ID not returned"; fi

# Duplicate email
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/user" \
  -H "Content-Type: application/json" -H "$AUTH_HEADER" \
  -d "{\"name\":\"Dupe\",\"email\":\"$TEST_EMAIL\",\"role\":\"user\",\"password\":\"test1234\"}")
assert_status "POST /user (duplicate email)" "409" "$STATUS"

# GET single user
if [[ -n "$USER_ID" ]]; then
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH_HEADER" "$BASE/user/$USER_ID")
  assert_status "GET /user/:id" "200" "$STATUS"
fi

# UPDATE user
if [[ -n "$USER_ID" ]]; then
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X PUT "$BASE/user/$USER_ID" \
    -H "Content-Type: application/json" -H "$AUTH_HEADER" \
    -d '{"name":"Updated Name"}')
  assert_status "PUT /user/:id" "200" "$STATUS"
fi

# DELETE user
if [[ -n "$USER_ID" ]]; then
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$BASE/user/$USER_ID" \
    -H "$AUTH_HEADER")
  assert_status "DELETE /user/:id" "200" "$STATUS"

  # Verify deleted
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH_HEADER" "$BASE/user/$USER_ID")
  assert_status "GET /user/:id (after delete)" "404" "$STATUS"
fi

# ── Stats & Activity Log ──────────────────────────────────────────────────────
echo -e "\n${BOLD}Stats & Activity${NC}"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH_HEADER" "$BASE/stats")
assert_status "GET /stats" "200" "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "$AUTH_HEADER" "$BASE/activity")
assert_status "GET /activity" "200" "$STATUS"

# ── 404 Route ─────────────────────────────────────────────────────────────────
echo -e "\n${BOLD}Edge Cases${NC}"
STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/nonexistent-route")
assert_status "GET /nonexistent → 404" "404" "$STATUS"

# ── Summary ───────────────────────────────────────────────────────────────────
TOTAL=$((PASS + FAIL))
echo -e "\n${BOLD}Results: ${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC} (${TOTAL} total)\n"
[[ $FAIL -eq 0 ]] && echo -e "${GREEN}${BOLD}All tests passed! ✓${NC}\n" && exit 0 || exit 1
