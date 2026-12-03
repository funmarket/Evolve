import type {Locale} from '../../localization/locales.ts';
const copy={
 en:['Private profile image','JPEG, PNG or WebP. Up to 3 MB. Only you can see this image.','Upload image','Remove image','Use a supported image up to 3 MB.'],
 fr:['Photo de profil privée','JPEG, PNG ou WebP. 3 Mo maximum. Vous seul pouvez voir cette image.','Envoyer l’image','Retirer l’image','Choisissez une image prise en charge de 3 Mo maximum.'],
 ar:['صورة الملف الخاصة','JPEG أو PNG أو WebP. الحد الأقصى 3 ميغابايت. لا يراها غيرك.','ارفع الصورة','احذف الصورة','اختر صورة مدعومة بحجم 3 ميغابايت أو أقل.'],
 fa:['تصویر خصوصی نمایه','JPEG، PNG یا WebP، حداکثر ۳ مگابایت. فقط خودتان تصویر را می‌بینید.','بارگذاری تصویر','حذف تصویر','تصویر پشتیبانی‌شده تا ۳ مگابایت انتخاب کنید.'],
 ja:['非公開のプロフィール画像','JPEG、PNG、WebP。最大3 MB。画像を見られるのは自分だけです。','画像をアップロード','画像を削除','対応形式の画像を3 MB以下で選んでください。'],
 es:['Imagen privada del perfil','JPEG, PNG o WebP. Hasta 3 MB. Solo tú puedes ver esta imagen.','Subir imagen','Eliminar imagen','Usa una imagen compatible de hasta 3 MB.'],
 ru:['Приватное изображение профиля','JPEG, PNG или WebP. До 3 МБ. Изображение видно только вам.','Загрузить изображение','Удалить изображение','Выберите поддерживаемое изображение до 3 МБ.'],
 pt:['Imagem privada do perfil','JPEG, PNG ou WebP. Até 3 MB. Só você pode ver esta imagem.','Enviar imagem','Remover imagem','Use uma imagem compatível de até 3 MB.'],
 'zh-Hans':['私密职业档案图片','JPEG、PNG 或 WebP，最多 3 MB。只有你能看到这张图片。','上传图片','移除图片','请选择不超过 3 MB 的受支持图片。'],
 de:['Privates Profilbild','JPEG, PNG oder WebP. Bis zu 3 MB. Nur du kannst dieses Bild sehen.','Bild hochladen','Bild entfernen','Wähle ein unterstütztes Bild von höchstens 3 MB.'],
} as const satisfies Record<Locale,readonly [string,string,string,string,string]>;
export function mediaCopy(locale:Locale){const [label,hint,upload,remove,invalid]=copy[locale];return {label,hint,upload,remove,invalid};}
