# Publish npm Package

Package identity:

- npm name: `tokscope`
- binary: `tokscope`

Release steps:

1. run `npm install`
2. run `npm test`
3. run `npm run typecheck`
4. run `npm run build`
5. run `npm publish --access public`

Packaging notes:

- runtime entry is emitted to `dist/cli.js`
- published files are controlled from `package.json`
- README and `llmdoc/` are included in the package
