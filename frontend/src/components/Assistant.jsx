import { useState } from "react";
export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  function send(event) {
    event.preventDefault();
    if (!input.trim()) return;
    const text = input.trim();
    const query = text.toLowerCase();
    const reply = /emergency|bleed|poison|injur/.test(query)
      ? "For urgent symptoms, contact a veterinarian immediately. The Vet Locator can help you find a clinic; online booking is not an emergency service."
      : /book|appointment/.test(query)
        ? "Open Book Slot to request a visit and check your appointment status. Sign in first; your clinic confirms the request."
        : /breed/.test(query)
          ? "Open Breeds to explore pet profiles. Select a card to learn more."
          : /product|food|toy/.test(query)
            ? "Open Products to browse and filter pet essentials. Product details include available marketplace links."
            : /vet|clinic|location/.test(query)
              ? "Open Vet Locator to explore the clinic directory. Use My Location only if you want to share your position with your browser map."
              : "Use the navigation links for Products, Breeds, Vet Locator, or Book Slot. For account support, contact zentailofficials@gmail.com.";
    setMessages((previous) => [
      ...previous,
      { text, sender: "you" },
      { text: reply, sender: "assistant" },
    ]);
    setInput("");
  }
  return (
    <>
      <button
        className="confetti-btn"
        title="Celebrate!"
        aria-label="ZenTail assistant"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <i className="fa-solid fa-paw" aria-hidden="true" />
      </button>
      {open && (
        <section
          id="chatbot-popup"
          className={
            document.body.classList.contains("night-mode") ? "night-mode" : ""
          }
          style={{ display: "flex" }}
          aria-label="ZenTail assistant"
        >
          <div
            style={{
              background: "#bb6a7f",
              color: "#fff",
              padding: 10,
              fontWeight: "bold",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            ZenTail AI Assistant
            <button
              id="chatbot-close"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <div
            id="chatbot-messages"
            style={{ flex: 1, padding: 10, overflowY: "auto" }}
            aria-live="polite"
          >
            {messages.map((message, i) => (
              <div
                className={`zt-msg ${message.sender === "you" ? "user" : "bot"}`}
                key={i}
              >
                {message.text}
              </div>
            ))}
          </div>
          <form
            onSubmit={send}
            style={{ display: "flex", borderTop: "1px solid #ddd" }}
          >
            <input
              id="chatbot-input"
              aria-label="Message"
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
            />
            <button id="chatbot-send">Send</button>
          </form>
        </section>
      )}
    </>
  );
}
