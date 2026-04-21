"use client";

import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/lib/theme-context";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="p-2 rounded-lg hover:bg-white/10 transition-colors"
    >
      {theme === "dark" ? (
        <Sun size={18} className="text-gray-300" />
      ) : (
        <Moon size={18} className="text-gray-600" />
      )}
    </button>
  );
}
