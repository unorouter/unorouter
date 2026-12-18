"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import type { CellContext } from "@tanstack/react-table";
import type { TableFeats } from "@/lib/config/table/table-features";
import { formatSecTimestamp as formatTaskTimestamp } from "@/lib/utils/format/date";
import { useTranslations } from "next-intl";
import { createContext, useContext } from "react";
import {
  ChannelCode,
  CopyIdButton,
  DurationBadge,
  EMPTY_CELL as EMPTY,
  StackedCell,
} from "../common/cell-primitives";
import {
  formatTaskDuration,
  getTaskStatusColor,
  getTaskStatusKey,
  isAudioTask,
  isUrlLike,
  isVideoTaskAction,
  type TaskRow,
} from "./task-helpers";

export const TaskDialogContext = createContext<{
  openFailReason: (row: TaskRow) => void;
  openAudio: (row: TaskRow) => void;
} | null>(null);

export function TaskTimeCell(props: CellContext<TableFeats, TaskRow>) {
  const log = props.row.original;
  return (
    <StackedCell
      primary={
        <span className="font-mono text-xs">
          {formatTaskTimestamp(log.submit_time)}
        </span>
      }
      secondary={log.finish_time ? formatTaskTimestamp(log.finish_time) : null}
    />
  );
}

export function TaskChannelCell(props: CellContext<TableFeats, TaskRow>) {
  const log = props.row.original;
  if (!log.channel_id) return EMPTY;
  return <ChannelCode channelId={log.channel_id} />;
}

export function TaskIdCell(props: CellContext<TableFeats, TaskRow>) {
  const log = props.row.original;
  if (!log.task_id) return EMPTY;
  const secondary =
    log.platform || log.action
      ? [log.platform, log.action].filter(Boolean).join(" · ")
      : null;
  return (
    <StackedCell
      primary={<CopyIdButton id={log.task_id} />}
      secondary={secondary}
    />
  );
}

export function TaskDurationCell(props: CellContext<TableFeats, TaskRow>) {
  const log = props.row.original;
  const duration = formatTaskDuration(log.submit_time, log.finish_time);
  if (!duration) return EMPTY;
  return (
    <DurationBadge
      durationSec={duration.durationSec}
      isWarning={duration.isWarning}
      decimals={0}
    />
  );
}

export function TaskStatusCell(props: CellContext<TableFeats, TaskRow>) {
  const t = useTranslations();
  const log = props.row.original;
  if (!log.status) return EMPTY;
  const statusKey = getTaskStatusKey(log.status);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] ${getTaskStatusColor(log.status)}`}
    >
      {statusKey ? t(statusKey) : log.status}
    </span>
  );
}

export function TaskProgressCell(props: CellContext<TableFeats, TaskRow>) {
  const log = props.row.original;
  if (!log.progress) return EMPTY;
  return (
    <span className="inline-flex items-center rounded-md border border-border/40 bg-muted/30 px-1.5 py-0.5 font-mono text-[11px] tabular-nums">
      {log.progress}
    </span>
  );
}

export function TaskDetailsCell(props: CellContext<TableFeats, TaskRow>) {
  const t = useTranslations();
  const log = props.row.original;
  const ctx = useContext(TaskDialogContext);
  const status = log.status?.toUpperCase();

  if (status === "SUCCESS" && isAudioTask(log.platform)) {
    return (
      <button
        type="button"
        onClick={() => ctx?.openAudio(log)}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <Icon name="music" className="size-3.5" />
        {t("LOGS.TASK.PLAY_AUDIO")}
      </button>
    );
  }

  if (
    status === "SUCCESS" &&
    isVideoTaskAction(log.action) &&
    isUrlLike(log.fail_reason)
  ) {
    return (
      <a
        href={log.fail_reason}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <Icon name="external-link" className="size-3.5" />
        {t("LOGS.TASK.OPEN_VIDEO")}
      </a>
    );
  }

  if (log.fail_reason) {
    return (
      <button
        type="button"
        onClick={() => ctx?.openFailReason(log)}
        className="block max-w-56 truncate text-left text-xs text-red-500 underline-offset-4 hover:underline"
      >
        {log.fail_reason}
      </button>
    );
  }

  return EMPTY;
}

export function TaskAudioPreviewDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  taskId?: string;
}) {
  const t = useTranslations();
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("LOGS.TASK.PLAY_AUDIO")}</DialogTitle>
        </DialogHeader>
        {props.url ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <audio controls src={props.url} className="w-full" />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("LOGS.TASK.AUDIO_NOT_READY")}
          </p>
        )}
        {props.taskId && (
          <p className="font-mono text-[11px] text-muted-foreground">
            {props.taskId}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
