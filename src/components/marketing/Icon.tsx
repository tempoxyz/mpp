export type IconName =
  | "arrow-left"
  | "arrow-linkout"
  | "arrow-right"
  | "chevron-down"
  | "close"
  | "code"
  | "copy"
  | "crop-free"
  | "github"
  | "globe"
  | "grid-view"
  | "list-view"
  | "minus"
  | "plus"
  | "search";

const paths: Record<IconName, string> = {
  "arrow-left":
    '<line x1="13" y1="8" x2="3" y2="8"/><polyline points="8 3 3 8 8 13"/>',
  "arrow-linkout":
    '<line x1="4.5" y1="11.5" x2="11.5" y2="4.5"/><polyline points="5.5 4.5 11.5 4.5 11.5 10.5"/>',
  "arrow-right":
    '<line x1="3" y1="8" x2="13" y2="8"/><polyline points="8 3 13 8 8 13"/>',
  "chevron-down": '<polyline points="3.5 6 8 10.5 12.5 6"/>',
  close:
    '<line x1="3.5" y1="3.5" x2="12.5" y2="12.5"/><line x1="12.5" y1="3.5" x2="3.5" y2="12.5"/>',
  code: '<polyline points="5.5 4 2 8 5.5 12"/><polyline points="10.5 4 14 8 10.5 12"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1"/><path d="M3.5 10.5h-1a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v1"/>',
  "crop-free":
    '<polyline points="2.5 5.5 2.5 2.5 5.5 2.5"/><polyline points="10.5 2.5 13.5 2.5 13.5 5.5"/><polyline points="13.5 10.5 13.5 13.5 10.5 13.5"/><polyline points="5.5 13.5 2.5 13.5 2.5 10.5"/>',
  github:
    '<path fill="currentColor" stroke="none" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>',
  globe:
    '<circle cx="8" cy="8" r="6"/><line x1="2" y1="8" x2="14" y2="8"/><path d="M8 2c2.2 1.8 2.2 10.2 0 12M8 2c-2.2 1.8-2.2 10.2 0 12"/>',
  "grid-view":
    '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
  "list-view":
    '<line x1="3" y1="4" x2="13" y2="4"/><line x1="3" y1="8" x2="13" y2="8"/><line x1="3" y1="12" x2="13" y2="12"/>',
  minus: '<line x1="3" y1="8" x2="13" y2="8"/>',
  plus: '<line x1="8" y1="3" x2="8" y2="13"/><line x1="3" y1="8" x2="13" y2="8"/>',
  search:
    '<circle cx="7" cy="7" r="4.5"/><line x1="10.5" y1="10.5" x2="14" y2="14"/>',
};

export function Icon({
  className,
  name,
  size = 16,
}: {
  className?: string;
  name: IconName;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="square"
      strokeLinejoin="miter"
      strokeWidth="1.25"
      viewBox="0 0 16 16"
      width={size}
      // biome-ignore lint/security/noDangerouslySetInnerHtml: static, first-party icon paths
      dangerouslySetInnerHTML={{ __html: paths[name] }}
    />
  );
}
