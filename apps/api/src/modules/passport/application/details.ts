import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import type {ProfessionalDetails} from '../domain/professionalDetails.ts';

export type PassportDetailsRepository={
 read(actor:VerifiedActor):Promise<ProfessionalDetails|null>;
 save(actor:VerifiedActor,input:ProfessionalDetails):Promise<ProfessionalDetails|null>;
};
