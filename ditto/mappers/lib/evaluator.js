'use strict';

const _ = require('lodash');

const comparator = require('./comparator');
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
 * Evaluates one mapping expression against a document.
 *
 * context.output  the result object being built at the current level (`!path`)
 * context.key     the key or index of the item being iterated (`$key`)
 * context.nested  true while evaluating the arguments of a plugin call
 */
class Evaluator {

    constructor({ plugins, resolver, allowEval = false }) {
        this.plugins = plugins;
        this.resolver = resolver;
        this.allowEval = allowEval;
    }

    async evaluate(document, expression, context = {}) {

        if (_.isNil(expression)) return undefined;
        if (typeof expression !== 'string') {
            throw new TypeError(`Ditto: mapping expressions must be strings, received ${typeof expression}`);
        }

        // Conditional assignment binds loosest: `value??left#===#right`
        if (indexOfTopLevel(expression, '??') > -1) {
            const { target, left, operator, right } = parseCondition(expression);
            const [leftValue, rightValue] = await Promise.all([
                this.evaluate(document, left, context),
                this.evaluate(document, right, context)
            ]);
            return comparator(operator, leftValue, rightValue) ? this.evaluate(document, target, context) : null;
        }

        // Fallbacks: `first||second||>>default`
        if (indexOfTopLevel(expression, '||') > -1) {
            for (const alternative of splitTopLevel(expression, '||')) {
                const value = await this.evaluate(document, alternative, context);
                if (!isMissing(value)) return value;
            }
            return undefined;
        }

        if (expression === '$key') return context.key;

        if (expression.startsWith('@!')) return this.evaluateCode(expression.slice(2));

        if (expression.startsWith('@')) return this.callPlugin(document, expression, context);

        if (expression.startsWith('>>%')) return parseLiteral(expression.slice(3));

        if (expression.startsWith('>>')) return expression.slice(2);

        if (expression === '!') return document;

        if (expression.startsWith('!')) return _.get(context.output, expression.slice(1));

        return this.resolver.get(document, expression);
    }

    async callPlugin(document, expression, context) {

        const { name, args, rest } = parseCall(expression);

        if (rest.trim() !== '') {
            throw new SyntaxError(`Ditto: unexpected "${rest}" after the call in "${expression}"`);
        }

        const plugin = this.plugins[name];
        if (typeof plugin !== 'function') {
            throw new Error(`Ditto: unknown plugin "${name}" in "${expression}". Register it with addPlugins().`);
        }

        const argumentExpressions = args === null ? [] : splitArguments(args, { commas: !!context.nested });
        const values = await Promise.all(argumentExpressions.map(argument => {
            return this.evaluate(document, argument, { ...context, nested: true });
        }));

        return plugin(...values);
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

module.exports = Evaluator;
