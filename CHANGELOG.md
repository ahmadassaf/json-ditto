# Changelog

## 2.0.0

A rewrite of the mapping engine. Mapping files written for 1.x keep working except where noted under **Breaking**.

### Security

- Mapping files no longer execute code. 1.x passed `>>%…`, `$…` and `@!…` strings to `eval`, so anyone who could edit a mapping file could run JavaScript in the host process. `>>%` is now parsed as JSON, `$…` strings other than `$key` are ordinary paths, and `@!` requires `{ allowEval: true }`.
- Removed the unused `axios` dependency and replaced `joi` and `uuid` (all with published advisories) with built-in code. `npm audit --omit=dev` reports no vulnerabilities.

### Performance

- Expressions are compiled once and cached, and evaluation stays synchronous unless a plugin or resolver returns a promise. On `npm run bench` (20,000 records with plugin calls and a nested keyed collection) 2.0.0 maps 45,000–67,000 records/s against 7,000–10,000 for 1.2.9 on the same machine.

### Fixed

- Mappings could call inherited object methods as plugins (`@constructor(...)`, `@toString()`); only registered plugins can be called now.
- `formatDate` printed a moment.js deprecation warning with a stack trace for non-ISO date strings.
- Plugins passed to one instance leaked into the shared defaults and every other instance (`_.merge` mutated the default plugin set).
- Concurrent `unify()` calls on one instance could map a document with another call's mappings, because the document and mappings were stored on the instance.
- `unify()` mutated the caller's mapping object by injecting `$$key`.
- Plugin calls without arguments (`@generateUUID()`) crashed.
- Nested calls lost arguments after the second (`@f(a|@g(x,y,z))` passed `y,z` as one path).
- A comma in a hard-coded top-level argument was turned into a separator.
- A fallback after a plugin call (`@concatName(x)||>>default`) was ignored.
- `||` replaced `0` and `false` with the fallback.
- `required` with several fields checked only the last field.
- `$key` was not available inside conditions.
- Calls to unknown plugins silently produced no field; they now throw.
- `$key` parsed numeric-looking object keys as integers (`"123abc"` became `123`).
- `getCountryCode` and `getCountryName` threw on non-string input.
- Date tests depended on the machine timezone.

### Added

- `$`-prefixed collection directives (`$output`, `$innerDocument`, `$mappings`, `$key`, `$required`, `$requirements`) so collection settings cannot clash with output field names. The unprefixed names still work.
- Pluggable resolvers (`options.resolver`) for input formats other than plain objects.
- `json-ditto/html`: the HTML engine from `html-ditto`, rebuilt on the shared engine. It parses the document once instead of once per path, adds `%%NUMBER`, and omits fields whose selector matches nothing.
- `json-ditto/plugins`: the built-in plugins on their own, replacing `ditto-plugins`.
- Static `Ditto.unify(document, mappings, options)`.
- `addPlugins()` returns the instance.
- TypeScript declarations.
- Clear errors for malformed expressions.
- GitHub Actions CI on Node.js 20, 22 and 24: lint, tests with coverage thresholds, a non-UTC timezone run, a TypeScript check of the declarations and an install test of the packed module. Actions are pinned by commit SHA and kept current by Dependabot.
- Release workflow that publishes to npm with provenance through trusted publishing.
- `LICENSE`, `SECURITY.md` (threat model and private reporting) and `CONTRIBUTING.md`.

### Breaking

- Node.js 20 or later.
- `>>%` values are JSON literals; `@!` needs `allowEval`.
- `a||b` inside plugin arguments is a fallback instead of two arguments.
- `||` keeps `0` and `false`.
- Unknown plugins throw.
- A collection with `output: []` and no `innerDocument` returns a one-item array instead of a bare object.
- `unify()` without a document throws instead of reusing the previous call's document.

## 1.2.9 and earlier

See the [commit history](https://github.com/ahmadassaf/json-ditto/commits/main).
