import type {Locale} from '../../localization/locales.ts';
const keys=['link_request','link_accepted','link_message','open','markRead','unread','refresh','readDone'] as const;
type Copy<T extends readonly string[]>={[K in keyof T]:string};
const labels={
 en:['New message request','Message request accepted','New private message','Open conversation','Mark as read','Unread notifications','Refresh','Read'],
 fr:['Nouvelle demande de discussion','Demande acceptée','Nouveau message privé','Ouvrir la discussion','Marquer comme lu','Notifications non lues','Actualiser','Lu'],
 ar:['طلب محادثة جديد','تم قبول طلب المحادثة','رسالة خاصة جديدة','فتح المحادثة','وضع علامة مقروء','الإشعارات غير المقروءة','تحديث','مقروء'],
 fa:['درخواست پیام جدید','درخواست پذیرفته شد','پیام خصوصی جدید','باز کردن گفت‌وگو','علامت‌گذاری به عنوان خوانده‌شده','اعلان‌های خوانده‌نشده','تازه‌سازی','خوانده‌شده'],
 ja:['新しいメッセージリクエスト','リクエストが承認されました','新しいプライベートメッセージ','会話を開く','既読にする','未読の通知','更新','既読'],
 es:['Nueva solicitud de mensaje','Solicitud aceptada','Nuevo mensaje privado','Abrir conversación','Marcar como leído','Notificaciones sin leer','Actualizar','Leído'],
 ru:['Новый запрос на разговор','Запрос принят','Новое личное сообщение','Открыть разговор','Отметить прочитанным','Непрочитанные уведомления','Обновить','Прочитано'],
 pt:['Nova solicitação de mensagem','Solicitação aceita','Nova mensagem privada','Abrir conversa','Marcar como lida','Notificações não lidas','Atualizar','Lida'],
 'zh-Hans':['新的消息请求','消息请求已接受','新的私信','打开对话','标为已读','未读通知','刷新','已读'],
 de:['Neue Nachrichtenanfrage','Anfrage angenommen','Neue private Nachricht','Unterhaltung öffnen','Als gelesen markieren','Ungelesene Benachrichtigungen','Aktualisieren','Gelesen'],
} satisfies Record<Locale,Copy<typeof keys>>;
export const notificationCopy=(locale:Locale)=>Object.fromEntries(keys.map((k,i)=>[k,labels[locale][i]])) as Record<typeof keys[number],string>;
