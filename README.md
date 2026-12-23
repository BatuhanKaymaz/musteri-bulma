# AI Lead Hunter (musteri-bulma)

Türkiye'deki küçük ve orta ölçekli işletmeleri (KOBİ) otomatik bulan, web sitelerini inceleyen, yapay zekâ ile puanlayan ve **LinkedIn için kişiselleştirilmiş mesaj taslağı** hazırlayan müşteri bulma sistemi. Tek kişilik freelance çalışma için tasarlandı.

> **Sistem hiçbir mesajı kendisi göndermez.** Taslağı kullanıcı okur, LinkedIn'de elle gönderir ve sonucu panelde işaretler. LinkedIn'e otomatik istek atılmaz.

## Projenin amacı

- **Yeni müşteri kazanmak:** Şirketi olmayan tek kişilik bir freelancer'ın, yazılım ve otomasyon hizmetlerine ihtiyacı olabilecek işletmeleri düzenli ve zahmetsiz bulabilmesi.
- **Rastgele değil, hedefli arama:** Yalnızca e-posta toplamak yerine firmanın web sitesini ve faaliyetini inceleyip hangi hizmete en yatkın olduğunu belirlemek; zamanı en olası firmalara harcamak.
- **Kişiselleştirilmiş ilk temas:** Her firmaya, kanıtlara dayanan kısa ve kendine özgü bir bağlantı notu hazırlamak.
- **Kontrol kullanıcıda:** Spam ve platform kurallarını çiğnememek için mesajı gönderen hep insandır; sistem yalnızca araştırır, puanlar ve taslak yazar.
- **Düşük maliyet ve sadelik:** Kendi bilgisayarında Docker ile çalışır, ücretsiz veri kaynağı (OpenStreetMap) kullanır, yapay zekâ harcamasını günlük sınırla sınırlar.

## Nasıl çalışır?

```
OpenStreetMap / CSV ─► Firma keşfi ─► Web sitesi inceleme ─► AI analizi + puan ─► Mesaj taslağı ─► Takip paneli (elle gönderim)
```

1. **Keşif:** OpenStreetMap (Overpass API, yedek sunucu ile) ve CSV yükleme. Şimdilik Ankara, günde en fazla 10 yeni firma; büyük şirket, zincir ve kamu kurumları elenir.
2. **İnceleme:** Firma sitesi taranır, eksikler kanıtlarıyla çıkarılır.
3. **Puanlama ve taslak:** Yapay zekâ firmayı puanlar (eşik 50); en fazla 200 karakterlik bağlantı notu ve kabul sonrası sabit mesaj hazırlanır. Günlük sınır: 10 analiz, 5 taslak.
4. **Takip paneli:** Hazır taslaklar, "LinkedIn'de ara" bağlantısı, gönderildi / ilgilenmiyor işaretleri, günlük ve haftalık rapor.

Her firma için tek temas kaydı açılır; "ilgilenmiyor" denen firma tekrar listeye gelmez. Bu kurallar veritabanı seviyesinde uygulanır.

## Teknoloji

n8n (tek workflow) · PostgreSQL (SQL göçleri) · Docker Compose · Node.js (workflow kodu ve testler) · OpenAI uyumlu veya Anthropic API

## Depo yapısı

| Yol | İçerik |
|---|---|
| [`AI_Lead_Hunter.md`](AI_Lead_Hunter.md) | Ürün gereksinimleri ve kapsam kararları (sürüm 1.1) |
| [`ai-lead-hunter/`](ai-lead-hunter/README.md) | Uygulama: kurulum, kullanım, workflow, veritabanı |
| `ai-lead-hunter/database/migrations` | 001-008 numaralı şema ve kural göçleri |
| `ai-lead-hunter/n8n/code` | Workflow'a gömülen kod: `osm.js`, `site.js`, `ai.js`, `panel.js` |
| `ai-lead-hunter/tests` | Birim testleri, sahte servisler ve uçtan uca test (`e2e.mjs`) |
| `ai-lead-hunter/docs` | Mimari, uyumluluk, dağıtım ve işletim belgeleri |

## Hızlı başlangıç

Docker Desktop açıkken, `ai-lead-hunter` klasöründe PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
```

Ardından `.env` dosyasını doldurun, betiği tekrar çalıştırın ve `http://localhost:5678` adresinde n8n hesabınızı oluşturun. Ayrıntılar: [`ai-lead-hunter/README.md`](ai-lead-hunter/README.md).

## Claude için MCP sunucusu

[`ai-lead-hunter/mcp`](ai-lead-hunter/mcp/README.md) klasöründeki **salt okunur MCP sunucusu**, firma, puan, taslak ve maliyet verisini Claude Code'a açar. Örnek sorular: "Ankara'daki en iyi 5 firma hangisi?", "Bekleyen taslakları göster", "Bu hafta yapay zekâ maliyeti ne kadar?"

- 7 araç; hiçbiri veri yazmaz ya da serbest SQL çalıştırmaz.
- Veritabanında yalnızca `SELECT` yetkili ayrı bir rol kullanır. Kişi verisi (`contacts`), ham site metni ve ayarlar bu role verilmez.
- Rol sınırları veritabanı testlerinde, araçlar ise gerçek PostgreSQL'e karşı uçtan uca testlerde doğrulanır (`scripts/test-mcp.ps1`).
- Depo kökündeki `.mcp.json`, sunucuyu Claude Code'a otomatik tanıtır.

## Tasarım kararları

- **Uyumluluk önce:** Otomatik e-posta ve LinkedIn gönderimi bilerek ertelendi (sürüm 2); ayrıntı için [`ai-lead-hunter/docs/compliance.md`](ai-lead-hunter/docs/compliance.md).
- **Veri kaynağı:** OpenStreetMap (ODbL atfı ile); Google Places ana kaynak değil, çünkü içeriğinin kalıcı saklanması kısıtlı.
- **Dayanıklılık:** Harita sunucusu yanıt vermezse yedeğe geçilir, her il döngüde kaydedilir, süren tarama kilitlenir, arama günde bir kez 10:30'da çalışır.

## Claude ile geliştirme

Proje [Claude Code](https://claude.com/claude-code) ile geliştirilmiştir. Önce gereksinim belgesi ve kapsam kararları yazılmış, sonra göçler, workflow kodu ve testler bu belgeye göre küçük commit'lerle (`feat:`, `fix:`) eklenmiştir.
