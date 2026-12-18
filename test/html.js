"use strict";

// Ported from html-ditto 1.0.2. The HTML engine now ships as `json-ditto/html`.
const _ = require("lodash");
const assert = require("assert");
const HtmlDitto = require("../ditto/html");

describe("HTML Ditto (json-ditto/html)", () => {
  const dummySample = require("./html/sample");
  const dummyResult = require("./html/results");
  const dummyMappings = require("./html/mappings");

  const dummyPlugin = {
    transformTwitterHandle: target => {
      const twitterHandle = target.match(
        /^https?:\/\/(www\.)?twitter\.com\/(#!\/)?([^\/]+)(\/\w+)*$/
      );
      return !!twitterHandle ? `@${twitterHandle[3]}` : null;
    }
  };

  let result;

  before(async () => {
    result = await new HtmlDitto(dummyMappings, dummyPlugin, { allowEval: true }).unify(dummySample);
  });

  it("should be able to map an object with a direct flat mapping", () => {
    assert.strictEqual(result.name, dummyResult.name);
  });

  it("should be able to map nested object", () => {
    assert.deepStrictEqual(result.email, dummyResult.email);
  });

  it("should be able to create an array of values by iterating over a set of DOM elements", () => {
    assert.equal(result.experiences.length, 2);
    assert.equal(result.experiences[0], "beamery");
    assert.equal(result.experiences[1], "SAP");
  });

  it("should be able to map an array of objects based on iterating one or more target paths", () => {
    assert.deepStrictEqual(result.social_links.length, 5);
  });

  it("should be able to map an array based on iterating one or more target paths", () => {
    assert.deepStrictEqual(result.links_all.length, 5);
  });

  it("should be able to map an object based on iterating one or more target paths", () => {
    assert.deepStrictEqual(_.size(result.social_links_objectified), 5);
  });

  it("should be able to assign a value based on the value of iterating an array", () => {
    assert.strictEqual(result.social_links[0].value, "http://a.com");
  });

  it("should be able to assign a value based on the index of iterating a DOM element", () => {
    assert.strictEqual(result.social_links[0].order, 0);
  });

  it("should be able to assign a value based on iterating nested DOM path", () => {
    assert.deepStrictEqual(result.messaging[0], {
      service: "skype",
      type: "messaging",
      value: "ahmad.a.assaf"
    });
  });

  it('should be able to filter output by single "required" field', () => {
    assert.strictEqual(result.messaging.length, 1);
  });

  it('should be able to filter output by the multiple "required" fields', () => {
    assert.strictEqual(
      _.get(result, `education_object_location`, null),
      null
    );
  });

  it("should be able to define an object key as the value of iterating nested DOM element", () => {
    assert.strictEqual(
      _.keys(result.social_links_objects)[0],
      "388495550d157e5c5d299b7ecfeb1c2d"
    );
  });

  it("should be able to create an array of objects by iterating over a nested/sub DOM paths", () => {
    assert.deepStrictEqual(result.education, dummyResult.education);
  });

  it("should be able to ignore parsing objects that have a false/null/undefined values", () => {
    assert.equal(result.social_links.length, 5);
  });

  it("should cover all the cases defined by the ditto interface", () => {
    assert.deepStrictEqual(result, dummyResult);
  });

  describe("Ditto extractor", () => {
    it("should be able to allow for duplicate values without flattening/compacting them", () => {
      assert.strictEqual(result.fullName, "Ahmad Ahmad Assaf");
    });
    it("should be able to parse a unicode string", () => {
      assert.strictEqual(result.bio, dummyResult.bio);
    });
    it("should be able to extract textual value using the tag name", () => {
      assert.deepStrictEqual(result.email, dummyResult.email);
    });
    it("should be able to extract textual value using the class (.) selector", () => {
      assert.strictEqual(result.name, dummyResult.name);
    });
    it("should be able to extract textual value using the ID (#) selector", () => {
      assert.deepStrictEqual(result.links, dummyResult.links);
    });
    it("should be able to extract textual value using pseudo (:) selector", () => {
      assert.deepStrictEqual(result.experience, dummyResult.experience);
    });
    it("should be able to extract data attributes value", () => {
      assert.strictEqual(result.bio, dummyResult.bio);
    });
    it("should be able to extract attributes value", () => {
      assert.deepStrictEqual(result.links_all, dummyResult.links_all);
    });

    describe("Hard-coding operator >>", () => {
      it("should be able to assign a value based on a hard-coded string", () => {
        assert.strictEqual(result.social_links[0].order, 0);
      });

      it("should be able to assign a boolean value based on a hard-coded boolean", () => {
        assert.strictEqual(result.social_links[0].social, true);
      });

      it("should be able to pass a hard-coded value as a function argument", () => {
        assert.strictEqual(result.primaryPhoto, dummyResult.primaryPhoto);
      });
    });

    describe("Contextual mapping operator !", () => {
      it("should be able to assign a new value based on an already extracted simnple one", () => {
        assert.strictEqual(
          result.displayName,
          "Ahmad Ahmad Assaf"
        );
      });

      it("should be able to pass an already extracted simple value as a function argument", () => {
        assert.strictEqual(result.completeName, dummyResult.completeName);
      });
    });

    describe("Default assignment operator ||", () => {
      it("should extract a default hard-coded value if a flat value is not found", () => {
        assert.strictEqual(result.nickname, "nickname_not_found");
        assert.strictEqual(result.isNickNameFound, false);
      });

      it("should extract a default value extracted from the mapping if a flat value is not found", () => {
        assert.strictEqual(result.isDynamicDefault, result.name);
      });

      it("should extract a default value if a nested property is not found", () => {
        assert.strictEqual(
          result.education_object["f9470907075133dfd6fb7df67c5f0d5a"]
            .location,
          "N/A"
        );
      });

      it("should extract a default value if an extracted output is not found", () => {
        assert.strictEqual(result.fullNameDefaultHardcoded, "default");
      });

      it("should extract a default value as a function argument", () => {
        assert.strictEqual(result.fullName, "Ahmad Ahmad Assaf");
      });

      it("should extract a default value as a function argument if the argument mapping is not found", () => {
        assert.strictEqual(
          result.fullName_default,
          "Ahmad Ahmad Assaf"
        );
      });
    });

    describe("Conditional assignment operator ??", () => {
      it("should assign a value based on a condition where comparator is a mapped value and comparison is a hardcoded value", () => {
        assert.deepStrictEqual(
          result.website_addresses_keyless[0].value,
          "https://gravatar.com/ahmadassaf"
        );
        assert.deepStrictEqual(result.website_addresses_keyless.length, 3);
      });

      it("should assign a value based on a condition where target value is a function result", () => {
        assert.deepStrictEqual(
          result.social_media_addresses[0].value,
          "@ahmadaassaf"
        );
      });

      it("should assign a value based on a condition where target value is a hardcoded value", () => {
        assert.deepStrictEqual(
          result.website_addresses_keyless[0].owner,
          "ahmadassaf"
        );
      });

      it("should assign a value based on a condition that includes nested function calls", () => {
        assert.deepStrictEqual(result.messaging[0].value, "ahmad.a.assaf");
        assert.deepStrictEqual(result.messaging.length, 1);
      });
    });
  });

  describe("Ditto transformer", () => {
    it("should be able to apply a custom function", () => {
      assert.strictEqual(result.fullName, dummyResult.fullName);
    });

    it("should be able to execute a native JavaScript function", () => {
      assert.strictEqual(result.createdAt, dummyResult.createdAt);
    });

    it("should be able to pass a function as a function argument", () => {
      assert.strictEqual(result.messaging[0].type, "messaging");
    });

    it("should be able to apply nested functions as function arguments", () => {
      assert.strictEqual(result.messaging[0].value, "ahmad.a.assaf");
    });
  });
});
