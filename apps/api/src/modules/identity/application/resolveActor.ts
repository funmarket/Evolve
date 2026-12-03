import type { VerifiedActor, ResolveVerifiedActor } from '../verifiedActor.ts';

export type VerifiedSubject = Readonly<{ issuer: string; subject: string }>;
export type VerifySubject = (request: Request) => Promise<VerifiedSubject | null>;
export interface IdentityRepository {
  resolve(subject: VerifiedSubject): Promise<VerifiedActor | null>;
}

export function makeIdentityResolver(verify: VerifySubject, repository: IdentityRepository): ResolveVerifiedActor {
  return async (request) => {
    const subject = await verify(request);
    return subject ? repository.resolve(subject) : null;
  };
}
