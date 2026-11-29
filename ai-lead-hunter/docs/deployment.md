# Kurulum, taşıma ve güncelleme

Temel kurulum [README](../README.md) içindedir.

## Windows'ta sürekli çalışma

1. Docker Desktop ayarlarında "Start Docker Desktop when you sign in" seçeneğini açın.
2. Windows'un uyku moduna geçmesini kapatın.
3. Docker Desktop kullanıcı oturumu açılmadan genellikle çalışmaz. Yeniden başlatmadan sonra oturum açın ve `docker compose ps` ile kontrol edin. Container'lar `unless-stopped` ayarıyla kendiliğinden kalkar.

Bu davranışı kendi makinenizde bir kez yeniden başlatarak sınayın.

## Başka bilgisayara veya sunucuya taşıma

1. Eski makinede `scripts\backup.ps1` çalıştırın.
2. `ai-lead-hunter` klasörünü, yedek klasörünü ve **`.env` dosyasını** güvenli biçimde kopyalayın.
3. Yeni makinede `scripts\setup.ps1`, sonra `scripts\restore.ps1 backups\<tarih>` çalıştırın.

`.env` kaybolur ve yeni bir `N8N_ENCRYPTION_KEY` üretilirse n8n'deki kayıtlı anahtarlar çözülemez.

Betikler PowerShell'dir. Linux sunucu için karşılıkları yazılmamış ve denenmemiştir.

## Uzaktan erişim

Varsayılan olarak yalnızca kurulu bilgisayardan erişilir. **Portu doğrudan internete açmayın.** n8n yönetici hesabı bütün verilere ve anahtarlara erişir.

Tercih sırası:

1. Uzak masaüstü veya VPN ile bilgisayara bağlanıp `localhost` kullanmak.
2. HTTPS sonlandıran bir ters vekil arkasına koymak. Bu durumda `PUBLIC_URL` değerini `https://...` yapın, yalnızca gerekli adresleri açın, IP kısıtı ve ek kimlik doğrulama ekleyin. Bu kurulum projede hazır değildir ve denenmemiştir.

## Güncelleme

1. `scripts\backup.ps1`
2. `docker-compose.yml` içindeki imaj sürümünü (`n8nio/n8n:2.49.8`, `postgres:17-alpine`) değiştirin. n8n sürüm notlarını okuyun.
3. `docker compose pull`
4. `scripts\setup.ps1`
5. `node tests\e2e.mjs` ile doğrulayın (test dosyası sabit sürümü compose'dan alır).

PostgreSQL ana sürümü (17 → 18) bu yolla yükseltilmez; yedek alıp yeni boş volume'a geri yükleyin.

## Parola değiştirme

| Değişken | Yöntem |
|---|---|
| `APP_DB_PASSWORD`, `N8N_DB_PASSWORD`, `PANEL_PASSWORD`, `AI_API_KEY` | `.env` içinde değiştirin, `setup.ps1` çalıştırın |
| `POSTGRES_PASSWORD` | Yalnızca ilk kurulumda uygulanır. Sonradan: `docker compose exec postgres psql -U postgres -c "\password postgres"`, ardından `.env` güncellenir |
| `N8N_ENCRYPTION_KEY` | Değiştirmeyin |
