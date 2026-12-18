"use client";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Icon } from "@/components/ui/icon";
import { useSearchQuery } from "@/hooks/ops/search-hook";
import { Link } from "@/i18n/navigation";
import type { LinkHref } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export function DocsSearch() {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const searchResults = useSearchQuery(query, open);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelect = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="relative w-full justify-start gap-2 pr-12 text-sm font-normal text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Icon name="search" className="size-4" />
        <span>{t("SEARCH.PLACEHOLDER")}</span>
        <kbd className="pointer-events-none absolute right-2 hidden h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-xs font-medium text-muted-foreground opacity-100 select-none sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title={t("SEARCH.PLACEHOLDER")}
        description={t("SEARCH.START_TYPING")}
        className="max-w-md"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t("SEARCH.PLACEHOLDER")}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            {!searchResults.isIndexLoaded && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                {t("SEARCH.LOADING")}
              </div>
            )}
            {searchResults.isIndexLoaded &&
              query &&
              searchResults.results.length === 0 &&
              !searchResults.isLoading && (
                <CommandEmpty>{t("SEARCH.NO_RESULTS")}</CommandEmpty>
              )}
            {searchResults.results.length > 0 && (
              <CommandGroup>
                {searchResults.results.map((result) => (
                  <Link
                    key={result.url}
                    href={result.url as LinkHref}
                    onClick={handleSelect}
                  >
                    <CommandItem
                      value={result.url}
                      className="flex flex-col items-start gap-1"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="truncate font-medium">
                          {result.title}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {result.category}
                        </span>
                      </div>
                      {result.description && (
                        <span className="line-clamp-1 text-xs text-muted-foreground">
                          {result.description}
                        </span>
                      )}
                    </CommandItem>
                  </Link>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
