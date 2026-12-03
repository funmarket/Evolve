// R2 and the test double implement the same bounded byte contract. No permanent
// filesystem or alternate cloud storage is instantiated by the application.
export interface MediaStorage {
 put(key:string,bytes:Uint8Array,type:string):Promise<void>;
 get(key:string,maximumBytes:number):Promise<Uint8Array|null>;
 remove(key:string):Promise<void>;
}
