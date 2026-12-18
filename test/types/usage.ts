// Compiled with `npm run test:types` (tsc --noEmit). Not executed.
import Ditto = require('json-ditto');
import HtmlDitto = require('json-ditto/html');

const mappings: Ditto.MappingObject = {
    name: 'firstName',
    jobs: { $output: [], $innerDocument: 'work', $mappings: { company: 'companyName' } },
    links: [{ output: {}, innerDocument: 'links', key: '!', mappings: { url: '!' } }]
};

const ditto = new Ditto(mappings, { shout: (value: string) => `${value}!` }, { allowEval: false });
const chained: Ditto = ditto.addPlugins({ later: async (value: unknown) => value });

async function run(): Promise<void> {
    const typed = await chained.unify<{ name: string }>({ firstName: 'a' });
    typed.name.toUpperCase();
    await Ditto.unify({}, { a: 'b' }, { plugins: {}, allowEval: false });
    await new HtmlDitto({ title: 'title^^text' }).unify('<title>x</title>');
    const resolver: Ditto.Resolver = HtmlDitto.resolver;
    resolver.get(null, 'a');
}

void run;

// @ts-expect-error mappings must be an object
new Ditto('not a mapping');
