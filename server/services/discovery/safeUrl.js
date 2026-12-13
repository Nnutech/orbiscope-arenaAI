import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import axios from 'axios';

function isPrivateIpv4(address) {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !isPrivateIpv4(address);
  if (family === 6) {
    const normalized = address.toLowerCase();
    // Global unicast IPv6 only. Reject loopback, link-local, unique-local,
    // IPv4-mapped, and other special-purpose address ranges.
    return normalized.startsWith('2') || normalized.startsWith('3');
  }
  return false;
}

export async function assertPublicHttpUrl(value) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error('Invalid URL'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only HTTP and HTTPS URLs are allowed');
  if (parsed.username || parsed.password) throw new Error('URLs containing credentials are not allowed');
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Local network URLs are not allowed');
  }
  const addresses = isIP(hostname) ? [{ address: hostname }] : await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(item => !isPublicAddress(item.address))) {
    throw new Error('The URL resolves to a non-public network address');
  }
  return parsed;
}

export async function fetchPublicPage(value, { timeout = 15000, maxContentLength = 5 * 1024 * 1024 } = {}) {
  let current = value;
  for (let redirect = 0; redirect <= 4; redirect += 1) {
    await assertPublicHttpUrl(current);
    const response = await axios.get(current, {
      timeout,
      maxContentLength,
      maxRedirects: 0,
      responseType: 'text',
      validateStatus: status => status < 400,
      headers: { 'User-Agent': 'OpportunityRadarBot/1.0 (+public opportunity discovery)' }
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.location;
      if (!location) throw new Error(`Redirect from ${current} has no destination`);
      current = new URL(location, current).href;
      continue;
    }
    return { response, finalUrl: current };
  }
  throw new Error('Too many redirects while fetching page');
}
