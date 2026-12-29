import { ArrowRight, Inbox, Users } from "lucide-react";
import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import InboundCaseBoard from "./InboundCaseBoard";

const COPY = {
  fr: {
    title: "Suivi des demandes entrantes",
    intro: "Retrouve un message reçu ou la fiche d’un contact déjà enregistré. Les raccourcis ouvrent les outils existants, sans lier un dossier à un e-mail.",
    inbox: "Messages reçus",
    inboxHelp: "Pour lire une demande, ouvre la boîte de réception et recherche par expéditeur ou par objet.",
    contacts: "Contacts enregistrés",
    contactsHelp: "Pour retrouver une fiche existante, ouvre Contacts et recherche par adresse e-mail.",
    distinction: "Un message reçu est un échange à lire. Une fiche contact sert à retrouver ses coordonnées ; elle n’indique pas si une demande a été traitée.",
  },
  en: {
    title: "Track incoming requests",
    intro: "Find a message you received or a saved contact. The shortcuts open existing tools without linking any case to an email.",
    inbox: "Received messages",
    inboxHelp: "Open the inbox and search by sender or subject to read a request.",
    contacts: "Saved contacts",
    contactsHelp: "Open Contacts and search by email address to find an existing record.",
    distinction: "A received message is a conversation to read. A contact record stores contact details; it does not show whether a request has been handled.",
  },
  tr: {
    title: "Gelen talepleri takip et",
    intro: "Gelen bir mesajı veya kayıtlı bir kişiyi bulun. Kısayollar mevcut araçları açar ve kayıtları e-postalara bağlamaz.",
    inbox: "Gelen mesajlar",
    inboxHelp: "Talebi okumak için gelen kutusunu açın ve gönderene ya da konuya göre arayın.",
    contacts: "Kayıtlı kişiler",
    contactsHelp: "Mevcut bir kaydı bulmak için Kişiler’i açın ve e-posta adresine göre arayın.",
    distinction: "Gelen bir mesaj okunacak bir yazışmadır. Kişi kaydı iletişim bilgilerini saklar; bir talebin işleme alınıp alınmadığını göstermez.",
  },
  ar: {
    title: "متابعة الطلبات الواردة",
    intro: "اعثر على رسالة واردة أو جهة اتصال محفوظة. تفتح الاختصارات الأدوات الموجودة دون ربط الحالات بالبريد.",
    inbox: "الرسائل الواردة",
    inboxHelp: "افتح صندوق الوارد وابحث باسم المرسل أو بالموضوع لقراءة الطلب.",
    contacts: "جهات الاتصال المحفوظة",
    contactsHelp: "افتح جهات الاتصال وابحث بالبريد الإلكتروني للعثور على سجل موجود.",
    distinction: "الرسالة الواردة هي مراسلة للقراءة. يحتفظ سجل جهة الاتصال ببيانات التواصل ولا يوضح ما إذا كان الطلب قد عولج.",
  },
  ru: {
    title: "Просмотр входящих запросов",
    intro: "Найдите полученное письмо или сохранённый контакт. Ярлыки открывают существующие инструменты без привязки карточек к письмам.",
    inbox: "Полученные сообщения",
    inboxHelp: "Откройте входящие и найдите запрос по отправителю или теме.",
    contacts: "Сохранённые контакты",
    contactsHelp: "Чтобы найти существующую запись, откройте контакты и выполните поиск по электронной почте.",
    distinction: "Полученное письмо — переписка для чтения. Карточка контакта хранит контактные данные и не показывает, обработан ли запрос.",
  },
  uk: {
    title: "Перегляд вхідних запитів",
    intro: "Знайдіть отриманий лист або збережений контакт. Ярлики відкривають наявні інструменти, не пов’язуючи картки з листами.",
    inbox: "Отримані повідомлення",
    inboxHelp: "Відкрийте вхідні й знайдіть запит за відправником або темою.",
    contacts: "Збережені контакти",
    contactsHelp: "Відкрийте контакти та знайдіть наявний запис за електронною адресою.",
    distinction: "Отриманий лист — це повідомлення для читання. Картка контакту містить контактні дані, але не показує, чи опрацьовано запит.",
  },
} as const;

export default function AdminInboundRequests() {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const destinations = [
    { href: "/admin/communication", label: copy.inbox, detail: copy.inboxHelp, icon: Inbox },
    { href: "/admin/communication?tab=contacts", label: copy.contacts, detail: copy.contactsHelp, icon: Users },
  ];
  return <AdminShell>
    <section aria-labelledby="inbound-requests-heading" className="mx-auto max-w-4xl space-y-5 lg:space-y-6">
      <div className="space-y-2">
        <h2 id="inbound-requests-heading" className="font-display text-2xl font-semibold text-paper sm:text-3xl">{copy.title}</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-paper/75 sm:text-base">{copy.intro}</p>
      </div>
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
        {destinations.map(({href, label, detail, icon: Icon}, index) => (
          <li key={href} className="min-w-0">
            <Link href={href} aria-labelledby={"inbound-link-" + index} aria-describedby={"inbound-detail-" + index}
              className="group flex h-full min-h-24 items-start gap-3 rounded-xl border border-paper/20 bg-steel p-4 text-start text-paper transition-colors hover:border-brand-soft/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft sm:gap-4 sm:p-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-brand-soft" aria-hidden="true"/>
              <span className="min-w-0 flex-1">
                <span id={"inbound-link-" + index} className="block break-words text-base font-semibold">{label}</span>
                <span id={"inbound-detail-" + index} className="mt-1 block break-words text-sm leading-relaxed text-paper/75">{detail}</span>
              </span>
              <ArrowRight className="mt-0.5 size-4 shrink-0 text-paper/60 group-hover:text-paper rtl:rotate-180" aria-hidden="true"/>
            </Link>
          </li>
        ))}
      </ul>
      <p className="max-w-2xl border-s-2 border-brand-soft/50 ps-3 text-sm leading-relaxed text-paper/75">{copy.distinction}</p>
    </section>
    <div className="mx-auto mt-6 max-w-4xl"><InboundCaseBoard /></div>
  </AdminShell>;
}
