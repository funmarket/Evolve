import {privateApi} from '../../auth/privateApi.ts';
import {linkEnabled,linkId} from '../link/api.ts';

export const notificationsEnabled=linkEnabled&&import.meta.env.VITE_EVOLVE_NOTIFICATIONS_ENABLED==='true';
export type NotificationKind='link_request'|'link_accepted'|'link_message';
export type NotificationItem={id:string;kind:NotificationKind;createdAt:string;readAt:string|null;destination:{kind:'link';id:string}};
const root='/api/v1/notifications';
export function notificationDestination(item:NotificationItem){
 return item.destination.kind==='link'&&linkId.test(item.destination.id)?'/messages/'+item.destination.id:null;
}
export const notificationsApi={
 list:(user:string,signal:AbortSignal,cursor:string|null)=>privateApi<{items:NotificationItem[];nextCursor:string|null}>(root+(cursor?'?'+new URLSearchParams({cursor}):''),user,{signal}),
 count:(user:string,signal:AbortSignal)=>privateApi<{unread:number}>(root+'/count',user,{signal}),
 read:(user:string,signal:AbortSignal,id:string)=>privateApi<{readAt:string}>(root+'/'+encodeURIComponent(id)+'/read',user,{method:'POST',signal}),
};
