'use strict';

const _ = require('lodash');

const objectResolver = require('./object');

function loadCheerio() {
    try {
        return require('cheerio');
    } catch (error) {
        throw new Error('Ditto: the HTML resolver needs the optional "cheerio" package. Install it with `npm install cheerio`.', { cause: error });
    }
}

function isSelection(value) {
    return !!value && typeof value === 'object' && typeof value.find === 'function' && typeof value.toArray === 'function';
}

const TRANSFORMS = {
    BOOLEAN: data => {
        if (typeof data !== 'string') return null;
        const lowered = data.trim().toLowerCase();
        return lowered === 'true' ? true : lowered === 'false' ? false : null;
    },
    NUMBER: data => {
        if (_.isNil(data) || String(data).trim() === '') return null;
        const number = Number(data);
        return Number.isNaN(number) ? null : number;
    }
};

/**
 * Parse `selector^^extraction(argument)%%TRANSFORM`. A trailing `*` selects the
 * children of the match, which is what `innerDocument` iterates over.
 */
function parsePath(path) {
    let selector = path;
    let transform;
    let extraction = 'TEXT';
    let argument;

    const transformIndex = selector.lastIndexOf('%%');
    if (transformIndex > -1) {
        transform = selector.slice(transformIndex + 2).trim().toUpperCase();
        selector = selector.slice(0, transformIndex);
    }

    const extractionIndex = selector.lastIndexOf('^^');
    if (extractionIndex > -1) {
        const spec = selector.slice(extractionIndex + 2).trim();
        selector = selector.slice(0, extractionIndex);
        const match = spec.match(/^(\w+)(?:\((.*)\))?$/);
        if (!match) throw new SyntaxError(`Ditto: invalid HTML extraction "${spec}" in "${path}"`);
        extraction = match[1].toUpperCase();
        argument = match[2];
    }

    selector = selector.trim();
    const children = selector.endsWith('*') && !selector.endsWith(' *') && selector !== '*';
    if (children) selector = selector.slice(0, -1).trim();

    return { selector, children, extraction, argument, transform };
}

/**
 * Match `selector` against the node itself and its descendants, so a selector
 * still finds an iterated element when the mapping is relative to that element.
 */
function select(node, selector) {
    return node.find(selector).addBack(selector);
}

function extract(selection, extraction, argument, path) {
    switch (extraction) {
        case 'TEXT': return selection.text();
        case 'HTML': return selection.html();
        case 'VALUE': return selection.val();
        case 'ATTR': return selection.attr(argument);
        case 'DATA': return selection.data(argument);
        default: throw new SyntaxError(`Ditto: unknown HTML extraction "${extraction}" in "${path}"`);
    }
}

/**
 * Resolver for HTML documents, backed by cheerio. Paths are CSS selectors.
 */
const htmlResolver = {

    prepare(document) {
        if (isSelection(document)) return document;
        if (typeof document === 'function' && typeof document.root === 'function') return document.root();
        if (typeof document !== 'string' && !Buffer.isBuffer(document)) {
            throw new TypeError('Ditto: the HTML resolver expects an HTML string, a Buffer or a cheerio selection');
        }
        return loadCheerio().load(String(document)).root();
    },

    get(node, path) {
        if (!isSelection(node)) return objectResolver.get(node, path);

        const { selector, children, extraction, argument, transform } = parsePath(path);
        const selection = select(node, selector);

        if (children) return selection.children();

        // Nothing matched: the field is absent, which is different from an element with empty text.
        if (selection.length === 0) return undefined;

        const value = extract(selection, extraction, argument, path);
        if (!transform) return value;
        if (!TRANSFORMS[transform]) throw new SyntaxError(`Ditto: unknown HTML transform "${transform}" in "${path}"`);
        return TRANSFORMS[transform](value);
    },

    entries(collection) {
        if (!isSelection(collection)) return objectResolver.entries(collection);
        return collection.toArray().map((element, index) => [index, collection.eq(index)]);
    }
};

htmlResolver.parsePath = parsePath;

module.exports = htmlResolver;
