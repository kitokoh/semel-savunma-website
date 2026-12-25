"""Provider protocol and local-only Ollama implementation."""
from typing import Protocol
import json
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
from .contracts import build_messages, parse_result, RESULT_SCHEMA, Invalid

class ProviderError(Exception):
    def __init__(self, code, retryable=True):
        super().__init__(code)
        self.code, self.retryable = code, retryable

class Provider(Protocol):
    name: str
    model: str
    def generate(self, operation: str, language: str, source: str) -> dict:
        ...

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

class Ollama:
    name = "ollama"

    def __init__(self, url, model, timeout=180, context=8192, threads=2, opener=None):
        parsed = urlsplit(url)
        if (
            parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "::1", "localhost", "ollama"}
            or parsed.path not in {"", "/"} or parsed.query or parsed.fragment
            or parsed.username or parsed.password
        ):
            raise ValueError("Ollama must use its internal service name or loopback")
        if not model or "cloud" in model.lower() or "/" in model:
            raise ValueError("Choose an installed local model tag")
        self.url, self.model = url.rstrip("/"), model
        self.timeout, self.context, self.threads = timeout, context, threads
        self.opener = opener or build_opener(ProxyHandler({}), NoRedirect())

    def generate(self, operation, language, source):
        payload = {
            "model": self.model, "stream": False, "think": False,
            "format": RESULT_SCHEMA, "messages": build_messages(operation, language, source),
            "keep_alive": 0,
            "options": {"temperature": 0.1, "num_ctx": self.context,
                        "num_predict": 1200, "num_thread": self.threads},
        }
        req = Request(self.url + "/api/chat", data=json.dumps(payload, ensure_ascii=False).encode(),
                      method="POST", headers={"Content-Type": "application/json"})
        try:
            with self.opener.open(req, timeout=self.timeout) as response:
                raw = response.read(1_000_001)
            if len(raw) > 1_000_000:
                raise Invalid("invalid_model_output")
            data = json.loads(raw)
            if data.get("done") is not True or data.get("done_reason") == "length":
                raise Invalid("incomplete_model_output")
            return parse_result(data["message"]["content"])
        except HTTPError as exc:
            raise ProviderError("model_http_error", exc.code >= 500 or exc.code == 429) from None
        except (URLError, OSError, TimeoutError):
            raise ProviderError("model_unavailable") from None
        except (ValueError, KeyError, TypeError, AttributeError):
            raise ProviderError("invalid_model_output", False) from None


class ExternalDocumentAdapter:
    """Opt-in adapter contract, not wired into queue or production.
    The caller supplies a vetted transport; no network is created here.
    Only the separate synthetic benchmark is approved for evaluation.
    """
    name = "external-evaluation"

    def __init__(self, model, transport, *, consent=False):
        if consent is not True or not callable(transport) or not model:
            raise ValueError("Explicit external evaluation consent and transport required")
        self.model, self.transport = model, transport

    def generate(self, operation, language, source):
        # Limit this evaluation path to the public fictional benchmark fixtures.
        from .benchmark import CASES
        if (operation,language,source) not in {(o,l,s) for _,o,l,s in CASES}:
            raise ProviderError("external_fixture_only",False)
        try:
            raw = self.transport(self.model,build_messages(operation,language,source),RESULT_SCHEMA)
            return parse_result(raw)
        except (ValueError,TypeError,KeyError):
            raise ProviderError("invalid_model_output",False) from None
        except Exception:
            raise ProviderError("external_evaluation_failed",False) from None
