'use strict';

const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    { ignores: ['node_modules/', 'coverage/'] },
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: { ...globals.node, ...globals.mocha }
        },
        rules: {
            'no-eval': 'error',
            'no-implied-eval': 'error',
            'no-new-func': 'off',
            'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
            'no-useless-escape': 'off',
            'no-extra-boolean-cast': 'off',
            'no-unsafe-finally': 'off',
            'no-mixed-spaces-and-tabs': 'off',
            'no-irregular-whitespace': 'off'
        }
    }
];
