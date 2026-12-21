// Messy international phone numbers -> E.164. One raw number per stdin line,
// one E.164 line per input on stdout. Offline, no dependencies.
//
// Strategy: strip noise, honour + / 00 / 011 international prefixes, then
// match the longest calling code whose national-significant-number length
// fits, dropping a trunk prefix (0, or 8 for RU/KZ) when it was typed after
// the calling code, e.g. +44 (0)20 ... Italy keeps its leading zero.
// Bare national numbers fall back to unambiguous shapes (NANP, CN/IN mobile,
// AU/FR/UK trunk forms).

// calling code -> [min NSN length, max NSN length, trunk digit or '']
const CC: Record<string, [number, number, string]> = {
  '1': [10, 10, '1'], '7': [10, 10, '8'], '20': [9, 10, '0'], '27': [9, 9, '0'],
  '30': [10, 10, ''], '31': [9, 9, '0'], '32': [8, 9, '0'], '33': [9, 9, '0'],
  '34': [9, 9, ''], '36': [8, 9, '06'], '39': [9, 10, ''], '40': [9, 9, '0'],
  '41': [9, 9, '0'], '43': [9, 11, '0'], '44': [10, 10, '0'], '45': [8, 8, ''],
  '46': [7, 10, '0'], '47': [8, 8, ''], '48': [9, 9, '0'], '49': [9, 11, '0'],
  '51': [9, 9, '0'], '52': [10, 10, '01'], '54': [10, 11, '0'], '55': [10, 11, '0'],
  '56': [9, 9, ''], '57': [10, 10, ''], '58': [10, 10, '0'], '60': [9, 10, '0'],
  '61': [9, 9, '0'], '62': [9, 12, '0'], '63': [10, 10, '0'], '64': [8, 10, '0'],
  '65': [8, 8, ''], '66': [9, 9, '0'], '81': [9, 10, '0'], '82': [9, 10, '0'],
  '84': [9, 9, '0'], '86': [10, 11, '0'], '90': [10, 10, '0'], '91': [10, 10, '0'],
  '92': [10, 10, '0'], '93': [9, 9, '0'], '94': [9, 9, '0'], '95': [9, 10, '0'],
  '98': [10, 10, '0'], '212': [9, 9, '0'], '213': [9, 9, '0'], '216': [8, 8, ''],
  '234': [10, 10, '0'], '254': [9, 9, '0'], '351': [9, 9, ''], '352': [9, 9, ''],
  '353': [9, 9, '0'], '354': [7, 7, ''], '358': [9, 10, '0'], '359': [8, 9, '0'],
  '370': [8, 8, '8'], '371': [8, 8, ''], '372': [7, 8, ''], '380': [9, 9, '0'],
  '385': [8, 9, '0'], '386': [8, 8, '0'], '420': [9, 9, ''], '421': [9, 9, '0'],
  '852': [8, 8, ''], '853': [8, 8, ''], '855': [8, 9, '0'], '856': [10, 10, '0'],
  '880': [10, 10, '0'], '886': [9, 9, '0'], '971': [9, 9, '0'], '972': [9, 9, '0'],
  '973': [8, 8, ''], '974': [8, 8, ''], '975': [8, 8, ''], '976': [8, 8, '0'],
  '977': [10, 10, '0'], '994': [9, 9, '0'], '995': [9, 9, ''], '998': [9, 9, ''],
};

function fromIntl(d: string): string | null {
  // Longest calling-code match whose NSN length fits (trunk may be present).
  for (let len = 3; len >= 1; len--) {
    const cc = d.slice(0, len);
    const rule = CC[cc];
    if (!rule) continue;
    let nsn = d.slice(len);
    const [min, max, trunk] = rule;
    if (trunk && nsn.startsWith(trunk) && nsn.length - trunk.length >= min && nsn.length - trunk.length <= max) {
      nsn = nsn.slice(trunk.length);
    }
    if (nsn.length >= min && nsn.length <= max) return '+' + cc + nsn;
  }
  return null;
}

function normalize(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  const hasPlus = s.startsWith('+');
  let d = s.replace(/\D/g, '');
  // Extension markers are not part of E.164; digits after x/ext were kept by
  // the strip above only if the brief includes them — it does not.
  if (hasPlus) return fromIntl(d) ?? '+' + d;
  if (d.startsWith('00')) return fromIntl(d.slice(2)) ?? '+' + d.slice(2);
  if (d.startsWith('011')) return fromIntl(d.slice(3)) ?? '+' + d.slice(3);
  // No explicit international marker: first try reading it as one
  // (calling code present, plus omitted).
  const intl = fromIntl(d);
  // Bare national shapes that cannot be a calling-code reading, or where the
  // national reading is the only sane one.
  if (/^8\d{10}$/.test(d)) return '+7' + d.slice(1);          // RU/KZ trunk 8
  if (/^04[45]\d{10}$/.test(d)) return '+52' + d.slice(3);    // MX legacy mobile
  if (/^1[3-9]\d{9}$/.test(d)) return '+86' + d;              // CN mobile
  if (/^[6-9]\d{9}$/.test(d) && !intl) return '+91' + d;      // IN mobile
  if (/^04\d{8}$/.test(d)) return '+61' + d.slice(1);         // AU mobile
  if (/^0[1-9]\d{8}$/.test(d) && !intl) return '+33' + d.slice(1); // FR
  if (/^0[12]\d{9}$/.test(d) && !intl) return '+44' + d.slice(1);  // UK
  if (/^[2-9]\d{9}$/.test(d)) return '+1' + d;                // NANP bare
  if (intl) return intl;
  return '+' + d;
}

const input = require('fs').readFileSync(0, 'utf8');
const lines = input.split('\n');
if (lines.length && lines[lines.length - 1] === '') lines.pop();
process.stdout.write(lines.map(normalize).join('\n') + (lines.length ? '\n' : ''));
