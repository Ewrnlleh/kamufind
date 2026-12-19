# KamuFind

Windows üzerinde Python 3.14 ve Microsoft Edge ile çalışır. Proje klasöründe ilk kurulum ve başlatma için aşağıdaki komutları kullanın.

```powershell
python -m pip install --target .deps -r requirements.txt
python -X utf8 server.py
```

[Yerel site](http://127.0.0.1:8765/) yalnızca bu bilgisayardan erişilebilir. Zamanlanmış tarama yoktur. Arka plandaki kaynak tarayıcısı geçici Edge profilleri kullanır. Sunucu çalışmıyorken son listeyi index.html üzerinden açabilirsiniz.

## Kapsam

- SBB ana sayfa zaman çizelgesi, Kariyer Kapısı RSS akışı ve ilan ayrıntıları ile İŞKUR’un il haritalarındaki kamu memuru ve kurum dışı kamu işçisi ilanları taranır.
- ÖSYM duyurular dizinindeki KPSS ve EKPSS tercihleri, Yerel Yönetimler son 60 günlük duyuru sayfaları, MSB güncel temin takvimi ve Memurlar.net ilan ana sayfası ve yan menüdeki kategorilerin süresi dolmamış ilan sayfaları okunur.
- İlan.gov.tr kategori 8 altındaki kamu ve akademik personel sonuç sayfaları ile son yedi günün Resmî Gazete çeşitli ilanlar bölümündeki 8 MB altı PDF belgelerinin tüm sayfaları taranır. Önceki günlerin sonuçları .gazette klasöründe saklanır. Az metin içeren sayfalarda yerel OCR denenir. Görüntü kalitesi sonuçları etkiler.
- Bağlantılar, unvanlar, tarihler ve kontenjanlar üzerinden yapılan otomatik eşleştirme hata yapabilir. Tekil belgeler ve alt sayfalar okunamadığında sonuçlar eksik kalabilir. Kaynak tamamen başarısız olursa önceki liste korunur.
- Eğitim, KPSS ve unvan verileri ilan genelinde toplanır. Aynı ilanın farklı kadrolarına ait koşullar bir arada görünebilir. Başvuru uygunluğunu ve saatini resmî duyurudan doğrulayın.
- Son günü bilinen ilanlar gün geçince arşivlenir. Başlangıç ve bitiş saatleri hesaba katılmaz. Geçmiş veri ve önbellek cache.json içinde yereldir. Bu dosyayı silmek arşivi sıfırlar.
- Kayıtlar ve bildirim tercihi tarayıcıya özeldir. Sayfa açıkken beş dakikada bir değişiklik kontrol edilir. Yeni kayıtlar için masaüstü bildirimi tarayıcı izni gerektirir.

## Testler

```powershell
python -X utf8 -m unittest test_feed
python -X utf8 smoke.py
```

İkinci komut çalışan sunucuda güncel örnek verilerle Edge testi yapar. Örnek ilanlar değişirse test aramalarını güncelleyin.

## GitHub Pages

https://ewrnlleh.github.io/kamufind/ adresi main dalının kök dizininden sunulur. Yalnızca statik ön yüz, harita, lisans, logolar ve data.js paylaşılır. Sunucu kodunu, geçici dosyaları veya tarama önbelleğini bu herkese açık depoya eklemeyin.

Yerel paket üretmek için `python build_pages.py`, Edge ile sınamak için `python -X utf8 test_pages_local.py` çalıştırın.

Bildirimler tarayıcıya özeldir. Filtrelerinizi ayarlayıp Bu aramayı takip et seçeneğini kullanın. Kayıtlı birden fazla aramadan herhangi biriyle eşleşen yeni ilanlar için bildirim alabilirsiniz. Son 3 gün bugünü ve sonraki üç takvim gününü içerir.
## Elle tarama

[GitHub Actions'ta ilanları güncelle](https://github.com/Ewrnlleh/kamufind-scanner/actions/workflows/scan.yml) sayfasında Run workflow menüsünü açın. main dalı seçiliyken test kutusunu boş bırakıp Run workflow düğmesine basın. Kaynak durumları çalışma özetindedir. Yayını https://github.com/Ewrnlleh/kamufind/actions üzerinden kontrol edin.

Bu klasördeki .scanner ayrı bir özel Git deposudur. GitHub'dan tarama yaptıktan sonra yeni değişiklik yapmadan önce iki depoda da güncel sürümü kontrol edin. Masaüstü sürümündeki data.js GitHub'dan kendiliğinden yenilenmez.

