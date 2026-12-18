'use strict';

const OPENING = '([';
const CLOSING = ')]';

/**
 * Walk `source` and call `visit(index)` for every character that sits outside
 * parentheses and square brackets. Returning `true` from `visit` stops the walk.
 */
function walkTopLevel(source, visit) {
    let depth = 0;
    for (let index = 0; index < source.length; index++) {
        const char = source[index];
        if (OPENING.includes(char)) depth++;
        else if (CLOSING.includes(char)) depth = Math.max(0, depth - 1);
        else if (depth === 0 && visit(index) === true) return index;
    }
    return -1;
}

/**
 * Find the first top-level occurrence of `token` (outside parentheses/brackets).
 */
function indexOfTopLevel(source, token) {
    return walkTopLevel(source, index => source.startsWith(token, index));
}

/**
 * Split on a top-level token, e.g. the `||` fallback operator.
 */
function splitTopLevel(source, token) {
    const parts = [];
    let rest = source;
    let index = indexOfTopLevel(rest, token);
    while (index > -1) {
        parts.push(rest.slice(0, index));
        rest = rest.slice(index + token.length);
        index = indexOfTopLevel(rest, token);
    }
    parts.push(rest);
    return parts;
}

/**
 * Split a plugin argument list. A single `|` separates arguments; `||` is the
 * fallback operator and never splits. Arguments of nested calls may also be
 * separated by `,` (the 1.x syntax), which `commas` enables.
 */
function splitArguments(source, { commas = false } = {}) {
    if (source.trim() === '') return [];

    const args = [];
    let start = 0;
    let skipNext = false;

    walkTopLevel(source, index => {
        if (skipNext) {
            skipNext = false;
            return false;
        }
        const char = source[index];
        if (char === '|' && source[index + 1] === '|') {
            skipNext = true;
        } else if (char === '|' || (commas && char === ',')) {
            args.push(source.slice(start, index));
            start = index + 1;
        }
        return false;
    });

    args.push(source.slice(start));
    return args;
}

/**
 * Parse `@name(arg|arg)` into its name, raw argument list and anything that
 * follows the closing parenthesis.
 */
function parseCall(expression) {
    const body = expression.slice(1);
    const open = body.indexOf('(');

    if (open === -1) return { name: body.trim(), args: null, rest: '' };

    let depth = 0;
    for (let index = open; index < body.length; index++) {
        if (body[index] === '(') depth++;
        else if (body[index] === ')') depth--;
        if (depth === 0) {
            return {
                name: body.slice(0, open).trim(),
                args: body.slice(open + 1, index),
                rest: body.slice(index + 1)
            };
        }
    }

    throw new SyntaxError(`Ditto: unbalanced parentheses in "${expression}"`);
}

/**
 * Parse a conditional `target??left#operator#right`.
 */
function parseCondition(expression) {
    const index = indexOfTopLevel(expression, '??');
    const target = expression.slice(0, index);
    const condition = expression.slice(index + 2);
    const match = condition.match(/^(.*?)#(.*)#(.+)$/);

    if (!match) {
        throw new SyntaxError(`Ditto: invalid condition "${expression}", expected "value??left#operator#right"`);
    }

    return { target, left: match[1], operator: match[2], right: match[3] };
}

/**
 * Turn the text after `>>%` into a typed literal without evaluating code:
 * JSON values (`true`, `false`, `null`, numbers, arrays, objects) and `undefined`.
 * Anything else stays a string.
 */
function parseLiteral(text) {
    const trimmed = text.trim();
    if (trimmed === 'undefined') return undefined;
    try {
        return JSON.parse(trimmed);
    } catch (error) {
        return text;
    }
}

module.exports = {
    indexOfTopLevel,
    parseCall,
    parseCondition,
    parseLiteral,
    splitArguments,
    splitTopLevel
};
