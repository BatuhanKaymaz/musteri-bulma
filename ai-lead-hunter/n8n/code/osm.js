// OpenStreetMap (Overpass) sorgusu ve sonuc donusumu.
// Veri (c) OpenStreetMap katkicilari, ODbL lisansi.

const SKIP_OFFICES = ['government', 'diplomatic', 'political_party', 'ngo', 'religion', 'association', 'foundation', 'union', 'quango', 'water_utility', 'energy_supplier',
  // yazilim firmalari rakiptir
  'it'];

function buildOverpassQuery(city) {
  const name = String(city || '').replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû \-]/g, '').trim();
  if (!name) throw new Error('Gecersiz il adi: ' + city);
  const filters = [];
  for (const kind of ['["office"]', '["craft"]', '["industrial"]', '["man_made"="works"]',
    '["shop"~"^(wholesale|trade|car|car_repair|car_parts|furniture|hardware|doityourself)$"]',
    '["amenity"~"^(clinic|dentist|veterinary|driving_school)$"]', '["tourism"~"^(hotel|travel_agency)$"]']) {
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
  const out = [];
  for (const el of response.elements) {
    const t = el.tags || {};
    const website = String(t.website || t['contact:website'] || '').split(';')[0].trim();
    if (!t.name || !website || SKIP_OFFICES.includes(t.office)) continue;
    out.push({
      company_name: t.name,
      website,
      city,
      sector: t.office || t.craft || t.industrial || t.shop || t.amenity || t.tourism || t.man_made || '',
      source_url: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      source_name: 'openstreetmap',
    });
  }
  return out;
}
