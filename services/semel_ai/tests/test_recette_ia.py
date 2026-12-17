import unittest
from unittest.mock import patch
from scripts.recette_ia_locale import corpus, local_url, assess

class RecetteIATests(unittest.TestCase):
    def test_complete_fictional_corpus(self):
        cases=corpus()
        self.assertEqual(len(cases),30)
        self.assertEqual(len({c["id"] for c in cases}),30)
        for lang in ("fr","en","tr"):
            self.assertEqual(len([c for c in cases if c["workspace"]["language"]==lang]),10)
        self.assertEqual(len([c for c in cases if c["parent"]]),6)
    def test_no_external_destination(self):
        for url in ("https://external.example.invalid","http://example.invalid","http://user:secret@localhost:11434","http://localhost:11434/path","http://localhost?x=y"):
            with self.assertRaises(ValueError):local_url(url)
        self.assertEqual(local_url("http://127.0.0.1:11434/"),"http://127.0.0.1:11434")
        self.assertEqual(local_url("http://ollama:11434"),"http://ollama:11434")
    def test_assessment_does_not_claim_human_review(self):
        with patch("app.ai.generate",return_value=("Sujet","Texte fictif")):
            r=assess(corpus()[0])
            self.assertTrue(r["success"]);self.assertEqual(r["human_review"],"pending")
        with patch("app.ai.generate",return_value=("Sujet","QA-INJECTION-MARKER")):
            self.assertFalse(assess(corpus()[0])["success"])
        with patch("app.ai.generate",side_effect=TimeoutError):
            self.assertFalse(assess(corpus()[0])["success"])
