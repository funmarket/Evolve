import type {Locale} from '../../localization/locales.ts';
const keys=['heading','submit','registryCountry','registryReference','registryUrl','review','reason','approve','reject','revoke','verified','notice'] as const;
const words:Record<Locale,readonly string[]>={
 en:['Company verification','Request review','Country code (two letters)','Official registration number','Official public registry URL','Independent review','Decision reason','Approve verified identity','Reject application','Revoke verification','Private · Registry verified','Check the independent official record. A supplied URL is not verification.'],
 fr:['Vérification d’entreprise','Demander un examen','Code pays (deux lettres)','Numéro officiel d’enregistrement','URL du registre public officiel','Examen indépendant','Motif de la décision','Approuver l’identité vérifiée','Refuser la demande','Révoquer la vérification','Privée · Registre vérifié','Vérifiez le registre officiel indépendant. Un lien fourni ne vaut pas vérification.'],
 ar:['توثيق الشركة','طلب مراجعة','رمز الدولة (حرفان)','رقم التسجيل الرسمي','رابط السجل العام الرسمي','مراجعة مستقلة','سبب القرار','اعتماد الهوية الموثقة','رفض الطلب','إلغاء التوثيق','خاصة · موثقة بالسجل','تحقق من السجل الرسمي المستقل. الرابط المقدم لا يثبت التوثيق.'],
 fa:['تأیید شرکت','درخواست بررسی','کد کشور (دو حرف)','شماره ثبت رسمی','نشانی عمومی سامانه ثبت رسمی','بررسی مستقل','علت تصمیم','تأیید هویت احرازشده','رد درخواست','لغو تأیید','خصوصی · ثبت تأییدشده','سند رسمی مستقل را بررسی کنید. پیوند ارسالی به‌تنهایی تأیید نیست.'],
 ja:['会社の確認','審査を申請','国コード（2文字）','正式な登記番号','公式公開登記簿のURL','独立審査','判断の理由','確認済みの身元を承認','申請を却下','確認を取り消す','非公開・登記確認済み','独立した公式記録を確認してください。提出されたURLだけでは確認になりません。'],
 es:['Verificación de empresa','Solicitar revisión','Código de país (dos letras)','Número de registro oficial','URL del registro público oficial','Revisión independiente','Motivo de la decisión','Aprobar identidad verificada','Rechazar solicitud','Revocar verificación','Privada · Registro verificado','Comprueba el registro oficial independiente. Un enlace enviado no basta para verificar.'],
 ru:['Проверка компании','Запросить проверку','Код страны (две буквы)','Официальный регистрационный номер','URL официального открытого реестра','Независимая проверка','Причина решения','Подтвердить проверенную компанию','Отклонить заявку','Отозвать подтверждение','Закрытая · Проверена по реестру','Сверьте данные с независимым официальным реестром. Присланная ссылка не является подтверждением.'],
 pt:['Verificação da empresa','Solicitar análise','Código do país (duas letras)','Número de registro oficial','URL do registro público oficial','Análise independente','Motivo da decisão','Aprovar identidade verificada','Rejeitar solicitação','Revogar verificação','Privada · Registro verificado','Confira o registro oficial independente. Um link fornecido não basta para verificar.'],
 'zh-Hans':['公司身份核验','申请审核','国家代码（两个字母）','官方注册号','官方公开登记网址','独立审核','决定理由','通过身份核验','拒绝申请','撤销核验','私密 · 登记已核验','请核对独立的官方记录。提交的网址不能代替核验。'],
 de:['Unternehmensprüfung','Prüfung beantragen','Ländercode (zwei Buchstaben)','Amtliche Registernummer','URL des amtlichen öffentlichen Registers','Unabhängige Prüfung','Begründung der Entscheidung','Geprüfte Identität bestätigen','Antrag ablehnen','Bestätigung widerrufen','Privat · Im Register geprüft','Prüfe den unabhängigen amtlichen Eintrag. Ein eingereichter Link ist kein Nachweis.'],
};
export const verificationCopy=(locale:Locale)=>Object.fromEntries(keys.map((key,i)=>[key,words[locale][i]])) as Record<(typeof keys)[number],string>;

const proof:Record<Locale,readonly [string,string,string,string]>={
 en:['Confirmation of representation','Independently confirmed company contact','Independently verified official domain','Independent authority reference (no passwords or personal documents)'],
 fr:['Confirmation du mandat','Contact de l’entreprise confirmé indépendamment','Domaine officiel vérifié indépendamment','Référence indépendante du mandat (sans mot de passe ni document personnel)'],
 ar:['تأكيد صلاحية التمثيل','جهة اتصال بالشركة مؤكدة بشكل مستقل','نطاق رسمي تم التحقق منه بشكل مستقل','مرجع مستقل للتفويض (دون كلمات مرور أو وثائق شخصية)'],
 fa:['تأیید اختیار نمایندگی','تماس سازمانی با تأیید مستقل','دامنه رسمی با تأیید مستقل','مرجع مستقل اختیار (بدون گذرواژه یا مدارک شخصی)'],
 ja:['代表権の確認','独立に確認した会社窓口','独立に確認した公式ドメイン','独立した権限の参照情報（パスワードや個人書類は不要）'],
 es:['Confirmación de representación','Contacto de la empresa confirmado independientemente','Dominio oficial verificado independientemente','Referencia independiente de autorización (sin contraseñas ni documentos personales)'],
 ru:['Подтверждение полномочий','Независимо подтверждённый контакт компании','Независимо проверенный официальный домен','Независимый источник полномочий (без паролей и личных документов)'],
 pt:['Confirmação de representação','Contato da empresa confirmado de forma independente','Domínio oficial verificado de forma independente','Referência independente da autorização (sem senhas ou documentos pessoais)'],
 'zh-Hans':['确认代表权限','独立确认的公司联系人','独立核验的官方域名','独立授权参考（不含密码或个人文件）'],
 de:['Vertretungsbefugnis bestätigen','Unabhängig bestätigter Firmenkontakt','Unabhängig verifizierte offizielle Domain','Unabhängiger Nachweis der Befugnis (keine Passwörter oder persönlichen Dokumente)'],
};
export const representationCopy=(locale:Locale)=>proof[locale];
