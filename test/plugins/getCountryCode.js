'use strict';

const assert = require('assert');

const plugins = require('../../ditto/plugins/index');

describe('getCountryCode plugin', function () {

    it('should map an ISO2 code to its ISO3 code, case-insensitively', function () {
        assert.strictEqual(plugins.getCountryCode('GB'), 'GBR');
        assert.strictEqual(plugins.getCountryCode('fr'), 'FRA');
    });

    it('should fall back to the country name when no ISO2 code is given', function () {
        assert.strictEqual(plugins.getCountryCode(null, 'France'), 'FRA');
        assert.strictEqual(plugins.getCountryCode(undefined, 'united kingdom'), 'GBR');
    });

    it('should return null for unknown or invalid input', function () {
        assert.strictEqual(plugins.getCountryCode('zz'), null);
        assert.strictEqual(plugins.getCountryCode(null, 'Nowhere'), null);
        assert.strictEqual(plugins.getCountryCode(), null);
        assert.strictEqual(plugins.getCountryCode(123), null);
        assert.strictEqual(plugins.getCountryCode({}, ['France']), null);
    });
});
