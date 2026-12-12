import type { DatabaseSync } from 'node:sqlite';

import type {
    TransactionManager,
} from '../interfaces/transaction-manager.js';

export class SqliteTransactionManager
    implements TransactionManager {

    constructor(_database: DatabaseSync) { }

    run<T>(_operation: () => T): T {
        throw new Error('Not implemented');
    }
}