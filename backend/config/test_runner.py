"""Custom Django test runner that releases the chatbot connection pool before
tearing down the test database, so Postgres can drop the ``test_<db>`` DB."""

from django.test.runner import DiscoverRunner

from chatbot.agent import close_pool


class LeadPilotTestRunner(DiscoverRunner):
    def teardown_databases(self, old_config, verbosity=1, *args, **kwargs):
        close_pool()
        return super().teardown_databases(
            old_config, verbosity=verbosity, *args, **kwargs
        )