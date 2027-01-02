import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { contactsLoadingState, MailboxContacts, retryContacts } from "./MailboxContacts";

const state = vi.hoisted(()=>({
  availability: undefined as string | undefined,
  probeError:false,
  listError:false,
  rows:[] as Array<Record<string,unknown>>,
  directoryRows:[] as Array<Record<string,unknown>>,
  listOptions:vi.fn(),
  statusOptions:vi.fn(),
  refetch:vi.fn(),
}));
vi.mock("@/i18n/I18nProvider",()=>({useI18n:()=>({locale:"en"})}));
vi.mock("@/_core/trpc",()=>({trpc: {
  useUtils:()=>({mailbox:{contactsList:{invalidate:vi.fn()}}}),
  mailbox:{
    directoryList:{useQuery:()=>({data:{items:state.directoryRows,hasMore:false},isLoading:false,isError:false})},
    contactsAvailability:{useQuery:(input:unknown, options:unknown)=>{
      state.statusOptions(input,options);
      return {data:state.availability,isError:state.probeError,isFetching:false,refetch:state.refetch};
    }},
    contactsList:{useQuery:(input:unknown, options:unknown)=>{
      state.listOptions(input,options);
      return {data:{data:state.rows,has_more:false},isSuccess:!state.listError,
        isLoading:false,isFetching:false,isError:state.listError,refetch:state.refetch};
    }},
    contactsCreate:{useMutation:()=>({})},
    contactsUpdate:{useMutation:()=>({})},
    contactsExport:{useMutation:()=>({})},
    contactsImportPreview:{useMutation:()=>({})},
    contactsImport:{useMutation:()=>({})},
    contactsImportUndo:{useMutation:()=>({})},
  },
}}));
beforeEach(()=>{
  state.availability=undefined;
  state.probeError=false;
  state.listError=false;
  state.rows=[];
  state.directoryRows=[];
  vi.clearAllMocks();
});

test("loading Contacts never claims the VDS is unavailable or lists contacts prematurely",()=>{
  const view = renderToStaticMarkup(<MailboxContacts />);
  expect(view).toContain("Checking the connection");
  expect(view).not.toContain("is unavailable");
  expect(view).not.toContain("No contacts.");
  expect(state.listOptions).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({enabled:false}));
});

test("true bridge, schema and address-list outages have a Retry button rather than an empty result",()=>{
  for (const [status, message] of [
    ["not_configured","not configured"],
    ["bridge_unavailable","not responding"],
    ["bridge_outdated","required mail bridge version"],
    ["store_unavailable","contact storage is not ready"],
    ["ready","Could not load contacts"],
  ] as const) {
    state.availability=status;
    state.listError=status === "ready";
    const view=renderToStaticMarkup(<MailboxContacts />);
    expect(view).toContain(message);
    expect(view).toContain("Retry");
    expect(view).not.toContain("No contacts.");
    expect(view).toContain("role=\"alert\"");
  }
  expect(contactsLoadingState(undefined,true,false)).toBe("probeError");
});

test("ready empty and populated address books preserve independent provenance and filtered export controls",()=>{
  state.availability="ready";
  const empty=renderToStaticMarkup(<MailboxContacts />);
  expect(empty).toContain("No contacts.");
  expect(empty).toContain("Add a contact");
  expect(empty).toContain("No message or mailing-list subscription.");
  expect(empty).not.toContain('role="alert"');
  state.rows=[{email:"office@example.test",status:"reviewed",category:"administrative",
    first_seen:1_798_089_200_123,received:1_798_089_200_123,sent:null}];
  const result=renderToStaticMarkup(<MailboxContacts />);
  expect(result).toContain("<details");
  expect(result).toContain("office@example.test");
  expect(result).toContain("Observed sender, unverified");
  expect(result).not.toContain("Outgoing recipient");
  expect(result).toContain("All categories");
  expect(result).toContain("Filter by status");
  expect(result).toContain("First seen");
  expect(result).toContain("Last received");
  expect(result).toContain("Download CSV");
  expect(state.listOptions).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({enabled:true}));
});

test("Retry checks the bridge first and does not fetch rows through an active outage",async()=>{
  const events: string[] = [];
  const list = vi.fn(async()=>{events.push("list");});
  await retryContacts(true,async()=>{events.push("probe");return {data:"store_unavailable"}},list);
  await retryContacts(true,async()=>{events.push("probe");return {data:"ready",isError:true}},list);
  expect(list).not.toHaveBeenCalled();
  await retryContacts(true,async()=>{events.push("probe");return {data:"ready"}},list);
  expect(events).toEqual(["probe","probe","probe","list"]);
  await retryContacts(false,async()=>({data:"ready"}),list);
  expect(list).toHaveBeenCalledOnce();
});

test("shared directory shows campaign contacts even when the mail bridge is unavailable",()=>{
  state.availability="bridge_unavailable";
  state.directoryRows=[{email:"buyer@example.test",name:"Buyer",organizationName:"Example Co",companyHint:null}];
  const view=renderToStaticMarkup(<MailboxContacts />);
  expect(view).toContain("Shared directory");
  expect(view).toContain("buyer@example.test");
  expect(view).toContain("Example Co");
  expect(view).toContain("does not subscribe");
});

test("shared contacts lead the page and mailbox history stays collapsed",()=>{
  state.directoryRows=[{email:"person@example.test",name:"Contact",organizationName:"Company"}];
  const view=renderToStaticMarkup(<MailboxContacts />);
  expect(view.indexOf("Shared directory")).toBeLessThan(view.indexOf("Addresses from mailboxes"));
  expect(view).toContain("<details class=");
  expect(view).toContain('aria-expanded="false"');
  expect(view).toContain("person@example.test");
  expect(view).toContain("Company");
});
