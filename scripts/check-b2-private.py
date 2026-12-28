"""Read-only B2 preflight. No credential or provider response goes to the log."""
import base64
import configparser
import http.client
import json
import os
import re
import sys


def request(host, method, authorization, payload=None):
    connection = http.client.HTTPSConnection(host, timeout=15)
    try:
        body = json.dumps(payload).encode() if payload is not None else None
        connection.request("POST" if body else "GET", "/b2api/v4/" + method, body,
                           {"Authorization": authorization, "Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError("B2 request refused")
        return json.loads(response.read(1024 * 1024))
    finally:
        connection.close()


def check(name, config, call=request):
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
        raise ValueError("Use a key restricted to this dedicated bucket")
    capabilities = set(allowed["capabilities"])
    if not {"listBuckets", "listFiles", "readFiles", "writeFiles", "deleteFiles"} <= capabilities:
        raise ValueError("Missing backup permissions")
    if capabilities.intersection({"writeBuckets", "deleteBuckets", "writeKeys", "deleteKeys",
                                  "writeBucketNotifications", "writeBucketReplications"}):
        raise ValueError("Unexpected administrative permissions")
    # Do not send a temporary authorization token to arbitrary URLs or redirects.
    match = re.fullmatch(r"https://(api[0-9]*\.backblazeb2\.com)", storage["apiUrl"])
    if not match or not account["authorizationToken"]:
        raise ValueError("Invalid storage endpoint")
    target = call(match[1], "b2_list_buckets", account["authorizationToken"],
                  {"accountId": account["accountId"], "bucketId": buckets[0]["id"]})["buckets"]
    if (len(target) != 1 or target[0]["bucketId"] != buckets[0]["id"]
            or target[0]["bucketName"] != name or target[0]["bucketType"] != "allPrivate"):
        raise ValueError("Private bucket not confirmed")


def main():
    try:
        if any(k.startswith(("RCLONE_CONFIG_SEMEL_B2_", "RCLONE_B2_")) for k in os.environ):
            raise ValueError("Unexpected remote override")
        config = configparser.ConfigParser(interpolation=None)
        with open(os.environ["RCLONE_CONFIG"], encoding="utf-8") as stream:
            config.read_file(stream)
        check(sys.argv[1], config)
    except Exception:
        print("B2 private destination could not be verified. Backup stopped.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
