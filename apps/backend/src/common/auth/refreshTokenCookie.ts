import type { CookieSerializeOptions } from '@fastify/cookie';

import type { Config } from '../../core/config.ts';

export interface RefreshTokenCookie {
  readonly name: string;
  // Browsers only drop a cookie when it is cleared with the same path and domain it was set with,
  // so pass these options to both `setCookie` and `clearCookie`.
  readonly options: CookieSerializeOptions;
}

export function createRefreshTokenCookie(config: Config): RefreshTokenCookie {
  const { name, sameSite, domain } = config.cookie.refreshToken;

  return {
    name,
    options: {
      httpOnly: true,
      secure: true,
      sameSite,
      path: '/',
      maxAge: config.token.refresh.expiresIn,
      ...(domain ? { domain } : {}),
    },
  };
}
