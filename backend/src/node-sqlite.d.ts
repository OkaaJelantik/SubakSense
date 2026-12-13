declare module 'node:sqlite' {
  export interface RunResult {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }

  export interface StatementSync {
    run(...params: unknown[]): RunResult;
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
  }

  export class DatabaseSync {
    constructor(location: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}

declare module 'socket.io-client' {
  interface SocketClient {
    connected: boolean;
    on(event: string, fn: (...args: any[]) => void): this;
    emit(event: string, ...args: any[]): this;
    close(): void;
  }
  function io(uri: string, opts?: Record<string, unknown>): SocketClient;
  export default io;
}

