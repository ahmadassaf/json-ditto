'use strict';

/**
 * Helpers for values that may or may not be promises. Most mappings are fully
 * synchronous; creating a promise for every expression made garbage collection
 * the main cost. Promises are only created when a plugin or resolver returns one.
 */

function isThenable(value) {
    return value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
}

/** Apply `fn` to `value`, waiting for it first only if it is a promise. */
function then(value, fn) {
    return isThenable(value) ? value.then(fn) : fn(value);
}

/** Like Promise.all, but returns the array itself when nothing is pending. */
function all(values) {
    return values.some(isThenable) ? Promise.all(values) : values;
}

/** Run `step(item)` for each item in order, waiting only when a step returns a promise. */
function each(items, step) {
    for (let index = 0; index < items.length; index++) {
        const result = step(items[index]);
        if (isThenable(result)) {
            return result.then(() => each(items.slice(index + 1), step));
        }
    }
    return undefined;
}

module.exports = { all, each, isThenable, then };
