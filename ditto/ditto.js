'use strict';

const assert = require('assert');

const defaultPlugins = require('./plugins');
const objectResolver = require('./resolvers/object');
const map = require('./mappers/map');

class Ditto {

    /**
     * @param {Object} [mappings] the default mapping definition used by `unify`
     * @param {Object} [plugins] extra plugins, added to (never replacing) the built-in set
     * @param {Object} [options]
     * @param {Object} [options.resolver] how to read and iterate documents (defaults to lodash paths on objects)
     * @param {Boolean} [options.allowEval=false] allow `@!` expressions to run JavaScript from the mapping
     */
    constructor(mappings, plugins, options = {}) {
        this.mappings = mappings;
        this.plugins = { ...defaultPlugins, ...(plugins || {}) };
        this.resolver = options.resolver || objectResolver;
        this.allowEval = !!options.allowEval;
    }

    /**
     * Add plugins to this instance only. Other instances keep their own set.
     *
     * @param {Object} plugins an object of plugin name -> function
     * @returns {Ditto} this instance, for chaining
     */
    addPlugins(plugins) {
        assert.ok(plugins && typeof plugins === 'object', 'Ditto: addPlugins expects an object of plugin functions');
        this.plugins = { ...this.plugins, ...plugins };
        return this;
    }

    /**
     * Map a document. Calls are independent, so one instance can serve concurrent requests.
     *
     * @param {*} document the document to map
     * @param {Object} [mappings] mapping definition for this call; defaults to the constructor mappings
     * @returns {Promise<Object>} the mapped result
     */
    async unify(document, mappings = this.mappings) {

        assert.ok(!(document === undefined || document === null), 'Ditto: unify needs a source document');
        assert.ok(mappings && typeof mappings === 'object', 'Ditto: unify needs a mapping definition');

        const prepared = typeof this.resolver.prepare === 'function' ? await this.resolver.prepare(document) : document;

        return map(prepared, mappings, {
            plugins: this.plugins,
            resolver: this.resolver,
            allowEval: this.allowEval
        });
    }

    /**
     * One-off mapping without keeping an instance around.
     *
     * @example await Ditto.unify(document, mappings, { plugins: { myPlugin } })
     */
    static unify(document, mappings, { plugins, ...options } = {}) {
        return new Ditto(mappings, plugins, options).unify(document);
    }
}

Ditto.plugins = defaultPlugins;
Ditto.resolvers = { object: objectResolver };

module.exports = Ditto;
module.exports.default = Ditto;
module.exports.Ditto = Ditto;
