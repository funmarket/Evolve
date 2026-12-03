import {apiOrigin,supabase} from './supabase.ts';

export class PrivateApiError extends Error {
  constructor(readonly status:number) {super('Private API request failed');}
}

export async function privateApi<T>(path:string,userId:string,init?:RequestInit):Promise<T>{
  if(!supabase||!apiOrigin)throw new PrivateApiError(503);
  const {data,error}=await supabase.auth.getSession();
  if(error||data.session?.user.id!==userId)throw new PrivateApiError(401);
  const response=await fetch(apiOrigin+path,{
    ...init,redirect:'error',credentials:'omit',cache:'no-store',
    headers:{Authorization:'Bearer '+data.session.access_token,...(init?.body?{'Content-Type':'application/json'}:{})},
  });
  if(!response.ok)throw new PrivateApiError(response.status);
  return (await response.json() as {data:T}).data;
}
