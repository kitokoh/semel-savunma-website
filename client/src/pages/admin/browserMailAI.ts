type PromptOptions = {
  expectedInputs: {type:"text"; languages:string[]}[];
  expectedOutputs: {type:"text"; languages:string[]}[];
};
type Session = {prompt:(input:string)=>Promise<string>; destroy:()=>void};
type LocalModel = {
  availability:(options:PromptOptions)=>Promise<string>;
  create:(options:PromptOptions & {initialPrompts:{role:"system";content:string}[]})=>Promise<Session>;
};

export const sampleMail = "Bonjour, pouvez-vous confirmer la réception de ce message de test interne ?";
function engine() {
  return (globalThis as typeof globalThis & {LanguageModel?:LocalModel}).LanguageModel;
}
function options(language:"fr"|"en"):PromptOptions {
  return {
    expectedInputs:[{type:"text",languages:language==="fr"?["en","fr"]:["en"]}],
    expectedOutputs:[{type:"text",languages:[language]}],
  };
}

export async function localAvailability(language:"fr"|"en") {
  try { return await engine()?.availability(options(language)) ?? "unavailable"; }
  catch { return "unavailable"; }
}

export async function localReply(notes:string, language:"fr"|"en") {
  const model = engine();
  if (!model || !notes.trim()) throw new Error("unavailable");
  const session = await model.create({...options(language),initialPrompts:[{
    role:"system",content:"Reply in "+(language==="fr"?"French":"English")+
    ". Draft only short, ordinary administrative correspondence based on the notes. Do not invent facts, add signatures, write sales or procurement material for weapons or military components, or make commitments."
  }]});
  try {
    const text = (await session.prompt(JSON.stringify({notes:notes.slice(0,2000)}))).trim();
    if (!text) throw new Error("empty");
    return text.slice(0,16000);
  } finally { session.destroy(); }
}
