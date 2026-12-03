export type NotificationCursor={time:string;id:string};
export interface NotificationsService {
 read(actor:string,op:'count'|'list',cursor?:NotificationCursor|null):Promise<unknown>;
 markRead(actor:string,id:string):Promise<unknown>;
}
