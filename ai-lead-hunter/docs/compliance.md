# Hukuki ve platform kuralları

> Bu belge hukuki görüş değildir. Düzenli kullanıma başlamadan önce bir hukukçuya ve mali müşavire danışın.

## LinkedIn

- Sistem LinkedIn'e istek atmaz, veri çekmez, bağlantı isteği veya mesaj göndermez. "LinkedIn'de ara" yalnızca sizin tıkladığınız bir bağlantıdır.
- [Kullanıcı Sözleşmesi](https://www.linkedin.com/legal/user-agreement) otomasyonu yasaklar. Otomatik gönderim eklemeyin.
- Elle de olsa çok sayıda benzer mesaj spam sayılabilir. Az sayıda, firmaya özel yazın.

## Ticari ileti (6563 sayılı Kanun, İYS)

"Böyle bir hizmete ihtiyacınız var mı?" mesajı da hizmet tanıtımıdır. Elle LinkedIn'den göndermenin bu kuralların dışında kaldığı **doğrulanmamıştır.**

[Kanun metnine](https://iys.org.tr/iys/kanun) göre tacir ve esnafa önceden onay alınmadan ileti gönderilebilir. İkincil kaynaklar, gönderimden önce İYS kaydı ve ret kontrolü gerektiğini söylüyor. Ret bildirene tekrar yazılmaz.

**Cevaplanmamış sorular (uzmana sorun):**

1. LinkedIn'den elle gönderilen mesaj ticari elektronik ileti sayılır mı, İYS yükümlülüğü doğar mı?
2. Şirketi olmayan bir freelancer İYS'ye hizmet sağlayıcı olarak kaydolabilir mi?
3. Vergi kaydı ve fatura açısından hangi yapı gerekir?

E-posta gönderimi bu sürümde yoktur.

## KVKK

Elle girilen karar verici adı ve profil bağlantısı kişisel veridir. Şahıs firmalarının adı ve site metninde geçen isimler de öyle olabilir.

- Yalnızca gerekli olanı girin; ad alanı isteğe bağlıdır.
- Kişisel e-posta toplanmaz; yalnızca `info@`, `satis@` gibi kurumsal adresler saklanır. İletişim bilgisi tahmin edilmez.
- **Yurt dışı aktarım:** Firma sitesinden alınan metin ve firma adı, seçtiğiniz AI sağlayıcısına gönderilir. Metinde kişi adı geçebilir. Sağlayıcının veri saklama şartlarını okuyun ve aktarım koşullarını uzmana sorun. Elle girdiğiniz karar verici kayıtları AI'ya gönderilmez.
- İlgili kişi silme isterse [işletim belgesindeki](operations.md#veri-silme) adımları uygulayın.
- Aydınlatma yükümlülüğünüzü ve hukuki dayanağınızı uzmanla belirleyin.

## Veri kaynakları

- OpenStreetMap: ODbL. Panelde atıf gösterilir. Veritabanını başkalarına dağıtırsanız lisans şartlarını inceleyin.
- Overpass API ortak ve ücretsiz bir hizmettir; sorgu sıklığını artırmayın.
- Ana sunucu yanıt vermezse sorgu, Mail.ru/VK (Rusya) tarafından işletilen yedek sunucuya gider. Gönderilen: yalnızca il adını içeren harita sorgusu ve IP adresiniz. İstemiyorsanız `.env` içinde `OVERPASS_URL=https://overpass-api.de/api/interpreter` yazın.
- Firma siteleri: firma başına en fazla 4 sayfa bir kez okunur. `robots.txt` kontrol edilmez.
- CSV: yalnızca hukuka uygun elde ettiğiniz listeleri yükleyin ve `source_url` sütununu doldurun.

## Canlı kullanım öncesi kontrol listesi

- [ ] Yukarıdaki üç soru yanıtlandı
- [ ] AI sağlayıcısının veri şartları okundu
- [ ] `SENDER_INTRO` ve `FOLLOWUP_MESSAGE` doğru, abartısız
- [ ] İlk 10 taslak elle kontrol edildi
- [ ] "İlgilenmiyor" diyen herkesin panelde işaretleneceği alışkanlığı kuruldu
