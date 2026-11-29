# AI LEAD HUNTER
## Yapay Zekâ Destekli Müşteri Bulma ve Satış Otomasyonu

**Proje sürümü:** 1.0  
**Hedef pazar:** Türkiye  
**Hedef müşteri:** Küçük ve orta ölçekli işletmeler (KOBİ)  
**Otomasyon altyapısı:** n8n  
**Veritabanı:** PostgreSQL  
**Dağıtım:** Docker Compose  
**Arayüz dili:** Türkçe

---

# 1. PROJENİN AMACI

AI Lead Hunter, Türkiye'deki işletmeleri otomatik olarak araştıran, potansiyel müşterileri bulan, yapay zekâ ile analiz eden, satın alma ihtimali yüksek firmaları belirleyen ve uygun koşullarda kişiselleştirilmiş satış iletişimi gerçekleştiren bir müşteri bulma sistemidir.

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
4. Mükerrer firma kontrolü yapılır.
5. Firma web sitesi ve faaliyetleri incelenir.
6. Karar verici pozisyonları araştırılır.
7. AI firma analizi gerçekleştirilir.
8. Potansiyel müşteri puanı hesaplanır.
9. Önerilen hizmet belirlenir.
10. İletişim bilgilerinin kaynağı ve hukuki durumu değerlendirilir.
11. Ticari ileti gönderim uygunluğu kontrol edilir.
12. Uygun aday için kişiselleştirilmiş e-posta hazırlanır.
13. Uygunluk kontrolünü geçen e-posta otomatik gönderilir.
14. Gönderim sonucu kaydedilir.
15. Gelen yanıtlar takip edilir.
16. Günlük ve haftalık rapor oluşturulur.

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
| SMTP / E-posta API | E-posta gönderimi |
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
- LinkedIn ve diğer izinli kaynaklardan firma keşfetmek.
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

Firma içerisindeki uygun karar vericileri belirle.

Öncelikli pozisyonlar:

- Şirket sahibi.
- Kurucu.
- CEO.
- Genel müdür.
- IT müdürü.
- Operasyon müdürü.
- Dijital dönüşüm yöneticisi.
- Teknoloji yöneticisi.

Bir kişinin şirketle ilişkisinin güncel olduğu doğrulanamıyorsa bu durum belirtilmelidir.

Kişisel iletişim bilgileri tahmin edilmemelidir.

LinkedIn platformunun izin vermediği otomatik veri toplama yöntemleri kullanılmamalıdır.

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

## WF-10: Reporting

Günlük ve haftalık rapor oluştur.

Raporlarda şu bilgiler bulunmalıdır:

- Bulunan firma sayısı.
- İncelenen firma sayısı.
- Analiz edilen firma sayısı.
- Puanı 70 üzerindeki firma sayısı.
- ELIGIBLE sayısı.
- BLOCKED sayısı.
- MANUAL_REVIEW sayısı.
- Oluşturulan e-posta sayısı.
- Gönderilen e-posta sayısı.
- Teslimat hataları.
- Bounce sayısı.
- Ret talepleri.
- Gelen yanıtlar.
- Olumlu yanıtlar.
- Toplantı talepleri.

Şikâyet ve ret oranları izlenmeli, belirlenen güvenlik eşikleri aşılırsa gönderim otomatik durdurulmalıdır.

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

Gerekli foreign key, unique constraint ve index yapıları oluşturulmalıdır.

Mükerrer firmalar ve mükerrer e-posta gönderimleri veritabanı seviyesinde de engellenmelidir.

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
15. Global gönderim durdurma mekanizması bulunmalıdır.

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

Aşağıdaki yapıyı oluştur:

ai-lead-hunter/

├── docker-compose.yml

├── .env.example

├── .gitignore

├── README.md

├── database/

│   ├── init.sql

│   └── migrations/

├── n8n/

│   └── workflows/

│       ├── wf-01-company-discovery.json

│       ├── wf-02-company-enrichment.json

│       ├── wf-03-decision-maker-discovery.json

│       ├── wf-04-ai-lead-analysis.json

│       ├── wf-05-lead-qualification.json

│       ├── wf-06-compliance-gate.json

│       ├── wf-07-email-generation.json

│       ├── wf-08-email-sending.json

│       ├── wf-09-reply-management.json

│       └── wf-10-reporting.json

├── docs/

│   ├── architecture.md

│   ├── compliance.md

│   ├── deployment.md

│   └── operations.md

└── backups/

Bu yapıyı gerektiğinde geliştirebilirsin. Ancak gereksiz klasör ve servis ekleme.

# 11. ENVIRONMENT VARIABLES

.env.example dosyasını oluştur.

Örnek:

POSTGRES_DB=ai_lead_hunter

POSTGRES_USER=app_user

POSTGRES_PASSWORD=CHANGE_ME

N8N_ENCRYPTION_KEY=CHANGE_ME_TO_LONG_RANDOM_SECRET

N8N_HOST=localhost

N8N_PROTOCOL=http

N8N_PORT=5678

AI_PROVIDER=CHANGE_ME

AI_API_KEY=CHANGE_ME

AI_MODEL=CHANGE_ME

EMAIL_PROVIDER=CHANGE_ME

EMAIL_API_KEY=CHANGE_ME

EMAIL_FROM_NAME=CHANGE_ME

EMAIL_FROM_ADDRESS=CHANGE_ME

DAILY_COMPANY_DISCOVERY_LIMIT=20

DAILY_EMAIL_SEND_LIMIT=CHANGE_ME

MINIMUM_LEAD_SCORE=70

Gerçek API anahtarlarını hiçbir zaman .env.example içine yazma.

.env dosyası Git'e gönderilmemelidir.

# 12. HATA YÖNETİMİ VE İZLEME

Her workflow için:

- Hata yakalama.
- Hata loglama.
- Sınırlı tekrar deneme.
- Başarısız işlem takibi.
- Bildirim mekanizması.

oluşturulmalıdır.

Aynı işlem iki kez çalıştırıldığında mükerrer firma veya e-posta oluşmamalıdır.

API limitlerine uyulmalıdır.

İşlem hataları sessizce geçiştirilmemelidir.

Global PAUSE_SEND değişkeni oluştur.

Bu değişken aktif olduğunda hiçbir pazarlama e-postası gönderilmemelidir.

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

## Aşama 5: LinkedIn ve karar verici araştırması

- İzin verilen LinkedIn entegrasyon seçeneklerini araştır.
- Resmi API ve erişim şartlarını doğrula.
- Karar verici pozisyonlarını belirle.
- Yetkisiz scraping veya otomatik mesajlaşma kullanma.
- LinkedIn entegrasyonu kullanılamazsa diğer kaynaklarla çalışmayı sürdür.

## Aşama 6: Hukuki kontrol ve e-posta

- Compliance Gate oluştur.
- Suppression list sistemini kur.
- E-posta oluşturma workflow'unu geliştir.
- E-posta sağlayıcısını entegre et.
- SPF, DKIM ve DMARC yapılandırmasını dokümante et.
- Ret ve bounce testlerini gerçekleştir.

Canlı pazarlama gönderimleri hukuki, teknik ve operasyonel kontroller tamamlanmadan etkinleştirilmemelidir.

## Aşama 7: Raporlama ve izleme

- Günlük rapor oluştur.
- Haftalık rapor oluştur.
- Hata bildirimlerini ekle.
- Gönderim performansını takip et.
- Global durdurma mekanizmasını test et.

## Aşama 8: Pilot kullanım

- Önce test verileriyle çalıştır.
- Gerçek firmaları kontrollü şekilde analiz et.
- Hukuki uygunluk kayıtlarını doğrula.
- Sınırlı pilot başlat.
- Sonuçları ölç.
- Hataları düzelt.
- Kademeli olarak genişlet.

# 14. TEST VE KABUL KRİTERLERİ

Proje tamamlandığında aşağıdaki koşullar sağlanmalıdır:

1. Docker Compose sorunsuz çalışmalı.
2. n8n ve PostgreSQL bağlantısı kurulmalı.
3. Veriler container yeniden başlatıldığında korunmalı.
4. Firma keşfi çalışmalı.
5. Mükerrer firma kayıtları engellenmeli.
6. Firma kaynakları saklanmalı.
7. AI analizleri yapılandırılmış JSON üretmeli.
8. AI kanıtsız bilgileri gerçek gibi sunmamalı.
9. Lead score hesaplanmalı.
10. Karar verici kayıtları kaynaklarıyla saklanmalı.
11. LinkedIn kurallarını ihlal eden otomasyon bulunmamalı.
12. Compliance Gate olmadan e-posta gönderilememeli.
13. Belirsiz hukuki durum MANUAL_REVIEW olmalı.
14. Ret verilen adresler tekrar gönderimden engellenmeli.
15. Mükerrer e-posta gönderimi engellenmeli.
16. E-posta gönderimleri loglanmalı.
17. Global gönderim durdurma çalışmalı.
18. Günlük rapor oluşturulmalı.
19. Yedekleme ve geri yükleme test edilmeli.
20. API anahtarları kaynak kodunda bulunmamalı.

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
16. Canlı gönderim özelliğini başlangıçta kapalı tut.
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

**Son hedef:** Minimum manuel çalışma ile Türkiye'deki potansiyel müşterileri keşfeden, analiz eden, sınıflandıran ve hukuken uygun olduğu doğrulanmış adaylarla otomatik satış iletişimi kurabilen bir AI Lead Hunter sistemi geliştirmek.