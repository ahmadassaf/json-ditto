# Built-in plugins

Call a plugin from a mapping with `@name(arg|arg)`, or use them directly with `require('json-ditto/plugins')`. Unless noted, a plugin returns `null` when its input is missing or has the wrong type.

## Strings

| Plugin | Returns |
| --- | --- |
| `cleanString(source)` | `source` without the characters `` `~$^*¦\|+=?;,:<>{}[]\/ ``, leading dots, repeated trailing dots and runs of whitespace |
| `normalizeString(source)` | `cleanString(source)` in lower case |
| `cleanEmail(source)` | The email in lower case with surrounding whitespace removed |
| `concatName(...values)` | String arguments joined with single spaces. Arrays are flattened; non-strings are skipped |
| `concatString(...values)` | String arguments joined with no separator |
| `concatWithComma(...values)` | Non-empty string arguments joined with `, ` |
| `parseString(source)` | `source` converted to a string. Booleans are kept; other falsy values return `null` |
| `splitList(input)` | `input` split on commas and the word "and": `"a, b and c"` → `["a", "b", "c"]` |
| `base64Encode(input)` | `input` encoded as base64 |
| `extractName(fullName, position)` | `firstName` or `lastName` as a string, or `middleName` as an array, parsed by [humanparser](https://www.npmjs.com/package/humanparser) |

## Identifiers

| Plugin | Returns |
| --- | --- |
| `generateId(...values)` | MD5 hex of the string arguments joined with spaces and lower-cased. Use it for stable keys |
| `generateUUID()` | A random v4 UUID |

## Links

| Plugin | Returns |
| --- | --- |
| `cleanURI(source, service)` | A valid, decoded URI. Adds `http://` when missing, turns `@handle` into a Twitter URL and canonicalises LinkedIn profile URLs. With `service === 'messaging'` the trimmed value is returned unchanged |
| `createURL(url, source)` | `url + source` lower-cased with whitespace removed |
| `getLinkService(source, service)` | `service` lower-cased when given; otherwise the domain name without its suffix (`facebook` for `facebook.com/x`). `null` for email addresses |
| `getLinkType(source, service)` | `messaging` for known messaging services (Skype, Slack, ...), `social` for known social domains, otherwise `website` |

## Dates

| Plugin | Returns |
| --- | --- |
| `parseDate(date, month, day)` | A `Date` at UTC midnight. With `month` (and `day`) the parts are joined first: `parseDate(2016, 7)` → 1 July 2016. `null` for invalid dates and `'notKnown'` |
| `formatDate(date, format, isUtc = true)` | The date formatted with a [moment.js format](https://momentjs.com/docs/#/displaying/format/) (ISO 8601 by default), in UTC unless `isUtc` is `false`. Invalid input is returned unchanged |

## Countries and languages

| Plugin | Returns |
| --- | --- |
| `getCountryCode(countryCode, country)` | The ISO 3166 alpha-3 code for an alpha-2 code, or for a country name when no code is given: `getCountryCode('GB')` → `GBR` |
| `getCountryName(countryCode)` | The country name for an alpha-3 code: `getCountryName('FRA')` → `France` |
| `getLanguageCode(source)` | The ISO 639-1 code for a language name: `getLanguageCode('French')` → `fr` |

## Collections

| Plugin | Returns |
| --- | --- |
| `uniqueArray(target, key)` | `target` without duplicates, compared by `key` when given. `[]` for missing input |
| `minBy(array, path)` | The smallest item, compared by `path` when given. `undefined` when `array` is not an array |
| `getValueAtPath(object, path)` | `_.get(object, path)` |

## Writing your own

A plugin is a function, optionally `async`, that receives the evaluated arguments:

```javascript
const Ditto = require('json-ditto');

const mapper = new Ditto(mappings, {
    initials: (first, last) => [first, last].filter(Boolean).map(name => name[0]).join('')
});
// "initials": "@initials(firstName|lastName)"
```
