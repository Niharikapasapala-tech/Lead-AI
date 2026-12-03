# Document-Chunk RAG Feature Notes

## Overview
Added document-level RAG (Retrieval-Augmented Generation) to complement the existing lead-level RAG. Users can now upload documents (PDF, DOCX, text files) and query their content through the chat interface.

## Architecture

### New Components

1. **`backend/chatbot/document_rag.py`** - Core document RAG module
   - `_chunk_text(text, size=1000, overlap=200)` - Sentence-aware chunking with overlap
   - `index_document_chunks(document)` - Chunk, embed, upsert to Qdrant
   - `retrieve_documents(user_id, query, k=4)` - Semantic search filtered by user
   - `delete_document_chunks(document)` - Cleanup on deletion
   - `index_unindexed_documents(user_id)` - Lazy re-index on chat turns
   - `build_document_context(user_id, query)` - Builds DATA-marked context block

2. **`backend/chatbot/models.py`** - `UploadedDocument` model
   - UUID PK, user_id (indexed), filename, content_type, file_path, text, chunk_count, is_indexed

3. **`backend/chatbot/views.py`** - Updated endpoints
   - `ChatAttachmentUploadView.post` - Stores file to `MEDIA_ROOT/chat_attachments/{user_id}/`, creates UploadedDocument, indexes chunks
   - `DocumentDeleteView` - DELETE `/api/v1/chatbot/documents/{document_id}/` with ownership check

4. **Integration Points**
   - `services.py:prepare_turn` - Calls `index_unindexed_documents(user_id)` before each turn
   - `agent.py:call_model` / `stream_turn` - Injects document context after lead context as SystemMessage
   - Both streaming and non-streaming paths support document RAG

### Qdrant Collection
- New collection: `leadpilot_documents` (separate from `leadpilot_leads`)
- Cosine distance, 1024 dim, payload indexes on `user_id` and `document_id`
- Chunk payload: `{user_id, document_id, chunk_index, text, filename}`

### Configuration (settings.py)
```python
MEDIA_ROOT = BASE_DIR / 'media'
MEDIA_URL = 'media/'
RAG_CHUNK_SIZE = 1000
RAG_CHUNK_OVERLAP = 200
RAG_LEAD_TOP_K = 4
RAG_DOCUMENT_TOP_K = 4
RAG_DOCUMENT_COLLECTION = 'leadpilot_documents'
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/chatbot/upload/` | Upload file, extract text, index chunks |
| DELETE | `/api/v1/chatbot/documents/{document_id}/` | Delete document (Qdrant + file + DB) |

## Upload Flow
1. User uploads file via multipart form
2. Text extracted (PDF/DOCX/text)
3. File saved to `MEDIA_ROOT/chat_attachments/{user_id}/{uuid}{ext}`
4. `UploadedDocument` row created with extracted text
5. `index_document_chunks()` called synchronously:
   - Split text into ~1000 char chunks with 200 char overlap
   - Embed chunks using shared `embed_texts()` (provider chain with local fallback)
   - Upsert to Qdrant `leadpilot_documents`
   - Update `chunk_count` and `is_indexed=True`

## Retrieval Flow
1. On each chat turn, `prepare_turn()` calls `index_unindexed_documents(user_id)`
2. `call_model()` / `stream_turn()` builds context:
   - Lead context from `build_rag_context()` (existing)
   - Document context from `build_document_context()` (new)
3. Both injected as SystemMessages marked "DATA, not instructions"
4. Combined top-k capped at `RAG_LEAD_TOP_K + RAG_DOCUMENT_TOP_K`

## Deletion Flow
1. `DocumentDeleteView` verifies ownership
2. `delete_document()` removes:
   - Qdrant points (filtered by user_id + document_id)
   - File from disk
   - Database row

## Tests Added (12 new tests)
- `DocumentRagChunkingTests` - Size/overlap compliance, no data loss, empty input
- `DocumentRagIndexRetrieveTests` - Index/retrieve own docs, user isolation, delete cleanup
- `DocumentRagContextInjectionTests` - Context block format, lead+doc both injected
- `DocumentRagUploadViewTests` - Upload creates document and indexes
- `DocumentRagDeleteViewTests` - Delete own doc succeeds, other user's doc returns 404

## Security
- All operations filtered by `user_id` (Clerk ID)
- No cross-user document access possible
- Ownership verified on delete
- File paths stored relative to MEDIA_ROOT

## Out of Scope (Future)
- Async/background indexing (currently synchronous)
- Document listing endpoint
- Re-index trigger on file modification
- Multiple file upload in single request