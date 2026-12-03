export interface DatabaseTransaction {
  query<R>(sql: string, values?: unknown[]): Promise<{ rows: R[] }>;
}
export interface TransactionalDatabase {
  transaction<T>(operation: (transaction: DatabaseTransaction) => Promise<T>): Promise<T>;
}
