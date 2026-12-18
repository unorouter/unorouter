import { CompanyName, LogoImage } from "@/components/elements/brand/brand";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";

export type MockConv = {
  vendor: string;
  label: string;
  message: string;
  demoUser: string;
  demoAi: string;
  tokens: string;
};
export type MockModel = { vendor: string; name: string };
export type MockMenuItem = { icon: string; label: string };
export type MockDialog = {
  title: string;
  rows: { name: string; sub: string }[];
};

export type MockData = {
  convs: MockConv[];
  models: MockModel[];
  menu: MockMenuItem[];
  dialogs: MockDialog[];
  newChat: { title: string; demoUser: string; demoAi: string; tokens: string };
  strings: {
    newChat: string;
    free: string;
    input: string;
    tokens: string;
    menuLabel: string;
    newChatEmpty: string;
  };
};

export type MockState = {
  activeConv: number;
  modelOpen: boolean;
  modelPicked: number;
  rpOpen: boolean;
  rpActive: number;
  isNewChat: boolean;
  typedText: string;
  userMsg: string;
  aiTyping: boolean;
  aiMsg: string;
  rpDialog: number | null;
  newConvTitle: string;
};

export const DEFAULT_MOCK_STATE: MockState = {
  activeConv: 0,
  modelOpen: false,
  modelPicked: 0,
  rpOpen: true,
  rpActive: 0,
  isNewChat: false,
  typedText: "",
  userMsg: "",
  aiTyping: false,
  aiMsg: "",
  rpDialog: null,
  newConvTitle: "",
};

export function ChatMockView(props: { data: MockData; state: MockState }) {
  const data = props.data;
  const state = props.state;
  const activeModel = data.models[state.modelPicked] ?? data.models[0];
  const activeConvData = data.convs[state.activeConv] ?? data.convs[0];
  const dialog =
    state.rpDialog === null ? undefined : data.dialogs[state.rpDialog];
  const dialogIcon =
    (state.rpDialog !== null && data.menu[state.rpDialog]?.icon) || "database";

  return (
    <div className="flex h-104 w-full overflow-hidden rounded-xl border border-border bg-card font-sans shadow-2xl">
      <div className="hidden w-40 shrink-0 flex-col border-r border-border/60 bg-muted/30 p-2.5 sm:flex">
        <div className="mb-3 flex items-center gap-1.5 px-1">
          <LogoImage width={16} height={16} className="h-4 w-4" />
          <CompanyName className="text-[10px]" />
        </div>
        <div
          data-demo="newChat"
          className={`mb-2 flex items-center gap-1.5 rounded border px-2 py-1.5 transition-colors ${
            state.isNewChat
              ? "border-cyan-500/50 bg-cyan-500/10 text-foreground"
              : "border-border/50 bg-background/60 text-muted-foreground"
          }`}
        >
          <Icon name="plus" className="h-2.5 w-2.5" />
          <span className="font-mono text-[9px] tracking-wide">
            {data.strings.newChat}
          </span>
        </div>
        <div className="space-y-0.5">
          {state.newConvTitle ? (
            <div className="flex items-center gap-1.5 rounded bg-accent px-2 py-1.5 text-foreground transition-colors">
              <span className="flex size-3 shrink-0 items-center justify-center">
                <VendorIcon vendor="openai" size={12} />
              </span>
              <span className="truncate font-mono text-[9px] tracking-tight">
                {state.newConvTitle}
              </span>
            </div>
          ) : null}
          {data.convs.map((c, i) => (
            <div
              key={c.label}
              data-demo={`conv${i}`}
              className={`flex items-center gap-1.5 rounded px-2 py-1.5 transition-colors ${
                !state.isNewChat && state.activeConv === i
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              <span className="flex size-3 shrink-0 items-center justify-center">
                <VendorIcon vendor={c.vendor} size={12} />
              </span>
              <span className="truncate font-mono text-[9px] tracking-tight">
                {c.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2.5">
          <div
            data-demo="modelPill"
            className="flex items-center gap-1.5 rounded border border-border bg-background/60 px-2 py-1"
          >
            <span className="flex size-3.5 shrink-0 items-center justify-center">
              <VendorIcon vendor={activeModel?.vendor ?? ""} size={14} />
            </span>
            <span className="max-w-28 truncate font-mono text-[9px] text-foreground/80">
              {activeModel?.name}
            </span>
            <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[8px] leading-none font-medium text-emerald-700 dark:text-emerald-300">
              {data.strings.free}
            </span>
          </div>
          <div className="flex-1" />
          <span data-demo="rpToggle">
            <Icon
              name="ellipsis-vertical"
              className="h-3.5 w-3.5 text-muted-foreground"
            />
          </span>

          {state.modelOpen ? (
            <div className="absolute top-9 left-3 z-20 w-44 overflow-hidden rounded-md border border-border bg-popover shadow-xl">
              {data.models.map((m, i) => (
                <div
                  key={m.name}
                  data-demo={`model${i}`}
                  className={`flex items-center gap-2 px-3 py-1.5 ${
                    state.modelPicked === i ? "bg-accent" : ""
                  }`}
                >
                  <span className="flex size-3.5 shrink-0 items-center justify-center">
                    <VendorIcon vendor={m.vendor} size={14} />
                  </span>
                  <span className="truncate font-mono text-[10px] text-foreground/90">
                    {m.name}
                  </span>
                  <span className="ml-auto rounded bg-emerald-500/15 px-1 py-0.5 text-[8px] leading-none font-medium text-emerald-700 dark:text-emerald-300">
                    {data.strings.free}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex-1 space-y-2 overflow-hidden px-4 py-3">
          {state.isNewChat && !state.userMsg ? (
            <div className="flex h-full items-center justify-center">
              <span className="font-mono text-[11px] text-muted-foreground">
                {data.strings.newChatEmpty}
              </span>
            </div>
          ) : (
            <>
              {!state.isNewChat && (
                <>
                  <div className="font-mono text-[9px] tracking-wider text-muted-foreground uppercase">
                    {activeConvData?.label}
                  </div>
                  <p className="line-clamp-3 text-[13px] leading-relaxed text-foreground/90">
                    {activeConvData?.message}
                  </p>
                </>
              )}
              {state.userMsg ? (
                <div className="space-y-3 pt-1">
                  <div className="flex justify-end">
                    <span className="max-w-[80%] rounded-lg bg-primary/15 px-3 py-1.5 text-[12px] leading-relaxed text-foreground/90">
                      {state.userMsg}
                    </span>
                  </div>
                  {state.aiTyping ? (
                    <div className="flex items-center gap-1 px-1">
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.2s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/50 [animation-delay:-0.1s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/50" />
                    </div>
                  ) : state.aiMsg ? (
                    <p
                      className={`text-[13px] leading-relaxed text-foreground/90 ${
                        state.isNewChat ? "" : "line-clamp-3"
                      }`}
                    >
                      {state.aiMsg}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {(!state.isNewChat || state.aiMsg) && (
                <div className="flex items-center gap-2 pt-1 font-mono text-[9px] text-muted-foreground/60">
                  <Icon name="copy" className="h-3 w-3" />
                  <Icon name="refresh-cw" className="h-3 w-3" />
                  <Icon name="pencil" className="h-3 w-3" />
                  <span className="ml-auto tabular-nums">
                    {state.isNewChat
                      ? data.strings.tokens
                      : activeConvData?.tokens}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="border-t border-border/60 px-3 py-2.5">
          <div
            data-demo="input"
            className="rounded border border-border bg-background/60 px-3 py-2 font-mono text-[10px]"
          >
            {state.typedText ? (
              <span className="text-foreground/90">
                {state.typedText}
                <span className="ml-px inline-block h-3 w-px animate-pulse bg-foreground/70 align-middle" />
              </span>
            ) : (
              <span className="text-muted-foreground">
                {data.strings.input}
              </span>
            )}
          </div>
        </div>

        {state.rpOpen ? (
          <div className="absolute top-9 right-2 z-20 w-44 overflow-hidden rounded-md border border-border bg-popover shadow-xl">
            <div className="border-b border-border/50 px-3 py-1.5 font-mono text-[8px] tracking-[0.2em] text-muted-foreground uppercase">
              {data.strings.menuLabel}
            </div>
            {data.menu.map((m, i) => (
              <div
                key={m.label}
                data-demo={`rp${i}`}
                className={`flex items-center gap-2.5 px-3 py-1.5 ${
                  state.rpActive === i ? "bg-accent" : ""
                }`}
              >
                <Icon
                  name={m.icon}
                  className="h-3 w-3 shrink-0 text-muted-foreground"
                />
                <span className="font-sans text-[11px] text-foreground/90">
                  {m.label}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {dialog ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm">
            <div className="flex max-h-full w-full max-w-72 animate-in flex-col overflow-hidden rounded-lg border border-border bg-card shadow-2xl duration-150 zoom-in-95 fade-in">
              <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
                <div className="flex items-center gap-2">
                  <Icon
                    name={dialogIcon}
                    className="h-3 w-3 text-muted-foreground"
                  />
                  <span className="text-[11px] font-medium text-foreground">
                    {dialog.title}
                  </span>
                </div>
                <Icon
                  name="circle-x"
                  className="h-3 w-3 text-muted-foreground"
                />
              </div>
              <div className="min-h-0 flex-1 divide-y divide-border/40 overflow-hidden">
                {dialog.rows.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center gap-2.5 px-3 py-2"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded bg-accent">
                      <Icon
                        name={dialogIcon}
                        className="h-3 w-3 text-muted-foreground"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] text-foreground/90">
                        {row.name}
                      </span>
                      <span className="block truncate text-[9px] text-muted-foreground">
                        {row.sub}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
