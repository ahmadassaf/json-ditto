#!/bin/sh
# Pack the module, install the tarball into an empty project and require every entry point.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

cd "$root"
tarball=$(npm pack --silent --pack-destination "$work")

cd "$work"
npm init -y >/dev/null
npm install --no-audit --no-fund "./$tarball" cheerio >/dev/null
node -e "
const assert = require('assert');
const Ditto = require('json-ditto');
const HtmlDitto = require('json-ditto/html');
const plugins = require('json-ditto/plugins');
(async () => {
    assert.deepStrictEqual(await Ditto.unify({ a: 'x' }, { b: '@concatName(a|>>y)' }), { b: 'x y' });
    assert.deepStrictEqual(await HtmlDitto.unify('<h1>t</h1>', { t: 'h1' }), { t: 't' });
    assert.strictEqual(typeof plugins.cleanURI, 'function');
    console.log('package smoke test passed');
})().catch(error => { console.error(error); process.exit(1); });
"
