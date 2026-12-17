/**
 * Types minimaux du module node:sqlite (Node 22.5+). Les @types/node installes (v20) ne le connaissent pas.
 * Seules les fonctions utilisees par lib/db.ts sont declarees.
 */
declare module "node:sqlite" {
  type Valeur = null | number | bigint | string | Uint8Array;
  export class StatementSync {
    run(...params: Valeur[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    get(...params: Valeur[]): unknown;
    all(...params: Valeur[]): unknown[];
  }
  export class DatabaseSync {
    constructor(chemin: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
