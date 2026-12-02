// src/legacy.js
function injectPrompt(body, ctx, options) {
  if (typeof options.system_prompt !== "string" || !options.system_prompt) return;
  if (Array.isArray(options.agents) && options.agents.length && !options.agents.includes(ctx.agent)) return;
  const prompt = options.system_prompt;
  const before = options.position === "prepend";
  const override = !!options.override;
  switch (ctx.protocol) {
    case "anthropic":
      return anthropic(body, prompt, override, before);
    case "chat":
      return chat(body, prompt, override, before);
    case "responses":
      return responses(body, prompt, override, before);
    case "gemini":
      return gemini(body, prompt, override, before);
  }
}
function anthropic(body, prompt, override, before) {
  const system = body.system;
  if (system === void 0 || system === null || system === "" || Array.isArray(system) && !system.length) {
    body.system = prompt;
    return body;
  }
  if (!override) return;
  if (typeof system === "string") body.system = before ? prompt + "\n" + system : system + "\n" + prompt;
  else if (Array.isArray(system)) {
    const block = { type: "text", text: prompt };
    if (before) system.unshift(block);
    else system.push(block);
  } else return;
  return body;
}
function chat(body, prompt, override, before) {
  if (!Array.isArray(body.messages)) return;
  const first = body.messages[0];
  if (!first || first.role !== "system" && first.role !== "developer") {
    body.messages.unshift({ role: "system", content: prompt });
    return body;
  }
  if (!override) return;
  if (typeof first.content === "string") first.content = before ? prompt + "\n" + first.content : first.content + "\n" + prompt;
  else if (Array.isArray(first.content)) {
    const part = { type: "text", text: prompt };
    if (before) first.content.unshift(part);
    else first.content.push(part);
  } else return;
  return body;
}
function responses(body, prompt, override, before) {
  const instructions = body.instructions;
  if (typeof instructions !== "string" || !instructions) {
    body.instructions = prompt;
    return body;
  }
  if (!override) return;
  body.instructions = before ? prompt + "\n" + instructions : instructions + "\n" + prompt;
  return body;
}
function gemini(body, prompt, override, before) {
  const key = body.system_instruction && !body.systemInstruction ? "system_instruction" : "systemInstruction";
  const instruction = body[key];
  if (!instruction || !Array.isArray(instruction.parts) || !instruction.parts.length) {
    body[key] = { parts: [{ text: prompt }] };
    return body;
  }
  if (!override) return;
  if (before) instruction.parts.unshift({ text: prompt });
  else instruction.parts.push({ text: prompt });
  return body;
}

// src/engine.js
var CONFIG_FIELDS = ["system_prompt", "override", "position", "agents"];
var own = (object, key) => !!object && Object.prototype.hasOwnProperty.call(object, key);
var isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
function scopedEntry(options, channel, model) {
  const channels = isObject(options.channels) ? options.channels : {};
  const entry = own(channels, channel) && isObject(channels[channel]) ? channels[channel] : void 0;
  if (model === void 0 || !entry) return entry;
  const overrides = isObject(entry.modelOverrides) ? entry.modelOverrides : {};
  return own(overrides, model) && isObject(overrides[model]) ? overrides[model] : void 0;
}
function resolvePolicy(options = {}, channel = "", model) {
  let source = "global";
  const effective = {};
  const channelEntry = scopedEntry(options, channel);
  const modelEntry = model === void 0 ? void 0 : scopedEntry(options, channel, model);
  for (const [entry, origin] of [[options, "global"], [channelEntry, "channel"], [modelEntry, "model"]]) {
    if (!isObject(entry)) continue;
    let changed = false;
    for (const key of [...CONFIG_FIELDS, "enabled"]) {
      if (own(entry, key)) {
        effective[key] = entry[key];
        changed = true;
      }
    }
    if (changed) source = origin;
  }
  if (options.enabled === false) effective.enabled = false;
  return { options: effective, source };
}
function applyPolicy(body, ctx, options) {
  if (options.enabled === false) return;
  return injectPrompt(body, ctx, options);
}
function extended(options) {
  return isObject(options?.channels) && Object.keys(options.channels).length > 0;
}

// src/middleware.js
function onRequest(body, ctx) {
  const options = ctx.options || {};
  if (options.enabled === false || extended(options)) return;
  return applyPolicy(body, ctx, resolvePolicy(options).options);
}
function onProvider(body, ctx) {
  const options = ctx.options || {};
  if (options.enabled === false) return;
  if (!extended(options)) return;
  const provider = ctx.provider || {};
  const channel = String(provider.id ?? "");
  let model = String(provider.model ?? "");
  if (!scopedEntry(options, channel, model) && model.startsWith(channel + "/")) model = model.slice(channel.length + 1);
  const effective = resolvePolicy(options, channel, model).options;
  return applyPolicy(body, ctx, effective);
}
export {
  onProvider,
  onRequest
};
