// Code node kaynaklarini n8n sandbox'ina benzer bir ortamda yukler:
// URL, TextDecoder, require yoktur (n8n 2.49.8'de olculdu).
import fs from 'node:fs';
import vm from 'node:vm';

export function load(file, names) {
  const src = fs.readFileSync(new URL(`../../n8n/code/${file}`, import.meta.url), 'utf8');
  const api = vm.runInNewContext(`${src}\n;({ ${names.join(', ')} })`, { Buffer });
  // Baska realm'den gelen nesneleri duz JSON'a cevirir (deepStrictEqual icin).
  const plain = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  return Object.fromEntries(Object.entries(api).map(([k, fn]) => [k, (...a) => plain(fn(...a))]));
}
