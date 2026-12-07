# LeadPilot AI

LeadPilot AI is a full-stack CRM and AI-assisted lead-management platform built with a React (Vite) frontend, a Django REST Framework backend, PostgreSQL, and a LangGraph/OpenRouter multi-agent assistant.

## Project Structure

- `backend/` — Django & Django REST Framework API, Clerk authentication, PostgreSQL models, and AI assistant (`chatbot/`)
- `frontend/` — React + Vite single-page application deployed on Cloudflare Workers
- `docker-compose.yml` — Local PostgreSQL 16 + Django Gunicorn stack

## Run with Docker

You can run the Django backend and a local PostgreSQL 16 database together using Docker Compose:

1. **Create your local backend environment file** (if you haven't already):
   ```bash
   cp backend/.env.example backend/.env
