# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 2.x | Yes |
| 1.x | No. 1.x evaluates parts of mapping files as JavaScript; upgrade to 2.x |

## Reporting a vulnerability

Report vulnerabilities privately through [GitHub security advisories](https://github.com/ahmadassaf/json-ditto/security/advisories/new). Please do not open a public issue.

Include the json-ditto version, a minimal mapping and document that reproduce the problem, and what an attacker controls (the mapping file, the input document, or both).

## Threat model

- **Input documents** are untrusted. Mapping a document must not run code from it.
- **Mapping files** are treated as data in 2.x and cannot run code unless the host passes `{ allowEval: true }`. With `allowEval`, `@!` expressions run arbitrary JavaScript, so only enable it when every mapping file is trusted.
- **Plugins** are trusted host code. Only functions registered as plugins can be called from a mapping.
- **HTML selectors** come from the mapping file and are passed to cheerio. Treat mapping files from untrusted sources with the same care as any query language.
