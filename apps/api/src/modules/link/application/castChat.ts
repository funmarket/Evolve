export type LinkCastChat={
 id:string;
 expiresAt:string;
 peerAlias:string;
 firstMessage:{id:string;body:string;createdAt:string;isMine:boolean};
};

export interface LinkCastChatReader {
 /** Internal only. Resolves an anonymous conversation for its verified participant. */
 read(actor:string,id:string):Promise<LinkCastChat|null>;
}
