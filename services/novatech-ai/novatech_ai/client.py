"""Small backend-only civil document client; never expose keys to public frontends."""
import json
from urllib.request import Request, build_opener, ProxyHandler
from urllib.parse import urlsplit
from urllib.error import HTTPError, URLError
from .provider import NoRedirect

class ClientError(Exception):
    pass

class DocumentClient:
    def __init__(self, url, token, timeout=15, opener=None):
        split=urlsplit(url)
        if (split.scheme!="http" or split.hostname not in {"127.0.0.1","localhost","::1"}
            or split.username or split.password or split.path not in {"","/"}
            or split.query or split.fragment):
            raise ValueError("Use a private loopback endpoint; remote transport requires separate review")
        if not token or not 1 <= timeout <= 60:
            raise ValueError("Missing backend key or invalid timeout")
        self.url,self.token,self.timeout=url.rstrip("/"),token,timeout
        self.opener=opener or build_opener(ProxyHandler({}),NoRedirect())

    def _request(self,path,body=None):
        req=Request(self.url+path,data=None if body is None else json.dumps(body,ensure_ascii=False).encode(),
                    headers={"Authorization":"Bearer "+self.token,"Content-Type":"application/json"},
                    method="GET" if body is None else "POST")
        try:
            with self.opener.open(req,timeout=self.timeout) as response:
                raw=response.read(2_000_001)
            if len(raw)>2_000_000:
                raise ClientError("response_too_large")
            return json.loads(raw)
        except HTTPError as exc:
            raise ClientError(f"http_{exc.code}") from None
        except (URLError,OSError,ValueError):
            raise ClientError("service_unavailable") from None

    def capabilities(self):
        return self._request("/v1/capabilities")

    def submit(self, operation, language, source, idempotency_key):
        return self._request("/v1/jobs",{"operation":operation,"language":language,
                            "source":source,"idempotency_key":idempotency_key})

    def get(self, job_id):
        if not isinstance(job_id,str) or len(job_id)!=32 or any(c not in "0123456789abcdef" for c in job_id):
            raise ValueError("Invalid job ID")
        return self._request("/v1/jobs/"+job_id)
