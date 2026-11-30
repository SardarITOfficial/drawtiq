/**
 * Chatbot text, editable in Admin -> AI tools (page "global", section
 * "chatbot"). `knowledge` is extra studio information the assistant may use.
 */
export const CHATBOT_DEFAULTS = {
  enabled: true,
  title: "Drawtiq assistant",
  status: "Usually replies instantly",
  greeting:
    "Hi! I'm Drawtiq's assistant. Are you planning a new design, or a redesign of something you already have? If you have a website, share the link and I'll check it and suggest improvements.",
  quickReplies: ["I need a new design", "I want a redesign", "Review my website", "What services do you offer?"],
  placeholder: "Type a message or paste your website link…",
  knowledge: "",
};

export type ChatbotCopy = typeof CHATBOT_DEFAULTS;
