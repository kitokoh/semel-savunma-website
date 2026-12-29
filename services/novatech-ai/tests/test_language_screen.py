import json
import unittest
from novatech_ai.benchmark import CASES, screen_translation
from novatech_ai.contracts import build_messages

class LanguageScreenTest(unittest.TestCase):
    def test_target_repeated_in_messages(self):
        for language in ("fr","en","ar","tr","ru","uk"):
            messages=build_messages("translate",language,"Fictional text")
            task=json.loads(messages[1]["content"])
            self.assertIn(task["target_language"],messages[0]["content"])
            self.assertEqual(task["source_document"],"Fictional text")
            self.assertEqual(task["task"],"translate")

    def test_copied_source_rejected_across_languages(self):
        rows=[{"case":case,"status":"ok","result":{"text":source}}
              for case,op,lang,source in CASES if op=="translate"]
        report=screen_translation({"cases":rows})
        self.assertFalse(report["passed"])
        self.assertEqual(len(report["failures"]),5)
        self.assertNotIn("translate-en",[row["case"] for row in report["failures"]])
        self.assertTrue(all("untranslated_source" in row["reasons"] for row in report["failures"]))

    def test_realistic_fixture_screen_not_quality_approval(self):
        texts={
          "fr":"La papeterie fictive Luma : commande 123, 12 cahiers, réunion lundi à 9 h.",
          "en":"Fictional stationery shop Luma: order 123 contains 12 notebooks. Meeting Monday at 9:00.",
          "ar":"متجر لوازم قرطاسية خيالي لوما: الطلب ١٢٣ يحتوي على ١٢ دفترًا. اجتماع الاثنين الساعة ٩.",
          "tr":"Hayali kırtasiye Luma: 123 numaralı sipariş 12 defter içeriyor. Pazartesi saat 9'da toplantı.",
          "ru":"Вымышленный магазин канцтоваров Luma: заказ 123 содержит 12 тетрадей. Встреча в понедельник в 9 часов.",
          "uk":"Вигаданий магазин канцтоварів Luma: замовлення 123 містить 12 зошитів. Зустріч у понеділок о 9 годині.",
        }
        rows=[{"case":case,"status":"ok","result":{"text":texts[lang]}}
              for case,op,lang,source in CASES if op=="translate"]
        checked=screen_translation({"cases":rows})
        self.assertTrue(checked["passed"])
        self.assertTrue(checked["manual_review_required"])
        rows[2]["result"]["text"]="Arabic text with numbers 123 12 9"
        checked=screen_translation({"cases":rows})
        self.assertIn("unexpected_script",checked["failures"][0]["reasons"])
