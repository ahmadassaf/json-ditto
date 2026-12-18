import Ditto = require('./index');

declare class HtmlDitto extends Ditto {
    static readonly resolver: Ditto.Resolver;
}

export = HtmlDitto;
