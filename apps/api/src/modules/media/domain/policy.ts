export const MAX_AVATAR_BYTES=3*1024*1024;
export const AVATAR_VARIANTS=['thumb','card'] as const;
export type AvatarVariant=typeof AVATAR_VARIANTS[number];
export type Visibility='restricted'|'public';
export type Status='staging'|'ready'|'retired';
export type MediaAsset={id:string;owner:string;visibility:Visibility;status:Status};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export function isMediaId(value:unknown):value is string{
 return typeof value==='string'&&uuid.test(value);
}
export type ImageNamespace='passport-avatar'|'passport-cover';
export function avatarKey(owner:string,id:string,variant:AvatarVariant,namespace:ImageNamespace='passport-avatar'){
 if(!isMediaId(owner)||!isMediaId(id)||!AVATAR_VARIANTS.includes(variant)||!['passport-avatar','passport-cover'].includes(namespace))throw new TypeError('Invalid typed media key');
 return `${namespace}/${owner}/${id}/${variant}.webp`;
}
export function mayReadAsset(asset:Pick<MediaAsset,'owner'|'visibility'|'status'>,actor:string|null,domainAuthorizes:boolean){
 return asset.status==='ready'&&domainAuthorizes&&(asset.visibility==='public'||actor===asset.owner);
}
