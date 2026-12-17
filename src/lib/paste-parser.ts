// Quick Paste parser: turns raw Messenger / WhatsApp customer text into { name, phone, district, area, address }.
// Pure, client-safe, no dependencies besides the static place lists.
import { DISTRICTS } from './bd';
import { AREAS } from './bd-areas';

export type Parsed = {
  name: string; phone: string; extraPhones: string[]; district: string | null; area: string; address: string;
  warnings: string[]; filled: string[];
};

const BN = '০১২৩৪৫৬৭৮৯';
const ascii = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9ঀ-৿]+/g, '');

const DISTRICT_VARIANTS: Record<string, string[]> = {
  Chattogram: ['Chittagong', 'Chittagonj', 'Ctg', 'Chattagram', 'চট্টগ্রাম', 'চিটাগাং'], Dhaka: ['Dacca', 'ঢাকা'], Cumilla: ['Comilla', 'কুমিল্লা'], Barishal: ['Barisal', 'বরিশাল'],
  Bogura: ['Bogra', 'বগুড়া'], Jashore: ['Jessore', 'যশোর'], "Cox's Bazar": ['Coxs Bazar', 'Cox Bazar', 'Coxsbazar', 'Coxbazar', 'কক্সবাজার'], Brahmanbaria: ['B.baria', 'Bbaria', 'B Baria', 'ব্রাহ্মণবাড়িয়া'],
  Narayanganj: ['Narayangonj', 'Narayangang', 'Narayanganj', 'নারায়ণগঞ্জ'], Mymensingh: ['Mymensing', 'Maymansingh', 'ময়মনসিংহ'], Sylhet: ['Silet', 'Sylet', 'সিলেট'], Moulvibazar: ['Maulvibazar', 'Moulvi Bazar', 'Maulvi Bazar', 'মৌলভীবাজার'],
  Chapainawabganj: ['Chapai Nawabganj', 'Chapainababganj', 'Nawabganj Chapai', 'চাঁপাইনবাবগঞ্জ'], Jhalokathi: ['Jhalakati', 'Jhalokati', 'ঝালকাঠি'], Khagrachhari: ['Khagrachari', 'Khagrachori', 'খাগড়াছড়ি'], Gazipur: ['Gajipur', 'গাজীপুর'],
  Khulna: ['খুলনা'], Rajshahi: ['রাজশাহী'], Rangpur: ['রংপুর'], Narsingdi: ['Narshingdi', 'Narsinghdi', 'নরসিংদী'], Tangail: ['টাঙ্গাইল'], Faridpur: ['ফরিদপুর'], Kishoreganj: ['Kishorganj', 'কিশোরগঞ্জ'], Munshiganj: ['Munshigonj', 'মুন্সীগঞ্জ'],
  Manikganj: ['Manikgonj', 'মানিকগঞ্জ'], Noakhali: ['Noyakhali', 'নোয়াখালী'], Feni: ['ফেনী'], Pabna: ['পাবনা'], Kushtia: ['কুষ্টিয়া'], Dinajpur: ['দিনাজপুর'], Bhola: ['ভোলা'], Patuakhali: ['পটুয়াখালী'], Habiganj: ['Hobiganj', 'হবিগঞ্জ'],
  Sirajganj: ['Sirajgonj', 'সিরাজগঞ্জ'], Natore: ['নাটোর'], Naogaon: ['Noagaon', 'নওগাঁ'], Joypurhat: ['Jaipurhat', 'জয়পুরহাট'], Lakshmipur: ['Laxmipur', 'লক্ষ্মীপুর'], Chandpur: ['চাঁদপুর'], Netrokona: ['Netrakona', 'নেত্রকোণা'], Jamalpur: ['জামালপুর'],
  Sunamganj: ['Sunamgonj', 'সুনামগঞ্জ'], Bagerhat: ['Bagarhat', 'বাগেরহাট'], Satkhira: ['সাতক্ষীরা'], Jhenaidah: ['Jhenidah', 'ঝিনাইদহ'], Thakurgaon: ['Thakurgoan', 'ঠাকুরগাঁও'], Panchagarh: ['Panchagor', 'পঞ্চগড়'], Nilphamari: ['নীলফামারী'], Lalmonirhat: ['লালমনিরহাট'], Kurigram: ['কুড়িগ্রাম'], Gaibandha: ['গাইবান্ধা'],
  Rangamati: ['রাঙ্গামাটি'], Bandarban: ['বান্দরবান'], Madaripur: ['মাদারীপুর'], Gopalganj: ['গোপালগঞ্জ'], Shariatpur: ['শরীয়তপুর'], Rajbari: ['রাজবাড়ী'], Barguna: ['বরগুনা'], Pirojpur: ['পিরোজপুর'], Magura: ['মাগুরা'], Narail: ['নড়াইল'], Meherpur: ['মেহেরপুর'], Chuadanga: ['চুয়াডাঙ্গা'], Sherpur: ['শেরপুর'],
};

type Entry = { key: string; canon: string; district?: string; raw: string };
const split = (s: string) => s.split('|').map((x) => x.trim()).filter(Boolean);

const DIST_ENTRIES: Entry[] = DISTRICTS.flatMap((d) => [d, ...(DISTRICT_VARIANTS[d] || [])].map((v) => ({ key: key(v), canon: d, raw: v })));
const AREA_ENTRIES: Entry[] = Object.entries(AREAS).flatMap(([dist, list]) =>
  list.flatMap((item) => { const [canon, ...alts] = split(item); return [canon, ...alts].map((v) => ({ key: key(v), canon, district: dist, raw: v })); }));

const distMap = new Map<string, Entry>(); DIST_ENTRIES.forEach((e) => { if (e.key && !distMap.has(e.key)) distMap.set(e.key, e); });
// Area names shared by several districts (e.g. Tongi, Kotwali) must not force a district.
const areaMap = new Map<string, Entry>();
AREA_ENTRIES.forEach((e) => { if (!e.key) return; const ex = areaMap.get(e.key); if (!ex) areaMap.set(e.key, e); else if (ex.district !== e.district) areaMap.set(e.key, { ...ex, district: undefined }); });

function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i; let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const t = dp[j]; dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; rowMin = Math.min(rowMin, dp[j]);
    }
    if (rowMin > max) return max + 1;
  }
  return dp[b.length];
}
const fuzzyKeys = (map: Map<string, Entry>) => Array.from(map.keys()).filter((k) => /^[a-z]+$/.test(k) && k.length >= 7);
const DIST_FUZZY = fuzzyKeys(distMap); const AREA_FUZZY = fuzzyKeys(areaMap);

type Tok = { t: string; s: number; e: number };
const tokenize = (text: string): Tok[] => Array.from(text.matchAll(/[A-Za-z0-9ঀ-৿]+/g)).map((m) => ({ t: m[0], s: m.index!, e: m.index! + m[0].length }));
type Hit = { entry: Entry; s: number; e: number };

function findPlaces(text: string, map: Map<string, Entry>, fuzzy: string[]): Hit[] {
  const toks = tokenize(text); const hits: Hit[] = [];
  for (let i = 0; i < toks.length; i++) {
    let done = false;
    for (let n = Math.min(3, toks.length - i); n >= 1 && !done; n--) {
      const k = key(toks.slice(i, i + n).map((x) => x.t).join(''));
      if (/^\d+$/.test(k)) continue;
      let entry = map.get(k);
      if (!entry && k.length >= 7 && /^[a-z]+$/.test(k)) {
        const max = k.length >= 10 ? 2 : 1;
        const f = fuzzy.find((c) => lev(k, c, max) <= max);
        if (f) entry = map.get(f);
      }
      if (entry) { hits.push({ entry, s: toks[i].s, e: toks[i + n - 1].e }); i += n - 1; done = true; }
    }
  }
  return hits;
}

// ---- phone ----
function bdPhone(digitsRaw: string): string {
  let d = digitsRaw.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('880') && d.length === 13) d = '0' + d.slice(3);
  else if (d.length === 10 && /^1[3-9]/.test(d)) d = '0' + d;
  return /^01[3-9]\d{8}$/.test(d) ? d : '';
}
const PHONE_LABEL_BEFORE_MARK = /(?:phone|mobile|mob|cell|contact|whatsapp|number|num|ph|tel|ফোন|মোবাইল|নম্বর|নাম্বার|হোয়াটসঅ্যাপ)(?:\s*(?:no\.?|number|নং))?\s*[:：=\-–]?\s*\u0001/gi;
// A "run" = digits separated only by spaces/dots/dashes/brackets ON THE SAME LINE (never across a newline,
// otherwise a postal code on the previous line, e.g. "Khulna-9000", would swallow the number below it).
const RUN = /\+?\d[\d \t ().\-]*\d|\d/g;

function pullPhones(text: string) {
  const phones: string[] = []; const seen = new Set<string>();
  const rest = text.replace(RUN, (run) => {
    const groups = Array.from(run.matchAll(/\d+/g)).map((m) => ({ d: m[0], s: m.index!, e: m.index! + m[0].length }));
    let out = ''; let pos = 0; let i = 0;
    while (i < groups.length) {
      let hit = -1; let p = '';
      for (let j = Math.min(groups.length - 1, i + 7); j >= i; j--) { // longest valid window starting at group i
        const cand = bdPhone(groups.slice(i, j + 1).map((g) => g.d).join(''));
        if (cand) { hit = j; p = cand; break; }
      }
      if (hit < 0) { i++; continue; }
      if (!seen.has(p)) { seen.add(p); phones.push(p); }
      out += run.slice(pos, groups[i].s) + ' \u0001 '; pos = groups[hit].e; i = hit + 1;
    }
    return out + run.slice(pos);
  }).replace(PHONE_LABEL_BEFORE_MARK, ' \u0001 ');
  return { phones, rest };
}

// ---- labels ----
const L = {
  name: '(?:customer\\s*name|cust\\s*name|full\\s*name|name|নাম)',
  phone: '(?:phone|mobile|mob|cell|contact|whatsapp|number|ফোন|মোবাইল|নম্বর|নাম্বার)(?:\\s*(?:no\\.?|number|নং))?',
  address: '(?:full\\s*address|delivery\\s*address|address|addr|add|ঠিকানা)',
  area: '(?:thana|upazila|upazilla|area|police\\s*station|ps|এলাকা|থানা|উপজেলা)',
  district: '(?:district|zila|zilla|dist|জেলা)',
};
const SEP = '(?:[:：=]|[-–—](?=\\s))\\s*';
const LABEL_RE = new RegExp(`(?:^|[\\s,;|])(${Object.entries(L).map(([k, v]) => `(?<${k}>${v})`).join('|')})\\s*${SEP}`, 'gi');

function extractLabeled(text: string) {
  const found: { kind: keyof typeof L; s: number; vs: number }[] = [];
  for (const m of text.matchAll(LABEL_RE)) {
    const g = m.groups || {}; const kind = (Object.keys(L) as (keyof typeof L)[]).find((k) => g[k]);
    if (!kind) continue;
    const start = m.index! + (m[0].length - m[0].trimStart().length);
    found.push({ kind, s: start, vs: m.index! + m[0].length });
  }
  const values: Partial<Record<keyof typeof L, string>> = {};
  const ranges: [number, number][] = [];
  found.forEach((f, i) => {
    const end = i + 1 < found.length ? found[i + 1].s : text.length;
    let v = text.slice(f.vs, end).replace(/[\s,;|]+$/g, '').trim();
    if (f.kind !== 'address') v = v.split(/\n/)[0].trim(); // single-line fields stop at line end
    else v = v.replace(/\n+/g, ', ');
    if (v && !values[f.kind]) values[f.kind] = v;
    ranges.push([f.s, end]);
  });
  let rest = ''; let pos = 0;
  for (const [s0, e0] of ranges) { rest += text.slice(pos, s0) + '\n'; pos = e0; }
  rest += text.slice(pos);
  return { values, rest };
}

const ADDR_KW = /\b(house|home|flat|road|rd|lane|block|sector|village|vill|post|po|ps|thana|upazila|upazilla|zila|district|ward|union|bazar|bazaar|market|building|floor|apt|apartment|holding|area|near|beside|opposite|behind|colony|para|gram|goli|avenue|ave|street|city|town|cantonment|mor|stand|office|school|college|mosque|masjid|hospital|bari|basa|plot|shop|tower|plaza|center|centre)\b|বাড়ি|রোড|গ্রাম|ডাকঘর|থানা|জেলা|ঠিকানা|এলাকা|মহল্লা|পাড়া|ফ্ল্যাট|ব্লক|সেক্টর|বাজার/i;
const LEAD_LABEL = /^\s*(?:customer\s*name|name|নাম|address|ঠিকানা|phone|mobile|district|thana|area)\s*[:：=\-–]?\s+/i;

function clean(s: string) { return s.replace(/\u0001/g, ' ').replace(/[\s ]+/g, ' ').replace(/^[\s,;:|\-–—.]+|[\s,;:|\-–—.]+$/g, '').trim(); }

export function parsePaste(raw: string): Parsed {
  const warnings: string[] = [];
  let text = ascii(raw || '').replace(/[​-‏﻿]/g, '').replace(/\r/g, '').replace(/\p{Extended_Pictographic}/gu, ' ').replace(/[••●▪►➤✔✅☎]+/g, ' ');
  text = text.replace(/\n{2,}/g, '\n').trim();
  const out: Parsed = { name: '', phone: '', extraPhones: [], district: null, area: '', address: '', warnings, filled: [] };
  if (!text) return out;

  // 1) labelled fields (Name: …, Phone: …, Address: …) in any order, one line or many
  const { values: lab, rest: afterLabels } = extractLabeled(text);

  // 2) phones: labelled value first, then anywhere in the remaining free text
  const labPhone = lab.phone ? pullPhones(lab.phone).phones : [];
  for (const k of ['name', 'address', 'area', 'district'] as const) { // a bare number sitting inside another labelled block
    const v = lab[k]; if (!v) continue; const pp = pullPhones(v);
    if (pp.phones.length) { labPhone.push(...pp.phones.filter((p) => !labPhone.includes(p))); lab[k] = clean(pp.rest); }
  }
  const free = pullPhones(afterLabels);
  const phones = [...labPhone, ...free.phones.filter((p) => !labPhone.includes(p))];
  out.phone = phones[0] || ''; out.extraPhones = phones.slice(1);

  // 3) split free text into segments
  const lines = free.rest.split('\n').map((l) => l.trim()).filter((l) => clean(l));
  let segs: string[] = [];
  if (lines.length <= 1) segs = (lines[0] || '').split(/[,|;]+/); else lines.forEach((l) => segs.push(...l.split(/[|;]+/)));
  const all = segs.map((s) => ({ raw: s, hadPhone: s.includes('\u0001'), text: clean(s.replace(LEAD_LABEL, '')), near: false }));
  all.forEach((x, i) => { if (x.hadPhone && !/[A-Za-z0-9\u0980-\u09FF]/.test(x.text)) { if (all[i - 1]) all[i - 1].near = true; if (all[i + 1]) all[i + 1].near = true; } });
  const segInfo = all.filter((x) => /[A-Za-z0-9\u0980-\u09FF]/.test(x.text));

  // 4) district + area (labelled value, else anywhere in the text)
  const scan = [lab.district, lab.area, lab.address, ...segInfo.map((x) => x.text)].filter(Boolean).join(' \n ');
  const distHits = findPlaces(lab.district || scan, distMap, DIST_FUZZY);
  const areaHits = findPlaces(lab.area || scan, areaMap, AREA_FUZZY);
  const pickDist = (hits: Hit[]) => hits.length ? hits[hits.length - 1].entry.canon : null; // addresses usually end with the district
  let district = lab.district ? pickDist(findPlaces(lab.district, distMap, DIST_FUZZY)) : null;
  if (!district) district = pickDist(distHits);
  const areaHit = areaHits.length ? areaHits[areaHits.length - 1].entry : null;
  if (lab.area) out.area = (areaHit && areaHit.canon) || lab.area;
  else if (areaHit) out.area = areaHit.canon;
  if (!district && areaHit?.district) district = areaHit.district;
  if (!out.area && /\bsadar\b|সদর/i.test(scan)) out.area = 'Sadar';
  out.district = district;

  // 5) name
  const locTokens = new Set([...distHits, ...areaHits].map((h) => h.entry.key));
  const isLocationOnly = (t: string) => { const ks = tokenize(t).map((x) => key(x.t)); return ks.length > 0 && ks.every((k) => locTokens.has(k) || ['dhaka', 'bd', 'bangladesh', 'sadar'].includes(k)); };
  const nameOk = (t: string) => !/\d/.test(t) && t.length >= 2 && t.length <= 50 && t.split(/\s+/).length <= 5 && !ADDR_KW.test(t) && !isLocationOnly(t);
  let nameIdx = -1;
  if (lab.name) out.name = clean(lab.name.replace(/\u0001/g, ' '));
  else {
    let best = -1;
    segInfo.forEach((x, i) => {
      if (!nameOk(x.text)) return;
      const words = x.text.split(/\s+/).length;
      const hasLoc = tokenize(x.text).some((tk) => locTokens.has(key(tk.t)));
      const score = (i === 0 ? 1 : 0) + (i === segInfo.length - 1 ? 1 : 0) + (x.hadPhone ? 2 : 0) + (x.near ? 1 : 0) + (words >= 2 ? 1 : 0) + (words <= 3 ? 1 : 0) - (hasLoc ? 2 : 0);
      if (score > best) { best = score; nameIdx = i; }
    });
    if (nameIdx >= 0) out.name = segInfo[nameIdx].text;
    else if (segInfo.length) {
      // single run of words "Imran Hossain House 5 Road 3 …": take the leading words before the first digit / address keyword / place
      const t0 = segInfo[0].text; const words = t0.split(/\s+/); const lead: string[] = [];
      const hitRanges = [...findPlaces(t0, distMap, DIST_FUZZY), ...findPlaces(t0, areaMap, AREA_FUZZY)];
      let cursor = 0;
      for (const w of words) {
        const at = t0.indexOf(w, cursor); cursor = at + w.length;
        const inPlace = hitRanges.some((h) => at < h.e && at + w.length > h.s);
        if (/\d/.test(w) || ADDR_KW.test(w) || inPlace || locTokens.has(key(w)) || lead.length >= 4) break;
        lead.push(w);
      }
      if (lead.length && lead.length < words.length) { out.name = lead.join(' '); segInfo[0] = { ...segInfo[0], text: words.slice(lead.length).join(' ') }; }
    }
  }

  // 6) address = everything else
  if (lab.address) out.address = clean(lab.address.replace(/\u0001/g, ' '));
  else {
    const keep = segInfo.filter((x, i) => i !== nameIdx && !isLocationOnly(x.text) && x.text !== out.name).map((x) => x.text);
    out.address = keep.join(', ');
    if (!out.address) out.address = segInfo.filter((x, i) => i !== nameIdx && x.text !== out.name).map((x) => x.text).join(', ');
  }
  if (out.name && out.address.toLowerCase().startsWith(out.name.toLowerCase() + ' ')) out.address = out.address.slice(out.name.length).trim();

  out.name = out.name.replace(/^(?:order(?:ed)?(?:\s+(?:for|by))?|my name is|name is|customer|cust|to|for|আমি|নাম)\s+/i, '').trim();

  // report
  if (out.name) out.filled.push('Name'); else warnings.push('Name not found – type it manually');
  if (out.phone) out.filled.push('Phone'); else warnings.push('No valid Bangladeshi mobile number found – enter it manually');
  if (out.district) out.filled.push(`District (${out.district})`); else warnings.push('District not recognised – please select it manually');
  if (out.area) out.filled.push(`Area (${out.area})`); else warnings.push('Area / Thana not recognised – type it if needed');
  if (out.address) out.filled.push('Address'); else warnings.push('Address not found – type it manually');
  if (out.extraPhones.length) warnings.push(`Extra number${out.extraPhones.length > 1 ? 's' : ''} found: ${out.extraPhones.join(', ')} (added to Notes)`);
  return out;
}

/** Suggestions for the Area / Thana input for a district. */
export const areaSuggestions = (district: string) => (AREAS[district] || []).map((i) => i.split('|')[0]).filter((v, i, a) => a.indexOf(v) === i);
