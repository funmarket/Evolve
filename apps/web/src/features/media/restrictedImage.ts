import {privateResponse} from '../../auth/privateApi.ts';

export async function readRestrictedImage(path:string,user:string,variant:'thumb'|'card',signal:AbortSignal){
 const result=await privateResponse(path+'?variant='+variant,user,{signal});
 if(result.headers.get('content-type')!=='image/webp')throw new Error('Invalid image type');
 const blob=await result.blob();
 if(!blob.size||blob.size>512*1024)throw new Error('Invalid image size');
 return blob;
}
