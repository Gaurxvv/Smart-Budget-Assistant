import { useNavigate, useLocation } from "react-router-dom";
import { Robot } from "@phosphor-icons/react";

export default function AIChatPopup() {
    const navigate = useNavigate();
    const location = useLocation();

    if (location.pathname === "/chat") {
        return null;
    }

    const goToChat = () => {
        navigate("/chat");
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-1 bg-[#F9F8F6]/95 backdrop-blur-xl border border-sand-200 rounded-full p-1 shadow-lg font-sans">
            <button
                onClick={goToChat}
                className="pl-3.5 pr-2.5 py-1.5 text-ink-800 hover:text-brand text-[11px] font-semibold tracking-wide transition duration-200"
            >
                Chat with AI Advisor
            </button>
            <button
                onClick={goToChat}
                className="h-8 w-8 bg-brand hover:bg-brand-hover text-white rounded-full flex items-center justify-center shadow-sm transition transform hover:scale-105 active:scale-95 duration-200"
                title="Chat with AI Advisor"
            >
                <Robot size={18} weight="duotone" />
            </button>
        </div>
    );
}
