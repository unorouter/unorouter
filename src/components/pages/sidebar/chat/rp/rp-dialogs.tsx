"use client";

import type { RpTab } from "@/lib/validation/rp-forms";
import { atom, useAtom } from "jotai";
import { useState } from "react";
import dynamic from "next/dynamic";

const CharacterList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/character/list").then(
    (m) => m.CharacterList,
  ),
);
const PersonaList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/persona/list").then(
    (m) => m.PersonaList,
  ),
);
const LorebookList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/lorebook/list").then(
    (m) => m.LorebookList,
  ),
);
const RoomHostPanel = dynamic(() =>
  import("@/components/pages/room/room-host-panel").then(
    (m) => m.RoomHostPanel,
  ),
);
const JsPluginList = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/js-plugin/list").then(
    (m) => m.JsPluginList,
  ),
);

const AssistantPanel = dynamic(() =>
  import("@/components/pages/sidebar/chat/rp/assistant/assistant-panel").then(
    (m) => m.AssistantPanel,
  ),
);

export const openRpTabAtom = atom<RpTab | null>(null);
export const roomPanelOpenAtom = atom(false);
export const assistantOpenAtom = atom(false);

export function RpDialogs() {
  const [openTab, setOpenTab] = useAtom(openRpTabAtom);
  const [roomOpen, setRoomOpen] = useAtom(roomPanelOpenAtom);
  const [assistantOpen, setAssistantOpen] = useAtom(assistantOpenAtom);
  // Stays mounted once opened, so closing it keeps the conversation and any
  // turn still running.
  const [assistantMounted, setAssistantMounted] = useState(false);
  if (assistantOpen && !assistantMounted) setAssistantMounted(true);
  return (
    <>
      {assistantMounted && (
        <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} />
      )}
      {roomOpen && <RoomHostPanel open onOpenChange={setRoomOpen} />}
      {openTab === "characters" && (
        <CharacterList
          open
          onOpenChange={(o) => setOpenTab(o ? "characters" : null)}
        />
      )}
      {openTab === "personas" && (
        <PersonaList
          open
          onOpenChange={(o) => setOpenTab(o ? "personas" : null)}
        />
      )}
      {openTab === "lorebooks" && (
        <LorebookList
          open
          onOpenChange={(o) => setOpenTab(o ? "lorebooks" : null)}
        />
      )}
      {openTab === "js-plugins" && (
        <JsPluginList
          open
          onOpenChange={(o) => setOpenTab(o ? "js-plugins" : null)}
        />
      )}
    </>
  );
}
