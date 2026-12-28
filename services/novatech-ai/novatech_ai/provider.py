"""Provider protocol and local-only Ollama implementation."""
from typing import Protocol
import json
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler
from urllib.error import HTTPError, URLError
from .contracts import build_messages, parse_result, RESULT_SCHEMA, result_schema_for, Invalid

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
            "format": result_schema_for(operation, language), "messages": build_messages(operation, language, source),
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


class ProviderConfig:
    """Explicit provider selection. Local Ollama is the default and only
    active engine. An external provider is never selected implicitly: it
    requires an explicit opt-in flag, a consent flag and a caller-supplied
    transport (no network client is created by this module)."""
    LOCAL = "ollama"
    EXTERNAL = "external"

    def __init__(self, kind="ollama", model=None, external_enabled=False,
                 external_consent=False, external_model=None):
        if kind not in (self.LOCAL, self.EXTERNAL):
            raise ValueError("Unknown provider kind")
        if kind == self.EXTERNAL:
            if external_enabled is not True or external_consent is not True:
                raise ValueError("External provider requires explicit enable and consent")
            if not external_model:
                raise ValueError("External provider requires an explicit model")
        self.kind = kind
        self.model = model
        self.external_enabled = external_enabled is True
        self.external_consent = external_consent is True
        self.external_model = external_model

    @classmethod
    def from_env(cls, env):
        kind = (env.get("NOVATECH_PROVIDER") or cls.LOCAL).strip().lower()
        enabled = (env.get("NOVATECH_EXTERNAL_ENABLED") or "").strip().lower() == "true"
        consent = (env.get("NOVATECH_EXTERNAL_CONSENT") or "").strip().lower() == "true"
        if kind == cls.EXTERNAL and not (enabled and consent and env.get("NOVATECH_EXTERNAL_MODEL")):
            # Fail closed: an incomplete external configuration stays local.
            return cls(cls.LOCAL, env.get("NOVATECH_MODEL"))
        return cls(kind, env.get("NOVATECH_MODEL"), enabled, consent,
                   env.get("NOVATECH_EXTERNAL_MODEL"))

    def describe(self):
        return {"kind": self.kind, "model": self.model,
                "external_enabled": self.external_enabled,
                "external_consent": self.external_consent,
                "external_model": self.external_model if self.external_enabled else None}


def build_provider(config, *, ollama_factory=None, external_transport=None):
    """Build the configured provider. Local Ollama by default. The external
    adapter is only returned when explicitly configured AND a vetted
    transport is supplied by the caller; otherwise it fails closed."""
    if config.kind == ProviderConfig.LOCAL:
        if ollama_factory is None:
            raise ValueError("Ollama factory required for local provider")
        return ollama_factory()
    if config.kind == ProviderConfig.EXTERNAL:
        if not (config.external_enabled and config.external_consent):
            raise ValueError("External provider is disabled by default")
        if external_transport is None:
            raise ValueError("External provider requires a caller-supplied transport")
        return ExternalDocumentAdapter(config.external_model, external_transport, consent=True)
    raise ValueError("Unknown provider kind")
