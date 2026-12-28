import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { MiddlewareHandler } from 'hono';
import { UserQueries } from '../db';
import type { AppEnv } from '../types';

const jwksByTeamDomain = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwks(teamDomain: string) {
  let jwks = jwksByTeamDomain.get(teamDomain);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`));
    jwksByTeamDomain.set(teamDomain, jwks);
  }
  return jwks;
}

export const accessMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const env = c.env;
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.replace(/\/$/, '');
  const audience = env.ACCESS_AUD;
  const ownerEmail = env.OWNER_EMAIL?.toLowerCase();
  const ownerUserId = env.OWNER_USER_ID;

  if (!teamDomain || !audience || !ownerEmail || !ownerUserId) {
    console.error('Cloudflare Access configuration is incomplete');
    return c.json({ error: 'Server configuration error' }, 500);
  }

  const token = c.req.header('Cf-Access-Jwt-Assertion');
  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    ({ payload } = await jwtVerify(token, getJwks(teamDomain), {
      issuer: teamDomain,
      audience,
      clockTolerance: 60,
    }));
  } catch (error) {
    console.error('Cloudflare Access JWT validation failed:', error);
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  if (email !== ownerEmail) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const user = await new UserQueries(env.DB).getUserById(ownerUserId);
  if (!user) {
    console.error(`Owner user ${ownerUserId} is not provisioned in the users table`);
    return c.json({ error: 'Server not initialized' }, 500);
  }

  c.set('userId', ownerUserId);
  await next();
};
