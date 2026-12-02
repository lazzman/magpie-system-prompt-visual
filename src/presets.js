import snapshots from "./presets.json" with { type: "json" }

export const PROMPT_PRESETS = Object.freeze([
  ...snapshots.map((preset) => Object.freeze(preset)),
])

export const REFERENCE_CHECKED_AT = "2026-12-01"

export const PROMPT_REFERENCES = Object.freeze([
  Object.freeze({
    name: "x1xhlol / system-prompts-and-models-of-ai-tools",
    url: "https://github.com/x1xhlol/system-prompts-and-models-of-ai-tools",
    lastCommitAt: "2026-10-12", commit: "162db92f54d717d8ebd12292e155aeef32bb4b3c",
  }),
  Object.freeze({
    name: "Piebald-AI / claude-code-system-prompts",
    url: "https://github.com/Piebald-AI/claude-code-system-prompts",
    lastCommitAt: "2026-12-01", commit: "a551a1bf463971d72e03c523d4074f1f9c242573",
  }),
  Object.freeze({
    name: "asgeirtj / system_prompts_leaks",
    url: "https://github.com/asgeirtj/system_prompts_leaks",
    lastCommitAt: "2026-11-29", commit: "6a053c2e4706d9df92b08a090fd8150ba87c56ae",
  }),
])
