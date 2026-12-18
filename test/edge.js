'use strict';

const assert = require('assert');
const cheerio = require('cheerio');

const Ditto = require('../ditto/ditto');
const HtmlDitto = require('../ditto/html');
const htmlResolver = require('../ditto/resolvers/html');
const objectResolver = require('../ditto/resolvers/object');

const later = value => new Promise(resolve => setImmediate(() => resolve(value)));

describe('Ditto edge cases', function () {

    describe('conditions', function () {

        const cases = [
            ['===', 2, true], ['==', 2, true], ['!==', 3, true], ['!=', 3, true],
            ['>', 1, true], ['<', 3, true], ['>=', 2, true], ['<=', 2, true],
            ['>', 2, false], ['<', 2, false], ['===', '2', false], ['~', 2, false]
        ];

        for (const [operator, right, expected] of cases) {
            it(`n ${operator} ${JSON.stringify(right)} is ${expected}`, async function () {
                const literal = typeof right === 'string' ? `>>${right}` : `>>%${right}`;
                const result = await Ditto.unify({ n: 2 }, { hit: `>>%true??n#${operator}#${literal}` });
                assert.deepStrictEqual(result, expected ? { hit: true } : {});
            });
        }

        it('rejects a condition without operator markers', async function () {
            await assert.rejects(Ditto.unify({}, { value: 'a??b' }), /invalid condition/);
        });
    });

    describe('errors', function () {

        it('rejects text after a plugin call', async function () {
            await assert.rejects(Ditto.unify({}, { value: '@concatName(a)extra' }), /unexpected "extra"/);
        });

        it('rejects mapping values that are not strings, objects or arrays', async function () {
            await assert.rejects(Ditto.unify({}, { value: 42 }), /unsupported mapping value 42/);
        });

        it('rejects non-string expressions in directives', async function () {
            await assert.rejects(Ditto.unify({ a: [1] }, { list: { $output: {}, $innerDocument: 'a', $key: 7 } }), /must be strings/);
        });
    });

    describe('asynchronous plugins and resolvers', function () {

        const plugins = {
            slowId: value => later(`id-${value}`),
            slowUnique: items => later(Array.from(new Set(items))),
            slowEquals: value => later(value)
        };

        it('awaits async plugins in keys, conditions, fallbacks and requirements', async function () {
            const result = await Ditto.unify({ tags: ['a', 'b', 'a'], kind: 'x' }, {
                byId: { $output: {}, $innerDocument: 'tags', $key: '@slowId(!)', $mappings: { tag: '!' } },
                unique: { $output: [], $innerDocument: 'tags', $push: true, $requirements: ['@slowUnique(!)'], $mappings: { $value: '!' } },
                matched: '>>yes??@slowEquals(kind)#===#>>x',
                fallback: '@slowEquals(missing)||@slowEquals(kind)'
            }, { plugins });

            assert.deepStrictEqual(result, {
                byId: { 'id-a': { tag: 'a' }, 'id-b': { tag: 'b' } },
                unique: ['a', 'b'],
                matched: 'yes',
                fallback: 'x'
            });
        });

        it('supports a resolver whose methods return promises', async function () {
            const asyncResolver = {
                prepare: document => later(document),
                get: (node, path) => later(objectResolver.get(node, path)),
                entries: collection => later(objectResolver.entries(collection))
            };
            const result = await new Ditto(undefined, undefined, { resolver: asyncResolver }).unify(
                { people: [{ name: 'a' }, { name: 'b' }] },
                { names: { $output: [], $innerDocument: 'people', $push: true, $mappings: { $value: 'name' } }, first: 'people[0].name' }
            );
            assert.deepStrictEqual(result, { names: ['a', 'b'], first: 'a' });
        });

        it('keeps field order dependencies when an earlier field is async', async function () {
            const result = await Ditto.unify({ a: 'x' }, { first: '@slowEquals(a)', second: '!first' }, { plugins });
            assert.deepStrictEqual(result, { first: 'x', second: 'x' });
        });

        it('concatenates several async sources into one field', async function () {
            const result = await Ditto.unify({ a: ['1'], b: ['2'] }, {
                all: [
                    { $output: [], $innerDocument: 'a', $push: true, $mappings: { $value: '@slowEquals(!)' } },
                    { $output: [], $innerDocument: 'b', $push: true, $mappings: { $value: '@slowEquals(!)' } }
                ]
            }, { plugins });
            assert.deepStrictEqual(result, { all: ['1', '2'] });
        });
    });

    describe('object resolver', function () {

        it('iterates arrays, objects and maps, and nothing else', function () {
            assert.deepStrictEqual(objectResolver.entries(['a']), [[0, 'a']]);
            assert.deepStrictEqual(objectResolver.entries({ k: 'v' }), [['k', 'v']]);
            assert.deepStrictEqual(objectResolver.entries(new Map([['k', 'v']])), [['k', 'v']]);
            assert.deepStrictEqual(objectResolver.entries('text'), []);
            assert.deepStrictEqual(objectResolver.entries(null), []);
        });

        it('returns an empty collection when innerDocument selects nothing', async function () {
            const result = await Ditto.unify({}, { list: { $output: [], $innerDocument: 'missing', $mappings: { a: 'a' } } });
            assert.deepStrictEqual(result, { list: [] });
        });
    });

    describe('HTML resolver', function () {

        const html = '<div id="n" data-count="3">42</div><input id="i" value="v"><p id="b">TRUE</p><p id="x">nope</p>';

        it('offers a static unify with every extraction and cast', async function () {
            const result = await HtmlDitto.unify(html, {
                text: '#n',
                number: '#n%%NUMBER',
                markup: '#n^^html',
                data: '#n^^data(count)',
                value: '#i^^value',
                yes: '#b%%BOOLEAN',
                notBoolean: '#x%%BOOLEAN',
                notNumber: '#x%%NUMBER'
            });
            assert.deepStrictEqual(result, { text: '42', number: 42, markup: '42', data: 3, value: 'v', yes: true });
        });

        it('accepts a cheerio instance, a selection or a Buffer as the document', async function () {
            const mappings = { text: '#n' };
            const $ = cheerio.load(html);
            assert.deepStrictEqual(await HtmlDitto.unify($, mappings), { text: '42' });
            assert.deepStrictEqual(await HtmlDitto.unify($.root(), mappings), { text: '42' });
            assert.deepStrictEqual(await HtmlDitto.unify(Buffer.from(html), mappings), { text: '42' });
        });

        it('rejects unsupported documents, extractions and casts', async function () {
            await assert.rejects(HtmlDitto.unify({ not: 'html' }, { a: 'b' }), /expects an HTML string/);
            await assert.rejects(HtmlDitto.unify(html, { a: '#n^^colour' }), /unknown HTML extraction "COLOUR"/);
            await assert.rejects(HtmlDitto.unify(html, { a: '#n%%DATE' }), /unknown HTML transform "DATE"/);
            await assert.rejects(HtmlDitto.unify(html, { a: '#n^^attr(' }), /invalid HTML extraction/);
        });

        it('parses selector paths', function () {
            assert.deepStrictEqual(htmlResolver.parsePath('ul li*'), {
                selector: 'ul li', children: true, extraction: 'TEXT', argument: undefined, transform: undefined
            });
            assert.deepStrictEqual(htmlResolver.parsePath('a[href*="x"]^^attr(href)%%boolean'), {
                selector: 'a[href*="x"]', children: false, extraction: 'ATTR', argument: 'href', transform: 'BOOLEAN'
            });
            assert.strictEqual(htmlResolver.parsePath('ul *').children, false);
        });

        it('reads plain objects with lodash paths when mapping already-mapped values', async function () {
            const result = await HtmlDitto.unify('<b>x</b>', {
                list: '>>%[{"name":"a"}]',
                items: { $output: [], $innerDocument: '!list', $mappings: { name: 'name' } }
            });
            assert.deepStrictEqual(result, { list: [{ name: 'a' }], items: [{ name: 'a' }] });
        });
    });
});
