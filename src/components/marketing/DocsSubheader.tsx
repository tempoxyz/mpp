import { useEffect, useState } from "react";
import { Link, useRouter } from "waku";
import { activeSection, docsSections } from "../../lib/docs-sections.js";
import { cx } from "./cx.js";
import { Header } from "./Header.js";

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={14}
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={14}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** Opens the Vocs search dialog through its own (hidden) top-bar button. */
function SearchButton() {
  const [modifier, setModifier] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
  }, []);
  const open = () => {
    document
      .querySelector<HTMLButtonElement>("[data-v-gutter-top-left] button")
      ?.click();
  };
  return (
    <button
      className="flex h-8 w-[220px] items-center gap-2 rounded-md border border-[#2a2a2a] bg-[#161616] px-2.5 font-sans text-sm text-[#9a9a9a] transition-colors hover:border-[#4a4a4a] hover:text-white"
      onClick={open}
      type="button"
    >
      <SearchIcon />
      Search docs
      <kbd className="ml-auto rounded border border-[#2a2a2a] px-1.5 font-mono text-[11px] text-[#7a7a7a]">
        {modifier} K
      </kbd>
    </button>
  );
}

/** Docs section tabs, shown under the site header on docs pages. */
export function DocsSubheader() {
  const { path } = useRouter();
  const section = activeSection(path);
  return (
    <div className="fixed inset-x-0 top-[70px] z-[49] border-y border-[#1f1f1f] bg-[var(--marketing-page-bg,#101010)]">
      <div className="mx-auto flex h-[44px] w-full max-w-[1728px] items-center gap-1 px-[42px]">
        <nav aria-label="Docs sections" className="flex items-center gap-1">
          {docsSections.map((item) => (
            <Link
              aria-current={item === section ? "page" : undefined}
              className={cx(
                "whitespace-nowrap rounded-md px-2.5 py-1.5 font-sans text-sm transition-colors hover:text-white",
                item === section ? "bg-[#262626] text-white" : "text-[#9a9a9a]",
              )}
              key={item.link}
              to={item.link}
            >
              {item.text}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          <SearchButton />
        </div>
      </div>
    </div>
  );
}

/**
 * The marketing header and section tabs on docs section routes. Rendered on
 * the server so the first paint has the final header; CSS in _root.css hides
 * it below 1080px and on minimal pages such as 404. After hydration it
 * unmounts where it is hidden, so those pages stop the logo animation.
 */
export function DocsHeader() {
  const { path } = useRouter();
  const [hidden, setHidden] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-check the page layout after each client navigation
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1080px)");
    const update = () =>
      setHidden(
        !wide.matches ||
          !!document.querySelector(".marketing-route, [data-layout='minimal']"),
      );
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, [path]);
  if (hidden || !activeSection(path)) return null;
  return (
    <div data-docs-header="">
      <Header active="docs" />
      <DocsSubheader />
    </div>
  );
}
