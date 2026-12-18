'use strict';

const moment = require('moment');

/**
 * @function formatDate
 * @description Format a date according to parameters
 * @param {Date} date
 * @param {String} [format] Format of the date.
 * @param {Boolean} [isUtc=true] If timezone should be utc or not
 * @returns {String}
 */
function formatDate(date, format, isUtc=true) {
    // Parse strings as ISO 8601 first; other formats fall back to Date parsing
    // explicitly, which avoids moment's console deprecation warning.
    const convertedDate = typeof date === 'string'
        ? (moment(date, moment.ISO_8601, true).isValid() ? moment(date, moment.ISO_8601) : moment(new Date(date)))
        : moment(date);
    if (convertedDate.isValid() && date) {
        if (isUtc) return convertedDate.utc().format(format);
        return convertedDate.format(format);
    }
    return date;
}

module.exports = formatDate;
