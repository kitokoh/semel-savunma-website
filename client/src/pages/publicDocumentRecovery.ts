export const recovery = {
  fr: ["Impossible de vérifier le document. Vérifiez votre connexion et réessayez.", "Réessayer", "La décision n’a pas pu être confirmée. Vérifiez la dernière version reçue."],
  en: ["Could not verify this document. Check your connection and try again.", "Try again", "Decision not confirmed. Check the latest version you received."],
  tr: ["Belge doğrulanamadı. Bağlantınızı kontrol edip tekrar deneyin.", "Tekrar dene", "Karar onaylanamadı. Size gönderilen son sürümü kontrol edin."],
  ar: ["تعذر التحقق من المستند. تحقق من الاتصال وحاول مرة أخرى.", "إعادة المحاولة", "لم يتم تأكيد القرار. تحقق من أحدث نسخة وصلتك."],
  ru: ["Не удалось проверить документ. Проверьте соединение и повторите попытку.", "Повторить", "Решение не подтверждено. Проверьте последнюю полученную версию."],
  uk: ["Не вдалося перевірити документ. Перевірте з’єднання та повторіть спробу.", "Спробувати ще раз", "Рішення не підтверджено. Перевірте останню отриману версію."],
} as const;

export const invalidLink = {
  fr: "Lien invalide ou expiré.",
  en: "Invalid or expired link.",
  tr: "Bağlantı geçersiz veya süresi dolmuş.",
  ar: "الرابط غير صالح أو منتهي الصلاحية.",
  ru: "Ссылка недействительна или срок её действия истёк.",
  uk: "Посилання недійсне або термін його дії закінчився.",
} as const;

export function isInvalidDocument(code?: string) {
  return code === "NOT_FOUND" || code === "BAD_REQUEST" || code === "UNAUTHORIZED" || code === "FORBIDDEN";
}
