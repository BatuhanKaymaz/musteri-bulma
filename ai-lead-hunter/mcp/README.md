# AI Lead Hunter MCP sunucusu

Lead Hunter verisini Claude'a **yalnızca okuma** yetkisiyle açan bir [MCP](https://modelcontextprotocol.io) sunucusu. Claude Code ya da Claude Desktop'tan şunları doğal dille sorabilirsiniz:

- "Ankara'daki en yüksek puanlı 5 firma hangisi?"
- "Yıldız Makina için taslağı ve gerekçesini göster."
- "Gönderilmeyi bekleyen taslaklar neler?"
- "Bu hafta yapay zekâ için kaç token harcadık, kaç çağrı başarısız oldu?"

## Araçlar

| Araç | Ne yapar |
|---|---|
| `en_iyi_firmalar` | Puana göre en iyi firmalar (şehir ve en düşük puanla süzülür; dışlananlar hariç) |
| `firma_ara` | Firma adına göre arama (Türkçe karakter ve büyük/küçük harf farkı önemsiz) |
| `firma_detay` | Firma bilgisi, son analiz, mesaj taslağı ve durum geçmişi |
| `bekleyen_taslaklar` | Durumu `draft` olan taslaklar |
| `durum_ozeti` | Firma sayıları, inceleme ve temas durumları, ortalama puan |
| `son_rapor` | En son günlük / haftalık rapor |
| `yapay_zeka_kullanimi` | Gün ve modele göre çağrı sayısı, hata ve token toplamları |

## Güvenlik tasarımı

Bu sunucu veri gizliliği ve "mesajı her zaman insan gönderir" ilkesiyle uyumlu olması için **bilerek salt okunurdur**:

1. **Veritabanı rolü:** `mcp_reader` yalnızca `SELECT` yetkisine sahiptir (migration `009`). Yazma, silme ve yazan fonksiyonları (`import_company`, `panel_action`…) çalıştırma denendiğinde veritabanı reddeder; bu, `tests/db.sql` içinde sınanır.
2. **Verilmeyen veriler:** `contacts` (kişi adı, LinkedIn, e-posta), `companies.site_text` (ham site metni), `companies.generic_email`, ayarlar, panel oturum anahtarları, dışlama listesi ve hata kayıtları. Bu alanlar hiçbir araçtan sızmaz (uçtan uca testte kontrol edilir).
3. **Serbest SQL yok:** Her araç sabit, parametreli bir sorgu çalıştırır. Girdiler `zod` ile sınırlandırılır (örn. en fazla 50 satır).
4. **Ek katmanlar:** Her sorgu `BEGIN READ ONLY` içinde ve 5 sn zaman aşımıyla çalışır; rol düzeyinde `default_transaction_read_only = on` ayarlıdır.
5. **Yerel erişim:** Veritabanı yalnızca `127.0.0.1` üzerinden açılır.

## Kurulum

Docker Desktop açıkken, `ai-lead-hunter` klasöründe (PowerShell):

1. `.env` dosyasına parolayı ekleyin (yeni kurulumlarda `setup.ps1` bunu kendisi üretir):

   ```
   MCP_DB_PASSWORD=<rastgele harf ve rakamlardan oluşan uzun bir parola>
   MCP_DB_PORT=55432
   ```

2. Rolü kurun ve portu yalnızca bu bilgisayara açın:

   ```powershell
   docker compose -f docker-compose.yml -f docker-compose.mcp.yml up -d postgres
   docker compose -f docker-compose.yml -f docker-compose.mcp.yml run --rm migrate
   ```

   Sonraki `docker compose` komutlarında da bu iki dosyayı birlikte verin, yoksa port kapanır.

3. Bağımlılıkları kurun:

   ```powershell
   cd mcp
   npm ci
   ```

4. Claude Code'a tanıtın. Depo kökündeki `.mcp.json` bunu zaten yapar; `musteri-bulma` klasöründe `claude` açın ve `/mcp` ile `lead-hunter` sunucusunu onaylayın. Elle eklemek için:

   ```sh
   claude mcp add lead-hunter -- node ai-lead-hunter/mcp/index.mjs
   ```

Sunucu bağlantıyı `MCP_DATABASE_URL` ortam değişkeninden, yoksa `../.env` içindeki `MCP_DB_PASSWORD` ve `MCP_DB_PORT` değerlerinden kurar. Parola kod ya da `.mcp.json` içinde yer almaz.

## Testler

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test-mcp.ps1
```

Betik önce birim testlerini (sahte veritabanıyla, MCP protokolü üzerinden) çalıştırır; sonra izole bir PostgreSQL kurar, sahte veri yükler ve **gerçek sunucu sürecine** protokol üzerinden bağlanıp uçtan uca doğrular (puan sıralaması, dışlananların gizlenmesi, kişi verisinin sızmaması). Gerçek verilerinize dokunmaz; iş bitince test veritabanını siler. Rol yetki sınırları `scripts\test.ps1` içindeki veritabanı testlerinde de denenir.

## Dosyalar

| Yol | İçerik |
|---|---|
| `index.mjs` | stdio girişi |
| `src/server.mjs` | Araç tanımları (girdi şemaları, salt okunur işaretleri) |
| `src/queries.mjs` | Sabit SQL sorguları |
| `src/db.mjs` | Bağlantı çözümleme ve salt okunur transaction sarmalayıcı |
| `test/` | Birim, uçtan uca testler ve sahte veri |
