'use strict';

const Ditto = require('./ditto');
const htmlResolver = require('./resolvers/html');

/**
 * Ditto for HTML input: mapping paths are CSS selectors with optional
 * `^^text|html|value|attr(name)|data(name)` extraction and `%%BOOLEAN|NUMBER` casts.
 * Requires the optional `cheerio` dependency.
 */
class HtmlDitto extends Ditto {
    constructor(mappings, plugins, options = {}) {
        super(mappings, plugins, { ...options, resolver: htmlResolver });
    }

    static unify(document, mappings, { plugins, ...options } = {}) {
        return new HtmlDitto(mappings, plugins, options).unify(document);
    }
}

HtmlDitto.resolver = htmlResolver;

module.exports = HtmlDitto;
module.exports.default = HtmlDitto;
module.exports.HtmlDitto = HtmlDitto;
