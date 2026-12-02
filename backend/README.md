# Lead AI Backend
## Build Docker Image
```bash
docker build -t leadpilot-backend backend
```
## Run Container Locally
```bash
docker run --env-file backend/.env -p 8000:8000 leadpilot-backend
```
