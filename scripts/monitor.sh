#!/bin/bash
# scripts/monitor.sh — Quick health check and status overview on EC2
# Usage: bash scripts/monitor.sh

BASE="${1:-http://localhost}"

GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'
BOLD='\033[1m'; NC='\033[0m'

divider() { echo -e "${CYAN}────────────────────────────────────────${NC}"; }

echo -e "\n${BOLD}${CYAN}LoginUser — System Monitor${NC}"
echo -e "$(date '+%Y-%m-%d %H:%M:%S %Z')"
divider

# Containers
echo -e "\n${BOLD}Docker Containers${NC}"
docker compose -f /home/ubuntu/loginuser/docker-compose.yml ps 2>/dev/null || docker ps --filter "name=loginuser"

divider

# API health
echo -e "\n${BOLD}API Health${NC}"
HEALTH=$(curl -sf "$BASE/api/health" 2>/dev/null || echo "UNREACHABLE")
if echo "$HEALTH" | grep -q '"ok"'; then
  echo -e "  ${GREEN}✓${NC} Backend healthy"
  echo "  $HEALTH" | python3 -m json.tool 2>/dev/null || echo "  $HEALTH"
else
  echo -e "  ${RED}✗${NC} Backend unreachable: $HEALTH"
fi

# Frontend
FE_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/" 2>/dev/null || echo "000")
if [[ "$FE_STATUS" == "200" ]]; then
  echo -e "  ${GREEN}✓${NC} Frontend serving (HTTP $FE_STATUS)"
else
  echo -e "  ${RED}✗${NC} Frontend issue (HTTP $FE_STATUS)"
fi

divider

# Nginx
echo -e "\n${BOLD}Nginx${NC}"
if systemctl is-active --quiet nginx; then
  echo -e "  ${GREEN}✓${NC} Nginx active"
else
  echo -e "  ${RED}✗${NC} Nginx not running"
fi

divider

# Disk & Memory
echo -e "\n${BOLD}Resources${NC}"
echo "  Disk:"
df -h / | awk 'NR==2 {printf "    Used: %s / %s (%s)\n", $3, $2, $5}'
echo "  Memory:"
free -h | awk '/Mem:/ {printf "    Used: %s / %s\n", $3, $2}'
echo "  Load:"
uptime | awk -F'load average:' '{print "    "$2}'

divider

# Container logs (last 5 lines each)
echo -e "\n${BOLD}Recent Container Logs${NC}"
echo -e "\n  ${YELLOW}[backend]${NC}"
docker logs loginuser-backend --tail 5 2>&1 | sed 's/^/  /'
echo -e "\n  ${YELLOW}[frontend]${NC}"
docker logs loginuser-frontend --tail 5 2>&1 | sed 's/^/  /'

echo ""
