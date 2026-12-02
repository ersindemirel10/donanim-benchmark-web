# PC Donanım, Termal Analiz ve Benchmark Veritabanı

Web Tabanlı Teknolojiler dersi dönem sonu projesi.

Kullanıcılar PC/laptop sistemlerini ve donanım parçalarını kaydedip, farklı ayar profilleriyle (undervolt, güç limiti, fan) yaptıkları benchmark sonuçlarını ve sıcaklık değerlerini karşılaştırabiliyor. Amaç, hangi ayarın hangi sistemde daha iyi performans/sıcaklık verdiğini görmek ve termal darboğaza (throttling) giren testleri otomatik işaretlemek.

## Teknolojiler

- **Backend:** Python, Django, Django REST Framework
- **Kimlik doğrulama:** JWT (djangorestframework-simplejwt)
- **API dokümantasyonu:** Swagger (drf-spectacular)
- **Veritabanı:** SQLite
- **Frontend:** React (Vite), react-router-dom, düz `fetch`

## Klasör yapısı

```
donanim-benchmark-web/
├── backend/
│   ├── config/          # Django proje ayarları ve ana URL'ler
│   ├── benchmark/       # Uygulama: modeller, serializer, view, URL, izinler
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── api.js       # Backend istekleri, token ekleme ve yenileme, hata mesajları
│       ├── auth/        # Oturum yönetimi ve korumalı sayfa
│       └── pages/       # Sayfalar (giriş, hesabım, parçalar, sistemler, profiller, testler, kıyas, yönetim)
└── README.md
```

## Kurulum ve çalıştırma (Windows)

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Sunucu açılınca Swagger sayfası: http://127.0.0.1:8000/api/docs/

Not: `activate` komutundan sonra satırın başında `(venv)` yazmalı.

**Demo verisi (isteğe bağlı):** Sayfalama ve filtrelemeyi bol veriyle görmek için `python manage.py seed_demo` çalıştır (varsayılan 1000 parça, ana demo sisteminde 300 test, 25 küçük sistem; `--components` ve `--runs` ile değişir). Veri `demo` kullanıcısına aittir (şifre `demo12345`), diğer kullanıcıların verisine dokunmaz. Silip yeniden üretmek için `--reset`, onay sorulmasın diye `--yes` eklenir.

**Yönetici hesabı oluşturma:** Yönetici, `is_staff` işaretli kullanıcıdır. İlk yöneticiyi `python manage.py createsuperuser` ile oluştur, sonra arayüzden bu kullanıcıyla giriş yap; menüde **Yönetim** sayfası görünür. Sonraki yöneticileri, Yönetim sayfasındaki Kullanıcılar sekmesinden "Yönetici" kutusunu işaretleyerek yapabilirsin.

### Frontend

Backend açıkken ayrı bir terminalde (Node.js gerekli):

```powershell
cd frontend
npm install
npm run dev
```

Arayüz: http://localhost:5173

Backend CORS ayarı sadece `localhost:5173` ve `127.0.0.1:5173` için açık, o yüzden frontend bu portta çalışmalı. Backend adresi varsayılan olarak `http://127.0.0.1:8000/api`; değiştirmek için `frontend/.env` dosyasına `VITE_API_URL=...` yazılabilir.

**Arayüzde yapılanlar**
- Kayıt, giriş, çıkış. Token'lar tarayıcıda (`localStorage`) saklanır, sayfa yenilenince oturum devam eder. Access token (10 dk) dolunca refresh token ile otomatik yenilenir; o da geçersizse oturum kapanır.
- Hesabım (sağ üstte kullanıcı adına tıklayınca): kullanıcı adı/e-posta güncelleme, şifre değiştirme, hesabı silme (şifre ister).
- Ana sayfa: giriş yapmış kullanıcıya özet paneli gösterir (sistem sayısı, toplam test, son test tarihi ve en yeni 5 sistemin test sayısı çubuğu). Veriyi ayrı bir uç gerektirmeden sistem listesinden hesaplar (en yeni 100 sistem). Giriş yapmamış ziyaretçi sadece tanıtım bölümünü görür.
- Parçalar: kart görünümüyle listelenir (türe göre özellikler, CPU/GPU için TDP çubuğu). Parça eklerken marka popüler markalardan seçilir (CPU: Intel/AMD, GPU: NVIDIA/AMD/Intel, RAM: Corsair/G.Skill/Kingston/Crucial; listede yoksa "Diğer"). Herkes görebilir, giriş yapan ekleyebilir, düzenle/sil sadece parçayı ekleyen kullanıcıya ve yöneticiye görünür.
- Yazılımlar: kategori simgeli satır listesi; test eklerken yazılım bu listeden seçilir. Düzenle/sil sadece ekleyen kullanıcıya ve yöneticiye görünür, hazır (sahipsiz) kayıtları sadece yönetici değiştirebilir.
- Parça formu türe göre değişir: örneğin RAM için çekirdek/TDP/sıcaklık sorulmaz, bellek türü (DDR4/DDR5), hız, bellek ve CL sorulur. RAM'in model adı bu özelliklerden otomatik oluşturulur (örn. `DDR5-6000 CL30 16GB`).
- Sistemler: kart görünümlü liste (parça rozetleri, test sayısı, son test), arama, sıralama ve sayfalama (sayfa başına 12/24/48/96); ekleme (parça seçerek), detay, düzenleme, silme.
- Sistem detayında sekmeler: Genel, Profiller, Testler, Kıyas. Kıyas sekmesinde önce yazılım seçilir (varsayılan: sistemin en çok test ettiği yazılım).
- Testlerde throttle olanlar kırmızı işaretlenir ve sebebi gösterilir. CPU/GPU sıcaklığının yanındaki nokta, değerin parçanın maks. sıcaklığına oranını gösterir (%85 altı yeşil, %85–95 sarı, %95 ve üstü kırmızı). Test sonucunda sadece not düzenlenebilir.
- Kıyas sekmesinde profiller, seçilen yazılımın ortalama skoruna göre yatay çubuklarla karşılaştırılır.
- Parça, yazılım, sistem ve test listelerinde arama, filtre, sıralama ve sayfalama vardır; durum adres çubuğunda tutulur (sayfa yenilenince veya link paylaşılınca korunur). Sıralamada alan seçilir, yön ↑/↓ düğmesiyle değişir; türe özgü alanlar (TDP, sıcaklık sınırı vb.) yalnızca tür seçiliyken sunulur. Parçalar sayfasında ana filtre çubuğunun altında türe göre değişen ek filtre satırı vardır: tür seçilince o türe özel (CPU: marka, çekirdek, boost saat, TDP, sıcaklık sınırı; GPU: marka, VRAM, TDP, sıcaklık sınırı; RAM: marka, bellek türü, kapasite, hız, CL), "Tüm türler"de yalnızca üç türde de bulunanlar (marka, saat/hız). Tür değişince yeni türde olmayan filtreler temizlenir. Kart görünümlü Parçalar ve Sistemler sayfalarında sayfa başına 12/24/48/96 kayıt seçilir (varsayılan 12, 2/3/4 sütunda son satır dolu kalır); diğer listelerde 5/10/20/50/100 (varsayılan 20; 5 ve 10, az kayıtla sayfalamayı göstermek için).
- Yönetim (sadece yöneticide görünür): Özet sekmesinde kullanıcı, parça, yazılım, sistem ve test sayıları, throttle oranı, en çok test edilen yazılımlar ve son kayıt olanlar; Kullanıcılar sekmesinde arama/filtre, kullanıcı düzenleme (yönetici yapma, pasifleştirme) ve silme. Yöneticiler ayrıca herkesin parça ve yazılımını düzenleyip silebilir.
- API'nin döndürdüğü hata mesajları (400, 401, 403, 404, 409) ve başarı mesajları ekranda gösterilir.

## Veri modelleri

| Model | Açıklama |
|-------|----------|
| User | Django'nun hazır kullanıcı modeli |
| Component | Donanım parçası (CPU / GPU / RAM) |
| SystemBuild | Kullanıcının sistemi (laptop / masaüstü), parçalarla çoka-çok ilişkili |
| TuningProfile | Sisteme ait ayar profili (undervolt, güç limiti, fan) |
| BenchmarkSoftware | Benchmark yazılımı / test türü (örn. Cinebench R23 Multi Core, 3DMark Time Spy) |
| BenchmarkRun | Test sonucu (yazılım, skor, sıcaklıklar, saat hızları) |

## Endpoint'ler

Hepsinin başında `/api` var. Tam liste ve canlı deneme için Swagger sayfasına bakın.

**Auth**
| Metot | Adres | Açıklama | Giriş |
|-------|-------|----------|-------|
| POST | `/auth/register/` | Kayıt | Hayır |
| POST | `/auth/login/` | Giriş, JWT token verir | Hayır |
| POST | `/auth/refresh/` | Access token yeniler (refresh token'ın sahibi silinmişse `401`) | Hayır |
| GET, PUT, PATCH, DELETE | `/auth/me/` | Kendi hesabın (cevapta `is_staff` de var): bilgileri gör, kullanıcı adı/e-posta güncelle, hesabı sil (gövdede `password` ister) | Evet |
| POST | `/auth/change-password/` | Şifre değiştir (`old_password`, `new_password`) | Evet |

**Parçalar** (herkese açık katalog, değiştirme/silme ekleyen kullanıcı veya yönetici)
| Metot | Adres | Giriş |
|-------|-------|-------|
| GET, POST | `/components/` | GET hayır, POST evet |
| GET, PUT, PATCH, DELETE | `/components/{id}/` | GET hayır, diğerleri evet |

**Benchmark yazılımları** (herkese açık katalog, değiştirme/silme ekleyen kullanıcı veya yönetici; hazır (sahipsiz) kayıtları sadece yönetici değiştirebilir)
| Metot | Adres | Giriş |
|-------|-------|-------|
| GET, POST | `/software/` | GET hayır, POST evet |
| GET, PUT, PATCH, DELETE | `/software/{id}/` | GET hayır, diğerleri evet |

**Sistemler** (kişisel, sadece sahibi görür ve değiştirir)
| Metot | Adres | Açıklama |
|-------|-------|----------|
| GET, POST | `/builds/` | Kendi sistemlerini listele / ekle |
| GET, PUT, PATCH, DELETE | `/builds/{id}/` | Tek sistem. Cevapta `components` (parça id'leri, yazılırken de bu kullanılır) salt okunur `component_details` (parçaların tam bilgisi), `runs_count` (test sayısı) ve `last_run_at` (son testin zamanı, test yoksa `null`) bulunur |
| GET | `/builds/{id}/compare/?software={id}` | Seçilen yazılım için ayar profillerini kıyasla (`software` zorunlu) |

**Ayar profilleri ve test sonuçları** (sistemin sahibine açık)
| Metot | Adres | Açıklama |
|-------|-------|----------|
| GET, POST | `/builds/{id}/profiles/` | Sistemin profillerini listele / ekle |
| GET, PUT, PATCH, DELETE | `/profiles/{id}/` | Tek profil |
| GET, POST | `/builds/{id}/runs/` | Sistemin test sonuçlarını listele / ekle |
| GET, PUT, PATCH, DELETE | `/runs/{id}/` | Tek test sonucu (güncellemede sadece `notes`) |

**Yönetici** (sadece `is_staff` kullanıcılar; diğerleri `403`)
| Metot | Adres | Açıklama |
|-------|-------|----------|
| GET | `/admin/stats/` | Özet: kullanıcı, parça (türe göre), yazılım, sistem ve test sayıları, throttle oranı, en çok test edilen 5 yazılım, son kayıt olan 5 kullanıcı |
| GET | `/admin/users/` | Kullanıcı listesi (sayfalı): her kullanıcıda sistem, eklediği parça ve yazılım sayısı |
| GET, PATCH, DELETE | `/admin/users/{id}/` | Kullanıcıyı gör, düzenle (`username`, `email`, `is_active`, `is_staff`), sil |

### Sayfalama, filtreleme ve sıralama

Parça, yazılım, sistem ve test listeleri sayfalıdır ve cevap `{count, next, previous, results}` biçimindedir. Sistemin profil listesi sayfalanmaz (sistem başına az sayıda olur ve test formundaki açılır liste hepsini ister). Filtre, arama ve sıralama sorgu parametresiyle yapılır, hepsi backend'de uygulanır; geçersiz değer `400` döner. Sistem listesi varsayılan olarak en yeni önce, test listesi de en yeni önce gelir.

| Parametre | Her listede | Açıklama |
|-----------|-------------|----------|
| `page`, `page_size` | Evet | Sayfa numarası; sayfa başına kayıt (API varsayılanı 20, en fazla 100; arayüz kart sayfalarında 12 ister) |
| `ordering` | Evet | Sıralama alanı, tersi için başına `-` (örn. `-tdp_w`). İzin verilen alanlar Swagger'da yazar |
| `search` | Parça, yazılım, sistem | Parça: marka/model. Yazılım: ad. Sistem: ad/açıklama |
| `type`, `brand`, `memory_type` | Parça | `CPU`/`GPU`/`RAM`; marka (harf duyarsız); RAM bellek türü `DDR4`/`DDR5` |
| `<alan>_min`, `<alan>_max` | Parça | Sayısal alanda alt/üst sınır (dahil): `cores`, `base_clock_mhz`, `boost_clock_mhz`, `tdp_w`, `max_temp_c`, `memory_gb`, `cas_latency` (örn. `tdp_w_max=95&memory_gb_min=8`). Alanı boş olan kayıtlar (RAM'in TDP'si gibi) sınır verilince elenir; sayı değilse `400` |
| `category` | Yazılım | `CPU`/`GPU`/`Genel` |
| `form_factor` | Sistem | `Laptop`/`Masaüstü` |
| `software`, `profile`, `throttled` | Test | Yazılım id, profil id, `true`/`false` |

Örnek: `/components/?type=GPU&search=rtx&ordering=-tdp_w&page=2&page_size=10`

Korumalı endpoint'leri Swagger'da denemek için `login` cevabındaki `access` token'ı sağ üstteki **Authorize** butonuna yapıştır (başına `Bearer` yazma). Access token 10 dakika geçerli.

Dönen durum kodları: `200`, `201`, `204`, `400` (doğrulama hatası), `401` (giriş yok / token geçersiz), `403` (başkasının kaydı), `404`, `409` (kullanıcı adı/e-posta zaten var, ya da silinmek istenen parça bir sistemde kullanılıyor).

## İş kuralları

- **Termal darboğaz tespiti** (`benchmark/services.py`): Test sonucu eklenirken ölçülen en yüksek CPU/GPU sıcaklığı, sistemdeki parçanın `max_temp_c` sınırına ulaştıysa `throttled` ve `throttle_reason` alanlarını backend doldurur. Kullanıcı bu alanları gönderse de dikkate alınmaz.
- **Profil kıyaslama** (`/builds/{id}/compare/?software={id}`): Seçilen yazılımın testleri profile göre gruplanır; her profil için test sayısı, ortalama skor, en yüksek sıcaklıklar ve throttle sayısı. En yüksek ortalama skor üstte. Farklı yazılımların skorları karıştırılmadığı için yazılım seçmek zorunludur (yoksa `400`).
- **Doğrulama:** Undervolt -250 ile 0 mV arasında, güç limiti 0'dan büyük olmalı. Test sonucuna seçilen profil aynı sisteme ait olmalı.
- **Değer sınırları:** Mantıksız değerler reddedilir. Örneğin parçada `max_temp_c` en fazla 150, `tdp_w` en fazla 2000; RAM için CAS gecikmesi (`cas_latency`) 9 ile 70 arası ve bellek türü (`memory_type`) DDR4 veya DDR5; test sonucunda sıcaklıklar en fazla 150, ortam sıcaklığı -50 ile 60 arası, skor 0 veya büyük.
- **Parça türüne göre alanlar:** CPU için baz saat, TDP ve max sıcaklık zorunlu (boost saat ve çekirdek sayısı isteğe bağlı), GPU için TDP, VRAM ve max sıcaklık zorunlu (saatler isteğe bağlı, çekirdek alanı yok). Max sıcaklık zorunludur çünkü throttle tespiti buna dayanır. Saatler girilirse boost, baz saatten küçük olamaz. RAM için hız, kapasite (GB), bellek türü ve CL zorunlu; RAM'de çekirdek, boost, TDP ve max sıcaklık boş olmalı. CPU'da bellek alanları, GPU'da çekirdek, bellek türü ve CL boş olmalı. PUT'ta gönderilmeyen alanlar kayıttaki eski değerinde kalır; arayüz tüm alanları gönderir, Swagger'dan tür değiştirirken ilgisiz alanlar açıkça `null` verilmelidir. Sayısal alanlar en az 1.
- **Kullanımdaki parça:** Bir sistemde kullanılan parçanın türü ve `max_temp_c` değeri değiştirilemez (`409`), çünkü throttle tespiti buna dayanır. Diğer alanlar değişebilir.
- **Silme:** Bir sistemde kullanılan parça silinemez (`409`). Bir test sonucunda kullanılan benchmark yazılımı da silinemez (`409`). Hesap silinirse kullanıcının sistemleri, profilleri ve test sonuçları silinir; parçaları ve eklediği yazılımlar katalogda sahipsiz kalır. Sistem silinirse profilleri ve test sonuçları da silinir. Profil silinirse testleri kalır, profilsiz görünür.
- **Yönetici işlemleri:** Yönetici kendi hesabını silemez, pasifleştiremez ve yöneticilikten çıkaramaz (`409`); böylece sistemde hep en az bir aktif yönetici kalır. Pasif (`is_active=false`) kullanıcı giriş yapamaz ve elindeki token'lar da çalışmaz (`401`). Şifre yönetici ekranından değiştirilmez. Kullanıcı silinince sistemleri (profil ve testleriyle) silinir, parça ve yazılımları sahipsiz kalır. Kullanıcı listesinde `search` (kullanıcı adı/e-posta), `is_staff`, `is_active` ve `ordering` (`id`, `username`, `email`, `date_joined`, `last_login`) kullanılabilir.
- **Sahiplik:** Parçayı ekleyen kullanıcı veya yönetici (`is_staff`), sistemi/profili/test sonucunu sadece sistemin sahibi değiştirebilir.

## Bilinen sınırlamalar

- Token'lar `localStorage`'da saklanır. Basit ve ödev kapsamı için yeterli, ama XSS'e karşı `httpOnly` çerez kadar güvenli değildir.
- `SECRET_KEY` ve `DEBUG` geliştirme ayarlarıdır; gerçek bir sunucuya çıkmadan önce ortam değişkenine taşınmalıdır.
- Throttle (ısıl kısıtlama) bilgisi test sonucu eklenirken hesaplanır. Sistemde kullanılan bir parçanın `max_temp_c` değeri değiştirilemez, ama sistemin parça listesi sonradan değiştirilirse (parça eklenir/çıkarılırsa) eski sonuçlar yeniden hesaplanmaz.
- Profil silinirse o profile ait testler silinmez, profilsiz kalır.
- Giriş denemelerine hız sınırı (throttling) yoktur.
- Kıyas sekmesi, hangi yazılımlarla kaç test yapıldığını bulmak için sistemin testlerini 100'erlik sayfalarla sırayla okur. Yüzlerce test için sorun olmaz, ama binlerce testte istek sayısı artar; kalıcı çözüm bu özeti veren küçük bir backend ucu olurdu.
- Arayüz masaüstü ekranlar için tasarlandı. Dar ekranlarda menü ve filtre çubukları satırlara sarılır; profil, test ve kullanıcı tabloları sayfayı taşırmaz, kendi içinde yatay kaydırılır.
- Listeleri çeken sayfalarda istek/yükleme/hata kodu benzer şekilde tekrar ediyor; ödev boyutunda sade kalsın diye ortak bir veri katmanına (React Query gibi) taşınmadı.
- Silme onayı tarayıcının `window.confirm` penceresiyle yapılıyor.
- Kendi isteğinle çıkış yaptıktan sonra tarayıcının geri tuşuyla korumalı bir sayfaya dönersen, girişten sonra o sayfaya değil ana sayfaya gidilir.

## Durum

Backend ve React arayüzü tamamlandı. Ödevdeki tüm özellikler (kayıt/giriş, yetkilendirme, 5 varlık için CRUD, hata/başarı mesajları, oturum yönetimi) ve hocanın istediği geliştirmeler (sayfalama, filtreleme/sıralama, yönetici paneli, yenilenmiş arayüz) arayüzden de kullanılabiliyor.
