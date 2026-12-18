'use strict';

// `==` and `!=` are treated as their strict forms so `0`, `''` and `false` are never equal.
const OPERATORS = {
    '===': (a, b) => a === b,
    '==': (a, b) => a === b,
    '!==': (a, b) => a !== b,
    '!=': (a, b) => a !== b,
    '>': (a, b) => a > b,
    '<': (a, b) => a < b,
    '>=': (a, b) => a >= b,
    '<=': (a, b) => a <= b
};

/**
 * Compare two values with a condition operator. Unknown operators are false.
 */
module.exports = function comparator(operation, firstValue, secondValue) {
    const compare = Object.hasOwn(OPERATORS, operation) ? OPERATORS[operation] : null;
    return compare ? compare(firstValue, secondValue) : false;
};
