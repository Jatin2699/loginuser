#!/bin/bash
# bootstrap-ec2.sh — Run ONCE on a fresh Ubuntu EC2 to install dependencies
set -euo pipefail

echo "🔧 Bootstrapping EC2 for loginuser..."

# Update system
sudo apt-get update -y
sudo apt-get upgrade -y

# Install Docker
echo "🐳 Installing Docker..."
sudo apt-get install -y ca-certificates curl gnupg lsb-release
sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Add ubuntu user to docker group
sudo usermod -aG docker ubuntu

# Install Nginx
echo "🌐 Installing Nginx..."
sudo apt-get install -y nginx
sudo systemctl enable nginx
sudo systemctl start nginx

# Remove default Nginx site
sudo rm -f /etc/nginx/sites-enabled/default

# Create app directory
mkdir -p /home/ubuntu/loginuser

# Set permissions
sudo chown -R ubuntu:ubuntu /home/ubuntu/loginuser

echo ""
echo "✅ Bootstrap complete!"
echo "   Docker version: $(docker --version)"
echo "   Nginx status:   $(systemctl is-active nginx)"
echo ""
echo "📋 Next steps:"
echo "   1. Clone your repo:  git clone https://github.com/YOUR_USER/loginuser /home/ubuntu/loginuser"
echo "   2. Create .env file: cp .env.example .env && nano .env"
echo "   3. Run:              cd /home/ubuntu/loginuser && bash scripts/deploy.sh"
echo ""
echo "⚠️  Log out and back in for docker group to take effect"
