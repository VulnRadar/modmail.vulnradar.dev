<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/vulnradar-lockup-on-dark.svg">
    <img alt="VulnRadar" src="public/brand/vulnradar-lockup-on-light.svg" width="280">
  </picture>
</p>

# VulnRadar ModMail website

The website for VulnRadar's ModMail bot at [modmail.vulnradar.dev](https://modmail.vulnradar.dev). People read, search and download their closed tickets and can ask for their data to be deleted. Admins see every ticket, figures, deletion requests and an activity log.

The bot writes the tickets into PostgreSQL; this site reads them. The two never call each other.

## Running it

Needs Node 22.12 or later and the PostgreSQL database the bot writes to.

```bash
npm ci
npm run build
npm start
```

For development, `npm run dev`. Before sending a change, run `npm test` and `npm run typecheck`.

## Configuration

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | PostgreSQL address of the database shared with the bot |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | The Discord application used to sign in |
| `NEXT_PUBLIC_APP_URL` | The exact address visitors use, such as `https://modmail.vulnradar.dev`. It is read when the app is built, and writes from any other address are refused |
| `DISCORD_REDIRECT_URI` | Optional. Defaults to `/api/auth/callback` on the address above, and must use the same host |
| `CLIENT_IP_HEADER` | Optional. The header your proxy overwrites with the visitor's address. Defaults to `cf-connecting-ip` |

Behind Cloudflare, let only Cloudflare reach the server (its IP ranges or a tunnel), otherwise the address header can be forged. Keep Cloudflare's "Remove visitor IP headers" setting off.

In production, visitors who arrive over plain `http` are redirected to `https`. Your proxy must pass the public `Host` header on, and say how the visitor connected with `CF-Visitor` (Cloudflare sends it) or `X-Forwarded-Proto`. A proxy that handles TLS and sends neither would make the site redirect to itself.

## Layout

| Folder | What is in it |
| --- | --- |
| `app/` | Pages and API routes |
| `components/` | Shared pieces, ticket views and the admin sections |
| `lib/` | Database queries, sign-in, security checks and formatting |
| `public/brand/` | The VulnRadar lockups, used as shipped |
| `tests/` | Vitest |

Colors and type follow vulnradar.dev: the tokens are in `app/globals.css`.

## Security

Please report security problems privately, as described in the [security policy](SECURITY.md).

## Legal

Using the site at modmail.vulnradar.dev is covered by VulnRadar's [terms of service](https://vulnradar.dev/legal/terms), [privacy policy](https://vulnradar.dev/legal/privacy) and [acceptable use policy](https://vulnradar.dev/legal/acceptable-use).

## License

Copyright (C) 2026 the VulnRadar authors. Licensed under the GNU General Public License v3.0 only. The VulnRadar name and logo are not covered by this licence.

See [LICENSE](LICENSE) for the full text. The logo files and images in `public/` are part of that exception, so if you run your own copy, use your own name and logo.


Made by [RejectModders](https://rejectmodders.dev). Hosted by [WSLATL](https://wslatl.com).
