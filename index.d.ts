declare namespace Ditto {
    type Plugin = (...args: any[]) => unknown;
    type Plugins = Record<string, Plugin>;

    /** A mapping value: an expression string, a nested object, a collection, or several collections. */
    type Mapping = string | MappingObject | Collection | Collection[];
    interface MappingObject { [field: string]: Mapping }

    /** Builds an array (`$output: []`) or a keyed object (`$output: {}`). Prefer the `$`-prefixed directives. */
    interface Collection {
        $output?: unknown[] | Record<string, never>;
        $innerDocument?: string;
        $mappings?: Mapping;
        $key?: string;
        $required?: string[];
        $requirements?: string[];
        $push?: boolean;
        output?: unknown[] | Record<string, never>;
        innerDocument?: string;
        mappings?: Mapping;
        key?: string;
        required?: string[];
        requirements?: string[];
    }

    /** Tells Ditto how to read and iterate a document. */
    interface Resolver<Node = any> {
        prepare?(document: unknown): Node | Promise<Node>;
        get(node: Node, path: string): unknown;
        entries(collection: unknown): Array<[string | number, unknown]>;
    }

    interface Options {
        resolver?: Resolver;
        /** Allow `@!` expressions to run JavaScript. Only for trusted mapping files. */
        allowEval?: boolean;
    }

    interface StaticUnifyOptions extends Options {
        plugins?: Plugins;
    }
}

declare class Ditto {
    constructor(mappings?: Ditto.MappingObject, plugins?: Ditto.Plugins, options?: Ditto.Options);
    mappings?: Ditto.MappingObject;
    plugins: Ditto.Plugins;
    addPlugins(plugins: Ditto.Plugins): this;
    unify<T = Record<string, unknown>>(document: unknown, mappings?: Ditto.MappingObject): Promise<T>;
    static unify<T = Record<string, unknown>>(document: unknown, mappings: Ditto.MappingObject, options?: Ditto.StaticUnifyOptions): Promise<T>;
    static readonly plugins: Readonly<Ditto.Plugins>;
    static readonly resolvers: { object: Ditto.Resolver };
}

export = Ditto;
