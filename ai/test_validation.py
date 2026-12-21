import unittest
from dataclasses import dataclass

import pandas as pd

from validation import valideer, tie_break, melding_aantal_binnen_budget


@dataclass
class Pakket:
    pakket: str
    data_mb: int
    minuten: int
    prijs_srd: int


PAKKETTEN = pd.DataFrame({
    "pakket": ["Mini", "Premium Plus"],
    "data_mb": [500, 50000],
    "minuten": [60, 1500],
    "prijs_srd": [35, 600],
})


class TestValidatie(unittest.TestCase):

    def test_geldige_invoer(self):
        r = valideer(3000, 100, 150)
        self.assertTrue(r.geldig)
        self.assertEqual((r.data_mb, r.minuten, r.budget_srd), (3000, 100, 150))

    def test_nul_data_is_geldig(self):
        self.assertTrue(valideer(0, 100, 50).geldig)

    def test_nul_minuten_is_geldig(self):
        self.assertTrue(valideer(100, 0, 50).geldig)

    def test_budget_nul(self):
        r = valideer(100, 100, 0)
        self.assertFalse(r.geldig)
        self.assertEqual(r.foutmelding, "Vul een budget groter dan 0 in.")

    def test_alles_nul(self):
        r = valideer(0, 0, 0)
        self.assertFalse(r.geldig)
        self.assertIn("budget", r.foutmelding)

    def test_data_en_minuten_nul(self):
        self.assertFalse(valideer(0, 0, 50).geldig)

    def test_negatief(self):
        for args in [(-1, 10, 10), (10, -1, 10), (10, 10, -1)]:
            with self.subTest(args=args):
                self.assertFalse(valideer(*args).geldig)

    def test_decimaal_wordt_afgerond(self):
        r = valideer(2500.5, 99.4, 80.2)
        self.assertTrue(r.geldig)
        self.assertEqual((r.data_mb, r.minuten, r.budget_srd), (2501, 99, 80))

    def test_budget_nooit_naar_boven_afgerond(self):
        self.assertEqual(valideer(100, 100, 80.9).budget_srd, 80)

    def test_geen_getal(self):
        self.assertFalse(valideer("abc", 10, 10).geldig)
        self.assertFalse(valideer(None, 10, 10).geldig)

    def test_komma_als_decimaalteken(self):
        self.assertEqual(valideer("2,5", 10, 10).data_mb, 3)

    def test_extreem_hoog_is_geldig_met_melding(self):
        r = valideer(999999, 100, 100, pakketten=PAKKETTEN)
        self.assertTrue(r.geldig)
        self.assertEqual(r.melding, "Geen pakket dekt dit.")

    def test_normale_waarde_geen_melding(self):
        self.assertIsNone(valideer(1000, 100, 100, pakketten=PAKKETTEN).melding)


class TestMeldingAantal(unittest.TestCase):

    def test_drie_of_meer(self):
        self.assertIsNone(melding_aantal_binnen_budget(3))

    def test_twee(self):
        self.assertEqual(melding_aantal_binnen_budget(2),
                         "Er zijn maar 2 pakketten binnen uw budget.")

    def test_nul(self):
        self.assertIn("Geen pakket", melding_aantal_binnen_budget(0))


class TestTieBreak(unittest.TestCase):

    def test_laagste_prijs_wint(self):
        a, b = Pakket("A", 1000, 100, 60), Pakket("B", 1000, 100, 50)
        self.assertEqual(tie_break([a, b], [1.0, 1.0])[0].pakket, "B")

    def test_meeste_data_bij_gelijke_prijs(self):
        a, b = Pakket("A", 1000, 100, 50), Pakket("B", 2000, 100, 50)
        self.assertEqual(tie_break([a, b], [1.0, 1.0])[0].pakket, "B")

    def test_alfabetisch_als_alles_gelijk(self):
        a, b = Pakket("Beta", 1000, 100, 50), Pakket("Alfa", 1000, 100, 50)
        self.assertEqual(tie_break([a, b], [1.0, 1.0])[0].pakket, "Alfa")

    def test_kleinere_afstand_gaat_voor(self):
        a, b = Pakket("A", 1000, 100, 10), Pakket("B", 1000, 100, 99)
        self.assertEqual(tie_break([a, b], [2.0, 1.0])[0].pakket, "B")

    def test_float_ruis_telt_als_gelijk(self):
        a, b = Pakket("A", 1000, 100, 60), Pakket("B", 1000, 100, 50)
        self.assertEqual(tie_break([a, b], [1.0, 1.0000000000001])[0].pakket, "B")


if __name__ == "__main__":
    unittest.main()