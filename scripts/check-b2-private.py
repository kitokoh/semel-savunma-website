"""Read-only B2 preflight. No credential or provider response goes to the log."""
import base64
import configparser
import http.client
import json
import os
import re
import subprocess
import sys


class Refused(ValueError):
    """Fixed public diagnostic, never include provider-supplied text."""


def no_event_service(response):
    if response.status not in (400, 401, 403):
        return False
    data = json.loads(response.read(16384))
    code = data.get("code", "")
    detail = data.get("message", "").lower()
    if code in ("transaction_cap_exceeded", "cap_exceeded", "bad_auth_token", "expired_auth_token"):
        return False
    # Exact reply on a B2 account without the optional events service.
    # Only interpret this on the documented GET for the notification API.
    if response.status == 400 and code == "bad_request" and detail == "api not enabled":
        return True
    # Only the dedicated notification endpoint calls this function. A
    # disabled feature is different from a denied key or a malformed query.
    if ("account" in detail and any(word in detail for word in ("notification", "feature", "webhook"))
            and not any(word in detail for word in ("token", "capability", "key", "limit", "quota"))
            and any(msg in detail for msg in ("not enabled", "disabled for", "not been enabled",
                "not activated", "does not have access to this feature", "not available for",
                "not supported for", "not allowed to use", "not been granted access"))):
        return True
    seal(f"{response.status} {code} {detail}".encode())
    return False


def seal(message):
    # Only the initial connection can request a private diagnostic. No token,
    # headers, bucket metadata or dump is included. No plaintext fallback.
    key = os.environ.get("SEMEL_B2_DIAGNOSTIC_PUBLIC")
    if key and re.fullmatch(r"[a-zA-Z0-9+/=]{500,640}", key):
        with os.fdopen(os.memfd_create("recipient"), "wb") as fd:
            fd.write(base64.b64decode(key, validate=True))
            fd.flush()
            sealed = subprocess.run(
                ["openssl", "pkeyutl", "-encrypt", "-pubin", "-keyform", "DER",
                 "-inkey", f"/dev/fd/{fd.fileno()}", "-pkeyopt", "rsa_padding_mode:oaep",
                 "-pkeyopt", "rsa_oaep_md:sha256", "-pkeyopt", "rsa_mgf1_md:sha256"],
                input=message[:300], check=True, stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL, pass_fds=(fd.fileno(),), timeout=10)
        print("SEALED_B2 " + base64.b64encode(sealed.stdout).decode())


def setup_error(data):
    # Init only, never pass user data, stdout, credentials or runtime logs.
    # Keep error descriptions without paths, object names or credentials.
    lines = []
    for line in data.decode("utf8", "replace").splitlines():
        if re.search(r"(?i)authorization|bearer |secret|password|token|cookie|signature|credential", line):
            continue
        line = re.sub(r"\S*(?:[/@=]|semel-|[0-9a-zA-Z_-]{20})\S*", "[...]", line)
        if line.strip():
            lines.append(line.strip())
    return " | ".join(dict.fromkeys(lines)).encode()[-300:]


def request(host, method, authorization, payload=None):
    connection = http.client.HTTPSConnection(host, timeout=15)
    try:
        body = json.dumps(payload).encode() if payload is not None else None
        path = "/b2api/v4/" + method
        headers = {"Authorization": authorization}
        if method == "b2_get_bucket_notification_rules":
            path += "?bucketId=" + payload["bucketId"]
            body = None
        if body:
            headers["Content-Type"] = "application/json"
        connection.request("POST" if body else "GET", path, body, headers)
        response = connection.getresponse()
        if response.status != 200:
            if method == "b2_get_bucket_notification_rules":
                # Free accounts may not have this opt-in service at all.
                # A permission error alone never proves that no rules exist.
                if no_event_service(response):
                    return {"eventNotificationRules": []}
                labels = {400: "bad_request", 401: "unauthorized", 403: "forbidden",
                          404: "missing", 405: "method", 429: "limit"}
                raise Refused("notification_" + labels.get(response.status, "unavailable"))
            raise Refused("authorization" if method == "b2_authorize_account"
                          else "bucket_lookup")
        return json.loads(response.read(1024 * 1024))
    finally:
        connection.close()


def check(name, config, call=request, *, console_id=None):
    remote = config["semel-b2"]
    # Require the same unambiguous native B2 target for both clients.
    if remote["type"] != "b2" or set(remote) != {"type", "account", "key"}:
        raise ValueError("Unexpected B2 configuration")
    if not remote["account"] or not remote["key"]:
        raise ValueError("Empty B2 credentials")
    basic = base64.b64encode((remote["account"] + ":" + remote["key"]).encode()).decode()
    account = call("api.backblazeb2.com", "b2_authorize_account", "Basic " + basic)
    storage = account["apiInfo"]["storageApi"]
    allowed = storage["allowed"]
    buckets = allowed["buckets"]
    if (not isinstance(buckets, list) or len(buckets) != 1 or buckets[0]["name"] != name
            or not buckets[0]["id"] or allowed.get("namePrefix")):
        raise Refused("bucket_scope")
    capabilities = set(allowed["capabilities"])
    if not {"listBuckets", "listFiles", "readFiles", "writeFiles", "deleteFiles"} <= capabilities:
        raise Refused("permissions")
    # Standard console keys can include bucket settings. Only allow this
    # profile when explicitly pinned to a single operator-approved bucket ID.
    permitted = {"listBuckets", "readBuckets", "listFiles", "readFiles", "writeFiles", "deleteFiles",
                 "readBucketEncryption", "readBucketLifecycleRules", "readBucketLogging",
                 "readBucketNotifications", "readBucketReplications"}
    if console_id is not None:
        if (not re.fullmatch(r"[a-f0-9]{24}", console_id) or buckets[0]["id"] != console_id
                or not {"readBucketEncryption", "readBucketNotifications", "readBucketReplications"} <= capabilities):
            raise Refused("console_scope")
        permitted.update({"listAllBucketNames", "shareFiles", "writeBuckets", "writeBucketLogging",
                          "writeBucketEncryption", "writeBucketLifecycleRules",
                          "writeBucketNotifications", "writeBucketReplications"})
    if capabilities - permitted:
        raise Refused("extra_permissions")
    # Do not send a temporary authorization token to arbitrary URLs or redirects.
    match = re.fullmatch(r"https://(api[0-9]*\.backblazeb2\.com)", storage["apiUrl"])
    if not match or not account["authorizationToken"]:
        raise Refused("storage_endpoint")
    target = call(match[1], "b2_list_buckets", account["authorizationToken"],
                  {"accountId": account["accountId"], "bucketId": buckets[0]["id"]})["buckets"]
    if (len(target) != 1 or target[0]["bucketId"] != buckets[0]["id"]
            or target[0]["bucketName"] != name or target[0]["bucketType"] != "allPrivate"):
        raise Refused("not_private")
    if console_id is not None:
        bucket = target[0]
        enc = bucket.get("defaultServerSideEncryption") or {}
        if (enc.get("isClientAuthorizedToRead") is not True
                or enc.get("value") != {"mode": "SSE-B2", "algorithm": "AES256"}):
            raise Refused("encryption")
        if bucket.get("lifecycleRules") != []:
            raise Refused("lifecycle")
        repl = bucket.get("replicationConfiguration")
        if repl and (repl.get("isClientAuthorizedToRead") is not True or repl.get("value")):
            raise Refused("replication")
        rules = call(match[1], "b2_get_bucket_notification_rules", account["authorizationToken"],
                     {"bucketId": console_id})
        if rules.get("eventNotificationRules") != []:
            raise Refused("outbound_events")

    return storage.get("s3ApiUrl")


def write_transport(config, endpoint, path):
    """Use B2's regional S3 interface for Restic, keeping native version accounting."""
    match = re.fullmatch(r"https://s3\.([a-z0-9-]+)\.backblazeb2\.com", endpoint or "")
    if not match or config.has_section("semel-recovery"):
        raise Refused("storage_endpoint")
    native = config["semel-b2"]
    config["semel-recovery"] = {
        "type": "s3", "provider": "Other", "endpoint": endpoint, "region": match[1],
        "access_key_id": native["account"], "secret_access_key": native["key"],
        "force_path_style": "true", "no_check_bucket": "true",
    }
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        config.write(out)


def main():
    try:
        if any(k.startswith(("RCLONE_CONFIG_SEMEL_B2_", "RCLONE_B2_")) for k in os.environ):
            raise ValueError("Unexpected remote override")
        config = configparser.ConfigParser(interpolation=None)
        with open(os.environ["RCLONE_CONFIG"], encoding="utf-8") as stream:
            config.read_file(stream)
        endpoint = check(sys.argv[1], config, console_id=os.environ.get("SEMEL_B2_CONSOLE_ID"))
        if len(sys.argv) == 4 and sys.argv[2] == "--restic-config":
            write_transport(config, endpoint, sys.argv[3])
        elif len(sys.argv) != 2:
            raise Refused("arguments")
    except Refused as why:
        print("STEP refused_" + str(why))
        return 1
    except Exception:
        print("STEP refused_configuration_or_network")
        return 1
    return 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--init-error"]:
        seal(setup_error(sys.stdin.buffer.read(16384)))
        sys.exit(0)
    sys.exit(main())
