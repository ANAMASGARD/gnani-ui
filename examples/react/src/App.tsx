import { VoiceAgent } from "gnani-ui";
import { useVoiceAgent } from "gnani-ui-hooks";
import "gnani-ui/styles.css";

export default function App() {
  const { error, ...agent } = useVoiceAgent({
    respond: async (recording) => recording,
  });
  return (
    <main>
      <VoiceAgent name="Echo" {...agent} caption={error?.message} />
      <p>
        Start a call and send a short recording to hear it back. Audio stays on
        this device.
      </p>
    </main>
  );
}
