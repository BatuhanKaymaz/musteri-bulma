# Mimari

```
Tarayıcı ──127.0.0.1:5678──> n8n ──backend ağı (internete kapalı)──> PostgreSQL
                              │                                        ├─ leadhunter (app_user)
                              └──outbound──> Overpass, firma siteleri, AI API
```

| Servis | Görev |
|---|---|
| `postgres` | İki veritabanı: `leadhunter` (uygulama), `n8n` (n8n'in kendi verisi). Port yayınlamaz. |
| `migrate` | Her kurulumda bir kez çalışır: roller, migration'lar, `.env` ayarları. |
| `n8n` | Workflow'lar, panel ve CSV formu. |

## Temel karar: kurallar veritabanında

Workflow'lar yalnızca veri taşır. Şunlar PostgreSQL'de uygulanır, bir workflow düzenlense de geçerli kalır:

- Mükerrer firma: alan adı; alan adı yoksa ad + il (Türkçe harf ve şirket eki farkları yok sayılır)
- Bir firmaya tek temas kaydı
- "İlgilenmiyor" firmanın kalıcı dışlanması (firma silinse bile `suppression_list`'te kalır)
- Durum geçişleri, günlük limitler, otomasyonu durdurma
- Panel oturum anahtarı doğrulaması

Uygulama kullanıcısı tablo oluşturamaz, silemez; `suppression_list` kaydını silemez veya değiştiremez. n8n yönetici hesabına sahip biri yine de uygulama verisinin tamamını okuyup değiştirebilir.

## Akış

```
WF-01 / CSV ─> companies ─> WF-02 (site metni) ─> WF-04 (AI) ─> WF-05 (puan) ─> WF-07 (taslak) ─> outreach ─> Panel
```

Her workflow veritabanındaki duruma bakıp işini alır; biri durursa diğerleri çalışmaya devam eder. Hatalar WF-00 ile `workflow_errors` tablosuna yazılır ve panelde görünür. Dış bildirim (e-posta, SMS) yoktur.

## Puanlama

AI beş alt puan önerir; toplam veritabanında hesaplanır ve sınırlara kırpılır: otomasyon 25, AI/chatbot 25, yazılım ve entegrasyon 20, KOBİ uyumu 15, güvenilirlik 15.

Alıntısı site metninde birebir bulunmayan kanıt atılır. Hiç kanıt kalmazsa güvenilirlik puanı 0 olur. Bu, uydurma alıntıyı yakalar; alıntıdan yapılan yorumun doğruluğunu **garanti etmez**.

## Güvenlik önlemleri

- SSRF koruması: firma siteleri iç ağ adreslerine istek attıramaz.
- Site metni AI'ya veri olarak verilir; çıktı şemaya göre doğrulanır ve insan onayından geçer. Prompt enjeksiyonu tamamen engellenemez.
- Panelde bütün dış veri kaçırılır; panel JavaScript kullanmaz.
- SQL'e veri yalnızca sorgu parametresiyle girer.
- Code düğümleri ortam değişkenlerini okuyamaz.

Panelin işlem adresi (`/webhook/panel-action`) parolasızdır: n8n, HTML'i parola başlığını taşımayan korumalı bir çerçevede gösterir. Bunun yerine panel açılırken üretilen, 8 saat geçerli rastgele oturum anahtarı veritabanında doğrulanır.

## Dosyalar

| Yol | İçerik |
|---|---|
| `database/migrations/` | Şema ve kurallar. Uygulanmış dosyayı değiştirmeyin, yeni numaralı dosya ekleyin. |
| `n8n/code/` | Code düğümlerinin kaynağı (birim testli) |
| `n8n/build.mjs` | `n8n/workflows/*.json` üretir |

Workflow değiştirmek için kaynağı düzenleyin, `node n8n/build.mjs` ve ardından `setup.ps1` çalıştırın. **n8n arayüzünde yaptığınız değişiklikler bir sonraki `setup.ps1` ile silinir.**

## Şartnameden farklar

- WF-03 ayrı workflow değildir: AI hedef pozisyonu önerir, kişiyi panelden siz girersiniz.
- WF-06, WF-08, WF-09 ve e-posta tabloları sürüm 2'ye ertelendi.
- Keşif kaynağı OpenStreetMap ve CSV'dir; LinkedIn ve Google Places kullanılmaz.
