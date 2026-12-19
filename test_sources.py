import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit
import sources


class SourceTests(unittest.TestCase):
    def test_turkish_city_query(self):
        def fixture(url):
            if '?' in url:
                self.assertEqual(parse_qs(urlsplit(url).query),{'idId':['cankiri'],'il':['Çankırı']})
                return '<table><tr data-file-url="/ad.pdf"><td>31.12.2030</td><td>Kurum</td></tr></table>'
            return '<g data-count="1" id="cankiri" data-iladi="Çankırı"></g>'+'<g data-count=""></g>'*80
        with patch.object(sources,'get',side_effect=fixture):
            self.assertEqual({j['kind'] for j in sources.iskur()},{'İşçi','Memur'})

    def test_incomplete_map(self):
        with patch.object(sources,'get',return_value='<g data-count="0"></g>'):
            with self.assertRaises(ValueError):
                sources.iskur()

    def test_municipal_pagination(self):
        pages=['<a href="/a">A BELEDİYESİ MEMUR ALIM İLANI</a><a href="/duyurular/2">2</a>',
               '<a href="/b">B BELEDİYESİ MEMUR ALIM İLANI</a>']
        with patch.object(sources,'get',side_effect=pages):
            self.assertEqual(len(sources.municipalities()),2)
