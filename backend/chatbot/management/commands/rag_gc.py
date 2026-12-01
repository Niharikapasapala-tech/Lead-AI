"""Garbage-collect unused RAG objects from the vector store.

Over time the Qdrant collection can accumulate orphaned points: leads that
were deleted from the database (or whose ``lead_code`` no longer exists) but
whose vectors were never removed. Such orphans are "unused objects" — they can
still be retrieved and injected into prompts, which is both wasteful and a
data-leak risk.

This command finds every point whose ``lead_code`` is not present in the
``leads`` table and deletes it. It is a dry run by default; pass ``--apply`` to
actually delete.

Usage:
    python manage.py rag_gc            # dry run: report orphans only
    python manage.py rag_gc --apply    # delete orphaned vectors
"""

from django.core.management.base import BaseCommand

from chatbot import rag
from leads.models import Lead
from qdrant_client import models


class Command(BaseCommand):
    help = "Delete orphaned RAG vectors whose lead no longer exists in the DB."

    def add_arguments(self, parser):
        parser.add_argument(
            "--collection",
            default=rag.COLLECTION,
            help=f"Qdrant collection name (default: {rag.COLLECTION}).",
        )
        parser.add_argument(
            "--apply",
            action="store_true",
            help="Actually delete orphans (default is a dry run).",
        )

    def handle(self, *args, **options):
        collection = options["collection"]
        apply = options["apply"]

        client = rag.get_client()
        if not client.collection_exists(collection):
            self.stdout.write(
                self.style.WARNING(
                    f"Collection '{collection}' does not exist; nothing to collect."
                )
            )
            return

        valid_codes = set(Lead.objects.values_list("lead_code", flat=True))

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
                code = (point.payload or {}).get("lead_code")
                if code not in valid_codes:
                    orphan_ids.append(point.id)
            if offset is None:
                break

        if not orphan_ids:
            self.stdout.write(self.style.SUCCESS("No orphaned vectors found."))
            return

        self.stdout.write(f"Found {len(orphan_ids)} orphaned vector(s).")
        if not apply:
            self.stdout.write(
                self.style.WARNING("Dry run only. Re-run with --apply to delete.")
            )
            return

        client.delete(
            collection_name=collection,
            points_selector=models.PointIdsList(points=orphan_ids),
        )
        self.stdout.write(
            self.style.SUCCESS(f"Deleted {len(orphan_ids)} orphaned vector(s).")
        )