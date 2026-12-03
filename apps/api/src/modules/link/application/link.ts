export type LinkCursor={time:string;id:string};
export type LinkRead='reference'|'blocks'|'list'|'thread'|'messages';
export type LinkWrite='reference'|'revoke_reference'|'request'|'decision'|'send'|'block'|'unblock';
export interface LinkService{
 read(actor:string,op:LinkRead,id?:string,cursor?:LinkCursor|null):Promise<unknown>;
 write(actor:string,op:LinkWrite,id?:string,input?:{accept?:boolean;body?:string;nonce?:string}):Promise<unknown>;
}
