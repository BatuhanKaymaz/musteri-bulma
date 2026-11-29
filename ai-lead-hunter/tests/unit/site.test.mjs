import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const s = load('site.js', ['safeUrl', 'resolveUrl', 'decodeHtml', 'extractText', 'pickLinks', 'roleEmails']);

test('safeUrl yalnizca genel http(s) adreslerini kabul eder', () => {
  assert.equal(s.safeUrl('ornek.com.tr'), 'http://ornek.com.tr/');
  assert.equal(s.safeUrl('HTTPS://WWW.Ornek.test/a?b=1#c'), 'https://www.ornek.test/a?b=1');
  for (const bad of ['http://127.0.0.1/', 'http://192.168.1.1', 'http://[::1]/', 'http://localhost', 'http://postgres:5432',
    'http://ornek.local', 'http://x.internal', 'ftp://ornek.com', 'javascript:alert(1)', 'http://u:p@ornek.com', 'http://ornek.com:8080', 'http://2130706433', '', null]) {
    assert.equal(s.safeUrl(bad), null, String(bad));
  }
});

test('goreli baglanti cozumu', () => {
  assert.equal(s.resolveUrl('/hakkimizda', 'https://a.test/tr/index.html'), 'https://a.test/hakkimizda');
  assert.equal(s.resolveUrl('iletisim.html', 'https://a.test/tr/index.html'), 'https://a.test/tr/iletisim.html');
  assert.equal(s.resolveUrl('//b.test/x', 'https://a.test/'), 'https://b.test/x');
  assert.equal(s.resolveUrl('mailto:a@b.test', 'https://a.test/'), null);
  assert.equal(s.resolveUrl('#ust', 'https://a.test/'), null);
});

test('windows-1254 ve iso-8859-9 Turkce harfler bozulmaz', () => {
  const bytes = Buffer.from([0xDD, 0xFE, 0x20, 0xD0, 0xF0, 0xDE, 0xFD, 0xFC]);
  assert.equal(s.decodeHtml(bytes, 'text/html; charset=windows-1254'), 'İş Ğğ' + 'Şıü');
  assert.equal(s.decodeHtml(bytes, 'text/html; charset=ISO-8859-9'), 'İş Ğğ' + 'Şıü');
  const meta = Buffer.concat([Buffer.from('<meta charset="windows-1254">'), Buffer.from([0xDD])]);
  assert.ok(s.decodeHtml(meta, 'text/html').endsWith('İ'));
  assert.equal(s.decodeHtml(Buffer.from('İş', 'utf8'), 'text/html'), 'İş');
  // UTF-8 bildirilmemis ve gecersiz UTF-8 ise windows-1254 varsayilir
  assert.equal(s.decodeHtml(Buffer.from([0x69, 0xFE]), 'text/html'), 'iş');
});

test('metin cikarimi script/style temizler ve varliklari cozer', () => {
  const t = s.extractText('<html><head><style>.a{}</style><script>var gizli=1</script></head><body><!-- not --><h1>CNC &amp; Kal&#305;p</h1><p>Bursa&nbsp;fabrikas&#x131;</p></body></html>');
  assert.equal(t, 'CNC & Kalıp\nBursa fabrikası');
});

test('yalnizca ayni sitedeki ilgili sayfalar, en fazla 3', () => {
  const html = '<a href="/hakkimizda">Hakkımızda</a><a href="https://baska.test/iletisim">İletişim</a><a href="/urunler">Ürünler</a>'
    + '<a href="/urunler">tekrar</a><a href="/x">Kariyer</a><a href="/blog">Blog</a><a href="/katalog.pdf">Ürünler</a><a href="/iletisim">İletişim</a>';
  assert.deepEqual(s.pickLinks(html, 'https://www.a.test/'), ['https://www.a.test/hakkimizda', 'https://www.a.test/urunler', 'https://www.a.test/x']); // /x baglanti metni: Kariyer
});

test('yalnizca kurumsal rol adresleri alinir, kisisel adres alinmaz', () => {
  assert.deepEqual(s.roleEmails('ahmet.yilmaz@a.test INFO@a.test satis@a.test info@a.test resim@2x.png'), ['info@a.test', 'satis@a.test']);
});
