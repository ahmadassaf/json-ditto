'use strict';

const assert = require('assert');

const plugins = require('../../ditto/plugins/index');

describe('getCountryName plugin', function () {

    it('should map an ISO3 code to the country name, case-insensitively', function () {
        assert.strictEqual(plugins.getCountryName('GBR'), 'United Kingdom');
        assert.strictEqual(plugins.getCountryName('fra'), 'France');
    });

    it('should return null for unknown or invalid input', function () {
        assert.strictEqual(plugins.getCountryName('XXX'), null);
        assert.strictEqual(plugins.getCountryName(), null);
        assert.strictEqual(plugins.getCountryName(123), null);
    });
});
