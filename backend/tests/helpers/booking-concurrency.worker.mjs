import { tsImport } from 'tsx/esm/api';

await tsImport(
    './booking-concurrency.worker.ts',
    import.meta.url,
);