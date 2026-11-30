.PHONY: install lint format-check typecheck test build verify start docker-build docker-up clean

install:
	npm ci

lint:
	npm run lint

format-check:
	npm run format:check

typecheck:
	npm run typecheck

test:
	npm test

build:
	npm run build

verify: lint format-check typecheck test build

start: build
	npm start

docker-build:
	docker build -t cyberai-secure-profile:local .

docker-up:
	docker compose up --build

clean:
	rm -rf dist coverage .vitest
