import React, { createContext, useContext, useEffect, useState } from "react"

export type ShowcaseTab = "workbench" | "agentic-lab" | "ax-patterns" | "tokens" | "specs"
export type ThemeMode = "light" | "dark"

const VALID_TABS: readonly ShowcaseTab[] = [
  "workbench",
  "agentic-lab",
  "ax-patterns",
  "tokens",
  "specs",
]

function readTabFromUrl(): ShowcaseTab {
  if (typeof window === "undefined") return "workbench"
  const param = new URLSearchParams(window.location.search).get("tab") as ShowcaseTab | null
  if (param && VALID_TABS.includes(param)) return param
  return "workbench"
}

interface ShowcaseContextValue {
  activeTab: ShowcaseTab
  setActiveTab: (tab: ShowcaseTab, hash?: string) => void
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
}

const ShowcaseContext = createContext<ShowcaseContextValue | undefined>(undefined)

export function ShowcaseProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTabState] = useState<ShowcaseTab>(readTabFromUrl)

  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("ads-theme") as ThemeMode | null
      if (stored === "light" || stored === "dark") return stored
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
    }
    return "dark"
  })

  function setActiveTab(tab: ShowcaseTab, hash = "") {
    setActiveTabState(tab)
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.hash = hash
      if (tab === "workbench") {
        url.searchParams.delete("tab")
      } else {
        url.searchParams.set("tab", tab)
      }
      if (url.toString() !== window.location.href) {
        history.pushState({ tab }, "", url.toString())
      }
    }
  }

  useEffect(() => {
    function handlePopState() {
      setActiveTabState(readTabFromUrl())
    }
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (theme === "dark") {
      root.classList.add("dark")
    } else {
      root.classList.remove("dark")
    }
    localStorage.setItem("ads-theme", theme)
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"))
  }

  return (
    <ShowcaseContext.Provider
      value={{
        activeTab,
        setActiveTab,
        theme,
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ShowcaseContext.Provider>
  )
}

export function useShowcase() {
  const context = useContext(ShowcaseContext)
  if (!context) {
    throw new Error("useShowcase must be used within a ShowcaseProvider")
  }
  return context
}
