/**
 * Minimal S3 request signing (AWS Signature Version 4), enough for Cloudflare R2's S3 API:
 * HEAD and PUT of one object. No dependency, so nothing between us and the archive.
 *
 * The signature covers the SHA-256 of the body (x-amz-content-sha256), so the storage
 * rejects an upload whose bytes changed on the way.
 */
import crypto from 'node:crypto';

const sha256hex = data => crypto.createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

/** S3 path encoding: every byte except unreserved characters and "/". */
const encodePath = p => p.split('/').map(seg =>
  encodeURIComponent(seg).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');

/**
 * Headers for a signed request.
 * @param {{ method: string, url: string, headers?: Record<string,string>, body?: Buffer|string,
 *           accessKeyId: string, secretAccessKey: string, region?: string, service?: string, date?: Date }} req
 */
export function signS3({ method, url, headers = {}, body = '', accessKeyId, secretAccessKey, region = 'auto', service = 's3', date = new Date() }) {
  const u = new URL(url);
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const payloadHash = headers['x-amz-content-sha256'] ?? sha256hex(body);

  const all = { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])),
    host: u.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const names = Object.keys(all).sort();
  const canonicalHeaders = names.map(n => `${n}:${all[n]}\n`).join('');
  const signedHeaders = names.join(';');
  // SigV4: every byte but unreserved ones encoded (encodeURIComponent leaves !'()* alone), sorted by code point.
  const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const query = [...u.searchParams.entries()]
    .map(([k, v]) => [enc(k), enc(v)]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`).join('&');

  const canonicalRequest = [method, encodePath(decodeURIComponent(u.pathname)), query, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonicalRequest)].join('\n');
  const key = hmac(hmac(hmac(hmac('AWS4' + secretAccessKey, day), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', key).update(stringToSign).digest('hex');

  const out = { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` };
  delete out.host; // fetch sets it, to the same value
  return out;
}
