# LeadPilot Backend — Developer Notes & Architecture Guide

## 1. Overview

LeadPilot Backend is a Django REST Framework (DRF) application providing core CRM services, lead prioritization workflows, and an intelligent **AI Sales Assistant** with persistent conversational memory powered by **LangGraph** and **PostgreSQL**.

### Tech Stack
- **Framework:** Django 5.2 + Django REST Framework
- **Database:** PostgreSQL (Hosted on Supabase)
- **Authentication:** Clerk JWT Authentication (`clerk-backend-api`)
- **API Documentation:** OpenAPI 3 / Swagger (`drf-spectacular`)
- **AI Engine:** LangGraph (`langgraph`, `langgraph-checkpoint-postgres`)
- **LLM Provider:** OpenRouter API (OpenAI-compatible `ChatOpenAI`)

---

## 2. Environment Configuration (`.env`)

The backend loads configuration from `backend/.env`. Ensure the following variables are defined:

```ini
# Clerk Authentication
CLERK_SECRET_KEY=sk_test_...
CLERK_JWT_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----"
CLERK_AUTHORIZED_PARTIES=["http://localhost:5173"]

# PostgreSQL Database (Supabase)
DB_NAME=postgres
DB_USER=postgres.<project-ref>
DB_PASSWORD=<database-password>
DB_HOST=aws-0-ap-south-1.pooler.supabase.com
DB_PORT=5432
DB_SSLMODE=require

# OpenRouter AI Chatbot
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
OPENROUTER_API_BASE_URL=https://openrouter.ai/api/v1
```

> **Note on Variable Fallbacks:** `backend/config/settings.py` accepts both `DB_*` and `DATABASE_*` naming conventions (`DB_HOST` or `DATABASE_HOST`).

---

## 3. Local Setup & Quick Start

```powershell
# 1. Navigate to backend directory
cd backend

# 2. Activate virtual environment
.\.venv\Scripts\Activate.ps1

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run database migrations
python manage.py migrate

# 5. Verify system & database configuration
python manage.py check --database default

# 6. Start the development server
python manage.py runserver
```

Backend will be accessible at `http://127.0.0.1:8000/`.

---

## 4. AI Chatbot Architecture (LangGraph + PostgreSQL Memory)

### High-Level Flow
```
User Message
    │
    ▼
ClerkAuthentication (Resolves user_id)
    │
    ▼
ChatAPIView (/api/v1/chatbot/chat/)
    │
    ▼
services.process_chat_message()
    │
    ├── 1. Get or Create Conversation (UUID thread_id)
    ├── 2. Save User Message to chatbot_messages
    │
    ▼
agent.execute_turn(thread_id, message)
    │
    ├── Loads past turns from PostgreSQL checkpointer (by thread_id)
    ├── Prepends Lead Pilot System Prompt & Safety Guardrails
    ├── Calls OpenRouter LLM (ChatOpenAI)
    └── Saves new checkpoint state back into PostgreSQL
    │
    ▼
services.py saves Assistant Message to chatbot_messages
    │
    ▼
Returns JSON response to frontend
```

### Database Persistence Components

1. **Django Models (`backend/chatbot/models.py`)**:
   - `Conversation`:
     - `id`: UUID (serves as the LangGraph `thread_id`).
     - `user_id`: Indexed Clerk user ID (`request.user.id`).
     - `title`: Auto-generated from the first prompt (or user-renamed).
     - `created_at`, `updated_at`: Timestamps.
   - `ChatMessage`:
     - `conversation`: ForeignKey to `Conversation` (cascade delete).
     - `role`: `user`, `assistant`, or `system`.
     - `content`: Message text.
     - `created_at`: Message timestamp.

2. **LangGraph Checkpointer Tables**:
   - Provisioned by `langgraph-checkpoint-postgres` in the PostgreSQL database:
     - `checkpoints`
     - `checkpoint_blobs`
     - `checkpoint_writes`
   - Keeps full LangGraph execution graph checkpoints per `thread_id` with `prepare_threshold=0` for Supabase transaction pooler compatibility.

---

## 5. API Endpoints Reference

All endpoints below require authentication header: `Authorization: Bearer <clerk_session_token>`.

### Chatbot & Conversations (`/api/v1/chatbot/`)

| Method | Endpoint | Description | Sample Request / Response |
|---|---|---|---|
| `GET` | `/health/` | Public health check | `{"status": "healthy"}` |
| `GET` | `/conversations/` | List logged-in user's past conversations | Returns array of conversations ordered by `updated_at` desc |
| `POST` | `/conversations/` | Create a new conversation session | `{ "title": "Lead Review" }` |
| `GET` | `/conversations/<uuid:id>/` | Get conversation details and message history | Returns conversation object with `messages` array |
| `PATCH` | `/conversations/<uuid:id>/` | Rename conversation title | `{ "title": "Updated Title" }` |
| `DELETE` | `/conversations/<uuid:id>/` | Delete conversation (cascades messages) | `{"success": true}` |
| `POST` | `/chat/` | Send message with persistent memory | **Request:** `{"message": "Hello", "conversation_id": "<uuid>"}`<br/>**Response:** `{"data": {"assistant_response": "...", "conversation_id": "..."}}` |

### Swagger / API Documentation
- **Swagger UI:** `http://127.0.0.1:8000/api/docs/`
- **Alternative Swagger:** `http://127.0.0.1:8000/api/swagger/`
- **Redoc:** `http://127.0.0.1:8000/api/redoc/`
- **OpenAPI Schema:** `http://127.0.0.1:8000/api/schema/`

---

## 6. Security & Multi-Tenant User Isolation

- **User Authentication:** DRF views enforce `ClerkAuthentication` and `IsAuthenticated`.
- **Row-Level User Isolation:** Every query on `Conversation` filters strictly on `user_id = str(request.user.id)`.
- Users cannot access, view, or append messages to other users' conversation threads even if they guess another conversation UUID.

---

## 7. Common Maintenance Commands

```powershell
# Create new migrations after model changes
python manage.py makemigrations

# Apply migrations
python manage.py migrate

# Inspect applied migrations
python manage.py showmigrations

# Run system checks
python manage.py check
```
