"use client";

import { assistantChats } from "@/lib/db/schema/client";
import { desc } from "drizzle-orm";
import { makeTableStore } from "@/lib/db/client/data/table-store";

export const assistantChatStore = makeTableStore(
  assistantChats,
  assistantChats.id,
  { defaultOrderBy: desc(assistantChats.updatedAt) },
);
