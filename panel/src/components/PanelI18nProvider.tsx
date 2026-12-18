"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import {
  PANEL_LANGUAGES,
  type PanelLang,
  normalizeLang,
  translatePanelText,
} from "@/lib/i18n";

const STORAGE_KEY = "apaz-panel-lang";

interface PanelI18nContextValue {
  lang: PanelLang;
  setLang: (next: PanelLang) => void;
}

const PanelI18nContext = createContext<PanelI18nContextValue>({
  lang: "fr",
  setLang: () => {},
});

export function usePanelI18n() {
  return useContext(PanelI18nContext);
}

const ATTRS = ["placeholder", "title", "aria-label"] as const;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE"]);

export function PanelI18nProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [lang, setLangState] = useState<PanelLang>("fr");
  const langRef = useRef<PanelLang>("fr");
  const origTextMap = useRef<WeakMap<Text, string>>(new WeakMap());
  const lastWrittenMap = useRef<WeakMap<Text, string>>(new WeakMap());
  const origAttrMap = useRef<WeakMap<Element, Record<string, string>>>(new WeakMap());

  const applyTextNode = useCallback((node: Text, activeLang: PanelLang) => {
    const val = node.nodeValue;
    if (!val || !val.trim()) return;
    const parent = node.parentElement;
    if (parent && (SKIP_TAGS.has(parent.tagName) || parent.closest("[data-no-i18n]"))) return;

    let orig = origTextMap.current.get(node);
    const lastWritten = lastWrittenMap.current.get(node);
    if (orig === undefined || (lastWritten !== undefined && val !== lastWritten && val !== orig)) {
      orig = val;
      origTextMap.current.set(node, orig);
    }
    const target = translatePanelText(orig, activeLang);
    if (val !== target) {
      lastWrittenMap.current.set(node, target);
      node.nodeValue = target;
    }
  }, []);

  const applyAttrs = useCallback((el: Element, activeLang: PanelLang) => {
    if (SKIP_TAGS.has(el.tagName) || el.closest("[data-no-i18n]")) return;
    let stored = origAttrMap.current.get(el);
    for (const attr of ATTRS) {
      const cur = el.getAttribute(attr);
      if (!cur) continue;
      if (!stored) {
        stored = {};
        origAttrMap.current.set(el, stored);
      }
      if (stored[attr] === undefined) stored[attr] = cur;
      const target = translatePanelText(stored[attr], activeLang);
      if (cur !== target) el.setAttribute(attr, target);
    }
  }, []);

  const applyTree = useCallback(
    (root: Node, activeLang: PanelLang) => {
      if (root.nodeType === Node.TEXT_NODE) {
        applyTextNode(root as Text, activeLang);
        return;
      }
      if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
      if (root.nodeType === Node.ELEMENT_NODE) {
        const el = root as Element;
        if (SKIP_TAGS.has(el.tagName) || el.closest("[data-no-i18n]")) return;
        applyAttrs(el, activeLang);
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        if (n.nodeType === Node.TEXT_NODE) applyTextNode(n as Text, activeLang);
        else if (n.nodeType === Node.ELEMENT_NODE) applyAttrs(n as Element, activeLang);
        n = walker.nextNode();
      }
    },
    [applyAttrs, applyTextNode]
  );

  // Initialize from ?lang= query param, localStorage, or browser language
  useEffect(() => {
    let initial: PanelLang = "fr";
    try {
      const params = new URLSearchParams(window.location.search);
      const qLang = params.get("lang");
      if (qLang) {
        initial = normalizeLang(qLang);
        localStorage.setItem(STORAGE_KEY, initial);
      } else {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) initial = normalizeLang(saved);
        else if (navigator.language) initial = normalizeLang(navigator.language);
      }
    } catch {
      initial = "fr";
    }
    langRef.current = initial;
    setLangState(initial);
  }, []);

  // Apply language to DOM + observe React updates
  useEffect(() => {
    langRef.current = lang;
    const meta = PANEL_LANGUAGES.find((l) => l.code === lang) ?? PANEL_LANGUAGES[0];
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;

    applyTree(document.body, lang);

    const observer = new MutationObserver((records) => {
      const current = langRef.current;
      for (const r of records) {
        if (r.type === "childList") {
          r.addedNodes.forEach((node) => applyTree(node, current));
        } else if (r.type === "characterData" && r.target.nodeType === Node.TEXT_NODE) {
          applyTextNode(r.target as Text, current);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang, pathname, applyTree, applyTextNode]);

  const setLang = useCallback((next: PanelLang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    setLangState(next);
  }, []);

  return (
    <PanelI18nContext.Provider value={{ lang, setLang }}>
      {children}
    </PanelI18nContext.Provider>
  );
}

export function LanguageSwitcher() {
  const { lang, setLang } = usePanelI18n();
  return (
    <div
      data-no-i18n
      className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2 py-1"
      aria-label="Language"
    >
      <Globe className="h-3.5 w-3.5 text-[#7dede5]" aria-hidden="true" />
      <select
        value={lang}
        onChange={(e) => setLang(normalizeLang(e.target.value))}
        aria-label="Choisir la langue / Choose language"
        className="max-w-[78px] cursor-pointer bg-transparent pr-1 text-xs font-semibold text-white outline-none sm:max-w-none"
      >
        {PANEL_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-[#081326] text-white">
            {l.short} · {l.label}
          </option>
        ))}
      </select>
    </div>
  );
}
