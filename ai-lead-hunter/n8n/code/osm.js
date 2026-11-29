// OpenStreetMap (Overpass) sorgusu ve sonuc donusumu.
// Veri (c) OpenStreetMap katkicilari, ODbL lisansi.

const SKIP_OFFICES = ['government', 'diplomatic', 'political_party', 'ngo', 'religion', 'association', 'foundation', 'union', 'quango', 'water_utility', 'energy_supplier',
  'educational_institution', 'research',
  // yazilim firmalari rakiptir
  'it'];

// Hedef kucuk ve orta isletmeler: kamu/egitim adresleri ve adlari atlanir.
const PUBLIC_HOST = /\.(edu|gov|bel|k12|mil|pol|tsk)(\.tr)?([\/:?#]|$)/i;
const PUBLIC_NAME = /üniversite|university|enstitü|bakanlığı|belediye|müdürlüğü|holding/;
// Marka/ansiklopedi etiketi olan kayitlar cogunlukla zincir veya buyuk kurulustur.
const BIG_TAGS = ['brand', 'brand:wikidata', 'wikidata', 'wikipedia'];

// Sira: uretim, petshop/veteriner, diger dukkan ve hizmet, ofis.
function group(t) {
  if (t.craft || t.industrial || t.man_made === 'works') return 0;
  if (/^pet/.test(t.shop || '') || t.amenity === 'veterinary') return 1;
  return t.office ? 3 : 2;
}

function buildOverpassQuery(city) {
  const name = String(city || '').replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû \-]/g, '').trim();
  if (!name) throw new Error('Gecersiz il adi: ' + city);
  const filters = [];
  for (const kind of ['["office"]', '["craft"]', '["industrial"]', '["man_made"="works"]',
    '["shop"]["shop"!~"^(supermarket|mall|department_store)$"]',
    '["amenity"~"^(clinic|dentist|veterinary|driving_school|animal_boarding)$"]', '["tourism"~"^(hotel|travel_agency)$"]']) {
    for (const site of ['["website"]', '["contact:website"]']) {
      filters.push(`  nwr${kind}${site}(area.il);`);
    }
  }
  return [
    '[out:json][timeout:60];',
    `area["boundary"="administrative"]["admin_level"="4"]["name"="${name}"]->.il;`,
    '(',
    ...filters,
    ');',
    'out tags 2000;',
  ].join('\n');
}

function parseOverpass(response, city) {
  if (!response || !Array.isArray(response.elements) || (response.elements.length === 0 && response.remark)) {
    throw new Error('Overpass yaniti gecersiz: ' + String((response && response.remark) || 'elements yok').slice(0, 300));
  }
  const groups = [[], [], [], []];
  for (const el of response.elements) {
    const t = el.tags || {};
    const website = String(t.website || t['contact:website'] || '').split(';')[0].trim();
    if (!t.name || !website || SKIP_OFFICES.includes(t.office)) continue;
    const name = t.name.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
    if (BIG_TAGS.some((k) => t[k]) || PUBLIC_HOST.test(website) || PUBLIC_NAME.test(name)) continue;
    groups[group(t)].push({
      company_name: t.name,
      website,
      city,
      sector: t.office || t.craft || t.industrial || t.shop || t.amenity || t.tourism || t.man_made || '',
      source_url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      source_name: 'openstreetmap',
    });
  }
  // Gunluk limit tek bir turle dolmasin: gruplardan sirayla birer firma.
  const out = [];
  for (let i = 0; groups.some((g) => i < g.length); i++) {
    for (const g of groups) if (i < g.length) out.push(g[i]);
  }
  return out;
}
