# AI LEAD HUNTER
## Yapay Zekâ Destekli Müşteri Bulma ve Satış Otomasyonu

**Proje sürümü:** 1.1
**Hedef pazar:** Türkiye
**Hedef müşteri:** Küçük ve orta ölçekli işletmeler (KOBİ)
**Otomasyon altyapısı:** n8n
**Veritabanı:** PostgreSQL
**Dağıtım:** Docker Compose
**Arayüz dili:** Türkçe
**Kullanıcı:** Tek kişi (freelancer, şirketi yok)

---

# SÜRÜM 1.1 KAPSAMI (bu bölüm metnin geri kalanından önceliklidir)

İlk sürümde sistem **hiçbir mesajı kendisi göndermez.** Firmayı bulur, inceler, puanlar, LinkedIn mesaj taslağı hazırlar. Kullanıcı kişiyi LinkedIn'de kendisi bulur, taslağı okuyup **elle gönderir** ve sonucu panelde işaretler.

| Sürüm 1.1'de var | Ertelendi (sürüm 2, Ek A) |
|---|---|
| Firma keşfi (OpenStreetMap ve CSV) | Otomatik e-posta gönderimi |
| Web sitesi inceleme | Uygunluk kapısı (Compliance Gate), İYS |
| AI analizi ve puanlama | SMTP / IMAP, bounce ve yanıt otomasyonu |
| LinkedIn mesaj taslağı | |
| Elle takip paneli, günlük/haftalık rapor | |

Alınan kararlar:

- **LinkedIn:** Otomatik veri çekme, bağlantı isteği veya mesaj gönderimi yoktur. Sistem LinkedIn sunucularına istek atmaz; yalnızca kullanıcının tıklayacağı bir arama bağlantısı gösterir.
- **Keşif kaynağı:** OpenStreetMap (Overpass API, ODbL atfı ile) ve kullanıcının yüklediği CSV. Google Places ana kaynak değildir; içeriğinin kalıcı saklanması kısıtlıdır.
- **Karar vericiler:** AI hedef pozisyonu önerir, kişiyi kullanıcı elle girer.
- **Tek workflow:** Bölüm 6 ve 10'daki ayrı workflow dosyaları yerine bütün aşamalar tek bir **AI Lead Hunter** workflow'undadır.
- **AI:** OpenAI `gpt-4o-mini` (14 Ocak 2027'de kapatılacak). Günde en fazla 10 analiz ve 5 taslak; puan eşiği 50.
- **İki metin:** AI her firmaya en fazla 200 karakterlik bağlantı notu yazar; kabul sonrası sabit mesaj (`FOLLOWUP_MESSAGE`) elle gönderilir.
- **Hedef bölge:** Şimdilik yalnızca Ankara (günde en fazla 10 yeni firma). Ankara'dan müşteri bulunduktan sonra 81 ile geçilecek (bütün iller her aramada birlikte, il başına en fazla 3 yeni firma).
- **Hedef kitle:** Küçük ve orta ölçekli işletmeler (üretim yerleri, petshop, veteriner, dükkan, küçük ofis). Büyük şirket, zincir, kamu ve üniversite birimleri hedef dışıdır.
- **Tek temas:** Bir firma için yalnızca bir temas kaydı açılır; "ilgilenmiyor" denen firma tekrar listeye gelmez. İkisi de veritabanı seviyesinde uygulanır.
- **Çalışma yeri:** Kullanıcının kendi bilgisayarı (Windows, Docker). Sunucuya taşınabilir.
- **Gönderici kimliği:** Şirket unvanı veya MERSİS zorunlu alan değildir; kişi adı ve kısa tanıtım yapılandırılır.

---

# 1. PROJENİN AMACI

AI Lead Hunter, Türkiye'deki işletmeleri otomatik olarak araştıran, potansiyel müşterileri bulan, yapay zekâ ile analiz eden, satın alma ihtimali yüksek firmaları belirleyen ve kullanıcının elle göndereceği kişiselleştirilmiş mesaj taslağını hazırlayan bir müşteri bulma sistemidir.

Sistemin temel amacı, şirketimize yeni müşteriler kazandırmaktır.

Sistem yalnızca e-posta adresi toplamayacak. Firmaların faaliyetlerini ve ihtiyaçlarını inceleyerek hangi hizmetimizi satın alma ihtimallerinin daha yüksek olduğunu belirleyecek.

## Satacağımız hizmetler

1. Özel yazılım geliştirme.
2. Yapay zekâ ajanları geliştirme.
3. AI chatbot sistemleri.
4. İş süreçleri otomasyonu.
5. API geliştirme ve entegrasyon.
6. Mevcut yazılımların entegrasyonu.
7. Şirketlere özel otomasyon sistemleri.

Sistem bütün bu hizmetleri potansiyel müşterilere uygun şekilde önerebilmelidir.

# 2. HEDEF MÜŞTERİ PROFİLİ

Hedefimiz Türkiye'de faaliyet gösteren küçük ve orta ölçekli işletmelerdir.

Tek bir sektöre bağlı kalınmamalıdır.

Araştırılabilecek sektörler:

- Üretim ve sanayi.
- E-ticaret.
- Lojistik ve taşımacılık.
- İnşaat.
- Otomotiv.
- Makine ve ekipman.
- Sağlık hizmetleri.
- Eğitim.
- Turizm.
- Toptan ve perakende ticaret.
- Danışmanlık.
- Hizmet sektörü.

Sistem farklı sektörlerdeki otomasyon ve yazılım ihtiyaçlarını tespit edebilmelidir.

## 2.1. Hedeflenecek karar vericiler

LinkedIn ve diğer uygun kaynaklarda aşağıdaki pozisyonlar araştırılmalıdır:

- Şirket sahibi.
- Kurucu ortak.
- CEO.
- Genel müdür.
- Yönetici.
- IT müdürü.
- Bilgi işlem yöneticisi.
- Teknoloji yöneticisi.
- Operasyon müdürü.
- Dijital dönüşüm yöneticisi.
- Üretim müdürü.
- İş geliştirme yöneticisi.

Yalnızca teknik yöneticilere odaklanma. Şirket sahipleri ve genel müdürler de önemli hedef kitlelerimizdir.

Bir firmada birden fazla uygun karar verici bulunabilir. Aynı firmadaki kişilere kontrolsüz şekilde tekrar tekrar iletişim gönderilmemelidir.

# 3. MÜŞTERİ BULMA KAYNAKLARI

Sistem birden fazla kaynaktan yararlanmalıdır.

Tek bir platforma bağımlı kalmamalıdır.

## 3.1. LinkedIn

LinkedIn, müşteri keşfi için önemli kaynaklardan biri olacaktır.

Araştırılacak bilgiler:

- Şirket adı.
- Şirket web sitesi.
- Şirketin faaliyet alanı.
- Şirketin konumu.
- Şirket büyüklüğü.
- İlgili karar verici pozisyonları.
- Kamuya açık profesyonel profil bilgileri.
- Uygun ve hukuka uygun şekilde elde edilmiş kurumsal iletişim bilgileri.

LinkedIn araştırmasında aşağıdaki hedefler kullanılmalıdır:

- Türkiye'deki şirketler.
- KOBİ profiline uyan işletmeler.
- Şirket sahipleri.
- Kurucular.
- Genel müdürler.
- IT yöneticileri.
- Operasyon yöneticileri.
- Dijital dönüşüm yöneticileri.

### LinkedIn kullanım kuralları

LinkedIn'in kullanım şartlarına ve teknik politikalarına uyulmalıdır.

- İzinsiz profil scraping yapılmamalıdır.
- Platformun erişim engelleri aşılmamalıdır.
- Yetkisiz otomatik bağlantı isteği gönderilmemelidir.
- İzinsiz otomatik mesaj gönderilmemelidir.
- Kullanıcı hesabı riske atılmamalıdır.
- Resmi API veya izin verilen entegrasyonlar önceliklendirilmelidir.
- Otomatik veri toplama yerine gerektiğinde kullanıcı tarafından sağlanan veya izinli yöntemlerle elde edilen veriler kullanılmalıdır.

LinkedIn'den otomatik veri alma özelliği ancak resmi dokümantasyon ve platform izinleri doğrulandıktan sonra geliştirilmelidir.

Sistemin LinkedIn entegrasyonu bulunmayan durumlarda çalışmaya devam edebilmesi gerekir.

## 3.2. Google Maps ve işletme kaynakları

Firma keşfinde kullanılabilecek diğer kaynaklar:

- Google Maps / Places API.
- İşletme rehberleri.
- Sektörel firma dizinleri.
- Resmi şirket web siteleri.
- Kullanım koşulları uygun arama API'leri.

Her kayıt için kaynağın URL'si ve verinin toplandığı tarih saklanmalıdır.

## 3.3. Firma web siteleri

Firma web siteleri AI analizinin ana veri kaynaklarından biri olacaktır.

İncelenecek alanlar:

- Hakkımızda.
- Hizmetler.
- Ürünler.
- İletişim.
- Kariyer.
- Teknoloji ve kullanılan sistemler hakkında kamuya açık bilgiler.

Web sitesinde bulunan bilgilerden şirketin faaliyetleri ve olası yazılım ihtiyaçları çıkarılmalıdır.

# 4. SİSTEMİN GENEL ÇALIŞMA AKIŞI

Sistem aşağıdaki sırayla çalışmalıdır:

1. Hedef firma araştırması başlatılır.
2. Uygun kaynaklardan şirketler keşfedilir.
3. Şirket kayıtları veritabanına kaydedilir.
4. Mükerrer ve dışlanmış firma kontrolü yapılır.
5. Firma web sitesi ve faaliyetleri incelenir.
6. AI firma analizi gerçekleştirilir.
7. Potansiyel müşteri puanı hesaplanır.
8. Önerilen hizmet ve hedef pozisyon belirlenir.
9. Uygun aday için LinkedIn mesaj taslağı hazırlanır.
10. Kullanıcı taslağı okur, kişiyi LinkedIn'de bulur ve elle gönderir.
11. Kullanıcı sonucu panelde işaretler.
12. Günlük ve haftalık rapor oluşturulur.

Her aşama ayrı ayrı izlenebilmelidir.

Bir workflow hata verdiğinde diğer workflow'lar gereksiz yere bozulmamalıdır.

# 5. TEKNOLOJİ MİMARİSİ

Kullanılacak teknolojiler:

| Teknoloji | Görevi |
|---|---|
| n8n | Otomasyon merkezi |
| PostgreSQL | Veritabanı |
| Docker | Uygulama ortamı |
| Docker Compose | Servis yönetimi |
| AI API | Firma analizi ve metin oluşturma |
| HTTP Request | Dış servis entegrasyonları |

İlk sürümde gereksiz servisler ve karmaşık mimari oluşturma.

Öncelik kolay yönetilebilir, güvenli ve geliştirilebilir bir sistemdir.

AI tarafında günlük analiz ve e-posta oluşturma işlemleri için ekonomik bir model tercih edilmelidir.

Model sağlayıcısı ve modeli yapılandırılabilir olmalıdır. API anahtarları kod içerisinde tutulmamalıdır.

# 6. N8N WORKFLOW MİMARİSİ

Tüm işlemleri tek bir büyük workflow içerisine koyma.

Her işlevi ayrı workflow olarak geliştir.

## WF-01: Company Discovery

Görevleri:

- Zamanlanmış olarak çalışmak.
- Hedef sektör ve şehirleri belirlemek.
- OpenStreetMap, CSV ve diğer izinli kaynaklardan firma keşfetmek. LinkedIn'e otomatik istek atılmaz.
- Şirket bilgilerini toplamak.
- Firma adını ve web sitesini normalize etmek.
- Mükerrer kayıtları kontrol etmek.
- Yeni firmaları veritabanına kaydetmek.

Başlangıç hedefi günlük 10–20 firma araştırmasıdır.

Bu değer yapılandırılabilir olmalıdır.

## WF-02: Company Enrichment

Görevleri:

- Firma web sitesini incelemek.
- Şirketin faaliyet alanını belirlemek.
- Ürün ve hizmetlerini çıkarmak.
- Şehir ve sektör bilgisini doğrulamak.
- Uygun kurumsal iletişim bilgilerini toplamak.
- Kaynak URL'lerini kaydetmek.
- Veri güvenilirliğini değerlendirmek.

Kaynağı bulunmayan bilgileri kesin gerçek olarak kaydetme.

## WF-03: Decision Maker Discovery

Sürüm 1.1'de ayrı bir otomasyon workflow'u yoktur.

- AI analizi hedeflenecek pozisyonları önerir.
- Panel, kullanıcının tıklayacağı bir LinkedIn arama bağlantısı gösterir.
- Kullanıcı bulduğu kişiyi (pozisyon, isteğe bağlı ad, kaynak bağlantısı) panelden elle girer.

Bir kişinin şirketle ilişkisinin güncel olduğu doğrulanamıyorsa bu durum belirtilmelidir.

Kişisel iletişim bilgileri tahmin edilmemelidir.

Elle girilse de karar verici bilgisi kişisel veridir (KVKK): yalnızca gerekli alanlar saklanır ve silme yolu sağlanır.

## WF-04: AI Lead Analysis

AI her firmayı analiz etmelidir.

Analiz soruları:

- Firma ne iş yapıyor?
- Hangi sektörde faaliyet gösteriyor?
- Hangi süreçleri otomatikleştirilebilir?
- AI chatbot ihtiyacı olabilir mi?
- Özel yazılım ihtiyacı olabilir mi?
- API entegrasyonuna ihtiyaç duyabilir mi?
- Hangi hizmetimiz daha uygun?
- Firmanın potansiyel müşteri olma ihtimali ne kadar?
- Bu değerlendirmeyi destekleyen kanıtlar neler?

AI çıktısı yapılandırılmış JSON olmalıdır.

Örnek:

{
  "company_summary": "Üretim sektöründe faaliyet gösteren işletme",
  "sector": "Üretim",
  "possible_needs": [
    "Üretim süreçlerinin otomasyonu",
    "Raporlama sistemi",
    "Yapay zekâ destekli müşteri hizmetleri"
  ],
  "recommended_services": [
    "Özel yazılım",
    "İş süreçleri otomasyonu"
  ],
  "evidence": [
    "Şirketin web sitesinde bulunan faaliyet açıklaması"
  ],
  "evidence_urls": [],
  "confidence": 0.85,
  "lead_score": 85,
  "score_reason": "..."
}

AI, doğrulanmış bilgi ile varsayımı birbirinden ayırmalıdır.

Web sitesinde olmayan özellikleri firmaya atfetmemelidir.

## WF-05: Lead Qualification

Potansiyel müşteriler puanlanmalıdır.

Başlangıç puanlama sistemi:

| Kriter | Puan |
|---|---:|
| Otomasyon fırsatı | 25 |
| AI ve chatbot fırsatı | 25 |
| Özel yazılım ve entegrasyon fırsatı | 20 |
| Hedef KOBİ profiline uygunluk | 15 |
| Bilgi güvenilirliği | 15 |
| Toplam | 100 |

70 ve üzeri puan alan firmalar öncelikli aday olarak belirlenebilir.

Puanlama eşiği değiştirilebilir olmalıdır.

Puan tek başına iletişim izni anlamına gelmez.

## WF-07: Message Draft (LinkedIn)

Puan eşiğini geçen, dışlanmamış ve daha önce temas kaydı açılmamış firmalar için mesaj taslağı hazırlanır.

Taslak:

- Türkçe, profesyonel, kısa ve anlaşılır olmalı (en fazla 600 karakter).
- Firmanın faaliyet alanına özel olmalı.
- Önerilen hizmetin faydasını açıklamalı.
- Gerçek olmayan referans, iddia veya yanıltıcı ifade içermemeli.
- Gönderen kişinin kimliğini doğru belirtmeli.
- Kullanılan firma bilgisi ve kişiselleştirme gerekçesi kaydedilmeli.

Sistem taslağı göndermez.

## WF-11: Panel

Kullanıcı adı ve parola korumalı, tek sayfalık takip ekranı.

- Taslakları listeler.
- Durum işaretletir: gönderildi, cevap geldi, ilgileniyor, görüşme, ilgilenmiyor, atla.
- Karar verici girişi alır.
- Otomasyonu durdurup başlatır.
- Son rapor ve hataları gösterir.

(WF-06, WF-08 ve WF-09 sürüm 2'ye ertelenmiştir; bkz. Ek A.)

## WF-10: Reporting

Günlük ve haftalık rapor oluştur.

Raporlarda şu bilgiler bulunmalıdır:

- Bulunan firma sayısı.
- İncelenen firma sayısı.
- Analiz edilen firma sayısı.
- Puanı eşik üzerindeki firma sayısı.
- Oluşturulan taslak sayısı.
- Elle gönderildiği işaretlenen mesaj sayısı.
- Gelen cevap, ilgilenen, görüşme ve ilgilenmeyen sayıları.
- AI çağrısı ve token kullanımı.
- Workflow hatası sayısı.

# 7. VERİTABANI TASARIMI

PostgreSQL kullanılmalıdır.

Aşağıdaki tablolar oluşturulmalıdır:

## companies

- id
- company_name
- website
- sector
- city
- company_size
- description
- source_url
- source_name
- created_at
- updated_at

## contacts

- id
- company_id
- full_name
- job_title
- linkedin_url
- business_email
- source_url
- verification_status
- created_at
- updated_at

## lead_analysis

- id
- company_id
- analysis_json
- possible_needs
- recommended_services
- lead_score
- confidence
- analysis_model
- created_at

## outreach

- id
- company_id
- contact_id
- channel
- draft_text
- target_role
- personalization_reason
- status (draft, sent, replied, interested, meeting, not_interested, skipped)
- sent_at
- created_at
- updated_at

## suppression_list

- id
- company_name_key
- domain
- reason
- source
- created_at

Yardımcı tablolar: app_settings, ai_usage, workflow_errors, reports, panel_tokens, schema_migrations.

Gerekli foreign key, unique constraint ve index yapıları oluşturulmalıdır.

Mükerrer firmalar, aynı firmaya ikinci temas ve dışlanan firmaya yeni temas veritabanı seviyesinde engellenmelidir.

Tarih alanları UTC olarak saklanmalı, kullanıcıya gösterilirken uygun saat dilimine dönüştürülmelidir.

Veri saklama ve silme politikaları belgelenmelidir.

# 8. GÜVENLİK

Sistem internete bağlı çalışabileceği için güvenlik önceliklidir.

Zorunlu önlemler:

1. API anahtarları kaynak koduna yazılmamalı.
2. Şifreler environment variables veya n8n Credentials içinde saklanmalı.
3. Güçlü ve benzersiz n8n şifreleri kullanılmalı.
4. N8N_ENCRYPTION_KEY güçlü ve rastgele oluşturulmalı.
5. PostgreSQL doğrudan internete açılmamalı.
6. n8n yönetim paneline erişim sınırlandırılmalı.
7. Uzaktan erişim gerekiyorsa HTTPS kullanılmalı.
8. Docker ağları ayrıştırılmalı.
9. En az yetki prensibi uygulanmalı.
10. Loglarda API anahtarı ve hassas bilgiler tutulmamalı.
11. Veritabanı yedekleri düzenli alınmalı.
12. Yedekten geri yükleme test edilmelidir.
13. Servisler ve Docker imajları güncel tutulmalıdır.
14. Başarısız işlemler ve şüpheli aktiviteler loglanmalıdır.
15. Otomasyonu tek noktadan durdurma mekanizması bulunmalıdır.

n8n ve PostgreSQL servisleri için kalıcı Docker volume kullanılmalıdır.

# 9. DOCKER VE SUNUCU

Proje Docker Compose ile çalışmalıdır.

İlk sürümde temel servisler:

- n8n
- PostgreSQL

Gerekirse daha sonra reverse proxy ve ek servisler eklenebilir.

Sunucu ortamı:

- Windows 10/11.
- 8 GB RAM.
- Docker kurulu.
- İnternet bağlantısı mevcut.
- 1–5 eş zamanlı kullanıcı hedefi.

Sistem kaynakları verimli kullanılmalıdır.

Docker Compose dosyası hazırlanmalıdır.

Veritabanı ve n8n verileri container silindiğinde kaybolmamalıdır.

Kurulum, başlatma, durdurma, güncelleme ve yedekleme adımları README dosyasında anlatılmalıdır.

Sunucu paylaşımı ve uzaktan erişim kararı yapılandırılabilir olmalıdır. Güvenlik değerlendirmesi yapılmadan yönetim panelini internete açma.

# 10. PROJE KLASÖR YAPISI

```
ai-lead-hunter/
├── docker-compose.yml
├── docker-compose.test.yml
├── .env.example
├── .gitignore
├── README.md
├── database/
│   ├── init.sql
│   ├── migrate.sh
│   └── migrations/
├── n8n/
│   ├── bootstrap.sh
│   ├── build.mjs          (workflow JSON'larını üretir)
│   ├── code/              (Code node kaynakları)
│   └── workflows/
│       ├── wf-00-error-handler.json
│       ├── wf-01-company-discovery.json
│       ├── wf-01b-csv-import.json
│       ├── wf-02-company-enrichment.json
│       ├── wf-04-ai-lead-analysis.json
│       ├── wf-05-lead-qualification.json
│       ├── wf-07-message-draft.json
│       ├── wf-10-reporting.json
│       └── wf-11-panel.json
├── scripts/               (kurulum, yedek, geri yükleme)
├── tests/
├── docs/
│   ├── architecture.md
│   ├── compliance.md
│   ├── deployment.md
│   └── operations.md
└── backups/
```

Gereksiz klasör ve servis ekleme.

# 11. ENVIRONMENT VARIABLES

`.env.example` dosyasını oluştur. Başlıca değişkenler:

- Veritabanı: `POSTGRES_PASSWORD`, `APP_DB_PASSWORD`, `N8N_DB_PASSWORD`
- n8n: `N8N_ENCRYPTION_KEY`, `N8N_PORT`
- Panel: `PANEL_USER`, `PANEL_PASSWORD`
- AI: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`
- Metinler: `SENDER_INTRO`, `FOLLOWUP_MESSAGE`
- Hedef ve limitler: `DISCOVERY_CITIES=Ankara`, `DISCOVERY_PER_CITY_LIMIT=10`, `DAILY_ANALYSIS_LIMIT=10`, `DAILY_DRAFT_LIMIT=5`, `MINIMUM_LEAD_SCORE=50`

Gerçek API anahtarlarını hiçbir zaman `.env.example` içine yazma.

`.env` dosyası Git'e gönderilmemelidir.

# 12. HATA YÖNETİMİ VE İZLEME

Her workflow için:

- Hata yakalama.
- Hata loglama.
- Sınırlı tekrar deneme.
- Başarısız işlem takibi.
- Bildirim mekanizması.

oluşturulmalıdır.

Aynı işlem iki kez çalıştırıldığında mükerrer firma, analiz veya taslak oluşmamalıdır.

API limitlerine uyulmalıdır.

İşlem hataları sessizce geçiştirilmemelidir.

Global `automation_paused` ayarı oluştur. Aktif olduğunda hiçbir zamanlanmış iş çalışmamalı.

# 13. GELİŞTİRME AŞAMALARI

Projeyi aşamalı olarak geliştir.

## Aşama 1: Altyapı

- Proje klasörlerini oluştur.
- Docker Compose dosyasını hazırla.
- n8n ve PostgreSQL servislerini çalıştır.
- Kalıcı volume yapılandırmasını yap.
- Bağlantıları test et.

## Aşama 2: Veritabanı

- Tabloları oluştur.
- Foreign key yapılarını kur.
- Index ve unique constraint ekle.
- Migration sistemi oluştur.

## Aşama 3: Firma keşfi

- İlk veri kaynaklarını entegre et.
- Firma keşif workflow'unu oluştur.
- Mükerrer kayıt kontrolünü test et.
- Kaynak takibini uygula.

## Aşama 4: AI analizi

- AI API bağlantısını oluştur.
- Firma analizi workflow'unu geliştir.
- JSON çıktısını doğrula.
- Puanlama sistemini test et.
- Model maliyetini ve kullanımını izle.

## Aşama 5: Mesaj taslağı ve takip paneli

- Taslak workflow'unu oluştur.
- Panelden durum ve karar verici girişini sağla.
- İkinci temas ve dışlama kurallarını test et.

## Aşama 6: (Sürüm 2'ye ertelendi)

E-posta kanalı; bkz. Ek A.

## Aşama 7: Raporlama ve izleme

- Günlük rapor oluştur.
- Haftalık rapor oluştur.
- Hata bildirimlerini ekle.
- Temas sonuçlarını takip et.
- Otomasyonu durdurma ayarını test et.

## Aşama 8: Pilot kullanım

- Önce test verileriyle çalıştır.
- Gerçek firmaları kontrollü şekilde analiz et.
- Mesaj taslaklarının doğruluğunu elle kontrol et.
- Sınırlı pilot başlat.
- Sonuçları ölç.
- Hataları düzelt.
- Kademeli olarak genişlet.

# 14. TEST VE KABUL KRİTERLERİ

Sürüm 1.1 tamamlandığında aşağıdaki koşullar sağlanmalıdır:

1. Docker Compose sorunsuz çalışmalı.
2. n8n ve PostgreSQL bağlantısı kurulmalı.
3. Veriler container yeniden başlatıldığında korunmalı.
4. Firma keşfi çalışmalı.
5. Mükerrer firma kayıtları engellenmeli.
6. Firma kaynakları saklanmalı.
7. AI analizleri yapılandırılmış JSON üretmeli.
8. AI kanıtsız bilgileri gerçek gibi sunmamalı (alıntısı site metninde bulunmayan kanıt kaydedilmemeli).
9. Lead score hesaplanmalı.
10. Karar verici kayıtları kaynaklarıyla saklanmalı.
11. Hiçbir workflow `linkedin.com` adresine istek atmamalı.
12. Aynı firmaya ikinci temas kaydı açılamamalı.
13. "İlgilenmiyor" işaretlenen firma tekrar listeye gelmemeli.
14. Otomasyonu durdurma ayarı çalışmalı.
15. Günlük rapor oluşturulmalı.
16. Yedekleme ve geri yükleme test edilmeli.
17. API anahtarları kaynak kodunda bulunmamalı.

E-posta ile ilgili kriterler (uygunluk kapısı, suppression ile gönderim engeli, mükerrer gönderim, gönderim logu) sürüm 2'ye ertelenmiştir.

# 15. CLAUDE İÇİN GELİŞTİRME TALİMATLARI

Bu doküman projenin ana teknik şartnamesidir.

Projeyi sıfırdan oluştururken aşağıdaki kurallara uy:

1. Önce mimariyi ve klasör yapısını oluştur.
2. Ardından Docker altyapısını hazırla.
3. Sonra veritabanı tablolarını ve migration dosyalarını oluştur.
4. Workflow'ları küçük ve bağımsız parçalar halinde geliştir.
5. Her aşamadan sonra test gerçekleştir.
6. Çalışmayan kodu tamamlanmış olarak gösterme.
7. Gerçek olmayan API endpointleri uydurma.
8. Doğrulanmamış LinkedIn API erişimi varmış gibi davranma.
9. Gerçek olmayan hukuki onay veya izin kayıtları oluşturma.
10. API anahtarlarını ve şifreleri kod içine yazma.
11. n8n workflow JSON dosyaları içe aktarılabilir olmalı.
12. SQL dosyaları tekrar çalıştırma ve migration mantığı açısından güvenli olmalı.
13. Hataları ve kurulum adımlarını README dosyasına yaz.
14. Testler için sahte firma ve iletişim verileri kullan.
15. Gerçek kişilere izinsiz iletişim gönderme.
16. Sürüm 1.1'de hiçbir otomatik gönderim özelliği ekleme.
17. Hukuki kontrol mekanizmasını atlatılabilir şekilde tasarlama.
18. Gereksiz teknoloji ve karmaşıklık ekleme.
19. Kodları modüler ve bakımı kolay şekilde yaz.
20. Projenin sonunda tüm dosyaların ve test sonuçlarının listesini sun.

Bir entegrasyon için gerekli API anahtarı veya hesap erişimi yoksa entegrasyonu uydurma. Bunun yerine gerekli kullanıcı yapılandırmasını ve kurulum adımlarını açıkla.

Eksik yapılandırma varsa sistemi güvenli biçimde durdur.

# 16. PROJENİN TEMEL PRENSİBİ

Bu sistemin başarısı çok sayıda e-posta göndermekle ölçülmemelidir.

Önemli olan:

- Doğru firmayı bulmak.
- Doğru karar vericiyi belirlemek.
- Gerçek bir iş ihtiyacını tespit etmek.
- Uygun hizmeti önermek.
- Hukuka uygun iletişim kurmak.
- Olumlu satış fırsatları oluşturmaktır.

Kalite, güvenlik, doğruluk ve sürdürülebilirlik gönderim hacminden daha önemlidir.

**Son hedef (sürüm 1.1):** Minimum manuel çalışma ile Türkiye'deki potansiyel müşterileri keşfeden, analiz eden, sınıflandıran ve kullanıcının elle göndereceği mesajları hazırlayan bir AI Lead Hunter sistemi geliştirmek.

---

# EK A — ERTELENEN (SÜRÜM 2): E-POSTA KANALI

Bu ek sürüm 1.1'de **uygulanmaz**. E-posta kanalı, İYS durumu netleşip hukuki inceleme yapıldıktan sonra eklenecektir. Canlı gönderim kullanıcı onayı olmadan açılmayacaktır.

## WF-06: Compliance Gate

Bu workflow e-posta gönderiminden önce zorunlu olarak çalışmalıdır.

Türkiye'deki 6563 sayılı Kanun, ilgili yönetmelikler, İYS ve KVKK yükümlülükleri dikkate alınmalıdır.

Kontrol edilecek konular:

- Alıcının tacir veya esnaf statüsü.
- Önceden onay gerekip gerekmediği.
- Uygulanabilir hukuki istisna bulunup bulunmadığı.
- İYS yükümlülükleri.
- Geçerli onay kanıtı.
- Daha önce ret talebi bulunup bulunmadığı.
- Gönderici kimliği.
- Ret mekanizması.
- Veri işleme hukuki dayanağı.

Kurallar:

- Herkese açık e-posta adresi otomatik olarak reklam gönderme izni değildir.
- Her şirket adresini otomatik olarak istisna kapsamında kabul etme.
- Hukuki statü doğrulanamıyorsa gönderim yapma.
- Onay gereken durumda geçerli onay kanıtı olmadan gönderme.
- İlk pazarlama e-postasını izin istemek için kullanma.
- Ret talebi olan kişiye tekrar gönderim yapma.
- İYS kontrolü gereken durumlarda kontrol tamamlanmadan gönderme.

Üç durum kullanılmalıdır:

- ELIGIBLE: Gönderim için gerekli koşullar doğrulanmış.
- BLOCKED: Gönderim yapılamaz.
- MANUAL_REVIEW: İnsan incelemesi gerekiyor.

Varsayılan davranış gönderimi engellemek olmalıdır.

Hukuki belirsizlik durumunda otomatik karar vererek gönderim yapma.

İYS entegrasyonunun teknik imkanları resmi dokümantasyondan doğrulanmalıdır. Olmayan bir entegrasyon varmış gibi davranma.

Canlı kullanımdan önce mevzuat ve süreç uzman tarafından kontrol edilmelidir.

## WF-07: Email Generation

Yalnızca ELIGIBLE durumundaki adaylar için e-posta hazırlanmalıdır.

E-posta:

- Türkçe olmalı.
- Profesyonel olmalı.
- Kısa ve anlaşılır olmalı.
- Firmanın faaliyet alanına özel hazırlanmalı.
- Önerilen hizmetin sağlayabileceği faydayı açıklamalı.
- Gerçek olmayan referanslar içermemeli.
- Yanıltıcı konu başlığı kullanmamalı.
- Gönderici kimliğini doğru belirtmeli.
- Gerekli ret mekanizmasını içermelidir.

Her e-posta için kullanılan firma bilgileri ve kişiselleştirme gerekçesi kaydedilmelidir.

## WF-08: Email Sending

Uygunluk kontrolünü geçen e-postalar otomatik gönderilebilir.

Gönderim öncesinde tekrar kontrol et:

- Alıcı engelleme listesinde mi?
- Yeni bir ret talebi geldi mi?
- Uygunluk kaydı hâlâ geçerli mi?
- Günlük gönderim limiti doldu mu?
- Gönderici alan adı doğru yapılandırıldı mı?
- Aynı kampanya daha önce gönderildi mi?
- E-posta adresi geçerli mi?

Tekrarlı gönderimi önlemek için idempotency kontrolü kullan.

Geçici hatalarda sınırlı tekrar denemesi yap.

Kalıcı teslimat hatalarında ve ret taleplerinde tekrar gönderim yapma.

SPF, DKIM ve DMARC kayıtlarının yapılandırılmasını dokümante et.

## WF-09: Reply Management

Gelen e-postaları takip et.

Yanıtları şu kategorilere ayır:

- INTERESTED
- INFORMATION_REQUEST
- MEETING_REQUEST
- NOT_INTERESTED
- OPT_OUT
- OUT_OF_OFFICE
- AUTO_REPLY
- UNCLEAR

OPT_OUT kategorisindeki adresler otomatik olarak suppression listesine eklenmelidir.

Yanıtların otomatik olarak satış cevabına dönüştürülmesi ilk sürümde zorunlu değildir. Belirsiz ve önemli yanıtlar insan incelemesine yönlendirilmelidir.

## Ertelenen tablolar

## consent_records

- id
- contact_id
- consent_status
- consent_type
- evidence_reference
- source
- consent_date
- withdrawal_date
- created_at

## eligibility_checks

- id
- contact_id
- status
- legal_basis
- check_reason
- checked_at
- expires_at

## suppression_list

- id
- email_address
- reason
- source
- created_at

## email_campaigns

- id
- campaign_name
- status
- created_at

## email_logs

- id
- contact_id
- campaign_id
- email_subject
- email_body
- provider_message_id
- sending_status
- sent_at
- error_message

## replies

- id
- email_log_id
- sender_email
- reply_content
- classification
- received_at

## email_logs ve replies dışındaki ertelenen ayarlar

EMAIL_PROVIDER, EMAIL_API_KEY, EMAIL_FROM_NAME, EMAIL_FROM_ADDRESS, DAILY_EMAIL_SEND_LIMIT, PAUSE_SEND

## Ertelenen aşama: Hukuki kontrol ve e-posta

- Compliance Gate oluştur.
- Suppression list sistemini kur.
- E-posta oluşturma workflow'unu geliştir.
- E-posta sağlayıcısını entegre et.
- SPF, DKIM ve DMARC yapılandırmasını dokümante et.
- Ret ve bounce testlerini gerçekleştir.

Canlı pazarlama gönderimleri hukuki, teknik ve operasyonel kontroller tamamlanmadan etkinleştirilmemelidir.

