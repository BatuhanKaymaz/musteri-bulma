// Gercek sunucu sureci + gercek PostgreSQL. Yalnizca MCP_DATABASE_URL tanimliysa kosar
// (scripts/test-mcp.ps1 izole test veritabani kurup bunu ayarlar).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const URL_VAR = process.env.MCP_DATABASE_URL;
const opts = { skip: URL_VAR ? false : 'MCP_DATABASE_URL tanimli degil' };

async function baslat() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../index.mjs', import.meta.url))],
    env: { ...process.env, MCP_DATABASE_URL: URL_VAR },
    stderr: 'pipe',
  });
  const client = new Client({ name: 'entegrasyon', version: '1.0.0' });
  await client.connect(transport);
  const cagir = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { hata: r.isError === true, metin: r.content[0].text, veri: r.isError ? null : JSON.parse(r.content[0].text) };
  };
  return { client, cagir };
}

test('uctan uca: araclar gercek veritabanindan dogru veri doner', opts, async (t) => {
  const { client, cagir } = await baslat();
  t.after(() => client.close());

  const en = await cagir('en_iyi_firmalar');
  assert.deepEqual(en.veri.map((f) => f.firma), ['Yıldız Makina Ltd. Şti.', 'Ay Petshop']);
  assert.equal(en.veri[0].puan, 85, 'en guncel analiz puani kullanilir (40 degil)');
  assert.equal(en.veri[0].temas_durumu, 'draft');
  assert.ok(!en.metin.includes('Dışlanan'), 'dislanan firma listelenmez');

  const ank = await cagir('en_iyi_firmalar', { sehir: 'ANKARA', min_puan: 70 });
  assert.equal(ank.veri.length, 1);

  const ara = await cagir('firma_ara', { sorgu: 'YILDIZ makina' });
  assert.equal(ara.veri.length, 1);
  const dis = await cagir('firma_ara', { sorgu: 'dışlanan' });
  assert.equal(dis.veri[0].dislandi, true);

  const id = en.veri[0].id;
  const d = await cagir('firma_detay', { id: Number(id) });
  assert.equal(d.veri.analiz.puan, 85);
  assert.equal(d.veri.temas.durum, 'draft');
  assert.equal(d.veri.temas.hedef_pozisyon, 'Isletme Muduru');
  assert.ok(d.veri.durum_gecmisi.length >= 0);

  const yok = await cagir('firma_detay', { id: 999999 });
  assert.equal(yok.hata, true);

  const tas = await cagir('bekleyen_taslaklar');
  assert.equal(tas.veri.length, 1);
  assert.match(tas.veri[0].taslak, /stok takibi/);

  const oz = await cagir('durum_ozeti');
  assert.equal(oz.veri.firmalar.toplam, 4);
  assert.equal(oz.veri.firmalar.dislanan, 1);

  const rapor = await cagir('son_rapor', { tur: 'weekly' });
  assert.equal(rapor.veri.icerik.yeni_firma, 5, 'en yeni rapor gelir');
  assert.equal((await cagir('son_rapor', { tur: 'daily' })).hata, true, 'olmayan rapor hata doner');

  const ai = await cagir('yapay_zeka_kullanimi', { gun: 7 });
  const analiz = ai.veri.find((r) => r.model === 'test-model');
  assert.equal(analiz.cagri, 3);
  assert.equal(analiz.basarisiz, 1);
  assert.equal(analiz.girdi_token, 1800);
});

test('uctan uca: kisi verisi ve ham site metni hicbir aracta sizmaz', opts, async (t) => {
  const { client, cagir } = await baslat();
  t.after(() => client.close());
  const { veri: en } = await cagir('en_iyi_firmalar', { limit: 50, min_puan: 0 });
  const metinler = [JSON.stringify(en)];
  for (const f of en) metinler.push(JSON.stringify((await cagir('firma_detay', { id: Number(f.id) })).veri));
  metinler.push(JSON.stringify((await cagir('bekleyen_taslaklar', { limit: 50 })).veri));
  metinler.push(JSON.stringify((await cagir('durum_ozeti')).veri));
  const hepsi = metinler.join('\n');
  for (const gizli of ['GIZLI', 'kisi@gizli.test', 'linkedin.test', 'gizli@yildizmakina.test']) {
    assert.ok(!hepsi.includes(gizli), `${gizli} sizdi`);
  }
});
