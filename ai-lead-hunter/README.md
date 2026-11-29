# AI Lead Hunter (sürüm 1.1)

Türkiye'deki küçük ve orta ölçekli işletmeleri bulur, web sitelerini inceler, yapay zekâ ile puanlar ve LinkedIn için mesaj taslağı hazırlar.

**Sistem hiçbir mesaj göndermez.** Taslağı siz okur, LinkedIn'de kendiniz gönderir, sonucu panelde işaretlersiniz.

## Gerekenler

- Windows 10/11, 8 GB RAM
- Docker Desktop (açık olmalı)
- İnternet bağlantısı
- Bir yapay zekâ API anahtarı (analiz ve taslak için; keşif ve site inceleme anahtarsız çalışır)

Node.js yalnızca geliştirme ve testler için gerekir; kurulum için gerekmez.

## Kurulum

PowerShell'de `ai-lead-hunter` klasöründeyken:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
```

Betik rastgele parolalarla `.env` oluşturur, veritabanını kurar, n8n'i başlatır ve workflow'ları yükler. Sonra:

1. `.env` dosyasını açın ve doldurun:

   | Değişken | Ne yazılır |
   |---|---|
   | `AI_PROVIDER` | `anthropic` veya `openai_compatible` |
   | `AI_API_KEY` | Sağlayıcınızdan aldığınız anahtar |
   | `AI_MODEL` | Model adı (Anthropic'te ekonomik seçenek: `claude-haiku-5-5`) |
   | `AI_BASE_URL` | Yalnızca `openai_compatible` için, ör. `https://.../v1` |
   | `SENDER_NAME` | Adınız (taslaklarda aynen geçer) |
   | `SENDER_INTRO` | Sizi anlatan tek cümle |
   | `DISCOVERY_CITIES` | Taranacak iller, virgülle |

2. `setup.ps1` betiğini tekrar çalıştırın. `.env` her değiştiğinde bunu yapın.
3. `http://localhost:5678` adresinde n8n hesabınızı oluşturun (ilk giren kişi yönetici olur; hemen yapın).
4. `.env` dosyasındaki `N8N_ENCRYPTION_KEY` değerini parola yöneticinize kaydedin.

## Günlük kullanım

**Takip paneli:** `http://localhost:5678/webhook/panel` (kullanıcı `PANEL_USER`, parola `PANEL_PASSWORD`)

1. "Hazır taslaklar" bölümünde firmayı, puanı ve kanıtları okuyun.
2. "LinkedIn'de ara" ile kişiyi bulun; isterseniz pozisyonunu ve bağlantısını kaydedin.
3. Taslağı seçip kopyalayın, gerekiyorsa düzeltin, LinkedIn'den **kendiniz** gönderin.
4. "Gönderdim" deyin; cevap geldikçe durumu güncelleyin.
5. "İlgilenmiyor" işaretlenen firma bir daha listeye gelmez (geri alınamaz).

**İlk çalıştırma için beklemek istemiyorsanız:** n8n'de sırasıyla WF-01, WF-02, WF-04, WF-05, WF-07 workflow'larını açıp "Execute workflow" deyin.

**CSV yüklemek:** `http://localhost:5678/form/csv-import` (panel parolasıyla). Sütunlar: `company_name, website, city, sector, source_url`. Dosya UTF-8 olmalı (Excel'de "CSV UTF-8" seçin).

## Çalışma saatleri (İstanbul)

| Workflow | Ne zaman |
|---|---|
| WF-01 Firma keşfi | Her gün 07:00 |
| WF-02 Site inceleme | 30 dakikada bir (10 firma) |
| WF-04 AI analizi | Saat başı 10 geçe (5 firma) |
| WF-05 Puanlama | Saat başı 25 geçe |
| WF-07 Mesaj taslağı | 08:40–18:40 arası saat başı |
| WF-10 Rapor | Her gün 23:50 |

Bilgisayar veya Docker kapalıyken kaçan çalışmalar sonradan tekrarlanmaz.

## Başlatma, durdurma, yedek

```powershell
docker compose up -d      # başlat
docker compose stop       # durdur (veriler kalır)
docker compose ps         # durum
docker compose logs n8n --tail 100
powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
powershell -ExecutionPolicy Bypass -File scripts\restore.ps1 backups\<tarih>
```

> `docker compose down -v` komutundaki `-v` **bütün verileri siler.** Kullanmayın.

Otomasyonu geçici durdurmak için panelde "Durdur" düğmesini kullanın.

## Bilmeniz gereken sınırlar

- **OpenStreetMap kapsamı dardır.** Ölçümde web sitesi kayıtlı firma sayısı Bursa'da 99, Konya'da 66 çıktı. Günlük 20 limitiyle bir il birkaç günde tükenir. Asıl besleme kaynağınız CSV olacaktır.
- **Kayıtların bir kısmı eskidir.** 10 firmalık gerçek denemede 4 site kapanmış alan adına aitti. Panelde "sitesi okunamayan" olarak sayılır.
- Yalnızca JavaScript ile içerik gösteren siteler okunamaz veya az metin verir.
- AI yanılabilir. Mesajı göndermeden önce kanıtları kontrol edin.

## Test durumu

| Alan | Durum |
|---|---|
| Birim testleri (24), veritabanı kuralları (58 kontrol) | Geçti |
| Uçtan uca, sahte site/AI ile (34 kontrol) | Geçti |
| Panel butonları, gerçek tarayıcıda (headless Edge) | Geçti |
| Yedekleme, geri yükleme, bozuk yedeğin reddi | Geçti |
| `setup.ps1` ile temiz kurulum ve tekrar çalıştırma | Geçti |
| Gerçek Overpass sorgusu ve gerçek site okuma (küçük örnek) | Çalıştı |
| **Gerçek AI API'si** | **Denenmedi** (anahtar yok) |
| `openai_compatible` sağlayıcısı | Yalnızca birim testi |
| Zamanlanmış tetikleme | WF-05'in kendiliğinden çalıştığı görüldü; diğerlerinin zamanlaması beklenmedi |
| Başka bir bilgisayar veya sunucu | Denenmedi |

Testleri çalıştırmak (Node.js gerekir):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test.ps1   # birim + veritabanı
node tests\e2e.mjs                                          # izole ortamda uçtan uca
```

## Sık karşılaşılan sorunlar

| Belirti | Çözüm |
|---|---|
| "failed to connect to the docker API" | Docker Desktop'ı açın, hazır olmasını bekleyin |
| 5678 portu dolu | `.env` içinde `N8N_PORT` ve `PUBLIC_URL` değerlerini birlikte değiştirin |
| Panelde "Eksik ayar" | `.env` doldurup `setup.ps1` çalıştırın |
| Panelde "Oturum geçersiz" | Paneli yeniden açın (oturum 8 saat) |
| Taslak oluşmuyor | Puan eşiği (`MINIMUM_LEAD_SCORE`), günlük limit ve "Son hatalar" bölümüne bakın |
| Keşif hata verdi (502/429) | Overpass yoğun; sonraki gün tekrar dener |

## Belgeler

- [Mimari](docs/architecture.md)
- [Hukuki ve platform kuralları](docs/compliance.md)
- [Sunucuya kurulum ve güncelleme](docs/deployment.md)
- [İşletim: yedek, veri silme, hata takibi](docs/operations.md)

Firma verisi: © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), ODbL.
