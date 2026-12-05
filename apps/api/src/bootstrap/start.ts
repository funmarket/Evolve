import {makeCastHandler} from '../modules/cast/http/cast.ts';
import {makePgCastPool} from '../modules/cast/infrastructure/pgPool.ts';
import {makeDriftHandler} from '../modules/drift/http/drift.ts';
import {makePgDriftMembership} from '../modules/drift/infrastructure/pgMembership.ts';
import {makePgRoomDelivery} from '../modules/link/infrastructure/pgRoomDelivery.ts';
import {makeWorldsHandler} from '../modules/worlds/http/worlds.ts';
import {makePgWorlds} from '../modules/worlds/infrastructure/pgWorlds.ts';
import {makeNotificationsHandler} from '../modules/notifications/http/notifications.ts';
import {makePgNotifications} from '../modules/notifications/infrastructure/pgNotifications.ts';
import {makeLinkHandler} from '../modules/link/http/link.ts';
import {makePgLink} from '../modules/link/infrastructure/pgLink.ts';
import { makePulseHandler } from '../modules/pulse/http/pulse.ts';
import { makePgPulse } from '../modules/pulse/infrastructure/pgPulse.ts';
import {makeDiscoveryHandler} from '../modules/discovery/http/discovery.ts';
import {makePgDiscovery} from '../modules/discovery/infrastructure/pgDiscovery.ts';
import {makeVerificationHandler} from '../modules/organizations/http/verification.ts';
import {makePgVerification} from '../modules/organizations/infrastructure/pgVerification.ts';
import {makeOrganizationsHandler} from '../modules/organizations/http/organizations.ts';
import {makePgOrganizations} from '../modules/organizations/infrastructure/pgOrganizations.ts';
import {makeAvatarHandler} from '../modules/media/http/avatar.ts';
import {makeAvatarMedia} from '../modules/media/application/avatarMedia.ts';
import {makePgMediaRepository} from '../modules/media/infrastructure/pgMedia.ts';
import {makeR2Storage} from '../modules/media/infrastructure/r2.ts';
import {processAvatar,processCover} from '../modules/media/infrastructure/processing.ts';
import {MAX_AVATAR_BYTES} from '../modules/media/domain/policy.ts';
import {makePassportAvatarReferences} from '../modules/passport/infrastructure/avatarReferences.ts';
import {lockShareTransition} from '../modules/lock/infrastructure/lockShareTransition.ts';
import {makeFundingHandler} from '../modules/gateway/http/funding.ts';
import {makeFundingInquiries} from '../modules/gateway/infrastructure/fundingInquiries.ts';
import {makePassportService} from '../modules/passport/application/credit.ts';
import {makePassportHandler} from '../modules/passport/http/passport.ts';
import {makePgPassportDetails} from '../modules/passport/infrastructure/pgProfessionalDetails.ts';
import {makePgPassportRepository} from '../modules/passport/infrastructure/pgPassport.ts';
import {createPrivateKey,createPublicKey,type KeyObject} from 'node:crypto';
import {makeOriginService} from '../modules/lock/application/originRegistration.ts';
import {evidenceDigest,makeOriginSigner} from '../modules/lock/domain/originCertificate.ts';
import {makePgOriginRepository} from '../modules/lock/infrastructure/pgOrigin.ts';
import {makePgOriginShares} from '../modules/lock/infrastructure/pgOriginShares.ts';
import {makeOriginHandler} from '../modules/lock/http/origin.ts';
import { openDatabase } from '../database/postgres.ts';
import { makeDraftService } from '../modules/forge/application/privateDrafts.ts';
import { makeDraftHandler } from '../modules/forge/http/drafts.ts';
import { makePgDraftRepository } from '../modules/forge/infrastructure/pgDrafts.ts';
import { makeIdentityResolver } from '../modules/identity/application/resolveActor.ts';
import { makePgIdentityRepository } from '../modules/identity/infrastructure/pgIdentity.ts';
import { makeSupabaseVerifier } from '../modules/identity/infrastructure/supabaseVerifier.ts';
import { makeHttpServer } from './httpServer.ts';

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing required environment: '+name);
  return value;
}

async function start() {
  const origin = new URL(required('EVOLVE_WEB_ORIGIN'));
  if (!['https:', 'http:'].includes(origin.protocol) || origin.href !== origin.origin+'/') throw new Error('Expected a web origin, not a URL path');
  const verifier = makeSupabaseVerifier(required('SUPABASE_URL'), required('SUPABASE_PUBLISHABLE_KEY'));
  const port = Number(process.env.PORT ?? '8787');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const database = openDatabase(required('EVOLVE_DATABASE_URL'));
  try {
    await database.verifyRuntimeRole();
    const resolveActor = makeIdentityResolver(verifier, makePgIdentityRepository(database.db));
    const draftService = makeDraftService(makePgDraftRepository(database.db));
    const signingKey=process.env.EVOLVE_ORIGIN_KEY_PKCS8_B64?.trim();
    if(signingKey) await database.verifyOriginRuntime();
    const signer=signingKey?makeOriginSigner(createPrivateKey({key:Buffer.from(signingKey,'base64'),type:'pkcs8',format:'der'})):null;
    const publicKeys=new Map<string,KeyObject>();
    if(signer) publicKeys.set(signer.keyId,signer.publicKey);
    for(const old of (process.env.EVOLVE_ORIGIN_PREVIOUS_PUBLIC_KEYS_B64??'').split(',').map(p=>p.trim()).filter(Boolean)){
      const der=Buffer.from(old,'base64'), key=createPublicKey({key:der,type:'spki',format:'der'});
      if(key.asymmetricKeyType!=='ed25519')throw new Error('Invalid previous ORIGIN key');
      publicKeys.set(evidenceDigest(key.export({type:'spki',format:'der'})),key);
    }
    const originService=signer?makeOriginService(makePgOriginRepository(database.db),draftService.get,signer):null;
    const draftHandler=makeDraftHandler(draftService,resolveActor);
    const originHandler=makeOriginHandler(originService,resolveActor,signer?makePgOriginShares(database.db):undefined,publicKeys);
    const passportEnabled=process.env.EVOLVE_PASSPORT_ENABLED==='true';
    if(passportEnabled)await database.verifyPassportRuntime();
    const detailsEnabled=passportEnabled&&process.env.EVOLVE_PASSPORT_DETAILS_ENABLED==='true';
    if(detailsEnabled)await database.verifyPassportDetailsRuntime();
    const passportHandler=makePassportHandler(passportEnabled?makePassportService(makePgPassportRepository(database.db),draftService.get):null,
      resolveActor,detailsEnabled?makePgPassportDetails(database.db):null);
    const fundingHandler=makeFundingHandler(passportEnabled&&signer?makeFundingInquiries(database.db,lockShareTransition):null,resolveActor);
    // The operator may enable this only after the actual private R2 provider is verified.
    const mediaEnabled=passportEnabled&&process.env.EVOLVE_MEDIA_R2_VERIFIED==='true'&&process.env.EVOLVE_MEDIA_ENABLED==='true';
    if(mediaEnabled)await database.verifyMediaRuntime();
    const storage=mediaEnabled?makeR2Storage({
      accountId:required('EVOLVE_R2_ACCOUNT_ID'),bucket:required('EVOLVE_R2_BUCKET'),
      accessKeyId:required('EVOLVE_R2_ACCESS_KEY_ID'),secretAccessKey:required('EVOLVE_R2_SECRET_ACCESS_KEY'),
    }):null;
    const media=storage?makeAvatarMedia(makePgMediaRepository(database.db,makePassportAvatarReferences()),storage,processAvatar):null;
    const coverEnabled=storage!==null&&process.env.EVOLVE_PASSPORT_COVER_ENABLED==='true';
    if(coverEnabled)await database.verifyCoverMediaRuntime();
    const cover=coverEnabled&&storage?makeAvatarMedia(
      makePgMediaRepository(database.db,makePassportAvatarReferences('cover'),'passport-cover'),storage,processCover,'passport-cover'):null;
    const coverHandler=makeAvatarHandler(cover,resolveActor,'/api/v1/passport/cover');
    const avatarHandler=makeAvatarHandler(media,resolveActor);
    const organizationsEnabled=process.env.EVOLVE_ORGANIZATIONS_ENABLED==='true';
    if(organizationsEnabled)await database.verifyOrganizationsRuntime();
    const organizationsHandler=makeOrganizationsHandler(organizationsEnabled?makePgOrganizations(database.db):null,resolveActor);
    const verificationEnabled=organizationsEnabled&&process.env.EVOLVE_ORGANIZATION_VERIFICATION_ENABLED==='true';
    if(verificationEnabled)await database.verifyOrganizationVerificationRuntime();
    const verificationHandler=makeVerificationHandler(verificationEnabled?makePgVerification(database.db):null,resolveActor);
    const discoveryEnabled=verificationEnabled&&process.env.EVOLVE_DISCOVERY_ENABLED==='true';
    if(discoveryEnabled)await database.verifyDiscoveryRuntime();
    const discoveryHandler=makeDiscoveryHandler(discoveryEnabled?makePgDiscovery(database.db):null,resolveActor);
    const worldsEnabled=process.env.EVOLVE_WORLDS_ENABLED==='true';
    if(worldsEnabled)await database.verifyWorldsRuntime();
    const worldsHandler=makeWorldsHandler(worldsEnabled?makePgWorlds(database.db):null,resolveActor);
    const linkEnabled=process.env.EVOLVE_LINK_ENABLED==='true';
    if(linkEnabled)await database.verifyLinkRuntime();
    const linkHandler=makeLinkHandler(linkEnabled?makePgLink(database.db):null,resolveActor);
    const driftEnabled=process.env.EVOLVE_DRIFT_ENABLED==='true';
    if(driftEnabled)await database.verifyDriftRuntime();
    const driftHandler=makeDriftHandler(driftEnabled?{
      membership:makePgDriftMembership(database.db),delivery:makePgRoomDelivery(database.db),
    }:null,resolveActor);
    const castEnabled=process.env.EVOLVE_CAST_ENABLED==='true';
    if(castEnabled)await database.verifyCastRuntime();
    const castHandler=makeCastHandler(castEnabled?makePgCastPool(database.db):null,resolveActor);
    const notificationsEnabled=linkEnabled&&process.env.EVOLVE_NOTIFICATIONS_ENABLED==='true';
    if(notificationsEnabled)await database.verifyNotificationsRuntime();
    const notificationsHandler=makeNotificationsHandler(notificationsEnabled?makePgNotifications(database.db):null,resolveActor);
    const pulseEnabled=process.env.EVOLVE_PULSE_ENABLED==='true';
    if(pulseEnabled)await database.verifyPulseRuntime();
    const pulseHandler=makePulseHandler(pulseEnabled?makePgPulse(database.db):null,resolveActor);
    let sweep:ReturnType<typeof setInterval>|undefined;
    let sweeping:Promise<unknown>|undefined;
    if(media) {
      sweep=setInterval(()=>{
        if(!sweeping)sweeping=Promise.all([media.reconcile(),...(cover?[cover.reconcile()]:[])]).catch(()=>{console.error('Media reconciliation failed');})
          .finally(()=>{sweeping=undefined;});
      },60_000);
      sweep.unref();
    }
    const close=async()=>{if(sweep)clearInterval(sweep);await sweeping;await database.close();};
    const server = makeHttpServer(origin.origin, request=>{
      const path=new URL(request.url).pathname;
      if(path==='/api/v1/worlds'||path.startsWith('/api/v1/worlds/'))return worldsHandler(request);
      if(path==='/api/v1/notifications'||path.startsWith('/api/v1/notifications/'))return notificationsHandler(request);
      if(path.startsWith('/api/v1/cast/'))return castHandler(request);
      if(path.startsWith('/api/v1/drift/'))return driftHandler(request);
      if(path.startsWith('/api/v1/link/'))return linkHandler(request);
      if(path==='/api/v1/pulse'||path.startsWith('/api/v1/pulse/'))return pulseHandler(request);
      if(path.startsWith('/api/v1/discovery/'))return discoveryHandler(request);
      if(path==='/api/v1/organizations/verification'||path.startsWith('/api/v1/organizations/verification/'))return verificationHandler(request);
      if(path==='/api/v1/organizations'||path.startsWith('/api/v1/organizations/'))return organizationsHandler(request);
      if(path==='/api/v1/passport/cover'||path.startsWith('/api/v1/passport/cover/'))return coverHandler(request);
      if(path==='/api/v1/passport/avatar'||path.startsWith('/api/v1/passport/avatar/'))return avatarHandler(request);
      if(path==='/api/v1/funding-inquiries')return fundingHandler(request);
      if(path.startsWith('/api/v1/origin/'))return originHandler(request);
      if(path==='/api/v1/passport'||path.startsWith('/api/v1/passport/'))return passportHandler(request);
      return draftHandler(request);
    },{avatarUploadMax:media?MAX_AVATAR_BYTES:undefined,coverUploadMax:cover?MAX_AVATAR_BYTES:undefined});
    server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log('EVOLVE private API listening on port '+port));
    server.once('error', () => {
      console.error('EVOLVE could not start its HTTP server');
      void close().finally(() => { process.exitCode = 1; });
    });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      process.once(signal, () => server.close(() => { void close(); }));
    }
  } catch (error) {
    await database.close();
    throw error;
  }
}

void start().catch(() => {
  // Do not print provider/network exceptions: they can contain sensitive connection data.
  console.error('EVOLVE API did not start. Check required configuration, the database connection, runtime role and migrations.');
  process.exitCode = 1;
});
