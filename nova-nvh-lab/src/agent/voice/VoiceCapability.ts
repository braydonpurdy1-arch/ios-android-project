export interface VoiceStatus {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  processingLabel: string;
  offlineVerified: false;
}

export function describeBrowserVoice(recognitionSupported: boolean, synthesisSupported: boolean): VoiceStatus {
  return {
    recognitionSupported,
    synthesisSupported,
    processingLabel: recognitionSupported
      ? "Browser speech recognition is available. Offline operation has not been verified, so it is not described as offline."
      : "Speech recognition is unavailable in this environment.",
    offlineVerified: false,
  };
}
