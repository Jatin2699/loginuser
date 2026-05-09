# LoginUser — Full-Stack Demo App

A production-grade demo app for practicing **networking, containerization, and cloud deployment** on AWS EC2.

```
Angular 17 → Nginx Reverse Proxy → Node.js/Express → SQLite
     ↑               (EC2)               ↑
  Docker           Port 80           Docker
 Container                          Container
```

---

## 🗂️ Project Structure

```
loginuser/
├── frontend/                   # Angular 17 app
│   ├── src/app/
│   │   ├── components/
│   │   │   ├── login/          # Login page
│   │   │   ├── dashboard/      # User dashboard + table
│   │   │   └── user-form/      # Add / Edit user modal
│   │   ├── services/           # ApiService, AuthService
│   │   ├── guards/             # AuthGuard (route protection)
│   │   ├── models/             # User, AuthResponse interfaces
│   │   └── pipes/              # RoleCountPipe
│   ├── Dockerfile              # Multi-stage build → Nginx
│   └── nginx-frontend.conf     # SPA routing config (inside container)
│
├── backend/                    # Node.js + Express
│   ├── src/
│   │   ├── server.js           # REST API routes
│   │   └── database.js         # SQLite init + seed
│   └── Dockerfile
│
├── nginx/
│   └── loginuser.conf          # EC2 reverse proxy: /api → backend, / → frontend
│
├── .github/workflows/
│   └── docker.yaml             # CI/CD: build → push → deploy
│
├── scripts/
│   ├── deploy.sh               # Re-deploy script (run on EC2)
│   └── bootstrap-ec2.sh        # One-time EC2 setup
│
├── docker-compose.yml          # Multi-container orchestration
├── .env.example
└── README.md
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 20+, npm 9+
- Docker + Docker Compose
- Angular CLI: `npm install -g @angular/cli`

### 1. Clone & install

```bash
git clone https://github.com/YOUR_USER/loginuser.git
cd loginuser
cp .env.example .env
# Edit .env: set DOCKER_USERNAME=your_dockerhub_username
```

### 2. Run with Docker Compose

```bash
docker compose up --build -d
```

| Service  | URL                        |
|----------|----------------------------|
| Frontend | http://localhost:4200      |
| Backend  | http://localhost:3000      |
| Health   | http://localhost:3000/health |

**Default credentials:** `admin@loginuser.dev` / `admin123`

### 3. Local development (without Docker)

**Backend:**
```bash
cd backend
npm install
npm run dev        # nodemon hot-reload on port 3000
```

**Frontend:**
```bash
cd frontend
npm install
ng serve           # Angular dev server on port 4200
```

---

## 🔌 REST API Reference

Base URL (local): `http://localhost:3000`  
Base URL (EC2 via Nginx): `http://<EC2_DNS>/api`

| Method | Endpoint         | Description         |
|--------|------------------|---------------------|
| POST   | /auth/login      | Login, returns token |
| GET    | /user            | List all users       |
| GET    | /user/:id        | Get single user      |
| POST   | /user            | Create user          |
| PUT    | /user/:id        | Update user          |
| DELETE | /user/:id        | Delete user          |
| GET    | /health          | Health check         |

**Login example:**
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@loginuser.dev","password":"admin123"}'
```

**Create user example:**
```bash
curl -X POST http://localhost:3000/user \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice","email":"alice@example.com","role":"user","password":"pass1234"}'
```

---

## ☁️ AWS EC2 Deployment

### Step 1 — Launch EC2 Instance

1. Go to **EC2 → Launch Instance**
2. Choose **Ubuntu Server 24.04 LTS** (t2.micro is free tier)
3. Security Group inbound rules:

   | Port | Source    | Purpose           |
   |------|-----------|-------------------|
   | 22   | Your IP   | SSH               |
   | 80   | 0.0.0.0/0 | HTTP (Nginx)      |
   | 443  | 0.0.0.0/0 | HTTPS (optional)  |

4. Create/select a key pair, download `.pem` file
5. Note the **Public DNS** (e.g. `ec2-54-x-x-x.compute-1.amazonaws.com`)

### Step 2 — Bootstrap the EC2

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@<EC2_PUBLIC_DNS>

# Upload and run bootstrap script
scp -i your-key.pem scripts/bootstrap-ec2.sh ubuntu@<EC2_DNS>:~
ssh -i your-key.pem ubuntu@<EC2_DNS> "bash bootstrap-ec2.sh"

# Log out and back in (docker group)
exit
ssh -i your-key.pem ubuntu@<EC2_DNS>
```

### Step 3 — Clone and deploy

```bash
# On EC2
git clone https://github.com/YOUR_USER/loginuser /home/ubuntu/loginuser
cd /home/ubuntu/loginuser

cp .env.example .env
nano .env   # Set DOCKER_USERNAME=your_dockerhub_username

bash scripts/deploy.sh
```

### Step 4 — Access your app

```
http://<EC2_PUBLIC_DNS>/          → Angular frontend
http://<EC2_PUBLIC_DNS>/api/      → Node.js backend
http://<EC2_PUBLIC_DNS>/health    → Health check
```

---

## 🔄 CI/CD with GitHub Actions

### Required GitHub Secrets

Go to **Settings → Secrets → Actions** and add:

| Secret         | Value                                    |
|----------------|------------------------------------------|
| DOCKER_USERNAME | Your Docker Hub username               |
| DOCKER_PASSWORD | Your Docker Hub password/access token  |
| EC2_HOST       | EC2 public DNS or IP                    |
| EC2_USER       | `ubuntu`                                |
| EC2_SSH_KEY    | Contents of your `.pem` key file        |

### Workflow Triggers

```yaml
on:
  push:
    branches: [main]   # triggers build + deploy
```

**Pipeline stages:**
1. **Build** — Builds frontend & backend Docker images
2. **Push** — Pushes tagged images to Docker Hub (`:latest` + `:sha`)
3. **Deploy** — SSHs into EC2, pulls images, restarts containers, reloads Nginx

---

## 🐳 Docker Details

### Images built

| Image                          | Base           | Description          |
|-------------------------------|----------------|----------------------|
| `yourdockerhub/loginuser-frontend` | nginx:alpine | Angular build served by Nginx |
| `yourdockerhub/loginuser-backend`  | node:20-alpine | Express API + SQLite |

### Container Network

```
loginuser-network (bridge)
├── loginuser-frontend  (port 80)
└── loginuser-backend   (port 3000)
```

Containers communicate internally by service name:
- Frontend container: `http://backend:3000`
- SQLite data persisted in named volume `sqlite-data`

### Useful Docker commands

```bash
# View running containers
docker compose ps

# View logs
docker compose logs -f backend
docker compose logs -f frontend

# Restart single service
docker compose restart backend

# Stop everything
docker compose down

# Rebuild from scratch
docker compose down -v && docker compose up --build -d
```

---

## 🌐 Nginx Routing

EC2 Nginx (`/etc/nginx/sites-available/loginuser`) acts as a reverse proxy:

```
Request → EC2:80 → Nginx
                    ├── /api/*  → backend container (port 3000)
                    └── /*      → frontend container (port 4200)
```

Auto-reload Nginx after config changes:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 🔐 Environment Variables

**Backend:**

| Variable  | Default              | Description          |
|-----------|----------------------|----------------------|
| `PORT`    | `3000`               | Server port          |
| `NODE_ENV`| `development`        | Environment          |
| `DB_PATH` | `/app/data/loginuser.db` | SQLite file path |

**Frontend (build-time):**

| Variable   | Env file               | Value                |
|------------|------------------------|----------------------|
| `apiUrl`   | `environment.ts`       | `http://localhost:3000` |
| `apiUrl`   | `environment.prod.ts`  | `/api` (Nginx proxy) |

---

## 🛠️ Troubleshooting

**Containers not starting:**
```bash
docker compose logs backend
docker compose logs frontend
```

**Nginx 502 Bad Gateway:**
```bash
docker compose ps          # Check containers are Up
curl http://localhost:3000/health  # Test backend directly
```

**Permission denied on EC2:**
```bash
sudo chown -R ubuntu:ubuntu /home/ubuntu/loginuser
```

**Port 80 already in use:**
```bash
sudo lsof -i :80
sudo systemctl stop apache2   # if Apache is running
```

---

## 📋 GitHub Secrets Quick Reference

```bash
# Generate SSH key for GitHub Actions (on your local machine)
ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/github-actions

# Add public key to EC2
cat ~/.ssh/github-actions.pub >> ~/.ssh/authorized_keys  # on EC2

# Add private key content to GitHub secret EC2_SSH_KEY
cat ~/.ssh/github-actions
```
