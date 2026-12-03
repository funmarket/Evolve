import type {Locale} from '../../localization/locales.ts';
const keys=['name','headline','share','closed','contribution','allowContact','consent','selfReported','sent','received','hiring','note','send','withdrawn','empty','funding'] as const;
const messages:Record<Locale,readonly string[]>={
 en:['Display name','Professional headline','Share contribution credit','Closed pitch','Contribution summary (safe to share)','Allow a hiring inquiry','I consent to sharing the displayed name, this role and summary with this recipient only.','Creator-declared contribution, not proof of ownership or success.','Shared credits','Received credits','Hiring inquiries','Inquiry note','Send inquiry','Withdrawn','Nothing here yet.','Funding inquiries'],
 fr:['Nom affiché','Titre professionnel','Partager une contribution','Projet clôturé','Résumé de contribution (partage autorisé)','Autoriser une demande de recrutement','Je consens à partager ce nom, ce rôle et ce résumé uniquement avec ce destinataire.','Contribution déclarée, sans preuve de propriété ni de réussite.','Contributions partagées','Contributions reçues','Demandes de recrutement','Message de demande','Envoyer la demande','Retirée','Aucune donnée pour le moment.','Demandes de financement'],
 ar:['الاسم المعروض','العنوان المهني','شارك اعتماد المساهمة','العرض المغلق','ملخص المساهمة (آمن للمشاركة)','اسمح باستفسار توظيف','أوافق على مشاركة هذا الاسم والدور والملخص مع هذا المستلم فقط.','مساهمة يصرّح بها المبدع وليست إثباتًا للملكية أو النجاح.','المساهمات المشتركة','المساهمات المستلمة','استفسارات التوظيف','ملاحظة الاستفسار','أرسل الاستفسار','مسحوب','لا يوجد محتوى بعد.','استفسارات التمويل'],
 fa:['نام نمایشی','عنوان حرفه‌ای','اشتراک اعتبار مشارکت','ارائهٔ بسته‌شده','خلاصهٔ مشارکت (مجاز برای اشتراک)','اجازهٔ درخواست استخدام','با اشتراک این نام، نقش و خلاصه فقط با این گیرنده موافقم.','مشارکت اظهارشده توسط سازنده است، نه مدرک مالکیت یا موفقیت.','اعتبارهای به‌اشتراک‌گذاشته','اعتبارهای دریافتی','درخواست‌های استخدام','یادداشت درخواست','ارسال درخواست','پس گرفته شد','هنوز چیزی اینجا نیست.','درخواست‌های تأمین مالی'],
 ja:['表示名','職業上の肩書き','貢献実績を共有','終了した提案','共有してよい貢献の概要','採用の問い合わせを許可','この名前、役割、概要を指定の相手だけに共有することに同意します。','作成者が申告した貢献です。所有権や成功を証明しません。','共有した実績','受け取った実績','採用の問い合わせ','問い合わせ内容','問い合わせを送信','取り下げ済み','まだありません。','資金調達の問い合わせ'],
 es:['Nombre visible','Titular profesional','Compartir el mérito de colaboración','Propuesta cerrada','Resumen de contribución (apto para compartir)','Permitir una consulta de contratación','Acepto compartir este nombre, rol y resumen solo con esta persona.','Contribución declarada; no prueba propiedad ni éxito.','Méritos compartidos','Méritos recibidos','Consultas de contratación','Mensaje de consulta','Enviar consulta','Retirado','Aún no hay nada aquí.','Consultas de financiación'],
 ru:['Отображаемое имя','Профессиональный заголовок','Поделиться сведениями о вкладе','Закрытое предложение','Описание вклада (без конфиденциальных данных)','Разрешить запрос о найме','Согласен показать имя, роль и описание только этому получателю.','Вклад указан автором; это не доказательство владения или успеха.','Отправленные записи','Полученные записи','Запросы о найме','Текст запроса','Отправить запрос','Отозвано','Здесь пока ничего нет.','Запросы о финансировании'],
 pt:['Nome de exibição','Título profissional','Compartilhar crédito de contribuição','Apresentação encerrada','Resumo da contribuição (seguro para compartilhar)','Permitir consulta de contratação','Autorizo compartilhar este nome, função e resumo só com este destinatário.','Contribuição declarada; não comprova propriedade nem sucesso.','Créditos compartilhados','Créditos recebidos','Consultas de contratação','Mensagem da consulta','Enviar consulta','Retirado','Ainda não há nada aqui.','Consultas de financiamento'],
 'zh-Hans':['显示名称','职业头衔','分享贡献记录','已关闭的提案','贡献摘要（可安全共享）','允许发送招聘咨询','我同意仅与此收件人共享显示名称、角色和摘要。','贡献由创作者自行声明，不代表所有权或项目成功。','已分享的贡献','收到的贡献','招聘咨询','咨询说明','发送咨询','已撤回','这里还没有内容。','融资咨询'],
 de:['Anzeigename','Berufliche Überschrift','Beitrag teilen','Geschlossener Pitch','Beitragsbeschreibung (zum Teilen geeignet)','Eine Einstellungsanfrage erlauben','Ich willige ein, Name, Rolle und Beschreibung nur mit dieser Person zu teilen.','Selbstauskunft zum Beitrag, kein Nachweis für Eigentum oder Erfolg.','Geteilte Beiträge','Erhaltene Beiträge','Einstellungsanfragen','Anfragetext','Anfrage senden','Zurückgezogen','Hier ist noch nichts.','Finanzierungsanfragen'],
};
export function passportCopy(locale:Locale){return Object.fromEntries(keys.map((x,i)=>[x,messages[locale][i]??messages.en[i]])) as Record<typeof keys[number],string>;}

const controls={
 en:['Save profile','Inquiry sent','Sent','Received'],
 fr:['Enregistrer le profil','Demande envoyée','Envoyée','Reçue'],
 ar:['احفظ الملف المهني','تم إرسال الاستفسار','مرسل','مستلم'],
 fa:['ذخیرهٔ نمایه','درخواست ارسال شد','ارسالی','دریافتی'],
 ja:['プロフィールを保存','問い合わせを送信しました','送信済み','受信済み'],
 es:['Guardar perfil','Consulta enviada','Enviado','Recibido'],
 ru:['Сохранить профиль','Запрос отправлен','Отправлено','Получено'],
 pt:['Salvar perfil','Consulta enviada','Enviada','Recebida'],
 'zh-Hans':['保存职业档案','咨询已发送','已发送','已收到'],
 de:['Profil speichern','Anfrage gesendet','Gesendet','Empfangen'],
} as const satisfies Record<Locale,readonly [string,string,string,string]>;
export function passportControls(locale:Locale){
 const [save,sentNote,sent,received]=controls[locale];return {save,sentNote,sent,received};
}
