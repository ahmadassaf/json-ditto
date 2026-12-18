'use strict';

const _ = require('lodash');

const comparator = require('./comparator');
const { all, then } = require('./maybe-async');
const {
    indexOfTopLevel,
    parseCall,
    parseCondition,
    parseLiteral,
    splitArguments,
    splitTopLevel
} = require('./expression');

/**
 * A value counts as missing for `||` fallbacks and `required` checks when it is
 * `undefined`, `null`, `NaN` or an empty string. `0` and `false` are kept.
 */
function isMissing(value) {
    return _.isNil(value) || value === '' || (typeof value === 'number' && Number.isNaN(value));
}

/**
 * Parse an expression string into a small tree. `nested` is true for plugin
 * arguments, where `,` also separates the arguments of a nested call.
 * Trees are cached: mapping files repeat the same expressions for every item.
 */
const cache = new Map();
const CACHE_LIMIT = 10000;

function compile(expression, nested = false) {
    const cacheKey = (nested ? '1' : '0') + expression;
    let node = cache.get(cacheKey);
    if (node) return node;

    node = parse(expression, nested);
    if (cache.size >= CACHE_LIMIT) cache.clear();
    cache.set(cacheKey, node);
    return node;
}

function parse(expression, nested) {

    // Conditional assignment binds loosest: `value??left#===#right`
    if (indexOfTopLevel(expression, '??') > -1) {
        const { target, left, operator, right } = parseCondition(expression);
        return {
            type: 'condition',
            target: compile(target, nested),
            left: compile(left, nested),
            operator,
            right: compile(right, nested)
        };
    }

    // Fallbacks: `first||second||>>default`
    if (indexOfTopLevel(expression, '||') > -1) {
        return { type: 'fallback', alternatives: splitTopLevel(expression, '||').map(part => compile(part, nested)) };
    }

    if (expression === '$key') return { type: 'key' };

    if (expression.startsWith('@!')) return { type: 'code', code: expression.slice(2) };

    if (expression.startsWith('@')) {
        const { name, args, rest } = parseCall(expression);
        if (rest.trim() !== '') {
            throw new SyntaxError(`Ditto: unexpected "${rest}" after the call in "${expression}"`);
        }
        const argumentExpressions = args === null ? [] : splitArguments(args, { commas: nested });
        return {
            type: 'call',
            name,
            expression,
            args: argumentExpressions.map(argument => compile(argument, true))
        };
    }

    if (expression.startsWith('>>%')) return { type: 'literal', value: parseLiteral(expression.slice(3)) };

    if (expression.startsWith('>>')) return { type: 'literal', value: expression.slice(2) };

    if (expression === '!') return { type: 'document' };

    if (expression.startsWith('!')) return { type: 'output', path: expression.slice(1) };

    return { type: 'path', path: expression };
}

/**
 * Evaluates mapping expressions against a document.
 *
 * context.output  the result object being built at the current level (`!path`)
 * context.key     the key or index of the item being iterated (`$key`)
 */
class Evaluator {

    constructor({ plugins, resolver, allowEval = false }) {
        this.plugins = plugins;
        this.resolver = resolver;
        this.allowEval = allowEval;
    }

    /**
     * Evaluate an expression. Returns the value directly, or a promise when a
     * plugin or resolver involved is asynchronous.
     */
    evaluate(document, expression, context = {}) {
        if (_.isNil(expression)) return undefined;
        if (typeof expression !== 'string') {
            throw new TypeError(`Ditto: mapping expressions must be strings, received ${typeof expression}`);
        }
        return this.run(compile(expression), document, context);
    }

    run(node, document, context) {
        switch (node.type) {
            case 'condition':
                return then(all([this.run(node.left, document, context), this.run(node.right, document, context)]),
                    ([left, right]) => comparator(node.operator, left, right) ? this.run(node.target, document, context) : null);
            case 'fallback':
                return this.runFallback(node.alternatives, 0, document, context);
            case 'key': return context.key;
            case 'code': return this.evaluateCode(node.code);
            case 'call': return this.callPlugin(node, document, context);
            case 'literal': return node.value;
            case 'document': return document;
            case 'output': return _.get(context.output, node.path);
            default: return this.resolver.get(document, node.path);
        }
    }

    runFallback(alternatives, index, document, context) {
        if (index >= alternatives.length) return undefined;
        return then(this.run(alternatives[index], document, context), value => {
            return isMissing(value) ? this.runFallback(alternatives, index + 1, document, context) : value;
        });
    }

    callPlugin(node, document, context) {
        const plugin = Object.hasOwn(this.plugins, node.name) ? this.plugins[node.name] : undefined;
        if (typeof plugin !== 'function') {
            throw new Error(`Ditto: unknown plugin "${node.name}" in "${node.expression}". Register it with addPlugins().`);
        }
        return then(all(node.args.map(argument => this.run(argument, document, context))), values => plugin(...values));
    }

    evaluateCode(code) {
        if (!this.allowEval) {
            throw new Error('Ditto: "@!" expressions run JavaScript and are disabled. ' +
                'Pass { allowEval: true } only when every mapping file is trusted.');
        }
        return new Function(`"use strict"; return (${code});`)();
    }
}

Evaluator.isMissing = isMissing;
Evaluator.compile = compile;

module.exports = Evaluator;
