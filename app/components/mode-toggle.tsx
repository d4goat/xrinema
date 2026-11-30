import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useTheme } from "./theme-provider";

export function ModeToggle({ compact = false }: { compact?: boolean }) {
  const { setTheme, theme, resolvedTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={
            compact
              ? "size-9 p-0 rounded-full bg-transparent text-foreground hover:bg-secondary/80 hover:text-foreground transition-colors"
              : "h-11 min-w-11 px-3 gap-2 rounded-sm border border-border/70 bg-transparent text-foreground hover:bg-secondary hover:text-foreground transition-colors"
          }
          aria-label={`Color theme: ${theme} (${resolvedTheme} active). Change theme`}
          data-cursor="THEME"
        >
          <span className="relative flex size-4 items-center justify-center" aria-hidden="true">
            <Sun className="size-4 rotate-0 scale-100 transition-transform duration-300 dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute size-4 rotate-90 scale-0 transition-transform duration-300 dark:rotate-0 dark:scale-100" />
          </span>
          {!compact && (
            <span className="font-mono-meta hidden sm:inline text-[11px]">
              {resolvedTheme === "dark" ? "DARK" : "PAPER"}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="z-[1005] w-40 rounded-sm border border-border bg-card text-card-foreground shadow-lg"
      >
        <DropdownMenuCheckboxItem
          checked={theme === "dark"}
          onCheckedChange={() => setTheme("dark")}
          className="font-mono-meta text-[11px] py-2.5 cursor-pointer"
        >
          <Moon className="size-3.5 mr-2" aria-hidden="true" />
          Dark Cinema
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={theme === "light"}
          onCheckedChange={() => setTheme("light")}
          className="font-mono-meta text-[11px] py-2.5 cursor-pointer"
        >
          <Sun className="size-3.5 mr-2" aria-hidden="true" />
          Light Paper
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={theme === "system"}
          onCheckedChange={() => setTheme("system")}
          className="font-mono-meta text-[11px] py-2.5 cursor-pointer"
        >
          <Monitor className="size-3.5 mr-2" aria-hidden="true" />
          System
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
