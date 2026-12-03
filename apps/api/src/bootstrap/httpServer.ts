import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

const defaultMaximumBody = 8192;
type Handler = (request: Request) => Promise<Response>;

function json(response: ServerResponse, status: number, code: string) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
  response.end(JSON.stringify({ error: { code } }));
}

async function readBody(request: IncomingMessage, maximumBody: number): Promise<Buffer | undefined | false> {
  if (request.method !== 'POST' && request.method !== 'PATCH') return undefined;
  if (Number(request.headers['content-length']) > maximumBody) return false;
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += part.length;
    if (bytes > maximumBody) return false;
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

export function makeHttpServer(origin: string, handler: Handler, options: {
  avatarUploadMax?:number;
  coverUploadMax?:number;
}={}) {
  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000, maxHeaderSize: 16_384 }, async (request, response) => {
    try {
      if (request.headers.origin && request.headers.origin !== origin) return json(response, 403, 'origin_denied');
      response.setHeader('Vary', 'Origin');
      if (request.headers.origin === origin) response.setHeader('Access-Control-Allow-Origin', origin);
      if (request.method === 'OPTIONS') {
        response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
        response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        response.writeHead(204);
        response.end();
        return;
      }
      const path = request.url;
      if (!path?.startsWith('/') || path.startsWith('//') || path.includes('\\')) return json(response, 400, 'invalid_url');
      if (path === '/healthz' && request.method === 'GET') {
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end('{"ok":true}');
        return;
      }
      const imageRoute=request.method==='POST'&&['/api/v1/passport/avatar','/api/v1/passport/cover'].includes(path);
      const imageMax=path==='/api/v1/passport/cover'?options.coverUploadMax:options.avatarUploadMax;
      if(imageRoute&&!request.headers.authorization){request.resume();return json(response,401,'authentication_required');}
      if(imageRoute&&!imageMax){request.resume();return json(response,503,'media_requires_verified_provider');}
      const body = await readBody(request,imageRoute?(imageMax??defaultMaximumBody):defaultMaximumBody);
      if (body === false) {
        request.resume();
        return json(response, 413, 'body_too_large');
      }
      const headers = new Headers();
      if (request.headers.authorization) headers.set('Authorization', request.headers.authorization);
      if (request.headers['content-type']) headers.set('Content-Type', request.headers['content-type']);
      const result = await handler(new Request('http://api.internal'+path, {
        method: request.method,
        headers,
        body: body && body.length ? new Uint8Array(body) : undefined,
      }));
      result.headers.forEach((value, name) => response.setHeader(name, value));
      response.statusCode = result.status;
      response.end(result.body?Buffer.from(await result.arrayBuffer()):undefined);
    } catch {
      if (!response.headersSent) json(response, 500, 'internal_error');
      else response.end();
    }
  });
}
