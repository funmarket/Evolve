import type {Locale} from '../localization/locales.ts';

type HomeJourneyCopy = {
  intro: string;
  action: string;
  privateNote: string;
  unavailable: string;
};

export const homeJourneyCopy: Record<Locale, HomeJourneyCopy> = {
  en: {
    intro: 'Find funding, paid work and collaborators without making your ideas public.',
    action: 'Start a private draft',
    privateNote: 'A private draft is not published or registered as ORIGIN evidence. You decide what to share.',
    unavailable: 'Private drafts are not enabled in this environment.',
  },
  fr: {
    intro: 'Trouvez des financements, des missions rémunérées et des partenaires sans rendre vos idées publiques.',
    action: 'Créer un brouillon privé',
    privateNote: 'Un brouillon privé n’est ni publié ni enregistré comme preuve ORIGIN. Vous décidez quoi partager.',
    unavailable: 'Les brouillons privés ne sont pas activés dans cet environnement.',
  },
  ar: {
    intro: 'اعثر على تمويل وعمل مدفوع ومتعاونين دون نشر أفكارك للعموم.',
    action: 'ابدأ مسودة خاصة',
    privateNote: 'لا تُنشر المسودة الخاصة ولا تُسجّل كإثبات ORIGIN. أنت من يقرر ما يشاركه.',
    unavailable: 'المسودات الخاصة غير مفعّلة في هذه البيئة.',
  },
  fa: {
    intro: 'بدون انتشار عمومی ایده‌هایتان، سرمایه، کار با دستمزد و همکار پیدا کنید.',
    action: 'یک پیش‌نویس خصوصی شروع کنید',
    privateNote: 'پیش‌نویس خصوصی منتشر نمی‌شود و به عنوان مدرک ORIGIN هم ثبت نمی‌شود. شما تصمیم می‌گیرید چه چیزی را به اشتراک بگذارید.',
    unavailable: 'پیش‌نویس خصوصی در این محیط فعال نیست.',
  },
  ja: {
    intro: 'アイデアを公開せずに、資金や有償の仕事、協力者を探せます。',
    action: '非公開の下書きを始める',
    privateNote: '非公開の下書きは公開されず、ORIGIN の証明としても登録されません。何を共有するかは自分で決められます。',
    unavailable: 'この環境では非公開の下書きは有効になっていません。',
  },
  es: {
    intro: 'Encuentra financiación, trabajo remunerado y colaboradores sin hacer públicas tus ideas.',
    action: 'Empezar un borrador privado',
    privateNote: 'Un borrador privado no se publica ni se registra como prueba ORIGIN. Tú decides qué compartir.',
    unavailable: 'Los borradores privados no están habilitados en este entorno.',
  },
  ru: {
    intro: 'Находите финансирование, оплачиваемую работу и партнёров, не публикуя свои идеи.',
    action: 'Создать приватный черновик',
    privateNote: 'Приватный черновик не публикуется и не регистрируется как свидетельство ORIGIN. Вы решаете, чем делиться.',
    unavailable: 'Приватные черновики не включены в этой среде.',
  },
  pt: {
    intro: 'Encontre financiamento, trabalho remunerado e colaboradores sem tornar suas ideias públicas.',
    action: 'Criar um rascunho privado',
    privateNote: 'Um rascunho privado não é publicado nem registrado como prova ORIGIN. Você decide o que compartilhar.',
    unavailable: 'Os rascunhos privados não estão disponíveis neste ambiente.',
  },
  'zh-Hans': {
    intro: '无需公开你的创意，也能寻找资金、付费工作和合作伙伴。',
    action: '开始创建私密草稿',
    privateNote: '私密草稿不会公开，也不会登记为 ORIGIN 证明。分享什么由你决定。',
    unavailable: '此环境尚未启用私密草稿。',
  },
  de: {
    intro: 'Finde Finanzierung, bezahlte Aufträge und Menschen für die Zusammenarbeit, ohne deine Ideen öffentlich zu machen.',
    action: 'Privaten Entwurf erstellen',
    privateNote: 'Ein privater Entwurf wird weder veröffentlicht noch als ORIGIN-Nachweis registriert. Du entscheidest, was du teilst.',
    unavailable: 'Private Entwürfe sind in dieser Umgebung nicht aktiviert.',
  },
};
