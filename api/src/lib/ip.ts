import type { FastifyRequest } from 'fastify';

/**
 * The visitor's real IP. Requests reach the API through Cloudflare and the Coolify proxy, so request.ip
 * is often the proxy's internal address; Cloudflare puts the visitor's address in CF-Connecting-IP.
 */
export function clientIp(request: FastifyRequest) {
  const header = (name: string) => {
    const v = request.headers[name];
    return (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim() || null;
  };
  return header('cf-connecting-ip') ?? header('true-client-ip') ?? header('x-real-ip') ?? header('x-forwarded-for') ?? request.ip;
}
