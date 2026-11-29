# AI Lead Hunter v1.1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native execution). Steps use checkbox syntax.

**Goal:** Firma bul, incele, puanla, LinkedIn taslağı hazırla, elle takibi kaydet. Hiçbir mesaj otomatik gönderilmez.

**Architecture:** Docker Compose: `postgres`, tek seferlik `migrate`, `n8n`. İş kuralları (mükerrer, dışlama, tek temas, puan) PostgreSQL'de; workflow'lar ince kalır. Workflow JSON'ları `n8n/build.mjs` ile `n8n/code/*.js` dosyalarından üretilir.

**Tech Stack:** n8nio/n8n:2.49.8, postgres:17-alpine, Node (yalnızca build ve birim testi), PowerShell betikleri.

**Spec:** `AI_Lead_Hunter.md` (üstteki "SÜRÜM 1.1 KAPSAMI" önceliklidir). Proje kökü: `ai-lead-hunter/`.

## Global Constraints

- Hiçbir workflow `linkedin.com`'a HTTP isteği atmaz.
- PostgreSQL port yayınlamaz; n8n yalnızca `127.0.0.1`'e bağlanır.
- n8n ve uygulama verisi ayrı veritabanı ve ayrı kullanıcıda; uygulama kullanıcısı DDL yapamaz.
- `N8N_SSRF_PROTECTION_ENABLED=true`; testteki izinler yalnızca `docker-compose.test.yml` içinde.
- Sırlar yalnızca `.env` ve n8n Credentials'ta; Code node'ları ortam değişkeni okumaz.
- SQL'e dış veri yalnızca Query Parameters ile girer.
- Eksik yapılandırmada workflow güvenle durur ve `workflow_errors`'a yazar.
- Limitler: keşif 20/gün, taslak 10/gün, eşik 70, taslak en fazla 600 karakter.
- Test verisi yalnızca `.test` / `example.com`.

## Review Focus

1. Türkçe büyük/küçük harf: `İNŞAAT` ile `inşaat` aynı firma sayılmalı (Task 2).
2. Ortak alan adları (facebook.com vb.) iki farklı firmayı birleştirmemeli (Task 2).
3. windows-1254 site metni bozulmadan okunmalı (Task 4).
4. Geçersiz AI JSON'u: kısmi kayıt yok, hata loglanır (Task 5).
5. Firma adı / AI metni panelde HTML olarak çalışmamalı (Task 6).

### Task 1: Altyapı
Files: `docker-compose.yml`, `.env.example`, `.gitignore`, `.gitattributes`, `database/init.sql`, `database/migrate.sh`, `scripts/setup.ps1`.
- [ ] Compose + migrate servisi; `setup.ps1` rastgele sırlarla `.env` üretir (varsa dokunmaz).
- [ ] Doğrula: `docker compose up -d` sonrası postgres healthy, migrate exit 0, `http://127.0.0.1:5678/healthz` 200.
- [ ] Commit.

### Task 2: Veritabanı
Files: `database/migrations/001_schema.sql`, `002_rules.sql`; test `tests/db.sql`.
Produces: `normalize_domain(text)`, `normalize_name(text)`, `import_company(jsonb) returns bool`, `create_outreach(company_id, text, text, text) returns bigint`, `panel_action(token text, action text, payload jsonb) returns text`, `build_report(period text) returns jsonb`, `setting(key text) returns text`, `remaining_quota(kind text) returns int`.
- [ ] `tests/db.sql` yaz (önce başarısız): Türkçe dedupe, domain normalizasyonu, ortak alan adı, ikinci temas engeli, dışlama kalıcılığı, silinen dışlanmış firmanın geri gelmemesi, token süresi, puan aralığı.
- [ ] Migration'ları yaz; test geçer; migrate ikinci kez çalışınca hata vermez.
- [ ] Commit.

### Task 3: Keşif (WF-00, WF-01, WF-01b)
Files: `n8n/build.mjs`, `n8n/code/osm.js`, `n8n/bootstrap.sh`, `tests/unit/osm.test.mjs`.
Produces: `parseOverpass(json, city) -> company[]`, `buildOverpassQuery(city, limit) -> string`.
- [ ] Birim testleri, sonra kod; workflow'lar `import:workflow` ile hatasız içe aktarılır.
- [ ] Sahte Overpass ile uçtan uca; tekrar çalıştırmada yeni kayıt yok; gerçek Overpass'a tek küçük sorgu.
- [ ] Commit.

### Task 4: Zenginleştirme (WF-02)
Files: `n8n/code/site.js`, `tests/unit/site.test.mjs`, `tests/mock/server.mjs`, `docker-compose.test.yml`.
Produces: `safeUrl(url) -> string|null`, `decodeHtml(buffer, contentType) -> string`, `extractText(html) -> string`, `pickLinks(html, baseUrl) -> string[]` (en fazla 3), `roleEmails(text) -> string[]`.
- [ ] Testler: iç ağ URL'si reddi, windows-1254, script temizliği, kişisel adresin alınmaması.
- [ ] Sahte siteyle uçtan uca; SSRF korumasının iç adresi engellediği doğrulanır.
- [ ] Commit.

### Task 5: AI analizi, puan, taslak (WF-04, WF-05, WF-07)
Files: `n8n/code/ai.js`, `tests/unit/ai.test.mjs`.
Produces: `buildRequest(settings, system, user, schema) -> {url, headers, body}`, `parseReply(provider, response) -> {data, usage}`, `validateAnalysis(data, siteText) -> analysis` (hata fırlatır), `validateDraft(data) -> draft`.
- [ ] Sağlayıcılar: `anthropic` (`anthropic-version: 2026-10-21`, `output_config.format`, temperature yok) ve `openai_compatible`.
- [ ] Testler: geçersiz JSON, uydurma alıntının atılması, puan sınırları, uzun taslak reddi.
- [ ] Sahte AI ile uçtan uca; AI ayarsızken güvenli duruş.
- [ ] Commit.

### Task 6: Panel ve rapor (WF-11, WF-10)
Files: `n8n/code/panel.js`, `tests/unit/panel.test.mjs`.
Produces: `renderPanel(data, token, baseUrl) -> html`.
- [ ] Testler: HTML kaçışı, `javascript:` bağlantısı reddi.
- [ ] Uçtan uca: parolasız 401, durum işaretleme, geçersiz token reddi, otomasyon durdurma, rapor.
- [ ] Commit.

### Task 7: Yedek ve doküman
Files: `scripts/backup.ps1`, `scripts/restore.ps1`, `README.md`, `docs/{architecture,compliance,deployment,operations}.md`.
- [ ] Yedek al, veriyi sil, geri yükle, satır sayıları aynı.
- [ ] Sıfırdan kurulum (volume silinmiş) ve yeniden başlatmada veri kalıcılığı testi.
- [ ] Dokümanlar; kabul kriterleri tablosu; commit.
