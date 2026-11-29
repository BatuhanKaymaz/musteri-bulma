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
  assert.deepEqual(out[1], {
    company_name: 'Ornek Makine', website: 'https://ornek.test', city: 'Bursa', sector: 'company',
    source_url: 'https://www.openstreetmap.org/node/5', source_name: 'openstreetmap',
  });
  assert.equal(out[0].website, 'atolye.test');
});

test('bozuk yanit hata verir (sessizce bos donmez)', () => {
  assert.throws(() => parseOverpass({ remark: 'runtime error' }, 'Bursa'));
});

const el = (id, tags) => ({ type: 'node', id, tags: { website: `https://f${id}.test`, ...tags } });

test('petshop, uretim ve kucuk dukkanlar sorguda; buyuk marketler degil', () => {
  const q = buildOverpassQuery('Ankara');
  assert.match(q, /\["shop"\]\["shop"!~"\^\(supermarket\|mall\|department_store\)\$"\]/);
  assert.match(q, /\["craft"\]/);
  assert.match(q, /veterinary/);
});

test('buyuk marka, kamu ve universite kayitlari atlanir', () => {
  const out = parseOverpass({ elements: [
    el(1, { name: 'Zincir Magaza', shop: 'clothes', 'brand:wikidata': 'Q1' }),
    el(2, { name: 'Bilinen Sirket', office: 'company', wikidata: 'Q2' }),
    el(3, { name: 'Saglik Merkezi', amenity: 'clinic', website: 'https://w3.ornek.edu.tr/saglik/' }),
    el(4, { name: 'Ilce Birimi', office: 'company', website: 'ornek.bel.tr' }),
    el(5, { name: 'Malzeme Araştırma ENSTİTÜSÜ', office: 'company' }),
    el(6, { name: 'Örnek Holding', office: 'company' }),
    el(7, { name: 'Pati Petshop', shop: 'pet' }),
  ] }, 'Ankara');
  assert.deepEqual(out.map((c) => c.company_name), ['Pati Petshop']);
});

test('uretim, petshop ve dukkanlar sirayla one gelir; ofisler tek basina one yigilmaz', () => {
  const out = parseOverpass({ elements: [
    el(1, { name: 'Ofis A', office: 'company' }), el(2, { name: 'Ofis B', office: 'company' }),
    el(3, { name: 'Dukkan', shop: 'florist' }), el(4, { name: 'Pet', shop: 'pet' }),
    el(5, { name: 'Atolye', craft: 'carpenter' }), el(6, { name: 'Fabrika', man_made: 'works' }),
  ] }, 'Ankara');
  assert.deepEqual(out.map((c) => c.company_name), ['Atolye', 'Pet', 'Dukkan', 'Ofis A', 'Fabrika', 'Ofis B']);
});
