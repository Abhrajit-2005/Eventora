import type { DatabaseSync } from 'node:sqlite';

import type {
    TransactionManager,
} from '../interfaces/transaction-manager.js';

import { withTransaction } from './transaction.js';

export class SqliteTransactionManager
    implements TransactionManager {

    constructor(
        private readonly database: DatabaseSync
    ) { }

    run<T>(operation: () => T): T {
        return withTransaction(
            this.database,
            operation
        );
    }
}