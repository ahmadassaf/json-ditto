'use strict';

const crypto = require('crypto');

/**
 * @function generateUUID
 * @description Create a random (v4) UUID value
 * @returns {String}
 */
function generateUUID() {
    return crypto.randomUUID();
}

module.exports = generateUUID;
