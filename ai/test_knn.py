import unittest

from knn_engine import aanbevelen


class TestKNN(unittest.TestCase):

    def test_drie_aanbevelingen(self):
        resultaat = aanbevelen(3000, 150, 100)

        self.assertEqual(len(resultaat.top3), 3)

    def test_binnen_budget(self):
        resultaat = aanbevelen(3000, 150, 100)

        for pakket in resultaat.top3:
            self.assertLessEqual(pakket.prijs_srd, 100)

        self.assertTrue(resultaat.binnen_budget)

    def test_een_pakket(self):
        resultaat = aanbevelen(3000, 150, 50)

        self.assertEqual(len(resultaat.top3), 1)
        self.assertEqual(resultaat.top3[0].pakket, "Mini")
        self.assertIsNotNone(resultaat.waarschuwing)

    def test_twee_pakketten(self):
        resultaat = aanbevelen(3000, 150, 55)

        self.assertEqual(len(resultaat.top3), 2)
        self.assertIsNotNone(resultaat.waarschuwing)

    def test_geen_pakketten(self):
        resultaat = aanbevelen(3000, 150, 20)

        self.assertEqual(len(resultaat.top3), 0)
        self.assertFalse(resultaat.binnen_budget)
        self.assertIsNotNone(resultaat.waarschuwing)

    def test_goedkoopste_info(self):
        resultaat = aanbevelen(3000, 150, 20)

        self.assertIsNotNone(resultaat.goedkoopste_info)
        self.assertEqual(resultaat.goedkoopste_info.pakket, "Mini")
        self.assertEqual(resultaat.goedkoopste_info.prijs_srd, 35)
        self.assertEqual(resultaat.top3, [])

    def test_aantal_redenen(self):
        resultaat = aanbevelen(3000, 150, 100)

        self.assertEqual(
            len(resultaat.reden_per_pakket),
            len(resultaat.top3)
        )

    def test_exact_budget(self):
        resultaat = aanbevelen(500, 60, 35)

        self.assertEqual(len(resultaat.top3), 1)
        self.assertEqual(resultaat.top3[0].prijs_srd, 35)

    def test_hoog_budget(self):
        resultaat = aanbevelen(3000, 150, 1000)

        self.assertEqual(len(resultaat.top3), 3)
        self.assertTrue(resultaat.binnen_budget)

    def test_knn_volgorde(self):
        resultaat = aanbevelen(3000, 150, 100)

        namen = []

        for pakket in resultaat.top3:
            namen.append(pakket.pakket)

        self.assertEqual(
            namen,
            ["Basis Plus", "Midden", "Studentenpakket"]
        )


if __name__ == "__main__":
    unittest.main()