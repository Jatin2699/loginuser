#!/bin/bash
# deploy.sh — Run on EC2 to deploy/update loginuser
set -euo pipefail

APP_DIR="/home/ubuntu/loginuser"
NGINX_CONF="/etc/nginx/sites-available/loginuser"
NGINX_ENABLED="/etc/nginx/sites-enabled/loginuser"

echo "🚀 Starting loginuser deployment..."

# Pull latest code (optional, if using git on EC2)
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git pull origin main
fi

cd "$APP_DIR"

# Pull latest Docker images
echo "📦 Pulling latest Docker images..."
docker compose pull

# Start / restart containers
echo "🔄 Starting containers..."
docker compose up -d --remove-orphans

# Install/reload Nginx config
echo "🌐 Configuring Nginx..."
sudo cp nginx/loginuser.conf "$NGINX_CONF"
sudo ln -sf "$NGINX_CONF" "$NGINX_ENABLED"

# Test Nginx config
if sudo nginx -t; then
  sudo systemctl reload nginx
  echo "✅ Nginx reloaded successfully"
else
  echo "❌ Nginx config test failed — check $NGINX_CONF"
  exit 1
fi

# Clean up dangling images
docker image prune -f

echo ""
echo "✅ Deployment complete!"
echo "   Frontend: http://$(curl -s http://169.254.169.254/latest/meta-data/public-hostname)/"
echo "   Backend:  http://$(curl -s http://169.254.169.254/latest/meta-data/public-hostname)/api/health"
