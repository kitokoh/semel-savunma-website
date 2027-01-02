import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { MailboxSignatureEditor, MailboxSignatureForDraft, readBrowserSignature, resolveSignatureForDraft, signatureCopy } from "./MailboxSignature";
import { signedBody, signatureKey } from "./mailbox-compose";

const fixture = vi.hoisted(() => ({locale:"fr"}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => fixture }));
beforeEach(() => { fixture.locale = "fr"; });

test("old browser copy is read only for the same admin/mailbox and never uploaded automatically", () => {
  const alice=signatureKey("a","info");
  const bob=signatureKey("b","info");
  const other=signatureKey("a","contact");
  const values=new Map([[alice,"Bureau a"],[bob,"Bureau b"],[other,"Contact a"]]);
  const storage={getItem:vi.fn((key:string)=>values.get(key) ?? null)};
  expect(readBrowserSignature(storage,alice)).toEqual({scope:alice,legacy:"Bureau a",device:undefined});
  expect(storage.getItem.mock.calls.flat()).toEqual([alice,alice+":device"]);
  expect(resolveSignatureForDraft({legacy:"Bureau a"})).toEqual({text:"",source:"empty"});
  expect(resolveSignatureForDraft({legacy:"Bureau a",record:{text:"",revision:null}})).toEqual({text:"Bureau a",source:"browser"});
  expect(resolveSignatureForDraft({legacy:"Bureau a",record:{text:"",revision:"explicit-clear"}})).toEqual({text:"",source:"account"});
  expect(readBrowserSignature(storage,bob).legacy).toBe("Bureau b");
  expect(readBrowserSignature(storage,other).legacy).toBe("Contact a");
  expect(values.get(alice)).toBe("Bureau a");
});

test("an explicit device preference works without sync and masks stale server defaults", () => {
  expect(resolveSignatureForDraft({device:{text:"Mon appareil",useBrowser:true}})).toEqual({text:"Mon appareil",source:"browser"});
  expect(resolveSignatureForDraft({device:{text:"",useBrowser:true}, record:{text:"Compte",revision:"synced"}}))
    .toEqual({text:"",source:"browser"});
  expect(resolveSignatureForDraft({device:{text:"Local",useBrowser:false}, record:{text:"Compte",revision:"synced"}}))
    .toEqual({text:"Compte",source:"account"});
});

test("editor is private and explicit about device vs account; all six locales render", () => {
  const controller = {
    current:{text:"Texte enregistré",source:"account"}, remote:{text:"Texte enregistré",revision:"loaded"},
    browserText:"Brouillon hérité", loading:false, unavailable:false, saving:false,
    refresh:vi.fn(),storeBrowser:vi.fn(),storeAccount:vi.fn(),
  } as unknown as ComponentProps<typeof MailboxSignatureEditor>["controller"];
  for(const locale of LOCALES) {
    fixture.locale=locale;
    const html=renderToStaticMarkup(<MailboxSignatureEditor id="my-signature" controller={controller}
      address="contact@example.test" open disabled={false} close={vi.fn()}/>);
    expect(html).toContain('aria-labelledby="my-signature-title"');
    expect(html).toContain('for="my-signature-text"');
    expect(html).toContain("contact@example.test");
    expect(html).toContain(signatureCopy[locale][4]); // local and synced are different actions
    expect(html).toContain(signatureCopy[locale][3]);
    expect(html).toContain(signatureCopy[locale][5]); // explicit old-browser import
  }
  expect(controller.storeAccount).not.toHaveBeenCalled();
  expect(controller.storeBrowser).not.toHaveBeenCalled();
});

test("draft preview uses its personal signature snapshot, never a later global preference; neither HTML nor non-draft content is injected", () => {
  const snapshot="Equipe A\n<img src=x onerror=alert(1)>";
  const props={snapshot,current:"Other current preference",toggle:vi.fn(),useLatest:vi.fn(),manage:vi.fn()};
  const signed=signedBody("Bonjour",snapshot);
  const html=renderToStaticMarkup(<MailboxSignatureForDraft {...props} selected bodyToSend={signed}/>);
  expect(html).toContain('type="checkbox" checked=""');
  expect(html).toContain("Aperçu du texte qui sera envoyé");
  expect(html).toContain("Utiliser la dernière signature enregistrée");
  expect(html).toContain("Bonjour\n\n-- \nEquipe A");
  expect(html).toContain("&lt;img");
  expect(html).not.toContain("<img");
  expect(html).not.toContain("Other current preference");
  const unsigned=renderToStaticMarkup(<MailboxSignatureForDraft {...props} selected={false} bodyToSend={signedBody("Bonjour","")}/>);
  expect(unsigned).toContain("Signature non incluse");
  expect(unsigned).not.toContain("Equipe A");
});

test("aperçu mobile : les panneaux restent dans la largeur de l’écran, même en arabe", () => {
  const controller = {
    current:{text:"Texte enregistré",source:"account"}, remote:{text:"Texte enregistré",revision:"loaded"},
    browserText:"Brouillon hérité", loading:false, unavailable:false, saving:false,
    refresh:vi.fn(),storeBrowser:vi.fn(),storeAccount:vi.fn(),
  } as unknown as ComponentProps<typeof MailboxSignatureEditor>["controller"];
  const long = "Service Info\n" + "mot ".repeat(60).trim();
  for(const locale of LOCALES) {
    fixture.locale=locale;
    const editor=renderToStaticMarkup(<MailboxSignatureEditor id="my-signature" controller={controller}
      address="contact@example.test" open disabled={false} close={vi.fn()}/>);
    expect(editor).toContain("min-w-0 max-w-full");
    const draft=renderToStaticMarkup(<MailboxSignatureForDraft snapshot={long} current={long}
      bodyToSend={signedBody("Bonjour", long)} selected toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()}/>);
    expect(draft).toContain("min-w-0 max-w-full");
    expect(draft).toContain("overflow-y-auto overflow-x-hidden");
    expect(draft).toContain("[overflow-wrap:anywhere]");
    expect(draft).toContain("dir=\"auto\"");
  }
});

test("logo absent : aucune image ni balise dans l’aperçu, même si le texte en décrit un", () => {
  const described = "Signature en texte brut\n<img src=\"https://exemple.test/logo.png\" alt=\"logo\">\nLogo : [voir](http://exemple.test/logo.png)";
  const controller = {
    current:{text:described,source:"account"}, remote:{text:described,revision:"loaded"},
    browserText:undefined, loading:false, unavailable:false, saving:false,
    refresh:vi.fn(),storeBrowser:vi.fn(),storeAccount:vi.fn(),
  } as unknown as ComponentProps<typeof MailboxSignatureEditor>["controller"];
  for(const locale of LOCALES) {
    fixture.locale=locale;
    const html=renderToStaticMarkup(<MailboxSignatureEditor id="my-signature" controller={controller}
      address="contact@example.test" open disabled={false} close={vi.fn()}/>);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("background-image");
    expect(html).not.toContain("url(");
    expect(html).not.toContain("data:image");
    // Le texte décrivant un logo reste du texte échappé, jamais une balise.
    expect(html).toContain("&lt;img");
    expect(html).toContain("logo.png");
  }
});

test("lien non HTTPS : un lien collé reste du texte, jamais un lien cliquable", () => {
  const plain = "http://exemple.test/page\nwww.exemple.test\n[cliquez](javascript:alert(1))";
  const controller = {
    current:{text:plain,source:"account"}, remote:{text:plain,revision:"loaded"},
    browserText:undefined, loading:false, unavailable:false, saving:false,
    refresh:vi.fn(),storeBrowser:vi.fn(),storeAccount:vi.fn(),
  } as unknown as ComponentProps<typeof MailboxSignatureEditor>["controller"];
  for(const locale of LOCALES) {
    fixture.locale=locale;
    const html=renderToStaticMarkup(<MailboxSignatureEditor id="my-signature" controller={controller}
      address="contact@example.test" open disabled={false} close={vi.fn()}/>);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("href=");
    expect(html).toContain("http://exemple.test/page");
    expect(html).toContain("www.exemple.test");
    const draft=renderToStaticMarkup(<MailboxSignatureForDraft snapshot={plain} current={plain}
      bodyToSend={signedBody("Bonjour", plain)} selected toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()}/>);
    expect(draft).not.toContain("<a ");
    expect(draft).not.toContain("href=");
    expect(draft).toContain("http://exemple.test/page");
  }
});

test("retour à la boîte : la préférence d’appareil reste liée à son identité", () => {
  const alice=signatureKey("a","info");
  const contact=signatureKey("a","contact");
  const values=new Map([[alice,"Service Info"],[contact,"Service Contact"]]);
  const storage={getItem:vi.fn((key:string)=>values.get(key) ?? null)};
  expect(readBrowserSignature(storage,alice).legacy).toBe("Service Info");
  expect(readBrowserSignature(storage,contact).legacy).toBe("Service Contact");
  expect(readBrowserSignature(storage,alice).legacy).not.toBe("Service Contact");
  expect(storage.getItem.mock.calls.flat()).toEqual([alice,alice+":device",contact,contact+":device",alice,alice+":device"]);
});
