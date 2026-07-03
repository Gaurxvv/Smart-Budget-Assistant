import React, { useState, useRef, useEffect } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";

export default function CustomSelect({ value, onChange, options, placeholder = "Select option", className = "", btnClassName = "" }) {
    const [isOpen, setIsOpen] = useState(false);
    const [focusedIndex, setFocusedIndex] = useState(-1);
    const containerRef = useRef(null);
    const buttonRef = useRef(null);
    const optionsRefs = useRef([]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Handle dropdown open/close focus resets
    useEffect(() => {
        if (!isOpen) {
            setFocusedIndex(-1);
        } else {
            // Find current selected option index to focus first
            const selectedIdx = options.findIndex(o => o.value === value);
            setFocusedIndex(selectedIdx >= 0 ? selectedIdx : 0);
        }
    }, [isOpen, options, value]);

    // Handle options focus updating DOM focus
    useEffect(() => {
        if (isOpen && focusedIndex >= 0 && optionsRefs.current[focusedIndex]) {
            optionsRefs.current[focusedIndex].focus();
        }
    }, [focusedIndex, isOpen]);

    const handleKeyDown = (e) => {
        switch (e.key) {
            case "Escape":
                setIsOpen(false);
                buttonRef.current?.focus();
                e.preventDefault();
                break;
            case "ArrowDown":
                if (!isOpen) {
                    setIsOpen(true);
                } else {
                    setFocusedIndex((prev) => (prev + 1) % options.length);
                }
                e.preventDefault();
                break;
            case "ArrowUp":
                if (!isOpen) {
                    setIsOpen(true);
                } else {
                    setFocusedIndex((prev) => (prev - 1 + options.length) % options.length);
                }
                e.preventDefault();
                break;
            default:
                break;
        }
    };

    const handleOptionKeyDown = (e, opt, idx) => {
        switch (e.key) {
            case "Escape":
                setIsOpen(false);
                buttonRef.current?.focus();
                e.preventDefault();
                break;
            case "ArrowDown":
                setFocusedIndex((idx + 1) % options.length);
                e.preventDefault();
                break;
            case "ArrowUp":
                setFocusedIndex((idx - 1 + options.length) % options.length);
                e.preventDefault();
                break;
            case "Enter":
            case " ":
                onChange(opt.value);
                setIsOpen(false);
                buttonRef.current?.focus();
                e.preventDefault();
                break;
            case "Tab":
                setIsOpen(false);
                break;
            default:
                break;
        }
    };

    const selectedOption = options.find(o => o.value === value);

    return (
        <div ref={containerRef} className={`relative ${className}`} onKeyDown={handleKeyDown}>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className={`w-full h-11 px-3 bg-white border border-sand-300 rounded-sm text-sm text-ink-700 hover:border-brand focus:border-brand focus:ring-1 focus:ring-brand outline-none flex items-center justify-between transition-all cursor-pointer ${btnClassName}`}
            >
                <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
                <CaretDown size={14} className={`text-ink-400 flex-shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && (
                <div 
                    role="listbox" 
                    className="absolute left-0 mt-1 w-full rounded-sm bg-white border border-sand-200 shadow-lg z-50 py-1 max-h-60 overflow-y-auto outline-none"
                >
                    {options.map((opt, idx) => (
                        <button
                            ref={el => optionsRefs.current[idx] = el}
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={value === opt.value}
                            onClick={() => {
                                onChange(opt.value);
                                setIsOpen(false);
                                buttonRef.current?.focus();
                            }}
                            onKeyDown={(e) => handleOptionKeyDown(e, opt, idx)}
                            className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-sand-50 outline-none focus:bg-sand-100 transition-colors ${
                                value === opt.value ? "bg-sand-50 font-semibold text-brand" : "text-ink-700"
                            } ${focusedIndex === idx ? "bg-sand-50" : ""}`}
                        >
                            <span className="truncate">{opt.label}</span>
                            {value === opt.value && <Check size={14} className="text-brand flex-shrink-0 ml-2" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
