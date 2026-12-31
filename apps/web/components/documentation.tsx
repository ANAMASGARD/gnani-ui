"use client";

import { useState } from "react";
import { ChevronRight, Terminal } from "lucide-react";
import Link from "next/link";
import { pages, props, snippets, type Slug } from "@/lib/docs";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Preview } from "./preview";
import { Code, CopyButton } from "./copy";
import { Header, Sidebar, Contents } from "./navigation";

const managers = ["pnpm", "npm", "yarn", "bun", "deno"] as const;
type Manager = (typeof managers)[number];

function Installation({
  both = true,
  hooks = false,
}: {
  both?: boolean;
  hooks?: boolean;
}) {
  const [manager, setManager] = useState<Manager>("pnpm");
  const packages = both
    ? ["gnani-ui", "gnani-ui-hooks"]
    : [hooks ? "gnani-ui-hooks" : "gnani-ui"];
  const command = `${manager} ${manager === "npm" ? "install" : "add"} ${packages.map((name) => (manager === "deno" ? "npm:" + name : name)).join(" ")}`;
  return (
    <section id="installation">
      <h2>Installation</h2>
      <Tabs className="install-tabs" value={manager} onValueChange={setManager}>
        <div className="install-bar">
          <Terminal aria-hidden="true" size={16} />
          <TabsList variant="line" aria-label="Package manager">
            {managers.map((m) => (
              <TabsTrigger key={m} value={m}>
                {m}
              </TabsTrigger>
            ))}
          </TabsList>
          <CopyButton text={command} />
        </div>
        <TabsContent value={manager}>
          <pre>
            <code>{command}</code>
          </pre>
        </TabsContent>
      </Tabs>
      <p>
        To try the source directly, use the{" "}
        <Link href="/installation#local">
          local packages or shadcn registry
        </Link>
        .
      </p>
    </section>
  );
}

function Article({ slug, live }: { slug: Slug; live: boolean }) {
  if (slug === "changelog")
    return (
      <section>
        <h2>0.1.0</h2>
        <p>
          The first release includes Voice Agent, Voice Orb, Waveform, Call
          Controls, two React hooks, and a shadcn registry.
        </p>
      </section>
    );
  if (slug === "introduction")
    return (
      <section>
        <h2>Build a voice interface</h2>
        <p>
          Start with <Link href="/">Voice Agent</Link> for a complete call
          interface, or compose the orb, waveform, and controls in your own
          layout. The components work with any backend.
        </p>
        <h2>Connect your agent</h2>
        <p>
          <Link href="/use-voice-agent">useVoiceAgent</Link> records a turn and
          plays the audio returned by your server. The{" "}
          <Link href="/playground">playground</Link> includes an opt-in local
          example using Gnani AI.
        </p>
        <Installation />
      </section>
    );
  if (slug === "installation")
    return (
      <>
        <Installation />
        <section id="local">
          <h2>Local packages</h2>
          <p>
            Run these commands in the cloned workspace. Install the two
            resulting tarballs in a React 18.2 or 19 project.
          </p>
          <Code text={"pnpm install\npnpm pack:packages"} />
          <Code text="npm install ./dist/gnani-ui-0.1.0.tgz ./dist/gnani-ui-hooks-0.1.0.tgz" />
          <p>
            Import <code>gnani-ui/styles.css</code> once in the consuming app.
            The hooks have no stylesheet.
          </p>
          <h2>shadcn registry</h2>
          <p>
            Run <code>pnpm dev</code> here, then add the source files in your
            shadcn project. Import the generated <code>gnani-ui.css</code> file.
          </p>
          <Code
            text={
              "pnpm dlx shadcn@latest add http://localhost:3000/r/voice-agent.json http://localhost:3000/r/use-voice-agent.json"
            }
          />
        </section>
      </>
    );
  if (slug === "theming")
    return (
      <section>
        <h2>Color variables</h2>
        <Code text={snippets.theming} />
        <p>
          The orb uses a hue rotation in degrees. Set{" "}
          <code>hue=&#123;200&#125;</code> for blue. Orb motion respects the
          reduced motion preference.
        </p>
      </section>
    );
  if (slug === "use-voice-agent" || slug === "use-microphone")
    return (
      <>
        <Installation both={false} hooks />
        <section id="usage">
          <h2>Usage</h2>
          <Code text={snippets[slug]} />
          <p>
            Start from a user action on HTTPS or localhost. Denying permission
            stops capture. Unmounting the component releases the microphone.
          </p>
          {slug === "use-voice-agent" && (
            <p>
              The hook sends a recording when the user presses send or after{" "}
              <code>maxRecordingMs</code> (25,000 by default). Supply a{" "}
              <code>respond</code> function returning a playable audio Blob.
              Ending the call aborts the request and discards the current
              recording.
            </p>
          )}
        </section>
      </>
    );
  if (slug === "playground")
    return (
      <>
        <Preview component={slug} live={live} />
        <section>
          <h2>How it works</h2>
          <p>
            The demo cycles through a scripted conversation without recording.
            In live mode, each turn is transcribed with Prisma, answered by
            Evon, and spoken by Timbre. End the call to stop recording.
          </p>
        </section>
      </>
    );
  const rows =
    slug === "call-controls"
      ? [props["voice-agent"][2], ...props["voice-agent"].slice(4)]
      : props[slug];
  return (
    <>
      <Preview component={slug} />
      <Installation both={slug === "voice-agent"} />
      <section id="usage">
        <h2>Usage</h2>
        {slug === "voice-agent" && (
          <p>
            The preview simulates a call. This code records and plays back your
            voice locally. To use an AI agent, replace the echo callback with a
            request to your backend.
          </p>
        )}
        <Code text={snippets[slug]} />
      </section>
      <section id="props">
        <h2>Props</h2>
        <table>
          <thead>
            <tr>
              <th>Prop</th>
              <th>Type</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([prop, type, desc]) => (
              <tr key={prop}>
                <td>
                  <code>{prop}</code>
                </td>
                <td>
                  <code>{type}</code>
                </td>
                <td>{desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export function Documentation({
  slug,
  live = false,
}: {
  slug: Slug;
  live?: boolean;
}) {
  const { title, description } = pages[slug];
  const component =
    slug === "voice-agent" ||
    slug === "voice-orb" ||
    slug === "waveform" ||
    slug === "call-controls";
  const group = component
    ? "Components"
    : slug.startsWith("use-")
      ? "Hooks"
      : "Getting started";
  const sections = component
    ? ["Preview", "Installation", "Usage", "Props"]
    : group === "Hooks"
      ? ["Installation", "Usage"]
      : [];
  return (
    <>
      <Header slug={slug} />
      <div className="shell">
        <aside className="left">
          <Sidebar slug={slug} />
        </aside>
        <main className="article">
          <div className="breadcrumbs">
            {slug === "playground" || slug === "changelog" ? "Gnani UI" : group}
            <ChevronRight />
            {title}
          </div>
          <div className="title-line">
            <h1>{title}</h1>
            {component && (
              <CopyButton
                label="Copy page"
                text={`# ${title}\n\n${description}\n\n## Usage\n\n${snippets[slug]}\n\n## Props\n\n${(slug === "call-controls" ? props["voice-agent"].slice(2) : props[slug]).map((row) => row.join(" — ")).join("\n")}`}
              />
            )}
          </div>
          <p className="description">{description}</p>
          <Article slug={slug} live={live} />
        </main>
        {sections.length > 0 && <Contents items={sections} />}
      </div>
    </>
  );
}
