"use client";
import { useState, useRef } from "react";
import { orbPalettes, type VoiceStatus } from "gnani-ui";
import {
  CodeXml,
  Eye,
  EyeOff,
  Maximize,
  RotateCcw,
  SlidersHorizontal,
  Minimize,
  Pause,
  Play,
  Sun,
  Moon,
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
import { OrbDemo, Swatches, type Appearance } from "./orb-demo";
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
  const isOrb = component === "voice-orb";
  const defaultSize = isOrb ? 336 : 212;
  const initial: Appearance =
    component === "playground"
      ? { variant: "jupiter", colors: orbPalettes.jupiter }
      : isOrb
        ? { variant: "vesper", colors: orbPalettes.vesper }
        : { variant: "uranus", colors: orbPalettes.uranus };
  const [size, setSize] = useState(defaultSize);
  const [hue, setHue] = useState(0);
  const [seed, setSeed] = useState(11);
  const [paused, setPaused] = useState(false);
  const [{ variant, colors }, setPreset] = useState(initial);
  const [space, setSpace] = useState(true);
  const [solo, setSolo] = useState(false);
  const [status, setStatus] = useState<VoiceStatus>("listening");
  const [name, setName] = useState("Mira");
  const canCustomize =
    component !== "waveform" && component !== "call-controls";
  const showName = component === "voice-agent" || component === "playground";
  const appearance = { size, hue, colors, seed, paused, variant };
  const agentName = name.trim() || "Mira";
  const motionToggle = (
    <Button
      variant="ghost"
      size="icon"
      className="motion-reduce:hidden"
      aria-label={paused ? "Resume motion" : "Pause motion"}
      title={paused ? "Resume motion" : "Pause motion"}
      onClick={() => setPaused(!paused)}
    >
      {paused ? <Play /> : <Pause />}
    </Button>
  );
  const container = useRef<HTMLDivElement>(null);
  const settings =
    `variant="${variant}" size={${size}} seed={${seed}}` +
    (colors !== orbPalettes[variant]
      ? ` colors={${JSON.stringify(colors)}}`
      : "") +
    (hue ? ` hue={${hue}}` : "") +
    (paused ? " paused" : "");
  const code = snippets[component === "playground" ? "voice-agent" : component]
    .replace(
      'name="Mira"',
      () => `name={${JSON.stringify(agentName)}} ${settings}`,
    )
    .replace(
      '<VoiceOrb status="listening" />',
      `<VoiceOrb status="${status}" ${settings} />`,
    );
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
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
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
                  <Swatches
                    colors={colors}
                    variant={variant}
                    onChange={setPreset}
                  />
                  <div className="orb-colors">
                    {["Depth", "Crest"].map((label, index) => (
                      <label key={label}>
                        <input
                          type="color"
                          value={colors[index]}
                          onChange={(e) => {
                            const value = e.target.value;
                            setPreset({
                              variant,
                              colors:
                                index === 0
                                  ? [value, colors[1]]
                                  : [colors[0], value],
                            });
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <label>
                    Hue · {hue}°
                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={hue}
                      onChange={(e) => setHue(+e.target.value)}
                    />
                  </label>
                  <label>
                    Seed · {seed}
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={seed}
                      onChange={(e) => setSeed(+e.target.value)}
                    />
                  </label>
                  <label>
                    Orb size · {size}px
                    <input
                      type="range"
                      min="96"
                      max={isOrb ? 440 : 320}
                      value={size}
                      onChange={(e) => setSize(+e.target.value)}
                    />
                  </label>
                </DialogContent>
              </Dialog>
            )}
            {canCustomize && motionToggle}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset preview"
              title="Reset preview"
              onClick={() => {
                setReset(reset + 1);
                setSize(defaultSize);
                setName("Mira");
                setHue(0);
                setPreset(initial);
                setSpace(true);
                setSeed(11);
                setPaused(false);
                setStatus("listening");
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
                setSolo(false);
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
        <div
          className="stage"
          data-space={isOrb && space}
          data-solo={isOrb && solo}
          ref={container}
        >
          {isOrb && (
            <Button
              variant="ghost"
              size="icon"
              className="orb-light"
              title={space ? "Use light background" : "Use space background"}
              aria-label={
                space ? "Use light background" : "Use space background"
              }
              onClick={() => setSpace(!space)}
            >
              {space ? <Sun /> : <Moon />}
            </Button>
          )}
          {isOrb && (
            <div className="presentation-controls">
              {motionToggle}
              <Button
                variant="ghost"
                size="icon"
                aria-label={solo ? "Show controls" : "Hide controls"}
                title={solo ? "Show controls" : "Hide controls"}
                onClick={() => setSolo(!solo)}
              >
                {solo ? <Eye /> : <EyeOff />}
              </Button>
            </div>
          )}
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
          {isOrb ? (
            <OrbDemo
              key={reset}
              {...appearance}
              status={status}
              onStatus={setStatus}
              onPreset={setPreset}
            />
          ) : component === "playground" ? (
            <Playground
              key={reset}
              live={live}
              name={agentName}
              {...appearance}
            />
          ) : (
            <Demo
              key={reset}
              component={component}
              name={agentName}
              {...appearance}
            />
          )}
        </div>
      </TabsContent>
      <TabsContent value="code">
        <Code text={code} />
      </TabsContent>
    </Tabs>
  );
}
