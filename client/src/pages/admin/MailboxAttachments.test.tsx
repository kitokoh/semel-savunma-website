import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { MAILBOX_ATTACHMENT_BYTES, MAILBOX_ATTACHMENT_JSON_LIMIT, MAILBOX_ATTACHMENT_TOTAL,
  attachmentErrorCode, attachmentIssueForFiles } from "@shared/mailboxAttachments";
import { MailboxAttachmentList, MailboxAttachmentPicker, encodeMailFiles, validAttachmentFiles } from "./MailboxAttachments";

const mocks = vi.hoisted(()=>({mutate:vi.fn()}));
vi.mock("@/_core/trpc",()=>({trpc:{mailbox:{downloadAttachment:{useMutation:()=>({
  mutate:mocks.mutate,isPending:false,
})}}}}));
vi.mock("@/i18n/I18nProvider",()=>({useI18n:()=>({locale:"fr"})}));

test("composer exposes a constrained file picker, validates limits and encodes synthetic files",async()=>{
  const change = vi.fn();
  const fixture = new File(["Réunion"],"agenda.TXT",{type:"text/plain"});
  const html = renderToStaticMarkup(<MailboxAttachmentPicker files={[fixture]} change={change} onIssue={vi.fn()}/>);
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
    items={[{index:0,name:"agenda.txt",size:36,mime:"text/plain",sha256:"a".repeat(64)}]} limited={true}/>);
  expect(html).toContain("Télécharger agenda.txt");
  expect(html).toContain("Certaines pièces jointes");
  expect(html).toContain("Aucun aperçu");
  expect(html).not.toMatch(/(?:src=|href=|<iframe\b|<embed\b)/);
  expect(mocks.mutate).not.toHaveBeenCalled();
});

test("picker shows current and remaining size and distinguishes four kinds of rejection",()=>{
  const text=(size:number)=>({name:"minutes.txt",size});
  expect(attachmentIssueForFiles([text(1),text(1),text(1),text(1)])).toBe("ATTACHMENT_COUNT");
  expect(attachmentIssueForFiles([text(MAILBOX_ATTACHMENT_BYTES+1)])).toBe("ATTACHMENT_FILE_SIZE");
  expect(attachmentIssueForFiles([text(MAILBOX_ATTACHMENT_BYTES),text(MAILBOX_ATTACHMENT_TOTAL-MAILBOX_ATTACHMENT_BYTES+1)])).toBe("ATTACHMENT_TOTAL_SIZE");
  expect(attachmentIssueForFiles([{name:"unsafe.zip",size:12}])).toBe("ATTACHMENT_FORMAT");
  expect(attachmentIssueForFiles([text(MAILBOX_ATTACHMENT_BYTES),text(MAILBOX_ATTACHMENT_TOTAL-MAILBOX_ATTACHMENT_BYTES)])).toBeUndefined();
  expect(attachmentErrorCode('[{"message":"ATTACHMENT_TOTAL_SIZE","path":["attachments"]}]')).toBe("ATTACHMENT_TOTAL_SIZE");
  expect(attachmentErrorCode("private unexpected error")).toBeUndefined();
  const selected=new File([new Uint8Array(MAILBOX_ATTACHMENT_BYTES)],"agenda.txt");
  const html=renderToStaticMarkup(<MailboxAttachmentPicker files={[selected]} change={vi.fn()} onIssue={vi.fn()} issue="ATTACHMENT_TOTAL_SIZE"/>);
  expect(html).toContain("Sélection");
  expect(html).toContain("3 Mio");
  expect(html).toContain("Restant");
  expect(html).toContain("2 Mio");
  expect(html).toContain("dépassent 5 Mio");
  expect(html).toContain("Continuer sans cet ajout");
});

test("both allowed attachments with worst-case JSON escaping remain below the mailbox ingress cap",()=>{
  const data = {attachments:[
    {name:"agenda.txt",base64:Buffer.alloc(MAILBOX_ATTACHMENT_BYTES,120).toString("base64")},
    {name:"minutes.txt",base64:Buffer.alloc(MAILBOX_ATTACHMENT_TOTAL-MAILBOX_ATTACHMENT_BYTES,120).toString("base64")},
  ],subject:"Agenda",body:"\u0001".repeat(50000)};
  expect(Buffer.byteLength(JSON.stringify(data))).toBeLessThan(MAILBOX_ATTACHMENT_JSON_LIMIT);
  expect(MAILBOX_ATTACHMENT_JSON_LIMIT).toBeLessThan(8_000_000);
});

test("an old bridge manifest lacking a fingerprint cannot initiate a download",()=>{
  const html=renderToStaticMarkup(<MailboxAttachmentList account="info" folder="inbox" id="fixture"
    items={[{index:0,name:"agenda.txt",size:36,mime:"text/plain"}]} limited={false}/>);
  expect(html).toContain("Vérification du fichier indisponible");
  expect(html).toMatch(/<button[^>]*disabled=""/);
  expect(mocks.mutate).not.toHaveBeenCalled();
});
