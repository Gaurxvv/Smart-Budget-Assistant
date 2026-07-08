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
        <div className="fixed bottom-6 right-6 z-50 flex items-center sm:gap-1 sm:bg-[#F9F8F6]/95 sm:backdrop-blur-xl sm:border sm:border-sand-200 rounded-full sm:p-1 sm:shadow-lg font-sans">
            <button
                onClick={goToChat}
                className="hidden sm:block pl-3.5 pr-2.5 py-1.5 text-ink-800 hover:text-brand text-[11px] font-semibold tracking-wide transition duration-200"
            >
                Chat with AI Advisor
            </button>
            <button
                onClick={goToChat}
                className="h-10 w-10 sm:h-8 sm:w-8 bg-brand hover:bg-brand-hover text-white rounded-full flex items-center justify-center shadow-md sm:shadow-sm transition transform hover:scale-105 active:scale-95 duration-200"
                title="Chat with AI Advisor"
            >
                <Robot size={20} className="sm:w-[18px] sm:h-[18px]" weight="duotone" />
            </button>
        </div>
    );
}
