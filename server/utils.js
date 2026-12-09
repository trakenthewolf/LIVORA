const fs = require('fs');
const path = require('path');
const { URL } = require('url');

function json(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function notFound(res) { json(res, 404, { error: 'No encontrado' }); }
function badRequest(res, msg) { json(res, 400, { error: msg || 'Solicitud inválida' }); }

async function readBody(req, limit = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) { reject(new Error('Payload demasiado grande')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); }
  catch { throw new Error('JSON inválido'); }
}

function parseUrl(req) {
  const host = req.headers.host || 'localhost';
  return new URL(req.url, `http://${host}`);
}

function match(pathname, pattern) {
  // pattern like /api/products/:id
  const pa = pathname.split('/').filter(Boolean);
  const pb = pattern.split('/').filter(Boolean);
  if (pa.length !== pb.length) return null;
  const params = {};
  for (let i = 0; i < pb.length; i++) {
    if (pb[i].startsWith(':')) params[pb[i].slice(1)] = decodeURIComponent(pa[i]);
    else if (pb[i] !== pa[i]) return null;
  }
  return params;
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain; charset=utf-8'
  })[ext] || 'application/octet-stream';
}

function serveFile(res, filePath, req) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const isHtml = ext === '.html';
  const isAsset = ['.css','.js','.svg','.png','.jpg','.jpeg','.webp','.gif','.ico','.woff','.woff2','.ttf'].includes(ext);
  // HTML should revalidate (so deploys show up). Static assets can be cached aggressively.
  const cacheControl = isHtml
    ? 'no-cache'
    : (isAsset ? 'public, max-age=604800, stale-while-revalidate=86400' : 'no-cache');

  const etag = 'W/"' + stat.size.toString(16) + '-' + Math.floor(stat.mtimeMs).toString(16) + '"';
  const headers = {
    'Content-Type': contentType(filePath),
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'Last-Modified': stat.mtime.toUTCString(),
    'ETag': etag,
    'Accept-Ranges': 'bytes'
  };

  const inm = req && req.headers && (req.headers['if-none-match'] || req.headers['if-none-match']);
  if (inm && inm === etag) {
    res.writeHead(304, { 'Cache-Control': cacheControl, 'ETag': etag, 'Last-Modified': headers['Last-Modified'] });
    res.end();
    return true;
  }

  res.writeHead(200, headers);
  if (req && req.method === 'HEAD') { res.end(); return true; }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function parseMultipart(req, bodyBuffer) {
  // Minimal multipart parser for single/multiple file fields and text fields.
  const contentTypeHeader = req.headers['content-type'] || '';
  const m = contentTypeHeader.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!m) return { fields: {}, files: [] };
  const boundary = Buffer.from('--' + (m[1] || m[2]));
  const end = Buffer.from('--' + (m[1] || m[2]) + '--');
  const parts = [];
  let start = 0;
  // split by boundary
  while (true) {
    const idx = bodyBuffer.indexOf(boundary, start);
    if (idx === -1) break;
    if (start !== 0) parts.push(bodyBuffer.slice(start, idx - 2)); // exclude CRLF before boundary
    start = idx + boundary.length + 2; // skip CRLF
  }
  const fields = {};
  const files = [];
  for (const part of parts) {
    if (!part || !part.length) continue;
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd === -1) continue;
    const headerText = part.slice(0, headerEnd).toString('utf8');
    let content = part.slice(headerEnd + 4);
    // trim trailing CRLF
    if (content.length >= 2 && content[content.length - 2] === 13 && content[content.length - 1] === 10) {
      content = content.slice(0, -2);
    }
    const nameMatch = headerText.match(/name="([^"]+)"/);
    const filenameMatch = headerText.match(/filename="([^"]*)"/);
    const typeMatch = headerText.match(/Content-Type:\s*([^\r\n]+)/i);
    const name = nameMatch ? nameMatch[1] : '';
    if (filenameMatch && filenameMatch[1]) {
      files.push({
        field: name,
        filename: filenameMatch[1],
        contentType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
        data: content
      });
    } else if (name) {
      const val = content.toString('utf8');
      if (fields[name] === undefined) fields[name] = val;
      else if (Array.isArray(fields[name])) fields[name].push(val);
      else fields[name] = [fields[name], val];
    }
  }
  return { fields, files };
}

function safeFilename(name) {
  const ext = path.extname(name || '').toLowerCase();
  const base = path.basename(name || 'file', ext).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'img';
  return base + ext;
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

module.exports = { json, notFound, badRequest, readBody, readJson, parseUrl, match, contentType, serveFile, parseMultipart, safeFilename, slugify };
