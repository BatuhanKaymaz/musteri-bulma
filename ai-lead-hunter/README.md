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
   | `AI_MODEL` | Model adı. OpenAI için kullanılan: `gpt-4o-mini` |
   | `AI_BASE_URL` | Yalnızca `openai_compatible` için. OpenAI: `https://api.openai.com/v1` |
      | `SENDER_INTRO` | Sizi anlatan tek cümle (boşsa taslak üretilmez) |
   | `FOLLOWUP_MESSAGE` | Bağlantı kabul edilince göndereceğiniz sabit mesaj. Tek satır, çift tırnak içinde; satır sonu için `\n` |
   | `DISCOVERY_CITIES` | Taranacak iller, virgülle. Şu an: `Ankara` |

2. `setup.ps1` betiğini tekrar çalıştırın. `.env` her değiştiğinde bunu yapın.
3. `http://localhost:5678` adresinde n8n hesabınızı oluşturun (ilk giren kişi yönetici olur; hemen yapın).
4. `.env` dosyasındaki `N8N_ENCRYPTION_KEY` değerini parola yöneticinize kaydedin.

## Günlük kullanım

**Takip paneli:** `http://localhost:5678/webhook/panel` (kullanıcı `PANEL_USER`, parola `PANEL_PASSWORD`)

1. "Hazır taslaklar" bölümünde firmayı, puanı ve kanıtları okuyun.
2. "LinkedIn'de ara" ile kişiyi bulun; isterseniz pozisyonunu ve bağlantısını kaydedin.
3. Bağlantı notunu (en fazla 200 karakter) kopyalayın, gerekiyorsa düzeltin, bağlantı isteğini LinkedIn'den **kendiniz** gönderin.
4. "Gönderdim" deyin. Kişi kabul edince paneldeki sabit mesajı yine kendiniz gönderin; cevap geldikçe durumu güncelleyin.
5. "İlgilenmiyor" işaretlenen firma bir daha listeye gelmez (geri alınamaz).

**İlk çalıştırma için beklemek istemiyorsanız:** n8n'de **AI Lead Hunter** workflow'unu açıp "Elle çalıştır" düğümünden "Execute workflow" deyin. Bütün aşamalar sırayla çalışır. (Panelde otomasyon durdurulmuşsa hiçbir iş alınmaz.)

**CSV yüklemek:** `http://localhost:5678/form/csv-import` (panel parolasıyla). Sütunlar: `company_name, website, city, sector, source_url`. Dosya UTF-8 olmalı (Excel'de "CSV UTF-8" seçin).

> **Ücretsiz LinkedIn hesabında notlu bağlantı isteği ayda yaklaşık 5 tanedir.** Hakkınız bitince isteği notsuz gönderin; sabit mesaj yine kullanılabilir.

**İl taraması:** şu an yalnızca **Ankara** taranır. Sorgu önce `overpass-api.de` sunucusuna gider; yanıt alınamazsa yedek olarak `maps.mail.ru` üzerindeki ortak sunucu denenir (`OVERPASS_URL`, virgülle ana ve yedek). İl günde bir kez başarıyla taranır ve her taramada en fazla `DISCOVERY_PER_CITY_LIMIT` (10) yeni firma eklenir. Ücretsiz OpenStreetMap sunucusu zaman zaman dolu olur; iki sunucu da hata verirse en erken 90 dakika sonraki çalışmada yeniden denenir. Ankara denemelerinde tarama yaklaşık 1 dakika sürdü. `https://overpass-api.de/api/status` sayfasının tarayıcıda açılmaması tek başına sorun değildir; uygulama o sayfayı kullanmaz.

**81 ile geçmek için** (Ankara'dan müşteri bulunduktan sonra): `.env.example` içindeki yorum satırında duran il listesini `.env` dosyasındaki `DISCOVERY_CITIES` satırına kopyalayın, `DISCOVERY_PER_CITY_LIMIT=3` yapın ve `setup.ps1` çalıştırın. 81 ilin tamamının gerçek sunucuda taranması henüz başarılamadı.

## Workflow ve çalışma saatleri

n8n'de tek workflow vardır: **AI Lead Hunter**. Tuvalde her satır bir iştir.

- **08:00–18:00 arası saat başı** ve **23:50:** keşif (seçili iller) → site inceleme (10 firma) → AI analizi (en fazla 5) → puanlama → taslak → rapor
- **Kendi tetikleyicisiyle:** CSV formu, takip paneli (açılış ve butonlar), hata kaydı

Bilgisayar veya Docker kapalıyken kaçan çalışmalar sonradan tekrarlanmaz.

## AI harcaması

| Ayar (`.env`) | Varsayılan | Anlamı |
|---|---|---|
| `DAILY_ANALYSIS_LIMIT` | 10 | Günde en fazla analiz çağrısı (başarısızlar dahil) |
| `DAILY_DRAFT_LIMIT` | 5 | Günde en fazla taslak |
| `MINIMUM_LEAD_SCORE` | 50 | Bu puanın altına taslak yazılmaz |

Site metni 6.000 karakterde kesilir. Aynı firma için analiz ve taslak en fazla 2 kez denenir. `gpt-4o-mini` ile denemede bir analiz yaklaşık 1.200, bir taslak yaklaşık 600 token tuttu; günlük limitler dolsa bile maliyet birkaç sentin altında kalır. Yine de OpenAI panelinde aylık harcama sınırı tanımlayın.

> `gpt-4o-mini` **14 Ocak 2027'de kapatılacak.** O tarihten önce `AI_MODEL=gpt-6-luna` yapıp `setup.ps1` çalıştırın ([OpenAI kullanımdan kaldırma listesi](https://developers.openai.com/api/docs/deprecations)). Kod bu modele hazırdır ama onunla denenmedi.

50'lik eşik az sayıda denemeye dayanır. İlk gerçek sonuçlardan sonra puanları gözden geçirip ayarlayın.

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

- **Hedef küçük ve orta işletmelerdir.** Üretim yerleri, petshop, veteriner, dükkan ve küçük ofisler aranır; sıra bu gruplar arasında döner. Kamu ve üniversite adresleri, holdingler ve marka/Wikidata etiketli kayıtlar alınmaz. Yapay zekânın "büyük" veya "kamu/eğitim" dediği firmaya 0 puan verilir; bu karar yanılabilir. Web sitesi olmayan işletmeler (yalnızca Instagram veya telefonla çalışanlar) bulunamaz.
- **OpenStreetMap kapsamı dardır.** Yalnızca haritada web sitesi kayıtlı işletmeler bulunur; Ankara için 29 Kasım 2026 denemesinde bu sayı 380 idi. Günde 10 firmayla yaklaşık 38 günde tükenir. Ek firmaları CSV ile yükleyebilirsiniz.
- **Kayıtların bir kısmı eskidir.** 10 firmalık gerçek denemede 4 site kapanmış alan adına aitti. Panelde "sitesi okunamayan" olarak sayılır.
- Yalnızca JavaScript ile içerik gösteren siteler okunamaz veya az metin verir.
- AI yanılabilir. Mesajı göndermeden önce kanıtları kontrol edin.

## Test durumu

| Alan | Durum |
|---|---|
| Birim testleri (34) ve veritabanı kuralları | Geçti |
| Uçtan uca, sahte site/AI ile (41 kontrol) | Geçti |
| Gerçek `gpt-4o-mini`: bağlantı notu, 5 hayali firma, 2 tur | 10/10 not 200 karakter sınırında, imzasız |
| Gerçek Ankara taraması, n8n ile izole ortamda (29 Kasım 2026) | Çalıştı: 66 sn, 10 firma eklendi, 7 sitesi okundu, 3 okunamadı |
| 81 ilin gerçek sunucuda taranması | Denendi, başarılamadı; şimdilik ertelendi |
| Gerçek tek il sorgusu ve gerçek site okuma (küçük örnek, önceki sürüm) | Çalıştı |
| Panel butonları (headless Edge), yedekten geri yükleme, temiz kurulum (önceki sürüm) | Geçti, bu sürümde tekrarlanmadı |
| **Gerçek firmalarda analiz ve not kalitesi** | **Denenmedi** |
| Anthropic sağlayıcısı | Yalnızca birim testi |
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
| Keşif hata verdi (502/504/429) | Harita sunucusu yoğun; en erken 90 dakika sonraki çalışmada yeniden dener |

## Belgeler

- [Mimari](docs/architecture.md)
- [Hukuki ve platform kuralları](docs/compliance.md)
- [Sunucuya kurulum ve güncelleme](docs/deployment.md)
- [İşletim: yedek, veri silme, hata takibi](docs/operations.md)

Firma verisi: © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), ODbL.
