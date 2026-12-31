"use client";

import { VoiceAgent } from "gnani-ui";
import { useVoiceAgent } from "gnani-ui-hooks";

export function Assistant({ name }: { name: string }) {
  const { error, ...agent } = useVoiceAgent({
    // Replace this with a request to your server to speak with a model.
    respond: async (recording) => recording,
  });
  return (
    <VoiceAgent {...agent} name={name} hue={190} caption={error?.message} />
  );
}
