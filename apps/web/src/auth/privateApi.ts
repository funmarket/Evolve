import {apiOrigin,supabase} from './supabase.ts';

export class PrivateApiError extends Error {
  constructor(readonly status:number) {super('Private API request failed');}
}

export async function privateResponse(path:string,userId:string,init?:RequestInit):Promise<Response>{
  if(!path.startsWith('/api/v1/')||path.includes('\\'))throw new PrivateApiError(400);
  if(!supabase||!apiOrigin)throw new PrivateApiError(503);
  const {data,error}=await supabase.auth.getSession();
  if(error||data.session?.user.id!==userId)throw new PrivateApiError(401);
  const headers=new Headers(init?.headers);
  headers.set('Authorization','Bearer '+data.session.access_token);
  if(init?.body&&!headers.has('Content-Type'))headers.set('Content-Type','application/json');
  const response=await fetch(apiOrigin+path,{
    ...init,redirect:'error',credentials:'omit',cache:'no-store',
    headers,
  });
  if(!response.ok)throw new PrivateApiError(response.status);
  return response;
}

export async function privateApi<T>(path:string,userId:string,init?:RequestInit):Promise<T>{
  return (await (await privateResponse(path,userId,init)).json() as {data:T}).data;
}
