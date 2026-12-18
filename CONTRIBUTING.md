# Contributing

```sh
npm install
npm test               # all tests
npm run coverage       # tests with coverage thresholds (CI enforces them)
npm run test:tz        # tests in a non-UTC timezone
npm run test:types     # type-check the TypeScript declarations
npm run test:package   # pack, install into an empty project and require every entry point
npm run lint
npm run bench          # map 20,000 nested records and print the time
```

- Every bug fix comes with a test that fails without the fix.
- Tests must pass in any timezone. Build dates from strings with an explicit offset and assert with UTC getters.
- Keep mapping files data-only: new expression syntax must not evaluate code.
- Add a line to `CHANGELOG.md` under the next version.

## Releasing

1. Update `version` in `package.json` and the `CHANGELOG.md` heading.
2. Merge to `main`, then publish a GitHub release tagged `v<version>`.
3. The release workflow runs the checks and publishes to npm with provenance through npm trusted publishing. It fails if the tag and `package.json` version differ.

The workflow needs a one-time setup on npmjs.com: add `ahmadassaf/json-ditto`, workflow `release.yml`, environment `npm` as a trusted publisher for the package.
