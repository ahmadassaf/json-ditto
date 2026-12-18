'use strict';

const _ = require('lodash');

const Evaluator = require('./lib/evaluator');

const { isMissing } = Evaluator;

/**
 * Read a collection directive. The `$`-prefixed form (`$output`, `$innerDocument`, ...)
 * is preferred because it cannot clash with an output field name; the 1.x
 * unprefixed form is still accepted. `$push` has always been prefixed.
 */
function directive(mapping, name) {
    if (_.has(mapping, `$${name}`)) return mapping[`$${name}`];
    if (name !== 'push' && _.has(mapping, name)) return mapping[name];
    return undefined;
}

function hasDirective(mapping, name) {
    return _.has(mapping, `$${name}`) || (name !== 'push' && _.has(mapping, name));
}

function isCollection(mapping) {
    return _.isPlainObject(mapping) && hasDirective(mapping, 'output');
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

    async function processMappings(source, mapping, output, context) {

        if (_.isNil(mapping)) return source;

        if (typeof mapping === 'string') {
            return evaluator.evaluate(source, mapping, { output, key: context.key });
        }

        if (Array.isArray(mapping)) return processSources(source, mapping, output, context);

        if (isCollection(mapping)) return processCollection(source, mapping, output, context);

        if (_.isPlainObject(mapping)) return processObject(source, mapping, context);

        throw new TypeError(`Ditto: unsupported mapping value ${JSON.stringify(mapping)}`);
    }

    // Fields are evaluated in order so `!field` can reference earlier fields at the same level.
    async function processObject(source, mapping, context) {
        const output = {};
        for (const field of Object.keys(mapping)) {
            const value = await processMappings(source, mapping[field], output, context);
            if (!_.isNil(value)) output[field] = value;
        }
        return output;
    }

    // Several collection definitions feeding one field: arrays are concatenated, objects merged.
    async function processSources(source, sources, output, context) {
        const results = [];
        for (const definition of sources) {
            results.push(await processMappings(source, definition, output, context));
        }
        const present = results.filter(result => !_.isNil(result));
        if (!present.length) return undefined;
        if (present.every(Array.isArray)) return [].concat(...present);
        return _.merge({}, ...present);
    }

    async function processCollection(source, mapping, output, context) {

        const outputType = directive(mapping, 'output');
        const itemMappings = directive(mapping, 'mappings');
        const keyExpression = directive(mapping, 'key');
        const required = _.castArray(directive(mapping, 'required') || []);
        const requirements = _.castArray(directive(mapping, 'requirements') || []);
        const iterate = hasDirective(mapping, 'innerDocument');

        const innerDocument = iterate ? directive(mapping, 'innerDocument') : '!';
        const selected = await evaluator.evaluate(source, innerDocument, { output, key: context.key });

        const entries = iterate ? resolver.entries(selected) : [[context.key, selected]];

        let items = await Promise.all(entries.map(async ([key, value]) => {
            const result = await processMappings(value, itemMappings, output, { key });
            const itemKey = _.isNil(keyExpression) ? undefined : await evaluator.evaluate(value, keyExpression, {
                output: _.isPlainObject(result) ? result : {},
                key
            });
            return { result, key: itemKey };
        }));

        if (required.length) {
            items = items.filter(({ result }) => required.every(field => !isMissing(_.get(result, field))));
        }

        let collection;
        if (_.isPlainObject(outputType)) {
            collection = {};
            for (const { result, key } of items) {
                if (!_.isNil(key)) collection[key] = result;
            }
        } else if (directive(mapping, 'push')) {
            collection = items.map(({ result }) => _.get(result, '$value')).filter(value => !isMissing(value));
        } else {
            collection = items.map(({ result }) => result);
        }

        for (const requirement of requirements) {
            collection = await evaluator.evaluate(collection, requirement, { output: {} });
        }

        return collection;
    }

    const result = await processMappings(document, mappings, {}, {});

    return _.isPlainObject(result) ? _.omitBy(result, value => _.isNil(value) || (_.isPlainObject(value) && _.isEmpty(value))) : result;
}

module.exports = map;
