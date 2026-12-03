import type {Locale} from '../../localization/locales.ts';
import {mediaCopy} from '../media/copy.ts';

const copy:Record<Locale,readonly [string,string]>={
 en:['Private profile cover','Use a wide photo (3:1 works best), up to 3 MB. Only you can see this cover.'],
 fr:['Bannière de profil privée','Choisissez une image large, idéalement 3:1, de 3 Mo maximum. Vous seul pouvez la voir.'],
 ar:['غلاف الملف الخاص','اختر صورة عريضة، ويفضل بنسبة ٣:١، بحجم لا يتجاوز ٣ ميغابايت. لا يراها غيرك.'],
 fa:['کاور خصوصی نمایه','تصویری عریض، ترجیحاً با نسبت ۳:۱ و حداکثر ۳ مگابایت، انتخاب کنید. فقط خودتان آن را می‌بینید.'],
 ja:['非公開のプロフィールカバー','横長の画像（推奨は3:1、最大3 MB）を選択してください。自分だけが閲覧できます。'],
 es:['Portada privada del perfil','Usa una foto panorámica, preferiblemente 3:1, de hasta 3 MB. Solo tú puedes verla.'],
 ru:['Приватная обложка профиля','Выберите широкое фото до 3 МБ, желательно 3:1. Обложка видна только вам.'],
 pt:['Capa privada do perfil','Use uma foto panorâmica de até 3 MB, de preferência 3:1. Só você pode ver esta capa.'],
 'zh-Hans':['私密职业档案封面','请选择最大 3 MB 的宽幅照片，建议比例为 3:1。只有你能看到封面。'],
 de:['Privates Profilbanner','Wähle ein breites Foto bis 3 MB, am besten im Format 3:1. Nur du kannst es sehen.'],
};
export function coverCopy(locale:Locale){
 const [label,hint]=copy[locale];
 return {...mediaCopy(locale),label,hint};
}
