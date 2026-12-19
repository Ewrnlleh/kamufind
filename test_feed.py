import datetime as dt
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import aggregate as agg
from sources import item


class FeedTest(unittest.TestCase):
    def test_merge(self):
        a = item('KADIKÖY (İSTANBUL) BELEDİYE BAŞKANLIĞI', '31 ZABITA MEMURU ALACAK', 'https://example.org/1')
        b = item('İSTANBUL İLİ KADIKÖY BELEDİYE BAŞKANLIĞI', 'ZABITA MEMURU ALIM İLANI', 'https://example.org/2')
        rows = agg.combine({'SBB':[a], 'Yerel Yönetimler':[b]})
        self.assertEqual(len(rows), 1)
        self.assertEqual(len(rows[0]['sources']), 2)
        self.assertEqual(rows[0]['cities'], ['İstanbul'])

    def test_distinct_cities_and_4b(self):
        a = item('Konya Büyükşehir Belediyesi', '4/B Sözleşmeli Personel', 'https://example.org/1')
        b = item('Mersin Büyükşehir Belediyesi', 'Sözleşmeli Personel', 'https://example.org/2')
        rows = agg.combine({'Kariyer Kapısı':[a], 'İlan.gov.tr':[b]})
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]['count'], 0)

    def test_archive_and_error_recovery(self):
        day = dt.date.today()
        with tempfile.TemporaryDirectory() as folder, patch.object(agg,'root',Path(folder)), patch.object(agg,'links',{'SBB':'https://example.org/'}):
            old = item('Kurum','Memur','https://example.org/1',end=str(day-dt.timedelta(days=1)))
            new = item('Kurum','İşçi','https://example.org/2',end=str(day))
            agg.refresh({'SBB':[old,new]})
            agg.refresh({'SBB':[new]})
            agg.refresh({'SBB':[]})
            result=json.loads((Path(folder)/'data.js').read_text(encoding='utf8').removeprefix('window.feed='))
            self.assertEqual(len(result['jobs']),2)
            self.assertTrue(result['status']['SBB']['failed'])
            self.assertEqual(result['jobs'][-1]['url'],old['url'])

if __name__=='__main__':
    unittest.main()
