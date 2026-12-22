import { useState } from "react";
import { Check, Funnel } from "lucide-react";
import { useLanguage } from "@/app/LanguageProvider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function TreeFilterHeader<T extends string>({
  label,
  options,
  value,
  onChange,
  getOptionLabel = (option) => option,
}: {
  label: string;
  options: readonly T[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  getOptionLabel?: (option: T) => string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const filterLabel = t.treeFilterLabel(label);
  const currentLabel = value === undefined ? t.treeFilterAll : getOptionLabel(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label={`${filterLabel} (${currentLabel})`}
          className={cn(
            "-ml-1 inline-flex w-fit items-center gap-1 rounded px-1 py-0.5 uppercase hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value !== undefined && "bg-accent font-semibold text-accent-foreground ring-1 ring-primary/50",
          )}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Tab") event.stopPropagation();
          }}
          title={currentLabel}
          type="button"
        >
          {label}
          <Funnel aria-hidden="true" className="size-3 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={filterLabel}
        className="w-max min-w-32 p-1"
        onKeyDown={(event) => event.stopPropagation()}
      >
        {[undefined, ...options].map((option) => (
          <button
            aria-pressed={option === value}
            className="flex w-full items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            key={option ?? ""}
            onClick={() => {
              if (option !== value) onChange(option);
              setOpen(false);
            }}
            type="button"
          >
            {option === undefined ? t.treeFilterAll : getOptionLabel(option)}
            {option === value ? <Check aria-hidden="true" className="size-4" /> : null}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
