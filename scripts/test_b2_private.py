"""Synthetic requests only. Never contact a provider from tests."""
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch, MagicMock

spec = importlib.util.spec_from_file_location("b2", Path(__file__).with_name("check-b2-private.py"))
b2 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b2)


class PrivateBucket(unittest.TestCase):
    def setUp(self):
        self.config = {"semel-b2": {"type": "b2", "account": "test", "key": "synthetic"}}
        self.allowed = {"buckets": [{"name": "test-bucket", "id": "1"}],
                        "capabilities": ["listBuckets", "listFiles", "readFiles", "writeFiles", "deleteFiles"]}
        self.bucket = {"bucketType": "allPrivate", "bucketName": "test-bucket", "bucketId": "1"}
        self.endpoint = "https://api001.backblazeb2.com"
        self.calls = []

    def call(self, host, method, auth, payload=None):
        self.calls.append(method)
        if method == "b2_authorize_account":
            self.assertEqual(host, "api.backblazeb2.com")
            return {"accountId": "2", "authorizationToken": "synthetic-token",
                    "apiInfo": {"storageApi": {"allowed": self.allowed, "apiUrl": self.endpoint}}}
        self.assertEqual((host, method), ("api001.backblazeb2.com", "b2_list_buckets"))
        self.assertEqual(payload, {"accountId": "2", "bucketId": "1"})
        return {"buckets": [self.bucket]}

    def verify(self):
        b2.check("test-bucket", self.config, self.call)

    def test_private_bucket(self):
        self.verify()
        self.assertEqual(self.calls, ["b2_authorize_account", "b2_list_buckets"])

    @patch.object(b2.http.client, "HTTPSConnection")
    def test_notification_queries_fail_closed(self, http):
        first = http.return_value
        first.getresponse.return_value.status = 200
        first.getresponse.return_value.read.return_value = b'{"eventNotificationRules":[]}'
        method = "b2_get_bucket_notification_rules"
        self.assertEqual(b2.request("test", method, "mock", {"bucketId": "abc"}), {"eventNotificationRules": []})
        first.request.assert_called_once_with("GET", "/b2api/v4/" + method + "?bucketId=abc",
                                                None, {"Authorization": "mock"})
        first.getresponse.return_value.status = 400
        first.getresponse.return_value.read.return_value = b'{"code":"bad_request","message":"API not enabled"}'
        self.assertEqual(b2.request("test", method, "mock", {"bucketId": "abc"}), {"eventNotificationRules": []})
        self.assertRaises(b2.Refused, b2.request, "test", "b2_list_buckets", "mock", {"bucketId": "abc"})
        first.getresponse.return_value.status = 401
        self.assertRaises(b2.Refused, b2.request, "test", method, "mock", {"bucketId": "abc"})
        first.getresponse.return_value.status = 403
        first.getresponse.return_value.read.return_value = b'{"code":"transaction_cap_exceeded"}'
        self.assertRaises(b2.Refused, b2.request, "test", method, "mock", {"bucketId": "abc"})
        first.getresponse.return_value.status = 401
        first.getresponse.return_value.read.return_value = b'{"code":"unauthorized","message":"missing token capability"}'
        self.assertRaises(b2.Refused, b2.request, "test", method, "mock", {"bucketId": "abc"})
        first.getresponse.return_value.read.return_value = b'{"code":"unauthorized","message":"Event notifications not enabled on this account"}'
        self.assertEqual(b2.request("test", method, "mock", {"bucketId": "abc"}), {"eventNotificationRules": []})

    def test_public_bucket(self):
        self.bucket["bucketType"] = "allPublic"
        self.assertRaises(ValueError, self.verify)

    def test_setup_error_redacts_metadata(self):
        clean = b2.setup_error(b"Authorization: abc\nrclone:semel-b2:private/database failed\n"
                               b"Fatal: /tmp/file: (403) forbidden\nsecret xyz\nobject longUniqueIdentifier123\n")
        self.assertIn(b"403", clean)
        for word in (b"abc", b"private", b"xyz", b"/tmp", b"longUnique"):
            self.assertNotIn(word, clean)

    def test_feature_status_never_infers_from_denied_credentials(self):
        response = MagicMock()
        response.status = 400
        for reason, expected in [
            ("This feature is not enabled on your account", True),
            ("API not enabled for this key", False),
            ("API not enabled because of quota", False),
            ("Invalid bucket identifier", False),
            ("Notification capability not enabled for account key", False),
            ("Notification quota limit on your account", False),
        ]:
            response.read.return_value = b2.json.dumps({"code":"bad_request","message":reason})
            self.assertEqual(b2.no_event_service(response), expected)

    def test_unrestricted_key(self):
        self.allowed["buckets"] = None
        self.assertRaises(ValueError, self.verify)

    def test_wrong_bucket(self):
        self.bucket["bucketId"] = "3"
        self.assertRaises(ValueError, self.verify)

    def test_admin_key(self):
        self.allowed["capabilities"].append("writeKeys")
        self.assertRaises(ValueError, self.verify)

    def test_missing_permission(self):
        self.allowed["capabilities"].remove("listBuckets")
        self.assertRaises(ValueError, self.verify)

    def test_pinned_console_only(self):
        pin = "a" * 24
        self.allowed["buckets"][0]["id"] = self.bucket["bucketId"] = pin
        self.allowed["capabilities"].extend([
            "readBucketEncryption", "readBucketNotifications", "readBucketReplications",
            "writeBuckets", "writeBucketNotifications", "listAllBucketNames", "shareFiles"])
        self.bucket.update(lifecycleRules=[], defaultServerSideEncryption={
            "isClientAuthorizedToRead": True, "value": {"mode": "SSE-B2", "algorithm": "AES256"}})
        events = []

        def query(host, method, auth, payload=None):
            if method == "b2_authorize_account":
                return self.call(host, method, auth)
            if method == "b2_list_buckets":
                self.assertEqual(payload["bucketId"], pin)
                return {"buckets": [self.bucket]}
            self.assertEqual(method, "b2_get_bucket_notification_rules")
            self.assertEqual(payload, {"bucketId": pin})
            return {"eventNotificationRules": events}

        def validate(identity=pin):
            b2.check("test-bucket", self.config, query, console_id=identity)

        validate()
        for identity in (None, "", "b"*24):
            self.assertRaises(ValueError, validate, identity)
        for capability in ("writeKeys", "deleteBuckets", "bypassGovernance", "unknown"):
            self.allowed["capabilities"].append(capability)
            self.assertRaises(ValueError, validate)
            self.allowed["capabilities"].pop()
        for key, value in (("bucketType", "allPublic"), ("defaultServerSideEncryption", {}),
                           ("replicationConfiguration", {"value": {"asReplicationSource": True}}),
                           ("lifecycleRules", [{"daysFromUploadingToHiding": 1}])):
            before = dict(self.bucket)
            self.bucket[key] = value
            self.assertRaises(ValueError, validate)
            self.bucket = before
        events.append({"isEnabled": True})
        self.assertRaises(ValueError, validate)

    def test_wrong_host(self):
        self.endpoint += ".example.org"
        self.assertRaises(ValueError, self.verify)
        self.assertEqual(self.calls, ["b2_authorize_account"])

    def test_restic_transport_is_scoped_and_exclusive(self):
        import configparser, tempfile, os
        cfg = configparser.ConfigParser(interpolation=None)
        cfg.read_dict(self.config)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "transport.conf"
            for bad in [None, "https://s3.us-west-004.backblazeb2.com.invalid", "http://s3.us-west-004.backblazeb2.com"]:
                self.assertRaises(b2.Refused, b2.write_transport, cfg, bad, path)
                self.assertFalse(path.exists())
            endpoint = "https://s3.us-west-004.backblazeb2.com"
            b2.write_transport(cfg, endpoint, path)
            if os.name == "posix":
                self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            copy = configparser.ConfigParser(interpolation=None)
            copy.read(path)
            self.assertEqual(dict(copy["semel-b2"]), self.config["semel-b2"])
            self.assertEqual(copy["semel-recovery"]["region"], "us-west-004")
            self.assertEqual(copy["semel-recovery"]["no_check_bucket"], "true")
            self.assertEqual(copy["semel-recovery"]["endpoint"], endpoint)
            self.assertRaises(b2.Refused, b2.write_transport, cfg, endpoint, path)
            cfg.remove_section("semel-recovery")
            self.assertRaises(FileExistsError, b2.write_transport, cfg, endpoint, path)

    def test_custom_endpoint(self):
        self.config["semel-b2"]["endpoint"] = "https://example.org"
        self.assertRaises(ValueError, self.verify)
        self.assertFalse(self.calls)


if __name__ == "__main__":
    unittest.main()
