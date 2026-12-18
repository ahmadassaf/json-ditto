'use strict';

const assert = require('assert');

const Ditto = require('../ditto/ditto');
const defaultPlugins = require('../ditto/plugins');

// Engine behaviour for 2.0. Apart from the async-plugin and static unify() cases, each test reproduces a defect in 1.2.9.
describe('Ditto engine', function () {

    afterEach(function () {
        delete globalThis.__dittoExecuted;
    });

    describe('plugins', function () {

        it('keeps plugins registered on one instance out of other instances and the defaults', async function () {
            const shout = value => `${value}!`;
            const first = new Ditto({ greeting: '@shout(name)' }, { shout });
            const second = new Ditto({ greeting: '@shout(name)' });

            assert.deepStrictEqual(await first.unify({ name: 'hi' }), { greeting: 'hi!' });
            assert.strictEqual(defaultPlugins.shout, undefined);
            await assert.rejects(second.unify({ name: 'hi' }), /unknown plugin "shout"/);
        });

        it('adds plugins through addPlugins without touching the defaults', async function () {
            const ditto = new Ditto({ value: '@twice(n)' }).addPlugins({ twice: n => n * 2 });
            assert.deepStrictEqual(await ditto.unify({ n: 21 }), { value: 42 });
            assert.strictEqual(defaultPlugins.twice, undefined);
        });

        it('rejects calls to unknown plugins instead of silently dropping the field', async function () {
            await assert.rejects(Ditto.unify({ a: 1 }, { value: '@doesNotExist(a)' }), /unknown plugin "doesNotExist"/);
        });

        it('only calls registered plugins, never inherited object methods', async function () {
            await assert.rejects(Ditto.unify({ a: 1 }, { value: '@constructor(a)' }), /unknown plugin "constructor"/);
            await assert.rejects(Ditto.unify({ a: 1 }, { value: '@toString()' }), /unknown plugin "toString"/);
        });

        it('calls plugins that take no arguments', async function () {
            const result = await Ditto.unify({}, { withParens: '@generateUUID()', bare: '@generateUUID' });
            assert.match(result.withParens, /^[0-9a-f-]{36}$/);
            assert.match(result.bare, /^[0-9a-f-]{36}$/);
        });

        it('awaits async plugins', async function () {
            const result = await Ditto.unify({ a: 'x' }, { value: '@later(a)' }, {
                plugins: { later: async value => `${value}-done` }
            });
            assert.deepStrictEqual(result, { value: 'x-done' });
        });
    });

    describe('expressions', function () {

        it('passes every argument of a nested call, not only the first two', async function () {
            const join = (...args) => args.join('+');
            const result = await Ditto.unify({ a: 'A', b: 'B', c: 'C' }, { value: '@outer(a|@join(a,b,c))' }, {
                plugins: { join, outer: (first, second) => `${first}:${second}` }
            });
            assert.deepStrictEqual(result, { value: 'A:A+B+C' });
        });

        it('accepts `|` as the separator in nested calls as well', async function () {
            const join = (...args) => args.join('+');
            const result = await Ditto.unify({ a: 'A', b: 'B' }, { value: '@join(a|@join(a|b))' }, { plugins: { join } });
            assert.deepStrictEqual(result, { value: 'A+A+B' });
        });

        it('keeps commas inside top-level hard-coded arguments', async function () {
            const result = await Ditto.unify({ name: 'Ahmad' }, { value: '@concatString(>>Hello, |name)' });
            assert.deepStrictEqual(result, { value: 'Hello, Ahmad' });
        });

        it('applies a fallback after a plugin call', async function () {
            const result = await Ditto.unify({}, { value: '@concatName(missing)||>>default' });
            assert.deepStrictEqual(result, { value: 'default' });
        });

        it('keeps 0 and false instead of replacing them with the fallback', async function () {
            const result = await Ditto.unify({ count: 0, active: false }, {
                count: 'count||>>%10',
                active: 'active||>>%true',
                missing: 'nope||>>%null||>>last'
            });
            assert.deepStrictEqual(result, { count: 0, active: false, missing: 'last' });
        });

        it('makes $key available inside conditions', async function () {
            const result = await Ditto.unify({ list: ['first', 'second'] }, {
                firstOnly: { output: [], innerDocument: 'list', required: ['value'], mappings: { value: '!??$key#===#>>%0' } }
            });
            assert.deepStrictEqual(result, { firstOnly: [{ value: 'first' }] });
        });

        it('reports a malformed expression', async function () {
            await assert.rejects(Ditto.unify({}, { value: '@concatName(a' }), /unbalanced parentheses/);
        });
    });

    describe('no code execution from mappings', function () {

        it('treats >>% as a JSON literal, never as code', async function () {
            const result = await Ditto.unify({}, {
                flag: '>>%true',
                list: '>>%[1, 2]',
                code: '>>%globalThis.__dittoExecuted = true'
            });
            assert.deepStrictEqual(result, { flag: true, list: [1, 2], code: 'globalThis.__dittoExecuted = true' });
            assert.strictEqual(globalThis.__dittoExecuted, undefined);
        });

        it('does not evaluate $-prefixed paths', async function () {
            await Ditto.unify({}, { value: '$globalThis.__dittoExecuted = true' });
            assert.strictEqual(globalThis.__dittoExecuted, undefined);
        });

        it('refuses @! expressions unless allowEval is set', async function () {
            await assert.rejects(Ditto.unify({}, { value: '@!(globalThis.__dittoExecuted = true)' }), /disabled/);
            assert.strictEqual(globalThis.__dittoExecuted, undefined);

            const result = await Ditto.unify({}, { value: '@!1 + 1' }, { allowEval: true });
            assert.deepStrictEqual(result, { value: 2 });
        });
    });

    describe('collections', function () {

        it('requires every field listed in required, not only the last one', async function () {
            const result = await Ditto.unify({
                people: [{ name: 'a', email: 'a@x.io' }, { name: 'b' }, { email: 'c@x.io' }]
            }, {
                people: { output: [], innerDocument: 'people', required: ['name', 'email'], mappings: { name: 'name', email: 'email' } }
            });
            assert.deepStrictEqual(result, { people: [{ name: 'a', email: 'a@x.io' }] });
        });

        it('accepts $-prefixed directives', async function () {
            const result = await Ditto.unify({ people: { p1: { name: 'a' }, p2: { name: 'b' } } }, {
                byId: { $output: {}, $innerDocument: 'people', $key: '$key', $mappings: { name: 'name' } },
                names: { $output: [], $innerDocument: 'people', $push: true, $mappings: { $value: 'name' } }
            });
            assert.deepStrictEqual(result, { byId: { p1: { name: 'a' }, p2: { name: 'b' } }, names: ['a', 'b'] });
        });

        it('does not mutate the mapping definition', async function () {
            const mappings = {
                byName: { output: {}, innerDocument: 'people', key: 'name', mappings: { name: 'name' } }
            };
            const snapshot = JSON.parse(JSON.stringify(mappings));
            await Ditto.unify({ people: [{ name: 'a' }] }, mappings);
            assert.deepStrictEqual(mappings, snapshot);
        });

        it('wraps a non-iterating collection with array output in an array', async function () {
            const result = await Ditto.unify({ name: 'a' }, { self: { output: [], mappings: { name: 'name' } } });
            assert.deepStrictEqual(result, { self: [{ name: 'a' }] });
        });
    });

    describe('instances', function () {

        it('maps concurrent calls on one instance independently', async function () {
            const delay = (value, ms) => new Promise(resolve => setTimeout(() => resolve(value), ms));
            const ditto = new Ditto(undefined, { slow: value => delay(value, 20), fast: value => delay(value, 1) });

            const [slow, fast] = await Promise.all([
                ditto.unify({ a: 'slow document' }, { value: '@slow(a)' }),
                ditto.unify({ b: 'fast document' }, { other: '@fast(b)' })
            ]);

            assert.deepStrictEqual(slow, { value: 'slow document' });
            assert.deepStrictEqual(fast, { other: 'fast document' });
        });

        it('offers a static unify(document, mappings, options)', async function () {
            assert.deepStrictEqual(await Ditto.unify({ a: 1 }, { b: 'a' }), { b: 1 });
        });

        it('validates its inputs', async function () {
            await assert.rejects(new Ditto({ a: 'a' }).unify(), /source document/);
            await assert.rejects(new Ditto().unify({ a: 1 }), /mapping definition/);
        });
    });
});
