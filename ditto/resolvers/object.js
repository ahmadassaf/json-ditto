'use strict';

const _ = require('lodash');

/**
 * The default resolver: plain JavaScript objects addressed with lodash paths.
 *
 * A resolver tells Ditto how to read a value from a document (`get`) and how to
 * iterate a collection selected by `innerDocument` (`entries`). `prepare` runs
 * once on the root document before mapping starts.
 */
module.exports = {

    prepare(document) {
        return document;
    },

    get(document, path) {
        return _.get(document, path);
    },

    entries(collection) {
        if (Array.isArray(collection)) return collection.map((value, index) => [index, value]);
        if (collection instanceof Map) return Array.from(collection.entries());
        if (collection !== null && typeof collection === 'object') return Object.entries(collection);
        return [];
    }
};
