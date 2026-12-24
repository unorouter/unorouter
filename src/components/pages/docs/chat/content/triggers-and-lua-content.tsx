import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";
import {
  DocCode,
  DocKbd,
  DocSection,
  DocTable,
} from "@/components/pages/docs/doc-parts";

const P = "DOCS_CHAT.TRIGGERS_AND_LUA";

const LUA_GROUPS: [string, [string, string][]][] = [
  [
    "G_CHAT",
    [
      ["getChat(id, index)", "FN_GET_CHAT"],
      ["getFullChat(id)", "FN_GET_FULL_CHAT"],
      ["setFullChat(id, messages)", "FN_SET_FULL_CHAT"],
      ["getChatLength(id)", "FN_GET_CHAT_LENGTH"],
      ["setChat(id, index, text)", "FN_SET_CHAT"],
      ["setChatRole(id, index, role)", "FN_SET_CHAT_ROLE"],
      ["addChat(id, role, text)", "FN_ADD_CHAT"],
      ["insertChat(id, index, role, text)", "FN_INSERT_CHAT"],
      ["removeChat(id, index)", "FN_REMOVE_CHAT"],
      ["cutChat(id, start, end)", "FN_CUT_CHAT"],
      ["getUserLastMessage(id)", "FN_USER_LAST"],
      ["getCharacterLastMessage(id)", "FN_CHAR_LAST"],
    ],
  ],
  [
    "G_CHARACTER",
    [
      ["getName(id)", "FN_GET_NAME"],
      ["setName(id, name)", "FN_SET_NAME"],
      ["getDescription(id)", "FN_GET_DESC"],
      ["setDescription(id, text)", "FN_SET_DESC"],
      ["getCharacterFirstMessage(id)", "FN_GET_FIRST"],
      ["setCharacterFirstMessage(id, text)", "FN_SET_FIRST"],
      ["getPersonaName(id)", "FN_PERSONA_NAME"],
      ["getPersonaDescription(id)", "FN_PERSONA_DESC"],
      ["getAuthorsNote(id)", "FN_AUTHORS_NOTE"],
    ],
  ],
  [
    "G_VARS",
    [
      ["getChatVar(id, key)", "FN_GET_CHAT_VAR"],
      ["setChatVar(id, key, value)", "FN_SET_CHAT_VAR"],
      ["getGlobalVar(id, key)", "FN_GET_GLOBAL_VAR"],
      ["getState(id, name)", "FN_GET_STATE"],
      ["setState(id, name, value)", "FN_SET_STATE"],
    ],
  ],
  [
    "G_LORE",
    [
      ["getLoreBooks(id, search)", "FN_GET_LORE"],
      ["loadLoreBooks(id)", "FN_LOAD_LORE"],
      ["upsertLocalLoreBook(id, key, content, name)", "FN_UPSERT_LORE"],
    ],
  ],
  [
    "G_ALERTS",
    [
      ["alertNormal(id, text)", "FN_ALERT_NORMAL"],
      ["alertError(id, text)", "FN_ALERT_ERROR"],
      ["alertInput(id, text)", "FN_ALERT_INPUT"],
      ["alertSelect(id, options)", "FN_ALERT_SELECT"],
      ["alertConfirm(id, text)", "FN_ALERT_CONFIRM"],
      ["stopChat(id)", "FN_STOP_CHAT"],
    ],
  ],
  [
    "G_MODELS",
    [
      ["LLM(id, messages)", "FN_LLM"],
      ["axLLM(id, messages)", "FN_AX_LLM"],
      ["simpleLLM(id, prompt)", "FN_SIMPLE_LLM"],
      ["similarity(id, source, values)", "FN_SIMILARITY"],
      ["generateImage(id, prompt, negative)", "FN_GENERATE_IMAGE"],
      ["request(id, url)", "FN_REQUEST"],
    ],
  ],
  [
    "G_UTILS",
    [
      ["cbs(text)", "FN_CBS"],
      ["getTokens(id, text)", "FN_GET_TOKENS"],
      ["hash(id, text)", "FN_HASH"],
      ["sleep(id, ms)", "FN_SLEEP"],
      ["log(value)", "FN_LOG"],
      ["json.encode(value) / json.decode(text)", "FN_JSON"],
    ],
  ],
  [
    "G_HOOKS",
    [
      ["onStart = async(function(id) ... end)", "FN_ON_START"],
      ["onOutput = async(function(id) ... end)", "FN_ON_OUTPUT"],
      ["listenEdit(type, function(id, value, meta))", "FN_LISTEN_EDIT"],
      ["async(function)", "FN_ASYNC"],
    ],
  ],
  [
    "G_STUBS",
    [
      [
        "getCharacterImage, getPersonaImage, reloadDisplay, reloadChat, getBackgroundEmbedding, setBackgroundEmbedding",
        "FN_STUBS",
      ],
    ],
  ],
];

const EFFECT_GROUPS: [string, string[]][] = [
  [
    "EG_VARS",
    ["v2SetVar", "v2DeclareLocalVar", "v2Calculate", "v2Random", "v2Tokenize"],
  ],
  [
    "EG_TEXT",
    [
      "v2ConcatString",
      "v2ReplaceString",
      "v2SplitString",
      "v2GetCharAt",
      "v2SetCharAt",
      "v2GetCharCount",
      "v2ToLowerCase",
      "v2ToUpperCase",
      "v2RegexTest",
      "v2ExtractRegex",
    ],
  ],
  [
    "EG_ARRAYS",
    [
      "v2MakeArrayVar",
      "v2GetArrayVar",
      "v2SetArrayVar",
      "v2GetArrayVarLength",
      "v2PushArrayVar",
      "v2PopArrayVar",
      "v2ShiftArrayVar",
      "v2UnshiftArrayVar",
      "v2SpliceArrayVar",
      "v2SliceArrayVar",
      "v2JoinArrayVar",
      "v2GetIndexOfValueInArrayVar",
      "v2RemoveIndexFromArrayVar",
    ],
  ],
  [
    "EG_DICTS",
    [
      "v2MakeDictVar",
      "v2GetDictVar",
      "v2SetDictVar",
      "v2DeleteDictKey",
      "v2HasDictKey",
      "v2ClearDict",
      "v2GetDictKeys",
      "v2GetDictValues",
      "v2GetDictSize",
    ],
  ],
  [
    "EG_CHAT",
    [
      "v2GetMessageAtIndex",
      "v2GetMessageCount",
      "v2GetLastMessage",
      "v2GetLastUserMessage",
      "v2GetLastCharMessage",
      "v2GetFirstMessage",
      "v2QuickSearchChat",
      "v2ModifyChat",
      "v2CutChat",
      "v2Impersonate",
    ],
  ],
  [
    "EG_NOTES",
    [
      "v2GetCharacterDesc",
      "v2SetCharacterDesc",
      "v2GetPersonaDesc",
      "v2SetPersonaDesc",
      "v2GetAuthorNote",
      "v2SetAuthorNote",
      "v2GetReplaceGlobalNote",
      "v2SetReplaceGlobalNote",
    ],
  ],
  [
    "EG_LORE",
    [
      "v2GetLorebook",
      "v2GetLorebookByName",
      "v2GetLorebookByIndex",
      "v2GetLorebookEntry",
      "v2GetLorebookIndexViaName",
      "v2GetLorebookCount",
      "v2GetLorebookCountNew",
      "v2GetAllLorebooks",
      "v2CreateLorebook",
      "v2ModifyLorebook",
      "v2ModifyLorebookByIndex",
      "v2DeleteLorebookByIndex",
      "v2SetLorebookActivation",
      "v2SetLorebookAlwaysActive",
    ],
  ],
  [
    "EG_FLOW",
    [
      "v2SystemPrompt",
      "v2StopPromptSending",
      "v2SendAIprompt",
      "v2StopTrigger",
      "triggerlua",
      "v2Header",
      "v2Comment",
    ],
  ],
  [
    "EG_LOW",
    [
      "runLLM",
      "checkSimilarity",
      "runImgGen",
      "showAlert",
      "sendAIprompt",
      "extractRegex",
    ],
  ],
  [
    "EG_V1",
    ["setvar", "systemprompt", "impersonate", "stop", "cutchat", "modifychat"],
  ],
  [
    "EG_NOOP",
    [
      "v2RunLLM",
      "v2CheckSimilarity",
      "v2ImgGen",
      "v2ShowAlert",
      "v2GetAlertInput",
      "v2GetAlertSelect",
      "v2UpdateGUI",
      "v2UpdateChatAt",
      "v2RunTrigger",
      "v2Command",
      "v2Wait",
      "v2ConsoleLog",
      "runtrigger",
      "command",
    ],
  ],
];

const TRIGGER_SHAPE = `{
  "comment": "running summary",
  "type": "output",
  "lowLevelAccess": true,
  "conditions": [],
  "effect": [{ "type": "triggerlua", "code": "onOutput = async(function(id) ... end)" }]
}`;

const AWAIT_EXAMPLE = `onOutput = async(function(id)
  local name = alertInput(id, "Your name?"):await()
  local res = json.decode(simpleLLM(id, "Greet " .. name):await())
  if res.success then log(res.result) end
end)`;

const SUMMARY_EXAMPLE = `onOutput = async(function(id)
  local turns = (tonumber(getChatVar(id, "turns")) or 0) + 1
  setChatVar(id, "turns", tostring(turns))
  if turns % 10 ~= 0 then return end

  local old = getChatVar(id, "summary")
  if old == "null" then old = "" end
  local res = axLLM(id, {
    { role = "system", content = "Update the story summary. Keep it under 120 words." },
    { role = "user", content = "Summary so far:\\n" .. old ..
      "\\n\\nLatest reply:\\n" .. getCharacterLastMessage(id) },
  })
  if res.success then
    setChatVar(id, "summary", res.result)
  else
    log(res.result)
  end
end)`;

const CLEAN_EXAMPLE = `listenEdit("editOutput", function(id, value)
  value = value:gsub("%s+$", "")
  return (value:gsub("%*nods%*%s*", ""))
end)`;

const REQUEST_EXAMPLE = `listenEdit("editRequest", function(id, messages)
  local last = messages[#messages]
  last.content = last.content .. "\\n\\n(Stay in character. Keep replies under 300 words.)"
  return messages
end)`;

const COUNTER_EXAMPLE = `[
  { "comment": "count turns", "type": "start", "conditions": [],
    "effect": [{ "type": "setvar", "var": "turn", "operator": "+=", "value": "1" }] },
  { "comment": "night falls", "type": "start",
    "conditions": [{ "type": "var", "var": "turn", "operator": ">", "value": "20" }],
    "effect": [{ "type": "systemprompt", "location": "historyend",
                 "value": "It is night now. Describe the dark and the cold." }] }
]`;

export async function TriggersAndLuaContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);

  return (
    <>
      <DocSection id="overview" title={k("H_OVERVIEW")}>
        <p>{k("P_OVERVIEW_1")}</p>
        <p>{k("P_OVERVIEW_2")}</p>
        <p>{k("P_OVERVIEW_3")}</p>
        <p>{k("P_OVERVIEW_4")}</p>
      </DocSection>
      <DocSection id="unique" title={k("H_UNIQUE")}>
        <ul>
          {[
            "UNIQUE_PRESETS",
            "UNIQUE_UTILITY",
            "UNIQUE_SWIPES",
            "UNIQUE_ASSISTANT",
            "UNIQUE_DEBUG",
            "UNIQUE_MODELS",
            "UNIQUE_LOCAL",
          ].map((leaf) => (
            <li key={leaf}>{k(leaf)}</li>
          ))}
        </ul>
      </DocSection>
      <DocSection id="trigger" title={k("H_TRIGGER")}>
        <p>{k("P_TRIGGER_1")}</p>
        <DocCode lang="json" code={TRIGGER_SHAPE} />
        <p>{k("P_TRIGGER_2")}</p>
        <p>{k("P_TRIGGER_WHERE")}</p>
      </DocSection>
      <DocSection id="when" title={k("H_WHEN")}>
        <DocTable
          headers={[k("TH_EVENT"), k("TH_RUNS")]}
          rows={[
            [<DocKbd key="e">start</DocKbd>, k("WHEN_START")],
            [<DocKbd key="e">output</DocKbd>, k("WHEN_OUTPUT")],
            [<DocKbd key="e">editInput</DocKbd>, k("WHEN_EDIT_INPUT")],
            [<DocKbd key="e">editRequest</DocKbd>, k("WHEN_EDIT_REQUEST")],
            [<DocKbd key="e">editOutput</DocKbd>, k("WHEN_EDIT_OUTPUT")],
            [<DocKbd key="e">editDisplay</DocKbd>, k("WHEN_EDIT_DISPLAY")],
          ]}
        />
        <p>{k("P_WHEN_HOOKS")}</p>
        <p>{k("P_WHEN_NOT")}</p>
      </DocSection>
      <DocSection id="changes" title={k("H_CHANGES")}>
        <p>{k("P_CHANGES_1")}</p>
        <p>{k("P_CHANGES_2")}</p>
        <p>{k("P_CHANGES_3")}</p>
      </DocSection>
      <DocSection id="variables" title={k("H_VARS")}>
        <p>{k("P_VARS_1")}</p>
        <p>{k("P_VARS_2")}</p>
        <DocCode code="{{getvar::summary}}" />
        <p>{k("P_VARS_3")}</p>
      </DocSection>
      <DocSection id="access" title={k("H_ACCESS")}>
        <p>{k("P_ACCESS_1")}</p>
        <p>{k("P_ACCESS_2")}</p>
      </DocSection>
      <DocSection id="models" title={k("H_MODELS")}>
        <p>{k("P_MODELS_1")}</p>
        <p>{k("P_MODELS_2")}</p>
      </DocSection>
      <DocSection id="lua" title={k("H_LUA_REF")}>
        <p>{k("P_LUA_REF")}</p>
        <p>{k("P_LUA_AWAIT")}</p>
        <DocCode lang="lua" code={AWAIT_EXAMPLE} />
        {LUA_GROUPS.map(([group, fns]) => (
          <div key={group}>
            <h3 className="mt-6 mb-2 font-semibold">{k(group)}</h3>
            <DocTable
              headers={[k("TH_FUNCTION"), k("TH_DOES")]}
              rows={fns.map(([sig, leaf]) => [
                <DocKbd key="f">{sig}</DocKbd>,
                k(leaf),
              ])}
            />
          </div>
        ))}
      </DocSection>
      <DocSection id="effects" title={k("H_EFFECTS")}>
        <p>{k("P_EFFECTS_1")}</p>
        <DocTable
          headers={[k("TH_GROUP"), k("TH_EFFECTS")]}
          rows={EFFECT_GROUPS.map(([group, names]) => [
            k(group),
            <span key="n" className="flex flex-wrap gap-1">
              {names.map((n) => (
                <DocKbd key={n}>{n}</DocKbd>
              ))}
            </span>,
          ])}
        />
      </DocSection>
      <DocSection id="examples" title={k("H_EXAMPLES")}>
        <p>{k("EX_SUMMARY")}</p>
        <DocCode lang="lua" code={SUMMARY_EXAMPLE} />
        <p>{k("EX_CLEAN")}</p>
        <DocCode lang="lua" code={CLEAN_EXAMPLE} />
        <p>{k("EX_REQUEST")}</p>
        <DocCode lang="lua" code={REQUEST_EXAMPLE} />
        <p>{k("EX_COUNTER")}</p>
        <DocCode lang="json" code={COUNTER_EXAMPLE} />
      </DocSection>
      <DocSection id="debugging" title={k("H_DEBUG")}>
        <p>{k("P_DEBUG_1")}</p>
        <p>{k("P_DEBUG_2")}</p>
      </DocSection>
    </>
  );
}
