# Makefile for LoginUser
# Run `make help` to see available commands.

.PHONY: help up down build logs restart test clean install dev-backend dev-frontend

DOCKER_USERNAME ?= yourdockerhub
IMAGE_TAG       ?= latest

##@ Development
help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"} /^[a-zA-Z_-]+:.*##/ { printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

install: ## Install all dependencies (backend + frontend)
	cd backend  && npm install
	cd frontend && npm install

dev-backend: ## Run backend in dev mode (nodemon)
	cd backend && npm run dev

dev-frontend: ## Run Angular dev server
	cd frontend && ng serve --proxy-config proxy.conf.json

##@ Docker
build: ## Build Docker images
	docker compose build

up: ## Start all containers
	docker compose up -d
	@echo "✅ Containers started"
	@echo "   Frontend: http://localhost:4200"
	@echo "   Backend:  http://localhost:3000"

down: ## Stop all containers
	docker compose down

restart: ## Restart all containers
	docker compose restart

logs: ## Follow logs from all containers
	docker compose logs -f

logs-backend: ## Follow backend logs only
	docker compose logs -f backend

logs-frontend: ## Follow frontend logs only
	docker compose logs -f frontend

push: ## Build and push images to Docker Hub
	docker compose build
	docker tag loginuser-backend  $(DOCKER_USERNAME)/loginuser-backend:$(IMAGE_TAG)
	docker tag loginuser-frontend $(DOCKER_USERNAME)/loginuser-frontend:$(IMAGE_TAG)
	docker push $(DOCKER_USERNAME)/loginuser-backend:$(IMAGE_TAG)
	docker push $(DOCKER_USERNAME)/loginuser-frontend:$(IMAGE_TAG)

##@ Testing
test: ## Run API integration tests (requires running backend)
	bash scripts/test-api.sh

test-prod: ## Run API tests against production
	bash scripts/test-api.sh http://$(EC2_HOST)/api

##@ Deployment
deploy: ## Deploy to EC2 (runs deploy.sh on remote)
	ssh -i $(PEM_FILE) ubuntu@$(EC2_HOST) "cd /home/ubuntu/loginuser && bash scripts/deploy.sh"

monitor: ## Check system status on EC2
	ssh -i $(PEM_FILE) ubuntu@$(EC2_HOST) "bash /home/ubuntu/loginuser/scripts/monitor.sh"

##@ Cleanup
clean: ## Remove containers, images, volumes
	docker compose down -v --rmi local
	rm -rf frontend/dist frontend/.angular
	@echo "✅ Cleaned"

prune: ## Docker system prune (removes all unused resources)
	docker system prune -af --volumes
