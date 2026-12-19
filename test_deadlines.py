import unittest
from deadlines import deadline

class DeadlineTests(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(deadline('Son başvuru tarihi 1 Ocak 2027'),['2027-01-01'])
        self.assertEqual(deadline('Başvuru bitiş tarihi 03.12.2026'),['2026-12-03'])
        self.assertEqual(deadline('Sınav 21.01.2027. Son başvuru tarihi 30.02.2027'),[])
    def test_conflicting_dates(self):
        self.assertEqual(len(deadline('Son başvuru tarihi 02.01.2027. Son başvuru tarihi 1 Ocak 2027')),2)
