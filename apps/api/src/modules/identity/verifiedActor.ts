// The implementation must verify the credential, map a canonical account,
// and check account state on the server before returning an actor.
export type VerifiedActor = Readonly<{ accountId: string }>;
export type ResolveVerifiedActor = (request: Request) => Promise<VerifiedActor | null>;
