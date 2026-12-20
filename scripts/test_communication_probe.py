import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import mail_bridge as bridge


class CommunicationProbeTest(unittest.TestCase):
    def test_only_greeting_and_ehlo_never_mail_commands(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(bridge, "MAIL", Path(tmp)),                 patch.object(bridge, "Relay") as factory:
            for account in bridge.ACCOUNTS:
                for subdir in ("new", "cur"):
                    (Path(tmp) / account / subdir).mkdir(parents=True)
            relay = factory.return_value.__enter__.return_value
            relay.connect.return_value = (220, b"ready")
            relay.ehlo.return_value = (250, b"hello")
            self.assertEqual(bridge.handle(None, {"action": "communicationProbe"}),
                             {"smtp": True, "maildir": True})
            relay.connect.assert_called_once_with("localhost")
            relay.ehlo.assert_called_once_with()
            relay.mail.assert_not_called()
            relay.rcpt.assert_not_called()
            relay.send_message.assert_not_called()

    def test_reports_locally_missing_files_and_smtp(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(bridge, "MAIL", Path(tmp)),                 patch.object(bridge, "Relay") as factory:
            relay = factory.return_value.__enter__.return_value
            relay.connect.side_effect = OSError("unavailable")
            self.assertEqual(bridge.communication_probe(), {"smtp": False, "maildir": False})
            relay.ehlo.assert_not_called()
