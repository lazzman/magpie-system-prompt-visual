export function injectPrompt(body, ctx, options) {
  if (typeof options.system_prompt !== "string" || !options.system_prompt) return
  if (Array.isArray(options.agents) && options.agents.length && !options.agents.includes(ctx.agent)) return
  const prompt = options.system_prompt
  const before = options.position === "prepend"
  const override = !!options.override
  switch (ctx.protocol) {
    case "anthropic": return anthropic(body, prompt, override, before)
    case "chat": return chat(body, prompt, override, before)
    case "responses": return responses(body, prompt, override, before)
    case "gemini": return gemini(body, prompt, override, before)
  }
}

function anthropic(body, prompt, override, before) {
  const system = body.system
  if (system === undefined || system === null || system === "" || (Array.isArray(system) && !system.length)) {
    body.system = prompt
    return body
  }
  if (!override) return
  if (typeof system === "string") body.system = before ? prompt + "\n" + system : system + "\n" + prompt
  else if (Array.isArray(system)) {
    const block = { type: "text", text: prompt }
    if (before) system.unshift(block)
    else system.push(block)
  } else return
  return body
}

function chat(body, prompt, override, before) {
  if (!Array.isArray(body.messages)) return
  const first = body.messages[0]
  if (!first || (first.role !== "system" && first.role !== "developer")) {
    body.messages.unshift({ role: "system", content: prompt })
    return body
  }
  if (!override) return
  if (typeof first.content === "string") first.content = before ? prompt + "\n" + first.content : first.content + "\n" + prompt
  else if (Array.isArray(first.content)) {
    const part = { type: "text", text: prompt }
    if (before) first.content.unshift(part)
    else first.content.push(part)
  } else return
  return body
}

function responses(body, prompt, override, before) {
  const instructions = body.instructions
  if (typeof instructions !== "string" || !instructions) {
    body.instructions = prompt
    return body
  }
  if (!override) return
  body.instructions = before ? prompt + "\n" + instructions : instructions + "\n" + prompt
  return body
}

function gemini(body, prompt, override, before) {
  const key = body.system_instruction && !body.systemInstruction ? "system_instruction" : "systemInstruction"
  const instruction = body[key]
  if (!instruction || !Array.isArray(instruction.parts) || !instruction.parts.length) {
    body[key] = { parts: [{ text: prompt }] }
    return body
  }
  if (!override) return
  if (before) instruction.parts.unshift({ text: prompt })
  else instruction.parts.push({ text: prompt })
  return body
}
