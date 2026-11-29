# İşletim

## Yedek

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
```

`backups\<tarih>\` altında `leadhunter.dump` ve `n8n.dump` oluşur. Bu dosyalar kişisel veri içerir; şifreli bir yerde saklayın. `.env` yedeğe dahil değildir.

Her gün 12:00'de otomatik yedek (yolu kendinize göre düzeltin; bu komut denenmemiştir):

```powershell
schtasks /Create /SC DAILY /ST 12:00 /TN "LeadHunterYedek" /TR "powershell -ExecutionPolicy Bypass -File C:\Projects\musteri_bulma\ai-lead-hunter\scripts\backup.ps1"
```

Eski yedekler kendiliğinden silinmez. Geri yüklemeyi ayda bir deneyin.

## Veritabanı konsolu

```powershell
docker compose exec postgres psql -U postgres -d leadhunter
```

## Veri saklama

| Veri | Süre |
|---|---|
| Firma, analiz, temas, karar verici | Siz silene kadar |
| n8n çalışma geçmişi (site metni içerir) | 7 gün |
| Dışlama listesi (ad, il, alan adı) | Süresiz; tekrar yazmamayı sağlar |
| Yedekler | Siz silene kadar |

Önerilen alışkanlık (otomatik değildir): 12 ayda hareket görmemiş kayıtları silin.

## Veri silme

Karar verici: panelde "Kişiyi sil", veya:

```sql
DELETE FROM contacts WHERE full_name = 'Ad Soyad';
```

Firma ve bağlı bütün kayıtları (bir daha eklenmesin istiyorsanız önce dışlayın):

```sql
INSERT INTO suppression_list(name_key, city_key, domain, reason, source)
SELECT name_key, city_key, domain, 'silme talebi', 'elle' FROM companies WHERE id = 123;
DELETE FROM companies WHERE id = 123;
```

Silinen veri eski yedeklerde kalır; silme talebinde yedekleri de değerlendirin.

## İzleme

- Panel → "Son hatalar" ve "Raporlar". Dışarıya bildirim gönderilmez; paneli düzenli açın.
- n8n → Executions: her çalışmanın ayrıntısı.
- Aynı hata 24 saatte bir kez yazılır.

```sql
SELECT * FROM workflow_errors ORDER BY created_at DESC LIMIT 20;
SELECT model, count(*), sum(input_tokens) AS giris, sum(output_tokens) AS cikis FROM ai_usage GROUP BY model;
```

Maliyeti token sayısından sağlayıcınızın güncel fiyatıyla hesaplayın. Sağlayıcı panelinde harcama sınırı tanımlayın.

## Takılan firmalar

```sql
-- Sitesi okunamayanları yeniden dene
UPDATE companies SET enrichment_status = 'pending' WHERE enrichment_status = 'failed';
-- AI analizi iki kez başarısız olanları yeniden dene
UPDATE companies SET analysis_failures = 0 WHERE analysis_failures >= 2;
```

Evinizdeki yönlendirici var olmayan alan adlarını kendi adresine yönlendiriyorsa kapanmış siteler n8n kayıtlarında `SsrfBlockedIpError` olarak görünür. Koruma doğru çalışıyordur; kapatmayın.

## Acil durdurma

Panelde "Durdur" (zamanlanmış işler yeni iş almaz) veya her şeyi kapatmak için `docker compose stop`.
