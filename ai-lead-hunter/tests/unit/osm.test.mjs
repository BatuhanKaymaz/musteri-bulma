import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { buildOverpassQuery, parseOverpass } = load('osm.js', ['buildOverpassQuery', 'parseOverpass']);

test('sorgu il adini ve web sitesi sartini icerir', () => {
  const q = buildOverpassQuery('Bursa');
  assert.match(q, /\[out:json\]/);
  assert.match(q, /"name"="Bursa"/);
  assert.match(q, /\["website"\]/);
  assert.match(q, /\["contact:website"\]/);
});

test('il adindaki sorgu karakterleri temizlenir', () => {
  assert.doesNotMatch(buildOverpassQuery('Bursa"];node(1);//'), /node\(1\)/);
  assert.throws(() => buildOverpassQuery('";'));
});

test('sonuclar firmaya cevrilir; adsiz ve kamu kurumlari atlanir', () => {
  const out = parseOverpass({ elements: [
    { type: 'node', id: 5, tags: { name: 'Ornek Makine', office: 'company', website: 'https://ornek.test' } },
    { type: 'way', id: 6, tags: { name: 'Ornek Atolye', craft: 'metal_construction', 'contact:website': 'atolye.test' } },
    { type: 'node', id: 7, tags: { office: 'company', website: 'https://adsiz.test' } },
    { type: 'node', id: 9, tags: { name: 'Rakip Yazilim', office: 'it', website: 'https://rakip.test' } },
    { type: 'node', id: 8, tags: { name: 'Bir Mudurluk', office: 'government', website: 'https://x.gov.test' } },
  ] }, 'Bursa');
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], {
    company_name: 'Ornek Makine', website: 'https://ornek.test', city: 'Bursa', sector: 'company',
    source_url: 'https://www.openstreetmap.org/node/5', source_name: 'openstreetmap',
  });
  assert.equal(out[1].website, 'atolye.test');
});

test('bozuk yanit hata verir (sessizce bos donmez)', () => {
  assert.throws(() => parseOverpass({ remark: 'runtime error' }, 'Bursa'));
});
