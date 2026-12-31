"use client";
import { useState, useRef } from "react";
import {
  CodeXml,
  Eye,
  Maximize,
  RotateCcw,
  SlidersHorizontal,
  Minimize,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Code } from "./copy";
import { Demo, Playground, type ComponentName } from "./demo";
import { snippets } from "@/lib/docs";

export function Preview({
  component,
  live = false,
}: {
  component: ComponentName | "playground";
  live?: boolean;
}) {
  const [reset, setReset] = useState(0);
  const [tab, setTab] = useState("preview");
  const [size, setSize] = useState(172);
  const [hue, setHue] = useState(0);
  const [name, setName] = useState("Mira");
  const canCustomize =
    component !== "waveform" && component !== "call-controls";
  const showName = component === "voice-agent" || component === "playground";
  const appearance = { size, hue, name: name.trim() || "Mira" };
  const container = useRef<HTMLDivElement>(null);
  const code = snippets[component === "playground" ? "voice-agent" : component]
    .replace(
      'name="Mira"',
      () =>
        `name={${JSON.stringify(appearance.name)}} hue={${hue}} size={${size}}`,
    )
    .replace("size={172} hue={0}", `size={${size}} hue={${hue}}`);
  return (
    <Tabs id="preview" className="preview" value={tab} onValueChange={setTab}>
      <div className="toolbar">
        <TabsList aria-label="Component view" variant="line">
          <TabsTrigger value="preview">
            <Eye data-icon="inline-start" />
            Preview
          </TabsTrigger>
          <TabsTrigger value="code">
            <CodeXml data-icon="inline-start" />
            Code
          </TabsTrigger>
        </TabsList>
        {tab === "preview" && (
          <div className="toolbar-actions">
            {canCustomize && (
              <Dialog>
                <DialogTrigger
                  render={<Button variant="ghost" aria-label="Customize" />}
                >
                  <SlidersHorizontal data-icon="inline-start" />
                  <span>Customize</span>
                </DialogTrigger>
                <DialogContent>
                  <DialogTitle>Customize preview</DialogTitle>
                  <DialogDescription>
                    Changes also appear in the code sample.
                  </DialogDescription>
                  {showName && (
                    <label>
                      Agent name
                      <input
                        className="text-input"
                        value={name}
                        maxLength={24}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                  )}
                  <label>
                    Orb color · {hue}°
                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={hue}
                      onChange={(e) => setHue(+e.target.value)}
                    />
                  </label>
                  <label>
                    Orb size · {size}px
                    <input
                      type="range"
                      min="96"
                      max="220"
                      value={size}
                      onChange={(e) => setSize(+e.target.value)}
                    />
                  </label>
                </DialogContent>
              </Dialog>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset preview"
              title="Reset preview"
              onClick={() => {
                setReset(reset + 1);
                setSize(172);
                setName("Mira");
                setHue(0);
              }}
            >
              <RotateCcw />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Full screen"
              title="Full screen"
              onClick={async () => {
                const stage = container.current;
                if (!stage) return;
                try {
                  await stage.requestFullscreen();
                } catch {
                  stage.popover = "auto";
                  stage.addEventListener(
                    "toggle",
                    function closed(event: ToggleEvent) {
                      if (event.newState === "closed") {
                        stage.popover = null;
                        stage.removeEventListener("toggle", closed);
                      }
                    },
                  );
                  stage.showPopover();
                }
              }}
            >
              <Maximize />
            </Button>
          </div>
        )}
      </div>
      <TabsContent value="preview">
        <div className="stage" ref={container}>
          <Button
            size="icon"
            variant="outline"
            className="exit-full absolute top-4 right-4"
            aria-label="Exit full screen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : container.current?.hidePopover()
            }
          >
            <Minimize />
          </Button>
          {component === "playground" ? (
            <Playground key={reset} live={live} {...appearance} />
          ) : (
            <Demo key={reset} component={component} {...appearance} />
          )}
        </div>
      </TabsContent>
      <TabsContent value="code">
        <Code text={code} />
      </TabsContent>
    </Tabs>
  );
}
