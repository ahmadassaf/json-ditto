'use strict';

const urlUtils = require('beam-uri');

const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
const hasProtocol = source => /^[a-z][a-z0-9+.-]*:\/\//i.test(source);

/**
 * @function getLinkService
 * @description Identify if the service provider of the link
 *
 * @param {String}  source  the link URI we wish to examine
 * @param {String}  service the link service name
 * @returns {String}
 */

function getLinkService(source, service) {

    if (!source || typeof(source) !== "string" || EMAIL.test(source.trim()) ) return null;
    if (!!service) return service.replace(/\s\s+/g, "").trim().toLowerCase();

    // Check if the source is a twitter username
    if (!hasProtocol(source) && /(^|[^@\w])@(\w{1,15})\b/g.test(source)) source = `http://twitter.com/${source.replace('@', '')}`
        // Check if the url passed does not contain http://
    if (!hasProtocol(source)) source = "http://" + source;
    return urlUtils.getDomainName(source.replace(/\s\s+/g, "").trim().toLowerCase());
}

module.exports = getLinkService;
