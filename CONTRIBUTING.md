Contributing
============

Quick start for contributors:

- Install dependencies:

```bash
npm ci
```

- Build the project:

```bash
npm run compile
```

- Run unit/integration tests:

```bash
npm run test:unit
npm run integration-test
```

Key files:
- `src/codeRunner.ts` — main execution and instrumentation logic.
- `src/instrumentationTemplate.ts` — instrumentation header template.
- `src/decorationManager.ts` — handles editor decorations.

Keep changes small and add unit tests for parsing/instrumentation when possible.
