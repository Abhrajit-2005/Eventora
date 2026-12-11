export interface TransactionManager {
    run<T>(operation: () => T): T;
}