import { useState, useRef, useEffect } from "react";
import { api, formatApiError } from "../lib/api";
import Navbar from "../components/Navbar";
import { PaperPlaneRight, Robot, User, Sparkle, Trash } from "@phosphor-icons/react";
import DOMPurify from "dompurify";

function parseMarkdown(text) {
    if (!text) return "";
    let html = text;

    // 1. Process lists first so leading asterisks are removed/converted
    let inList = false;
    const lines = html.split('\n');
    const processedLines = lines.map(line => {
        const match = line.trim().match(/^[\*\-]\s+(.+)$/);
        if (match) {
            let res = '';
            if (!inList) {
                inList = true;
                res += '<ul class="list-disc pl-5 my-2 space-y-1">';
            }
            res += `<li>${match[1]}</li>`;
            return res;
        } else {
            let res = '';
            if (inList) {
                inList = false;
                res += '</ul>';
            }
            return res + line;
        }
    });
    if (inList) {
        processedLines.push('</ul>');
    }
    html = processedLines.join('\n');

    // 2. Replace Headings
    html = html.replace(/^###\s+(.+)$/gm, '<h3 class="text-md font-bold mt-4 mb-2 text-ink-900">$1</h3>');
    html = html.replace(/^##\s+(.+)$/gm, '<h2 class="text-lg font-bold mt-5 mb-2 text-ink-900">$1</h2>');
    html = html.replace(/^#\s+(.+)$/gm, '<h1 class="text-xl font-bold mt-6 mb-3 text-ink-900">$1</h1>');

    // 3. Replace **bold** (within a single line only)
    html = html.replace(/\*\*([^\*\n]+)\*\*/g, '<strong>$1</strong>');
    
    // 4. Replace *italic* (within a single line only)
    html = html.replace(/\*([^\*\n]+)\*/g, '<em>$1</em>');

    // 5. Convert newlines to paragraphs
    const paragraphs = html.split(/\n{2,}/);
    html = paragraphs.map(p => {
        p = p.trim();
        if (!p) return "";
        if (p.startsWith('<h') || p.startsWith('<ul') || p.startsWith('<li')) {
            return p;
        }
        return `<p class="mb-3 leading-relaxed">${p.replace(/\n/g, '<br />')}</p>`;
    }).filter(Boolean).join('');

    return html;
}

export default function AIChat() {
    const [messages, setMessages] = useState(() => {
        try {
            const saved = sessionStorage.getItem("sba_chat_messages");
            if (saved) {
                const parsed = JSON.parse(saved);
                return parsed.map(m => ({
                    ...m,
                    timestamp: m.timestamp ? new Date(m.timestamp) : new Date()
                }));
            }
        } catch (e) {
            console.error("Failed to parse cached chat messages", e);
        }
        return [
            {
                sender: "ai",
                text: "Hello! I am your AI Finance Advisor. I can analyze your transactions, offer saving tips, or help you structure your monthly budget. Ask me anything!",
                timestamp: new Date()
            }
        ];
    });
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Save to sessionStorage when messages update
    useEffect(() => {
        sessionStorage.setItem("sba_chat_messages", JSON.stringify(messages));
    }, [messages]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async (e) => {
        e?.preventDefault();
        const text = input.trim();
        if (!text || loading) return;

        setInput("");
        setErr("");
        const newMsg = { sender: "user", text, timestamp: new Date() };
        
        const history = messages
            .filter((_, idx) => idx > 0)
            .map((m) => ({
                role: m.sender === "user" ? "user" : "assistant",
                content: m.text,
            }));

        setMessages((prev) => [...prev, newMsg]);
        setLoading(true);

        try {
            const { data } = await api.post("/ai/chat", { message: text, history });
            setMessages((prev) => [
                ...prev,
                { sender: "ai", text: data.response, timestamp: new Date() }
            ]);
        } catch (error) {
            setErr(formatApiError(error));
        } finally {
            setLoading(false);
        }
    };

    const handleQuickPrompt = async (promptText) => {
        if (loading) return;
        setErr("");
        const newMsg = { sender: "user", text: promptText, timestamp: new Date() };
        
        const history = messages
            .filter((_, idx) => idx > 0)
            .map((m) => ({
                role: m.sender === "user" ? "user" : "assistant",
                content: m.text,
            }));

        setMessages((prev) => [...prev, newMsg]);
        setLoading(true);

        try {
            const { data } = await api.post("/ai/chat", { message: promptText, history });
            setMessages((prev) => [
                ...prev,
                { sender: "ai", text: data.response, timestamp: new Date() }
            ]);
        } catch (error) {
            setErr(formatApiError(error));
        } finally {
            setLoading(false);
        }
    };

    const clearChat = () => {
        setMessages([
            {
                sender: "ai",
                text: "Hello! I am your AI Finance Advisor. I can analyze your transactions, offer saving tips, or help you structure your monthly budget. Ask me anything!",
                timestamp: new Date()
            }
        ]);
        setErr("");
    };

    return (
        <div className="min-h-screen bg-sand-50 flex flex-col" data-testid="ai-chat-page">
            <Navbar />
            <main className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-8 py-8 flex flex-col overflow-hidden max-h-[calc(100vh-4rem)]">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <div className="text-xs tracking-[0.2em] uppercase font-bold text-ink-400">Intelligence</div>
                        <h1 className="font-heading text-3xl tracking-tighter font-light text-ink-900 mt-1">
                            AI Financial <span className="italic text-brand">Advisor</span>
                        </h1>
                    </div>
                    <button 
                        onClick={clearChat}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-sand-200 text-ink-600 hover:text-red-600 rounded-sm text-xs transition"
                        title="Clear conversation"
                    >
                        <Trash size={14} /> Clear Chat
                    </button>
                </div>

                {/* Chat Container */}
                <div className="flex-1 bg-white border border-sand-200 rounded-sm flex flex-col overflow-hidden shadow-sm">
                    {/* Message Area */}
                    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-sand-50/30 flex flex-col">
                        {messages.map((msg, index) => (
                            <div 
                                key={index} 
                                className={`flex gap-3 max-w-[75%] ${
                                    msg.sender === "user" ? "self-end" : "self-start"
                                }`}
                            >
                                <div className={`p-4 text-sm leading-relaxed border shadow-sm ${
                                    msg.sender === "user" 
                                        ? "bg-brand text-white border-brand rounded-2xl rounded-tr-sm" 
                                        : "bg-white border-sand-200 text-ink-800 rounded-2xl rounded-tl-sm"
                                }`}>
                                     {msg.sender === "user" ? (
                                         <div className="whitespace-pre-line">{msg.text}</div>
                                     ) : (
                                         <div 
                                             className="prose prose-sm max-w-none text-left text-ink-800" 
                                             dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(parseMarkdown(msg.text)) }} 
                                         />
                                     )}
                                    <span className={`block text-[10px] mt-2 font-mono ${
                                        msg.sender === "user" ? "text-white/70 text-right" : "text-ink-400"
                                    }`}>
                                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>
                        ))}

                        {loading && (
                            <div className="flex gap-3 max-w-[80%] self-start">
                                <div className="p-4 rounded-2xl rounded-tl-sm border bg-white border-sand-200 text-sm text-ink-500 flex items-center gap-2 shadow-sm">
                                    <span className="h-2 w-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                                    <span className="h-2 w-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                                    <span className="h-2 w-2 bg-ink-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
                                </div>
                            </div>
                        )}
                        
                        {err && (
                            <div className="text-sm text-alertwarn-text bg-alertwarn-bg p-3 rounded-sm">
                                {err}
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Quick Prompts */}
                    {messages.length === 1 && (
                        <div className="px-4 py-3 bg-sand-50/50 border-t border-sand-100 flex flex-wrap gap-2">
                            <span className="text-xs text-ink-400 flex items-center gap-1 w-full mb-1">
                                <Sparkle size={12} /> Try asking:
                            </span>
                            {[
                                "Analyze my current spending habits",
                                "Provide tips to cut down food expenses",
                                "Create a budget plan based on my transactions"
                            ].map((p, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleQuickPrompt(p)}
                                    className="text-xs px-3 py-1.5 bg-white border border-sand-200 text-ink-600 hover:border-brand hover:text-brand rounded-sm transition"
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Input Field */}
                    <form onSubmit={handleSend} className="p-3 border-t border-sand-200 bg-white flex gap-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask about your budget, transactions, or saving tips..."
                            className="flex-1 h-11 px-4 bg-sand-50 border border-sand-200 rounded-sm focus:border-brand focus:bg-white focus:ring-1 focus:ring-brand outline-none text-sm"
                            disabled={loading}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || loading}
                            className="h-11 w-11 inline-flex items-center justify-center bg-brand hover:bg-brand-hover disabled:bg-sand-300 text-white rounded-sm transition"
                        >
                            <PaperPlaneRight size={18} weight="bold" />
                        </button>
                    </form>
                </div>
            </main>
        </div>
    );
}
