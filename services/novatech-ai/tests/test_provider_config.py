import json
import unittest
from unittest.mock import Mock
from novatech_ai.provider import (ProviderConfig, build_provider,
                                  ExternalDocumentAdapter, ProviderError)
from novatech_ai.benchmark import CASES


class ProviderConfigTest(unittest.TestCase):
    def test_local_is_default(self):
        cfg = ProviderConfig.from_env({})
        self.assertEqual(cfg.kind, "ollama")
        self.assertFalse(cfg.external_enabled)
        self.assertFalse(cfg.external_consent)
        self.assertIsNone(cfg.describe()["external_model"])

    def test_external_requires_explicit_enable_and_consent(self):
        with self.assertRaises(ValueError):
            ProviderConfig("external", external_model="m")
        with self.assertRaises(ValueError):
            ProviderConfig("external", external_enabled=True, external_model="m")
        with self.assertRaises(ValueError):
            ProviderConfig("external", external_enabled=True, external_consent=True)
        cfg = ProviderConfig("external", external_enabled=True,
                             external_consent=True, external_model="m")
        self.assertEqual(cfg.kind, "external")

    def test_env_flags_are_strict(self):
        cfg = ProviderConfig.from_env({"NOVATECH_PROVIDER": "external",
                                       "NOVATECH_EXTERNAL_ENABLED": "yes",
                                       "NOVATECH_EXTERNAL_CONSENT": "1",
                                       "NOVATECH_EXTERNAL_MODEL": "m"})
        self.assertFalse(cfg.external_enabled)
        self.assertFalse(cfg.external_consent)

    def test_build_provider_local_default(self):
        factory = Mock(return_value="local-provider")
        provider = build_provider(ProviderConfig.from_env({}), ollama_factory=factory)
        self.assertEqual(provider, "local-provider")
        factory.assert_called_once()

    def test_build_provider_external_fails_closed_without_transport(self):
        cfg = ProviderConfig("external", external_enabled=True,
                             external_consent=True, external_model="m")
        with self.assertRaises(ValueError):
            build_provider(cfg)
        transport = Mock(return_value=json.dumps({"text": "fixture", "warnings": []}))
        provider = build_provider(cfg, external_transport=transport)
        self.assertIsInstance(provider, ExternalDocumentAdapter)
        _, op, lang, source = CASES[0]
        self.assertEqual(provider.generate(op, lang, source)["text"], "fixture")
        with self.assertRaises(ProviderError):
            provider.generate("translate", "fr", "private document")
        self.assertEqual(transport.call_count, 1)

    def test_unknown_provider_rejected(self):
        with self.assertRaises(ValueError):
            ProviderConfig("paid-cloud")
