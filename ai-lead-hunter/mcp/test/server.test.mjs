import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/server.mjs';
import { parseEnv, resolveDatabaseUrl } from '../src/db.mjs';

// Sahte veritabani: calisan sorguyu ve parametreleri kaydeder, hazir satirlar doner.
function fakeDb(yanitlar = []) {
  const cagrilar = [];
  return {
    cagrilar,
    async query(sql, params) {
      cagrilar.push({ sql, params });
      const y = yanitlar.shift() ?? [];
      if (y instanceof Error) throw y;
      return y;
    },
  };
}

async function baglan(db) {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = createServer(db);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

const metin = (r) => r.content[0].text;

test('yedi arac kayitlidir ve hepsi salt okunur isaretlidir', async () => {
  const client = await baglan(fakeDb());
  const { tools } = await client.listTools();
  assert.deepEqual(
    tools.map((t) => t.name).sort(),
    ['bekleyen_taslaklar', 'durum_ozeti', 'en_iyi_firmalar', 'firma_ara', 'firma_detay', 'son_rapor', 'yapay_zeka_kullanimi'],
  );
  for (const t of tools) {
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
  }
});

test('hicbir arac yazma ya da serbest SQL girdisi almaz', async () => {
  const client = await baglan(fakeDb());
  const { tools } = await client.listTools();
  for (const t of tools) {
    const alanlar = Object.keys(t.inputSchema.properties ?? {});
    assert.ok(!alanlar.some((a) => /sql|sorgu_metni|durum_degistir/i.test(a)), `${t.name}: ${alanlar}`);
  }
});

test('en_iyi_firmalar varsayilanlari ve parametreleri sorguya iletir', async () => {
  const db = fakeDb([[{ id: '1', firma: 'Test', puan: 80 }]]);
  const client = await baglan(db);
  const r = await client.callTool({ name: 'en_iyi_firmalar', arguments: { sehir: 'Ankara' } });
  assert.deepEqual(JSON.parse(metin(r)), [{ id: '1', firma: 'Test', puan: 80 }]);
  assert.deepEqual(db.cagrilar[0].params, [50, 'Ankara', 10]);
  assert.match(db.cagrilar[0].sql, /excluded_at IS NULL/);
  assert.match(db.cagrilar[0].sql.trim(), /^SELECT/);
});

test('sinir disi girdi reddedilir ve veritabanina gitmez', async () => {
  const db = fakeDb();
  const client = await baglan(db);
  const r = await client.callTool({ name: 'en_iyi_firmalar', arguments: { limit: 5000 } });
  assert.equal(r.isError, true);
  assert.equal(db.cagrilar.length, 0);
});

test('firma_ara ozel LIKE karakterlerini kacirir', async () => {
  const db = fakeDb([[]]);
  const client = await baglan(db);
  await client.callTool({ name: 'firma_ara', arguments: { sorgu: '50%_off\\' } });
  assert.equal(db.cagrilar[0].params[0], '50\\%\\_off\\\\');
});

test('firma_detay firmayi, analizi, taslagi ve gecmisi birlestirir', async () => {
  const db = fakeDb([
    [{ id: '7', firma: 'Ornek Makine' }],
    [{ puan: 72 }],
    [{ id: '3', durum: 'draft', taslak: 'Merhaba' }],
    [{ durum: 'draft' }],
  ]);
  const client = await baglan(db);
  const r = await client.callTool({ name: 'firma_detay', arguments: { id: 7 } });
  const veri = JSON.parse(metin(r));
  assert.equal(veri.firma.firma, 'Ornek Makine');
  assert.equal(veri.analiz.puan, 72);
  assert.equal(veri.temas.taslak, 'Merhaba');
  assert.equal(veri.durum_gecmisi.length, 1);
  assert.deepEqual(db.cagrilar[3].params, ['3']);
});

test('firma_detay olmayan firmada hata doner', async () => {
  const client = await baglan(fakeDb([[]]));
  const r = await client.callTool({ name: 'firma_detay', arguments: { id: 999 } });
  assert.equal(r.isError, true);
  assert.match(metin(r), /bulunamadi/);
});

test('veritabani hatasi baglanti bilgisi olmadan bildirilir', async () => {
  const client = await baglan(fakeDb([new Error('connect ECONNREFUSED 127.0.0.1:55432')]));
  const r = await client.callTool({ name: 'durum_ozeti', arguments: {} });
  assert.equal(r.isError, true);
  assert.match(metin(r), /basarisiz/);
});

test('son_rapor yalnizca daily ve weekly kabul eder', async () => {
  const db = fakeDb([[{ tur: 'weekly' }]]);
  const client = await baglan(db);
  assert.equal((await client.callTool({ name: 'son_rapor', arguments: { tur: 'monthly' } })).isError, true);
  await client.callTool({ name: 'son_rapor', arguments: {} });
  assert.deepEqual(db.cagrilar[0].params, ['weekly']);
});

test('baglanti adresi: once ortam degiskeni, sonra .env dosyasi', () => {
  assert.equal(resolveDatabaseUrl({ MCP_DATABASE_URL: 'postgres://x' }, () => ''), 'postgres://x');
  assert.equal(
    resolveDatabaseUrl({}, () => 'MCP_DB_PASSWORD=ab/c\nMCP_DB_PORT=6000\n'),
    'postgres://mcp_reader:ab%2Fc@127.0.0.1:6000/leadhunter',
  );
  assert.throws(() => resolveDatabaseUrl({}, () => 'MCP_DB_PASSWORD=CHANGE_ME'), /MCP_DB_PASSWORD/);
  assert.throws(() => resolveDatabaseUrl({}, () => ''), /tanimli degil/);
  assert.deepEqual(parseEnv('A=1\r\nB="iki"\n# yorum\n'), { A: '1', B: 'iki' });
});
