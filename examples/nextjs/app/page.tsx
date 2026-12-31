import { Assistant } from "./assistant";

export default function Page() {
  return (
    <main
      style={{
        minHeight: "100svh",
        display: "grid",
        placeContent: "center",
        textAlign: "center",
        paddingInline: 16,
      }}
    >
      <Assistant name="Echo" />
      <p>
        This example plays your recording back locally. Tap send to finish a
        turn.
      </p>
    </main>
  );
}
