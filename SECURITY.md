# Security policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Reports go to VulnRadar, which is operated by WSLATL LLC.

Email **security@vulnradar.dev** with the subject `[SECURITY] <short description>`. Once private vulnerability reporting is switched on for this repository, you can use that instead.

Include:

- what the problem is and what it lets someone do
- the steps or a proof of concept to reproduce it
- the version or commit you tested
- whether you want credit, and under which name

We acknowledge reports within 48 hours and aim to give a first assessment within five business days. Disclosure is agreed with you, typically after 90 days at the latest.

## In scope

- Sign-in and sessions
- Reading, searching or exporting a ticket that is not yours
- Admin pages and actions, including exports and deletion requests
- Injection, cross-site scripting and cross-site request forgery
- Disclosure of personal data

## Out of scope

- Denial of service by sheer volume
- Problems in services we do not control, such as Discord or Cloudflare
- Scanner output without a demonstrated impact
- Self-hosted copies that skip the setup in the README, such as letting traffic reach the server without the proxy

Please test only against your own copy or your own account, and do not read, change or keep other people's data.
