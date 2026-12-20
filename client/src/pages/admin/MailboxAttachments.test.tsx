import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { MAILBOX_ATTACHMENT_BYTES } from "@shared/mailboxAttachments";
import { MailboxAttachmentList, MailboxAttachmentPicker, encodeMailFiles, validAttachmentFiles } from "./MailboxAttachments";

const mocks = vi.hoisted(()=>({mutate:vi.fn()}));
vi.mock("@/_core/trpc",()=>({trpc:{mailbox:{downloadAttachment:{useMutation:()=>({
  mutate:mocks.mutate,isPending:false,
})}}}}));
vi.mock("@/i18n/I18nProvider",()=>({useI18n:()=>({locale:"fr"})}));

test("composer exposes a constrained file picker, validates limits and encodes synthetic files",async()=>{
  const change = vi.fn();
  const fixture = new File(["Réunion"],"agenda.TXT",{type:"text/plain"});
  const html = renderToStaticMarkup(<MailboxAttachmentPicker files={[fixture]} change={change}/>);
  expect(html).toContain('accept=".pdf,.png,.jpg,.jpeg,.txt"');
  expect(html).toContain("agenda.TXT");
  expect(html).toContain("Retirer");
  expect(html).not.toContain("Réunion");
  expect(validAttachmentFiles([{name:"agenda.txt",size:MAILBOX_ATTACHMENT_BYTES+1}])).toBe(false);
  expect(validAttachmentFiles([{name:"agenda.txt",size:MAILBOX_ATTACHMENT_BYTES},
    {name:"agenda.txt",size:MAILBOX_ATTACHMENT_BYTES},{name:"agenda.txt",size:1}])).toBe(false);
  expect(validAttachmentFiles([fixture,fixture,fixture,fixture])).toBe(false);
  await expect(encodeMailFiles([new File(["inactive fixture"],"agenda.html")])).rejects.toThrow();
  const [result] = await encodeMailFiles([fixture]);
  expect(Buffer.from(result.base64,"base64").toString("utf8")).toBe("Réunion");
});

test("the viewer renders a download button without previewing or fetching files",()=>{
  const html=renderToStaticMarkup(<MailboxAttachmentList account="info" folder="inbox" id="fixture"
    items={[{index:0,name:"agenda.txt",size:36}]} limited={true}/>);
  expect(html).toContain("Télécharger agenda.txt");
  expect(html).toContain("Certaines pièces jointes");
  expect(html).toContain("Aucun aperçu");
  expect(html).not.toMatch(/(?:src=|href=|<iframe\b|<embed\b)/);
  expect(mocks.mutate).not.toHaveBeenCalled();
});
