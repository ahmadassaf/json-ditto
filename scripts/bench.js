'use strict';

// Map 20,000 records with plugin calls, fallbacks and a nested keyed collection.
const Ditto = require('..');

const people = Array.from({ length: 20000 }, (_, index) => ({
    first: `First${index}`,
    last: 'Last',
    email: ` Person${index}@Example.com `,
    jobs: [{ company: 'A', title: 'Engineer' }, { company: 'B' }]
}));

const mappings = {
    people: {
        $output: [],
        $innerDocument: 'people',
        $mappings: {
            name: '@concatName(first|middle||>>M|last)',
            email: '@cleanEmail(email)',
            id: '@generateId(first|last)',
            jobs: {
                $output: {},
                $innerDocument: 'jobs',
                $key: '@generateId(company|title)',
                $mappings: { company: 'company', title: 'title||>>unknown' }
            }
        }
    }
};

(async () => {
    await Ditto.unify({ people: people.slice(0, 100) }, mappings); // warm up
    const start = process.hrtime.bigint();
    const result = await Ditto.unify({ people }, mappings);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${result.people.length} records in ${ms.toFixed(0)} ms (${Math.round(result.people.length / (ms / 1000))} records/s)`);
})();
