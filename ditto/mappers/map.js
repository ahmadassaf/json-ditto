'use strict';

const _ = require('lodash');

const Evaluator = require('./lib/evaluator');
const { all, each, then } = require('./lib/maybe-async');

const { isMissing } = Evaluator;

function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Read a collection directive. The `$`-prefixed form (`$output`, `$innerDocument`, ...)
 * is preferred because it cannot clash with an output field name; the 1.x
 * unprefixed form is still accepted. `$push` has always been prefixed.
 */
function hasDirective(mapping, name) {
    return Object.hasOwn(mapping, `$${name}`) || (name !== 'push' && Object.hasOwn(mapping, name));
}

function directive(mapping, name) {
    if (Object.hasOwn(mapping, `$${name}`)) return mapping[`$${name}`];
    if (name !== 'push' && Object.hasOwn(mapping, name)) return mapping[name];
    return undefined;
}

function isCollection(mapping) {
    return isObject(mapping) && hasDirective(mapping, 'output');
}

/**
 * Map `document` with `mappings`.
 *
 * @param {*} document the (prepared) source document
 * @param {Object} mappings the mapping definition
 * @param {Object} options { plugins, resolver, allowEval }
 * @returns {Promise<Object>} the mapped result
 */
async function map(document, mappings, { plugins, resolver, allowEval }) {

    const evaluator = new Evaluator({ plugins, resolver, allowEval });

    // Each function below returns its value directly, or a promise when something async was involved.
    function processMappings(source, mapping, output, context) {

        if (_.isNil(mapping)) return source;

        if (typeof mapping === 'string') {
            return evaluator.evaluate(source, mapping, { output, key: context.key });
        }

        if (Array.isArray(mapping)) return processSources(source, mapping, output, context);

        if (isCollection(mapping)) return processCollection(source, mapping, output, context);

        if (isObject(mapping)) return processObject(source, mapping, context);

        throw new TypeError(`Ditto: unsupported mapping value ${JSON.stringify(mapping)}`);
    }

    // Fields are evaluated in order so `!field` can reference earlier fields at the same level.
    function processObject(source, mapping, context) {
        const output = {};
        const done = each(Object.keys(mapping), field => {
            return then(processMappings(source, mapping[field], output, context), value => {
                if (!_.isNil(value)) output[field] = value;
            });
        });
        return then(done, () => output);
    }

    // Several collection definitions feeding one field: arrays are concatenated, objects merged.
    function processSources(source, sources, output, context) {
        const results = [];
        const done = each(sources, definition => {
            return then(processMappings(source, definition, output, context), result => {
                results.push(result);
            });
        });
        return then(done, () => {
            const present = results.filter(result => !_.isNil(result));
            if (!present.length) return undefined;
            if (present.every(Array.isArray)) return [].concat(...present);
            return _.merge({}, ...present);
        });
    }

    function processCollection(source, mapping, output, context) {

        const iterate = hasDirective(mapping, 'innerDocument');
        const innerDocument = iterate ? directive(mapping, 'innerDocument') : '!';

        return then(evaluator.evaluate(source, innerDocument, { output, key: context.key }), selected => {
            const entries = iterate ? resolver.entries(selected) : [[context.key, selected]];
            return then(entries, list => then(all(list.map(entry => processItem(mapping, entry, output))), items => {
                return finishCollection(mapping, items);
            }));
        });
    }

    function processItem(mapping, [key, value], output) {
        const keyExpression = directive(mapping, 'key');
        return then(processMappings(value, directive(mapping, 'mappings'), output, { key }), result => {
            if (_.isNil(keyExpression)) return { result, key: undefined };
            const itemOutput = isObject(result) ? result : {};
            return then(evaluator.evaluate(value, keyExpression, { output: itemOutput, key }), itemKey => ({ result, key: itemKey }));
        });
    }

    function finishCollection(mapping, items) {

        const required = _.castArray(directive(mapping, 'required') || []);
        if (required.length) {
            items = items.filter(({ result }) => required.every(field => !isMissing(_.get(result, field))));
        }

        let collection;
        if (isObject(directive(mapping, 'output'))) {
            collection = {};
            for (const { result, key } of items) {
                if (!_.isNil(key)) collection[key] = result;
            }
        } else if (directive(mapping, 'push')) {
            collection = items.map(({ result }) => _.get(result, '$value')).filter(value => !isMissing(value));
        } else {
            collection = items.map(({ result }) => result);
        }

        const requirements = _.castArray(directive(mapping, 'requirements') || []);
        const done = each(requirements, requirement => {
            return then(evaluator.evaluate(collection, requirement, { output: {} }), value => {
                collection = value;
            });
        });
        return then(done, () => collection);
    }

    const result = await processMappings(document, mappings, {}, {});

    return _.isPlainObject(result) ? _.omitBy(result, value => _.isNil(value) || (_.isPlainObject(value) && _.isEmpty(value))) : result;
}

module.exports = map;
