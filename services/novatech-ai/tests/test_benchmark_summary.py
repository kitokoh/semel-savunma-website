import unittest
from unittest.mock import Mock
from novatech_ai.benchmark import benchmark, summarize, CASES, DEFAULT_THRESHOLDS
from novatech_ai.contracts import LANGUAGES


class BenchmarkSummaryTest(unittest.TestCase):
    def stub(self):
        stub = Mock()
        stub.name, stub.model = "fake", "fixture"
        stub.generate.return_value = {"text": "fixture", "warnings": []}
        return stub

    def test_summary_covers_six_languages_and_four_operations(self):
        report = benchmark(self.stub(), memory=lambda: 9000)
        summary = summarize(report)
        self.assertEqual(set(summary["languages"]), set(LANGUAGES))
        self.assertEqual(set(summary["operations"]),
                         set(DEFAULT_THRESHOLDS["required_operations"]))
        self.assertTrue(summary["thresholds"]["passed"])
        self.assertTrue(summary["manual_review_required"])
        self.assertFalse(summary["quality_validated"])
        for lang in LANGUAGES:
            self.assertTrue(summary["languages"][lang]["covered"])
            self.assertGreaterEqual(summary["languages"][lang]["ok"], 1)

    def test_summary_flags_missing_language_and_slow_case(self):
        report = {"automated_checks_passed": False, "cases": [
            {"case": "translate-fr", "language": "fr", "operation": "translate",
             "status": "too_slow", "seconds": 200},
        ]}
        summary = summarize(report)
        self.assertFalse(summary["thresholds"]["passed"])
        self.assertIn("en", summary["thresholds"]["missing_languages"])
        self.assertIn("translate-fr", summary["thresholds"]["too_slow"])
        self.assertIn("summarize", summary["thresholds"]["missing_operations"])

    def test_benchmark_never_claims_quality(self):
        report = benchmark(self.stub(), memory=lambda: 9000)
        self.assertFalse(report["quality_validated"])
        self.assertTrue(all(c["human_review_required"] for c in report["cases"]))
        self.assertEqual(len(CASES), 9)
