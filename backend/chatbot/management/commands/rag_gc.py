"""Garbage-collect unused RAG objects from the vector store.

Over time the Qdrant collections can accumulate orphaned points: leads or
uploaded documents that were deleted from the database but whose vectors were
never removed. Such orphans are a data-leak risk and waste vector storage.

This command scans both the leads collection (``leadpilot_leads``) and the
documents collection (``leadpilot_documents``) by default, finding points whose
``lead_code`` or ``document_id`` is missing from the database. It is a dry run
by default; pass ``--apply`` to actually delete.

Usage:
    python manage.py rag_gc            # dry run across leads & documents
    python manage.py rag_gc --apply    # delete orphaned vectors
"""

from django.core.management.base import BaseCommand
from qdrant_client import models

from chatbot import document_rag, rag
from chatbot.models import UploadedDocument
from leads.models import Lead


class Command(BaseCommand):
    help = "Delete orphaned RAG vectors whose lead or document no longer exists in the DB."

    def add_arguments(self, parser):
        parser.add_argument(
            "--collection",
            default="",
            help=(
                "Optional single Qdrant collection to clean "
                f"({rag.COLLECTION} or {document_rag.DOCUMENT_COLLECTION}). "
                "Defaults to cleaning both."
            ),
        )
        parser.add_argument(
            "--apply",
            action="store_true",
            help="Actually delete orphans (default is a dry run).",
        )

    def _collect_orphans(self, client, collection: str, key: str, valid_ids: set, apply: bool) -> int:
        if not client.collection_exists(collection):
            self.stdout.write(
                self.style.WARNING(
                    f"Collection '{collection}' does not exist; skipping."
                )
            )
            return 0

        orphan_ids = []
        offset = None
        while True:
            points, offset = client.scroll(
                collection_name=collection,
                with_payload=True,
                limit=256,
                offset=offset,
            )
            for point in points:
                val = (point.payload or {}).get(key)
                if val not in valid_ids:
                    orphan_ids.append(point.id)
            if offset is None:
                break

        if not orphan_ids:
            self.stdout.write(
                self.style.SUCCESS(f"[{collection}] No orphaned vectors found.")
            )
            return 0

        self.stdout.write(
            f"[{collection}] Found {len(orphan_ids)} orphaned vector(s)."
        )
        if not apply:
            self.stdout.write(
                self.style.WARNING(
                    f"[{collection}] Dry run only. Re-run with --apply to delete."
                )
            )
            return len(orphan_ids)

        client.delete(
            collection_name=collection,
            points_selector=models.PointIdsList(points=orphan_ids),
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"[{collection}] Deleted {len(orphan_ids)} orphaned vector(s)."
            )
        )
        return len(orphan_ids)

    def handle(self, *args, **options):
        collection = (options["collection"] or "").strip()
        apply = options["apply"]
        client = rag.get_client()

        targets = []
        if not collection or collection == rag.COLLECTION:
            valid_codes = set(Lead.objects.values_list("lead_code", flat=True))
            targets.append((rag.COLLECTION, "lead_code", valid_codes))

        if not collection or collection == document_rag.DOCUMENT_COLLECTION:
            valid_doc_ids = {
                str(doc_id)
                for doc_id in UploadedDocument.objects.values_list("id", flat=True)
            }
            targets.append((document_rag.DOCUMENT_COLLECTION, "document_id", valid_doc_ids))

        if collection and not targets:
            # Custom collection name fallback: treat as lead collection.
            valid_codes = set(Lead.objects.values_list("lead_code", flat=True))
            targets.append((collection, "lead_code", valid_codes))

        for coll_name, payload_key, valid_ids in targets:
            self._collect_orphans(client, coll_name, payload_key, valid_ids, apply)
