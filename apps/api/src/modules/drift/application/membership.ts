export type DriftSession = { roomId: string; alias: string; expiresAt: string };
export type DriftAliasError = { aliasTaken: true } | { invalidAlias: true };
export type DriftMembershipCommand =
  | { kind: 'current' | 'leave' }
  | { kind: 'join' | 'rename'; alias: string };

export interface DriftMembership {
  /** Internal only. The actor must come from the verified canonical Identity. */
  execute(actor: string, command: DriftMembershipCommand):
    Promise<DriftSession | DriftAliasError | { left: true } | null>;
}
