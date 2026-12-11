import { useEffect, useRef, useState } from "react";
import { Link, useRouter } from "waku";
import { activeSection, docsSections } from "../../lib/docs-sections";
import { cx } from "./cx";
import { Icon } from "./Icon";
import { LogoLottie } from "./LogoLottie";

export type ActiveKey = "blog" | "docs" | "playground" | "sdks" | "services";

const links = [
  { href: "/overview", key: "docs" as const, label: "Docs" },
  { href: "/services", key: "services" as const, label: "Services" },
  { href: "/playground", key: "playground" as const, label: "Playground" },
  { href: "/blog", key: "blog" as const, label: "Blog" },
];
const shortcuts = [
  { href: "/quickstart/agent", label: "Use with agents" },
  { href: "/quickstart/server", label: "Charge for my API" },
];
const startHref = "/quickstart";
const specHref = "https://paymentauth.org/";
const githubHref = "https://github.com/tempoxyz/mpp";

function activeFor(path: string): ActiveKey | undefined {
  if (path === "/") return undefined;
  if (path === "/blog" || path.startsWith("/blog/")) return "blog";
  if (path === "/services" || path.startsWith("/services/")) return "services";
  if (path === "/playground" || path.startsWith("/playground/"))
    return "playground";
  return "docs";
}

/** Opens docs search with a query. Vocs opens its search dialog when `q` is set. */
function searchHref(query: string) {
  return `/overview?q=${encodeURIComponent(query)}`;
}

function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={size}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="20"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
      width="20"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function useModifierKey() {
  const [key, setKey] = useState("⌘");
  useEffect(() => {
    if (!/(Mac|iPhone|iPod|iPad)/i.test(window.navigator.platform))
      setKey("Ctrl");
  }, []);
  return key;
}

const searchBoxClass =
  "flex h-[34px] w-[200px] items-center gap-2 rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 text-left font-sans text-sm text-[#8a8a8a] transition-colors hover:border-[#3a3a3a] hover:text-offwhite min-[1280px]:w-[260px]";
const keyClass =
  "ml-auto rounded border border-[#333] px-1.5 py-px font-mono text-xs leading-4 text-[#666]";

/** On docs pages: opens the Vocs search dialog that the docs layout mounts. */
function DocsSearchButton() {
  const modifier = useModifierKey();
  const open = () => {
    const trigger = document.querySelector<HTMLButtonElement>(
      "[data-v-gutter-top-left] button",
    );
    if (trigger) trigger.click();
    else window.location.assign(searchHref(""));
  };
  return (
    <button className={searchBoxClass} onClick={open} type="button">
      <SearchIcon size={14} />
      Search docs
      <kbd className={keyClass}>{modifier} K</kbd>
    </button>
  );
}

/** On marketing pages: a plain input that opens docs search with the query. */
function SearchInput() {
  const modifier = useModifierKey();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        ref.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form
      action="/overview"
      className={cx(searchBoxClass, "focus-within:border-[#4a4a4a]")}
      onSubmit={(event) => {
        event.preventDefault();
        window.location.assign(searchHref(ref.current?.value.trim() ?? ""));
      }}
    >
      <SearchIcon size={14} />
      <input
        aria-label="Search docs"
        className="min-w-0 flex-1 bg-transparent text-offwhite outline-none placeholder:text-[#8a8a8a]"
        name="q"
        placeholder="Search docs"
        ref={ref}
        type="search"
      />
      <kbd className={keyClass}>{modifier} K</kbd>
    </form>
  );
}

function Logo({ animated }: { animated: boolean }) {
  return (
    <Link
      aria-label="Machine Payment Protocol — home"
      className="flex shrink-0 items-center"
      to="/"
    >
      {animated ? (
        // The animation canvas is wider than the logo; the negative margin
        // keeps the nav next to the logo itself.
        <LogoLottie className="-mr-[139px] block aspect-[763/74] h-[24px] min-[1080px]:-mr-[104px] min-[1080px]:h-[18px] overflow-hidden" />
      ) : (
        <img
          alt="MPP"
          className="h-[18px] w-auto"
          height={18}
          src="/marketing/mpp-logo.svg"
        />
      )}
    </Link>
  );
}

/**
 * The site header, shared by the marketing pages and the docs.
 * `variant="docs"` adds the docs section tabs and opens the docs search.
 */
export function Header({
  active,
  overlay = false,
  variant = "marketing",
}: {
  active?: ActiveKey;
  overlay?: boolean;
  variant?: "docs" | "marketing";
}) {
  const { path } = useRouter();
  const docs = variant === "docs";
  const current = active ?? activeFor(path);
  const section = docs && current === "docs" ? activeSection(path) : undefined;
  const showSections = docs && current === "docs";
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("overflow-hidden", menuOpen);
    if (!menuOpen) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", key);
    return () => {
      document.documentElement.classList.remove("overflow-hidden");
      document.removeEventListener("keydown", key);
    };
  }, [menuOpen]);

  return (
    <>
      <header
        className={cx(
          "fixed inset-x-0 top-0 z-50 w-full border-b border-[#1f1f1f]",
          overlay
            ? "bg-gradient-to-b from-[#101010] to-transparent"
            : "bg-[var(--marketing-page-bg,#101010)]",
        )}
        data-sections={showSections ? "" : undefined}
        data-site-header={variant}
      >
        <div className="mx-auto flex h-[60px] w-full max-w-[1728px] items-center gap-9 px-4 md:px-12">
          <Logo animated />

          <nav
            aria-label="Main"
            className="hidden items-center gap-[26px] min-[1080px]:flex"
          >
            {links.map((link) => (
              <Link
                aria-current={link.key === current ? "page" : undefined}
                className={cx(
                  "font-sans text-sm font-medium transition-colors hover:text-white",
                  link.key === current ? "text-white" : "text-secondary",
                )}
                key={link.key}
                to={link.href}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-3 min-[1080px]:flex">
            {docs ? <DocsSearchButton /> : <SearchInput />}
            <a
              aria-label="GitHub"
              className="flex p-1.5 text-secondary transition-colors hover:text-offwhite"
              href={githubHref}
              rel="noopener noreferrer"
              target="_blank"
              title="GitHub"
            >
              <Icon name="github" />
            </a>
            <Link
              className="inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-offwhite px-3.5 font-sans text-sm font-semibold text-[#0a0a0a] transition-colors hover:bg-white"
              to={startHref}
            >
              Start building <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="ml-auto flex items-center gap-1 min-[1080px]:hidden">
            <button
              aria-label="Search docs"
              className="flex size-9 items-center justify-center text-offwhite"
              onClick={() => setMenuOpen(true)}
              type="button"
            >
              <SearchIcon size={20} />
            </button>
            <button
              aria-expanded={menuOpen}
              aria-label="Open menu"
              className="flex size-9 items-center justify-center text-offwhite"
              onClick={() => setMenuOpen(true)}
              type="button"
            >
              <MenuIcon />
            </button>
          </div>
        </div>

        {showSections && (
          <div className="mx-auto hidden h-[44px] w-full max-w-[1728px] items-center gap-1 border-t border-[#1f1f1f] px-4 min-[1080px]:flex md:px-[42px]">
            <nav aria-label="Docs sections" className="flex items-center gap-1">
              {docsSections.map((item) => (
                <Link
                  aria-current={item === section ? "page" : undefined}
                  className={cx(
                    "whitespace-nowrap rounded-md px-2.5 py-1.5 font-sans text-sm transition-colors hover:text-white",
                    item === section
                      ? "bg-[#262626] text-white"
                      : "text-[#9a9a9a]",
                  )}
                  key={item.link}
                  to={item.link}
                >
                  {item.text}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-5 font-sans text-sm">
              <span className="hidden text-[#5a5a5a] min-[1200px]:inline">
                I want to
              </span>
              {shortcuts.map((item) => (
                <Link
                  className="whitespace-nowrap text-offwhite transition-colors hover:text-white"
                  key={item.href}
                  to={item.href}
                >
                  {item.label} <span aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>
      {!overlay && !docs && <div className="h-[61px]" />}

      {menuOpen && (
        <div
          aria-label="Site menu"
          aria-modal="true"
          className="fixed inset-0 z-[90] flex flex-col bg-[#101010] min-[1080px]:hidden"
          role="dialog"
        >
          <div className="flex h-[60px] items-center justify-between px-4 md:px-12">
            <Logo animated={false} />
            <button
              aria-label="Close menu"
              className="flex size-9 items-center justify-center font-sans text-sm text-offwhite"
              onClick={() => setMenuOpen(false)}
              type="button"
            >
              Close
            </button>
          </div>
          <div className="px-4 pt-4 md:px-12 [&_form]:w-full">
            <SearchInput />
          </div>
          <nav className="flex flex-1 flex-col justify-start gap-4 overflow-y-auto px-4 pb-12 pt-8 md:px-12">
            {links.map((link) => (
              <Link
                className="font-sans text-4xl leading-none tracking-[-0.48px] text-white"
                key={link.label}
                onClick={() => setMenuOpen(false)}
                to={link.href}
              >
                {link.label}
              </Link>
            ))}
            <a
              className="flex items-center gap-2 font-sans text-4xl leading-none tracking-[-0.48px] text-white"
              href={specHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              IETF Specification
              <Icon name="arrow-linkout" size={24} />
            </a>
            <a
              className="flex items-center gap-2 font-sans text-4xl leading-none tracking-[-0.48px] text-white"
              href={githubHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              GitHub
              <Icon name="arrow-linkout" size={24} />
            </a>
            <Link
              className="mt-4 inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-offwhite px-4 font-sans text-base font-semibold text-[#0a0a0a]"
              onClick={() => setMenuOpen(false)}
              to={startHref}
            >
              Start building <span aria-hidden="true">→</span>
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}
