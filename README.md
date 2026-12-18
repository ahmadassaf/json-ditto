[![npm](https://img.shields.io/npm/v/json-ditto.svg)](https://www.npmjs.com/package/json-ditto)
[![CI](https://github.com/ahmadassaf/json-ditto/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmadassaf/json-ditto/actions/workflows/ci.yml)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)

# Ditto 👻

Ditto maps a document into the shape you need using a declarative mapping file. You describe each output field as a path into the source, a hard-coded value, a plugin call or a collection to build. Ditto does the reading, iterating, keying and cleaning up.

It was built for data integration: many external formats (social profiles, ATS exports, scraped pages) need to land in one internal representation, and a mapping file per source is easier to review than transformation code. Since 2.0, the same mapping language also reads HTML (`json-ditto/html`).

```sh
npm install json-ditto
npm install cheerio   # only needed for HTML input
```

Requires Node.js 20 or later.

## Quick start

```javascript
const Ditto = require('json-ditto');

const mappings = {
    name: '@concatName(firstName|middleName||>>|lastName)',
    email: { value: '@cleanEmail(contact.email)' },
    nickname: 'nickname||>>none',
    jobs: {
        $output: [],
        $innerDocument: 'work',
        $mappings: {
            company: 'companyName',
            current: 'current||>>%false'
        }
    }
};

const source = {
    firstName: 'Ahmad',
    lastName: 'Assaf',
    contact: { email: '  Ahmad@Example.COM ' },
    work: [{ companyName: 'Beamery', current: true }, { companyName: 'SAP' }]
};

Ditto.unify(source, mappings).then(result => console.log(JSON.stringify(result)));
// {"name":"Ahmad Assaf","email":{"value":"ahmad@example.com"},"nickname":"none",
//  "jobs":[{"company":"Beamery","current":true},{"company":"SAP","current":false}]}
```

Keep an instance when you map many documents with the same file. One instance can serve concurrent calls.

```javascript
const mapper = new Ditto(mappings, { shout: text => `${text}!` });
const result = await mapper.unify(source);
```

## Expressions

Every string in a mapping file is an expression. Paths are [lodash paths](https://lodash.com/docs/#get) such as `a.b[0].c`.

| Expression | Meaning | Example |
| --- | --- | --- |
| `path` | Value at `path` in the source document | `contact.email` |
| `!` | The current source document (or the current item while iterating) | `!` |
| `!path` | A value already mapped at the same output level | `!fullName` |
| `>>text` | The hard-coded string `text` | `>>unknown` |
| `>>%json` | A typed literal parsed as JSON: `true`, `false`, `null`, numbers, arrays, objects | `>>%false`, `>>%[1,2]` |
| `a\|\|b` | Fallback: the first alternative that is not `undefined`, `null`, `NaN` or `''` (`0` and `false` count as values) | `nickname\|\|firstName\|\|>>n/a` |
| `@plugin(a\|b)` | Call a plugin with the values of `a` and `b` | `@concatName(firstName\|lastName)` |
| `@plugin()` | Call a plugin without arguments | `@generateUUID()` |
| `$key` | The key or array index of the item being iterated | `$key` |
| `value??left#op#right` | Assign `value` only when `left op right` holds; otherwise `null` | `value??type#===#>>social` |
| `@!code` | Run JavaScript. **Disabled unless `allowEval: true`** | `@!new Date().toISOString()` |

Fields are mapped in order, so `!fullName` can use a field defined earlier at the same level. Fields that map to `undefined` or `null` are left out.

### Plugin arguments

Arguments are separated by `|` and can be any expression, including fallbacks and other plugin calls:

```javascript
fullName:    '@concatName(firstName|middleName||>>AbdelMuti|lastName)',
type:        '@getLinkType(value|@getLinkService(value|service))',
photo:       '@createURL(>>http://photo.com/|!userName)'
```

Inside a nested call, `,` also separates arguments. That is the 1.x syntax, kept for existing mapping files: `@getLinkType(value|@getLinkService(value,service))`. Because of that, a hard-coded string with a comma must be a top-level argument.

### Conditions

`value??left#operator#right` evaluates `left` and `right` and assigns `value` when the comparison holds. Operators: `===`, `!==`, `>`, `<`, `>=`, `<=`. `==` and `!=` are treated as strict comparisons.

```javascript
// Assign `value` only when the item's first key is this id
value: 'value??keys[0]#===#>>f5e32a6faaa7ead6ba201e8fa25733ee'
```

## Collections

A mapping object with an `$output` directive builds an array (`$output: []`) or a keyed object (`$output: {}`).

| Directive | Meaning |
| --- | --- |
| `$output` | `[]` for an array, `{}` for an object keyed by `$key` |
| `$innerDocument` | Expression selecting what to iterate (an array, an object's values, or `!` for the current document). Without it the collection holds one item built from the current document |
| `$mappings` | How to map each item. Paths are relative to the item; `$key` is its key or index |
| `$key` | Expression for each item's key when `$output` is `{}`. Items whose key is missing are skipped |
| `$required` | Fields that every item must have (not missing) to be kept |
| `$requirements` | Expressions applied in order to the finished collection, with `!` bound to it, e.g. `@uniqueArray(!\|>>value)` |
| `$push` | Build an array of plain values from each item's `$value` field |

The unprefixed 1.x names (`output`, `innerDocument`, `mappings`, `key`, `required`, `requirements`) still work. Prefer the `$` form: it cannot clash with an output field that happens to be called `output` or `key`.

```javascript
const mappings = {
    // Array of objects
    links: {
        $output: [],
        $innerDocument: 'profile.links',
        $required: ['url'],
        $mappings: { url: '@cleanURI(url)', order: '$key' }
    },
    // Object keyed by a hash of each item
    jobsById: {
        $output: {},
        $innerDocument: 'work',
        $key: '@generateId(companyName|title)',
        $mappings: { company: 'companyName', role: 'title' }
    },
    // Array of plain values
    companies: {
        $output: [],
        $innerDocument: 'work',
        $push: true,
        $mappings: { $value: 'companyName' }
    },
    // Several sources feeding one field: arrays are concatenated, objects merged
    allLinks: [
        { $output: [], $innerDocument: 'links', $mappings: { url: '!' } },
        { $output: [], $innerDocument: 'social', $mappings: { url: 'value' } }
    ]
};
```

## Plugins

Ditto ships with 24 plugins for cleaning strings, emails and URLs, building names and ids, dates, countries and languages. See the [plugin reference](ditto/plugins/README.md). They are also available on their own:

```javascript
const { cleanURI, generateId } = require('json-ditto/plugins');
```

A plugin is a plain function, synchronous or `async`. It receives the evaluated arguments and returns the field value:

```javascript
const mapper = new Ditto(mappings, {
    totalExperience: jobs => (jobs || []).reduce((sum, job) => sum + (job.months || 0), 0)
});
mapper.addPlugins({ fetchAvatar: async id => lookupAvatar(id) });
```

Plugins added through the constructor or `addPlugins` belong to that instance. Calling an unknown plugin throws instead of silently dropping the field.

## HTML input

`json-ditto/html` uses the same mapping language with CSS selectors as paths. It needs the optional `cheerio` package.

```javascript
const HtmlDitto = require('json-ditto/html');

const html = `
  <h1 class="name">Ahmad Assaf</h1>
  <ul id="links"><li><a href="https://github.com/ahmadassaf">GitHub</a></li></ul>
  <span id="available">true</span>`;

HtmlDitto.unify(html, {
    name: 'h1.name',
    available: '#available^^text%%BOOLEAN',
    links: {
        $output: [],
        $innerDocument: '#links*',
        $mappings: { url: 'a^^attr(href)', label: 'a^^text' }
    }
}).then(result => console.log(JSON.stringify(result)));
// {"name":"Ahmad Assaf","available":true,"links":[{"url":"https://github.com/ahmadassaf","label":"GitHub"}]}
```

| Path syntax | Meaning |
| --- | --- |
| `selector` | Text of the matching elements (same as `^^text`) |
| `selector^^html` / `^^value` | Inner HTML / form value |
| `selector^^attr(name)` / `^^data(name)` | An attribute / a `data-` attribute |
| `selector%%BOOLEAN` / `%%NUMBER` | Cast the extracted text |
| `selector*` | The children of the match; use it as `$innerDocument` to iterate |

Selectors inside an iterated item match the item itself and its descendants. A selector that matches nothing produces no field.

## Other inputs: resolvers

A resolver tells Ditto how to read a path (`get`) and how to iterate a collection (`entries`). The default works on plain objects; the HTML resolver is another. Pass your own for XML, YAML ASTs or anything else:

```javascript
const mapper = new Ditto(mappings, plugins, {
    resolver: {
        prepare: document => parse(document),        // optional, runs once on the root
        get: (node, path) => node.lookup(path),
        entries: collection => collection.items().map((item, index) => [index, item])
    }
});
```

## Security

Mapping files are data. In 2.0 they cannot run code: `>>%` is parsed as JSON and `$`-prefixed strings are not evaluated. The only way to execute JavaScript from a mapping is `@!`, and it throws unless you opt in:

```javascript
new Ditto(mappings, plugins, { allowEval: true }); // only when every mapping file is trusted
```

## API

| Member | Description |
| --- | --- |
| `new Ditto(mappings?, plugins?, options?)` | `options.resolver` changes the input format; `options.allowEval` enables `@!` |
| `ditto.unify(document, mappings?)` | Map one document. Returns a promise. `mappings` overrides the constructor mappings for this call |
| `ditto.addPlugins(plugins)` | Add plugins to this instance. Returns the instance |
| `Ditto.unify(document, mappings, { plugins, resolver, allowEval })` | One-off mapping |
| `Ditto.plugins` | The built-in plugins (frozen) |
| `require('json-ditto/html')` | `HtmlDitto`, the same API with the HTML resolver |
| `require('json-ditto/plugins')` | The built-in plugins |

TypeScript declarations are included.

## Migrating from 1.x

See the [changelog](CHANGELOG.md) for the full list. The changes most likely to affect a mapping file:

- `>>%` values are parsed as JSON. `>>%true`, `>>%false`, `>>%null` and numbers behave as before; code such as `>>%new Date()` is now a string.
- `@!` throws unless you pass `{ allowEval: true }`.
- `a||b` inside plugin arguments is now a fallback, as documented. In 1.x it was split into separate arguments, so `@concatName(first|middle||>>X|last)` produced both `middle` and `X`.
- `||` keeps `0` and `false`; only `undefined`, `null`, `NaN` and `''` fall through.
- `required: ['a', 'b']` keeps items that have both fields (1.x checked only the last one).
- Calling an unknown plugin throws.
- `unify(document, mappings)` no longer stores the document on the instance. Pass the document on every call.
- The `prerequisite` directive was documented but never implemented; it is ignored.

`html-ditto` and `ditto-plugins` are replaced by `json-ditto/html` and `json-ditto/plugins`.

## Development

```sh
npm install
npm test             # engine, regression, edge-case, HTML and plugin tests
npm run coverage     # the same with coverage thresholds
npm run lint
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full set of checks, the benchmark and the release process, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## License

[ISC](LICENSE)
