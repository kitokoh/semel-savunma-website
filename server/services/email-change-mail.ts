// Courriers du changement d'adresse : confirmation vers la NOUVELLE boîte,
// avertissement vers l'ANCIENNE. Le service est un point de couture mince :
// les tests le simulent (`vi.mock`) et aucun courrier réel n'est envoyé.
import { automatic, localReady, submitLocal } from "./vds-mail";

export type EmailChangeMailKind = "confirm" | "notice";

export type EmailChangeMail = {
  kind: EmailChangeMailKind;
  to: string;
  subject: string;
  html: string;
};

type Copy = { subject: string; heading: string; body: string; action?: string; foot: string };

const COPY: Record<EmailChangeMailKind, Record<string, Copy>> = {
  confirm: {
    fr: {
      subject: "Confirmez votre nouvelle adresse e-mail — Semel Savunma",
      heading: "Confirmez votre nouvelle adresse",
      body: "Vous avez demandé à utiliser cette adresse pour votre compte Semel Savunma. Ce lien est valable {minutes} minutes et ne peut servir qu’une fois. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre adresse actuelle reste inchangée.",
      action: "Confirmer la nouvelle adresse",
      foot: "Aucun mot de passe ne vous sera jamais demandé par e-mail.",
    },
    en: {
      subject: "Confirm your new e-mail address — Semel Savunma",
      heading: "Confirm your new address",
      body: "You asked to use this address for your Semel Savunma account. This link is valid for {minutes} minutes and can be used once. If you did not request this, ignore this message: your current address stays unchanged.",
      action: "Confirm the new address",
      foot: "We will never ask for your password by e-mail.",
    },
    tr: {
      subject: "Yeni e-posta adresinizi onaylayın — Semel Savunma",
      heading: "Yeni adresinizi onaylayın",
      body: "Bu adresi Semel Savunma hesabınız için kullanmak istediniz. Bağlantı {minutes} dakika geçerlidir ve yalnızca bir kez kullanılabilir. Bu talebi siz yapmadıysanız bu iletiyi yok sayın: mevcut adresiniz değişmez.",
      action: "Yeni adresi onayla",
      foot: "Şifreniz e-posta ile hiçbir zaman istenmez.",
    },
    ar: {
      subject: "أكّد عنوان بريدك الإلكتروني الجديد — Semel Savunma",
      heading: "أكّد عنوانك الجديد",
      body: "طلبت استخدام هذا العنوان لحسابك في Semel Savunma. الرابط صالح لمدة {minutes} دقيقة ويُستخدم مرة واحدة فقط. إذا لم تكن أنت من طلب ذلك فتجاهل هذه الرسالة: يبقى عنوانك الحالي كما هو.",
      action: "تأكيد العنوان الجديد",
      foot: "لن نطلب منك كلمة المرور عبر البريد الإلكتروني أبدًا.",
    },
    ru: {
      subject: "Подтвердите новый адрес электронной почты — Semel Savunma",
      heading: "Подтвердите новый адрес",
      body: "Вы запросили использование этого адреса для учётной записи Semel Savunma. Ссылка действует {minutes} минут и может быть использована один раз. Если вы не запрашивали это, проигнорируйте письмо: текущий адрес останется прежним.",
      action: "Подтвердить новый адрес",
      foot: "Мы никогда не запрашиваем пароль по электронной почте.",
    },
    uk: {
      subject: "Підтвердіть нову електронну адресу — Semel Savunma",
      heading: "Підтвердіть нову адресу",
      body: "Ви попросили використати цю адресу для облікового запису Semel Savunma. Посилання дійсне {minutes} хвилин і може бути використане один раз. Якщо ви не надсилали цей запит, проігноруйте лист: поточна адреса залишиться без змін.",
      action: "Підтвердити нову адресу",
      foot: "Ми ніколи не запитуємо пароль електронною поштою.",
    },
  },
  notice: {
    fr: {
      subject: "Votre adresse e-mail de compte a changé — Semel Savunma",
      heading: "Votre adresse a été changée",
      body: "L’adresse de votre compte Semel Savunma vient de passer de {from} à {to}. Toutes les sessions ouvertes ont été fermées : reconnectez-vous avec la nouvelle adresse. Si vous n’êtes pas à l’origine de ce changement, contactez-nous immédiatement.",
      foot: "Cet avis est envoyé à l’ancienne adresse pour vous prévenir.",
    },
    en: {
      subject: "Your account e-mail address has changed — Semel Savunma",
      heading: "Your address has changed",
      body: "The address of your Semel Savunma account has just changed from {from} to {to}. All open sessions were closed: sign in again with the new address. If you did not make this change, contact us immediately.",
      foot: "This notice is sent to the previous address to warn you.",
    },
    tr: {
      subject: "Hesap e-posta adresiniz değişti — Semel Savunma",
      heading: "Adresiniz değişti",
      body: "Semel Savunma hesabınızın adresi {from} adresinden {to} adresine değiştirildi. Açık tüm oturumlar kapatıldı: yeni adresle yeniden giriş yapın. Bu değişikliği siz yapmadıysanız hemen bizimle iletişime geçin.",
      foot: "Bu bildirim sizi uyarmak için önceki adrese gönderilir.",
    },
    ar: {
      subject: "تم تغيير عنوان البريد الإلكتروني لحسابك — Semel Savunma",
      heading: "تم تغيير عنوانك",
      body: "تم تغيير عنوان حسابك في Semel Savunma من {from} إلى {to}. أُغلقت جميع الجلسات المفتوحة: سجّل الدخول مرة أخرى بالعنوان الجديد. إذا لم تقم بهذا التغيير فتواصل معنا فورًا.",
      foot: "يُرسل هذا الإشعار إلى العنوان السابق لتنبيهك.",
    },
    ru: {
      subject: "Адрес электронной почты вашей учётной записи изменён — Semel Savunma",
      heading: "Ваш адрес изменён",
      body: "Адрес вашей учётной записи Semel Savunma изменён с {from} на {to}. Все открытые сеансы закрыты: войдите снова с новым адресом. Если это сделали не вы, немедленно свяжитесь с нами.",
      foot: "Это уведомление отправлено на прежний адрес, чтобы предупредить вас.",
    },
    uk: {
      subject: "Адресу електронної пошти вашого облікового запису змінено — Semel Savunma",
      heading: "Вашу адресу змінено",
      body: "Адресу вашого облікового запису Semel Savunma змінено з {from} на {to}. Усі відкриті сеанси закрито: увійдіть знову з новою адресою. Якщо це зробили не ви, негайно зв’яжіться з нами.",
      foot: "Це повідомлення надіслано на попередню адресу, щоб попередити вас.",
    },
  },
};

const HTML_ESCAPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE[ch]);
}

function localeKey(locale: string | null | undefined): string {
  const value = (locale ?? "").toLowerCase();
  return value in COPY.confirm ? value : "fr";
}

export function emailChangeMail(input: {
  kind: EmailChangeMailKind;
  to: string;
  locale?: string | null;
  minutes?: number;
  previousEmail?: string;
  newEmail?: string;
  confirmUrl?: string;
}): EmailChangeMail {
  const copy = COPY[input.kind][localeKey(input.locale)];
  const minutes = String(input.minutes ?? 30);
  const body = copy.body
    .replaceAll("{minutes}", escapeHtml(minutes))
    .replaceAll("{from}", escapeHtml(input.previousEmail ?? ""))
    .replaceAll("{to}", escapeHtml(input.newEmail ?? ""));
  const button = input.kind === "confirm" && input.confirmUrl && copy.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(input.confirmUrl)}" style="background:#0b2b5b;color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none">${escapeHtml(copy.action)}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#0f172a">
<h2 style="font-size:18px">${escapeHtml(copy.heading)}</h2>
<p>${body}</p>
${button}
<p style="color:#475569;font-size:13px">${escapeHtml(copy.foot)}</p>
</body></html>`;
  return { kind: input.kind, to: input.to, subject: copy.subject, html };
}

export type EmailChangeMailOutcome =
  | { sent: true; id: string }
  | { sent: false; reason: "not_configured" | "failed" };

/**
 * Envoi réel via le transport local (`submitLocal`). N'est jamais appelé
 * depuis les tests : ils simulent ce module. En production, le service
 * n'écrit que vers la boîte indiquée, sans clé ni donnée client.
 */
export async function sendEmailChangeMail(mail: EmailChangeMail): Promise<EmailChangeMailOutcome> {
  if (!localReady()) return { sent: false, reason: "not_configured" };
  try {
    const id = await submitLocal({ to: [mail.to], subject: mail.subject, html: mail.html });
    return { sent: true, id };
  } catch {
    return { sent: false, reason: "failed" };
  }
}

export { automatic };
