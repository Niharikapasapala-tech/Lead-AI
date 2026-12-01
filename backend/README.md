# LeadPilot AI — Backend Container Guide

## Prerequisites
- Docker Desktop / Docker Engine installed
- A configured `.env` file in `backend/` (copied from `.env.example` with real values — never commit `.env`)

## 1. Build the Docker Image
From the repository root (`lead_pilot/`):

```bash
docker build -t leadpilot-backend ./backend