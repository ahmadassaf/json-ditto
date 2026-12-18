'use strict';

const assert = require('assert');
const moment = require('moment');

const plugins = require('../../ditto/plugins/index');

// Inputs carry an explicit offset so the assertions hold in every timezone (see `npm run test:tz`).
describe('formatDate plugin', function () {

    const instant = '2018-01-01T00:00:00Z';

    it('should convert dates to UTC strings without format', function () {
        assert.strictEqual(plugins.formatDate(new Date(instant)), '2018-01-01T00:00:00Z');
        assert.strictEqual(plugins.formatDate(moment(instant)), '2018-01-01T00:00:00Z');
        assert.strictEqual(plugins.formatDate(instant), '2018-01-01T00:00:00Z');
    });

    it('should convert dates to strings depending on format', function () {
        const format = 'YYYY/MM/DD';
        assert.strictEqual(plugins.formatDate(new Date(instant), format), '2018/01/01');
        assert.strictEqual(plugins.formatDate(moment(instant), format), '2018/01/01');
        assert.strictEqual(plugins.formatDate(instant, format), '2018/01/01');
    });

    it('should return itself if no valid date is found', function () {
        assert.strictEqual(plugins.formatDate(''), '');
        assert.strictEqual(plugins.formatDate(null), null);
        assert.strictEqual(plugins.formatDate(undefined), undefined);
        assert.strictEqual(plugins.formatDate('2018-50-50'), '2018-50-50');
    });

    it('should parse non-ISO date strings without a moment deprecation warning', function () {
        const warn = console.warn;
        const warnings = [];
        console.warn = message => warnings.push(message);
        try {
            assert.strictEqual(plugins.formatDate('Mon, 01 Jan 2018 00:00:00 GMT'), '2018-01-01T00:00:00Z');
            assert.strictEqual(plugins.formatDate('not a date'), 'not a date');
        } finally {
            console.warn = warn;
        }
        assert.deepStrictEqual(warnings, []);
    });

    it('should keep the local offset when isUtc is false', function () {
        const date = new Date(instant);
        const result = plugins.formatDate(date, null, false);
        assert.strictEqual(new Date(result).getTime(), date.getTime());
        assert.ok(result.endsWith(moment(date).format('Z')), `${result} should end with the local offset`);
    });

});
