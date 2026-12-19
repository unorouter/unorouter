import {
  assistantOpenAtom,
  openRpTabAtom,
  roomPanelOpenAtom,
} from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

export function RpNavItems() {
  const t = useTranslations();
  const setOpenRpTab = useSetAtom(openRpTabAtom);
  const setRoomOpen = useSetAtom(roomPanelOpenAtom);
  const setAssistantOpen = useSetAtom(assistantOpenAtom);

  return (
    <>
      <DropdownMenuItem onClick={() => setAssistantOpen(true)}>
        <Image
          src="/images/uno-chan/avatar-2.webp"
          alt=""
          width={16}
          height={16}
          className="rounded-full"
        />
        {t("CHAT.ASSISTANT.MENU")}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setOpenRpTab("characters")}>
        <Icon name="users" className="size-4" />
        {t("RP.SIDEBAR_TAB_CHARACTERS")}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setOpenRpTab("personas")}>
        <Icon name="user" className="size-4" />
        {t("RP.SIDEBAR_TAB_PERSONAS")}
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setOpenRpTab("lorebooks")}>
        <Icon name="book-text" className="size-4" />
        {t("RP.SIDEBAR_TAB_LOREBOOKS")}
      </DropdownMenuItem>
      <DropdownMenuItem render={<Link href="/chat/presets" />}>
        <Icon name="sliders-horizontal" className="size-4" />
        {t("RP.SIDEBAR_TAB_PRESETS")}
      </DropdownMenuItem>
      <DropdownMenuItem render={<Link href="/chat/cards" />}>
        <Icon name="layers" className="size-4" />
        {t("RP.SIDEBAR_TAB_CARDS")}
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon name="zap" className="size-4" />
          {t("CHAT.MORE.EXTEND")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuItem onClick={() => setRoomOpen(true)}>
            <Icon name="users" className="size-4" />
            {t("ROOM.HOST_TITLE")}
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/chat/providers" />}>
            <Icon name="server" className="size-4" />
            {t("CHAT.CUSTOM_PROVIDER.SIDEBAR_TAB")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setOpenRpTab("js-plugins")}>
            <Icon name="code" className="size-4" />
            {t("CHAT.JS_PLUGIN.SIDEBAR_TAB")}
          </DropdownMenuItem>
          <DropdownMenuItem render={<Link href="/chat/voice" />}>
            <Icon name="volume-2" className="size-4" />
            {t("CHAT.VOICE.SIDEBAR_TAB")}
          </DropdownMenuItem>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </>
  );
}
