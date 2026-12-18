import { cn } from "@/lib/utils";
import { codeToHtml } from "shiki";
import { CopyButton } from "./copy-button";

export async function highlightCode(code: string, language = "text") {
  return codeToHtml(code, {
    lang: language,
    themes: { light: "github-light-high-contrast", dark: "vitesse-dark" },
    defaultColor: false,
  });
}

type Props = {
  code: string;
  language?: string;
  className?: string;
};

export async function CodeBlock(props: Props) {
  const html = await highlightCode(props.code, props.language);

  return (
    <div
      className={cn(
        "bg-card border-border group hover:border-foreground/20 relative w-full overflow-hidden rounded-sm border font-mono text-sm transition-colors duration-500",
        props.className,
      )}
    >
      {props.language && (
        <div className="flex items-center justify-between border-b border-border/50 bg-muted px-4 py-3">
          <div className="flex gap-1.5">
            <div className="h-2 w-2 rounded-full bg-muted-foreground/20" />
            <div className="h-2 w-2 rounded-full bg-muted-foreground/20" />
            <div className="h-2 w-2 rounded-full bg-muted-foreground/20" />
          </div>
          <span className="text-[10px] tracking-wider text-foreground/70 uppercase">
            {props.language}
          </span>
        </div>
      )}
      <div
        className="p-8 [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed [&_pre]:break-all [&_pre]:whitespace-pre-wrap md:[&_pre]:text-sm"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <CopyButton
        text={props.code}
        className="absolute top-16 right-6 rounded-sm p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      />
    </div>
  );
}
