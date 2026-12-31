"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  AudioLines,
  AudioWaveform,
  BookOpen,
  CircleDashed,
  Download,
  Menu,
  Mic,
  Moon,
  Palette,
  Phone,
  Search,
  Sun,
  Braces,
  type LucideIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { pages, pathFor, type Slug } from "@/lib/docs";

const groups: { title: string; items: [Slug, LucideIcon][] }[] = [
  {
    title: "Getting started",
    items: [
      ["introduction", BookOpen],
      ["installation", Download],
      ["theming", Palette],
    ],
  },
  {
    title: "Components",
    items: [
      ["voice-agent", AudioLines],
      ["voice-orb", CircleDashed],
      ["waveform", AudioWaveform],
      ["call-controls", Phone],
    ],
  },
  {
    title: "Hooks",
    items: [
      ["use-voice-agent", Braces],
      ["use-microphone", Mic],
    ],
  },
];

export function Sidebar({ slug }: { slug: Slug }) {
  return (
    <nav className="sidebar" aria-label="Documentation">
      {groups.map(({ title, items }) => (
        <section key={title}>
          <h2>{title}</h2>
          {items.map(([key, Icon]) => (
            <Link
              key={key}
              href={pathFor(key)}
              aria-current={slug === key ? "page" : undefined}
            >
              <Icon />
              {pages[key].title}
            </Link>
          ))}
        </section>
      ))}
      <a
        href="https://docs.gnani.ai/"
        target="_blank"
        rel="noreferrer"
        className="sdk-link"
      >
        Gnani AI Docs <ArrowUpRight />
      </a>
    </nav>
  );
}

function SearchDocs() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  const results = (Object.keys(pages) as Slug[]).filter((key) =>
    pages[key].title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setQuery("");
      }}
    >
      <DialogTrigger className="search" aria-label="Search documentation">
        <Search />
        <span>Search docs...</span>
        <kbd>⌘ K</kbd>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Search docs</DialogTitle>
        <DialogDescription className="sr-only">
          Search for a component, hook, or guide.
        </DialogDescription>
        <input
          className="text-input"
          autoFocus
          aria-label="Search by title"
          placeholder="Search by title"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <nav className="results">
          {results.map((key) => (
            <Link key={key} href={pathFor(key)} onClick={() => setOpen(false)}>
              {pages[key].title}
            </Link>
          ))}
          {!results.length && <p>No matches. Try “voice” or “call”.</p>}
        </nav>
      </DialogContent>
    </Dialog>
  );
}

function TopLinks({ slug }: { slug: Slug }) {
  return (
    <nav className="top-links">
      <Link
        href="/"
        aria-current={
          !["playground", "changelog"].includes(slug) ? "page" : undefined
        }
      >
        Documentation
      </Link>
      <Link
        href="/playground"
        aria-current={slug === "playground" ? "page" : undefined}
      >
        Playground
      </Link>
      <Link
        href="/changelog"
        aria-current={slug === "changelog" ? "page" : undefined}
      >
        Changelog
      </Link>
    </nav>
  );
}

export function Header({ slug }: { slug: Slug }) {
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      localStorage.getItem("gnani-theme") === "dark",
    );
  }, []);
  return (
    <header className="topbar">
      <div className="bar-inner">
        <div className="mobile-menu">
          <Dialog>
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                />
              }
            >
              <Menu />
            </DialogTrigger>
            <DialogContent className="max-h-[90svh] overflow-auto">
              <DialogTitle>Navigation</DialogTitle>
              <TopLinks slug={slug} />
              <Sidebar slug={slug} />
            </DialogContent>
          </Dialog>
        </div>
        <Link href="/" className="brand">
          <svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36">
            <path
              d="M3 15v7M10.5 9v18M18 4v28M25.5 12v12M33 16v5"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          Gnani UI
        </Link>
        <TopLinks slug={slug} />
        <div className="utilities">
          <SearchDocs />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle color theme"
            onClick={() => {
              const next = document.documentElement.classList.toggle("dark");
              localStorage.setItem("gnani-theme", next ? "dark" : "light");
            }}
          >
            <Sun className="sun" />
            <Moon className="moon" />
          </Button>
        </div>
      </div>
    </header>
  );
}

export function Contents({ items }: { items: string[] }) {
  const [active, setActive] = useState(items[0]);
  useEffect(() => {
    function update() {
      const sections = items.filter(
        (item) =>
          (document.getElementById(item.toLowerCase())?.getBoundingClientRect()
            .top ?? Infinity) < 140,
      );
      const bottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      setActive(
        bottom && window.scrollY > 0
          ? items[items.length - 1]
          : sections[sections.length - 1] || items[0],
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [items]);
  return (
    <aside className="page-outline">
      <h2>On this page</h2>
      <nav>
        {items.map((item) => (
          <a
            href={"#" + item.toLowerCase()}
            key={item}
            aria-current={item === active ? "location" : undefined}
          >
            {item}
          </a>
        ))}
      </nav>
    </aside>
  );
}
