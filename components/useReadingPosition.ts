"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Position } from "@/lib/positions";

function ratio(value: number, range: number) {
  return range > 0 ? Math.max(0, Math.min(1, value / range)) : 0;
}

function measure(node: HTMLElement, state: Position) {
  if (!node.clientHeight) return state;
  const horizontal = ratio(node.scrollLeft, node.scrollWidth - node.clientWidth);
  if (!state.text_mode) {
    return { ...state, horizontal, fraction: ratio(node.scrollTop, node.scrollHeight - node.clientHeight) };
  }
  const items = node.querySelectorAll(".doc-text p");
  if (!items.length) return state;
  const top = node.getBoundingClientRect().top;
  let low = 0;
  let high = items.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (items[middle].getBoundingClientRect().bottom <= top) low = middle + 1;
    else high = middle;
  }
  const box = items[low].getBoundingClientRect();
  return { ...state, paragraph: low, horizontal, fraction: ratio(top - box.top, box.height) };
}

function restore(node: HTMLElement, state: Position) {
  if (state.text_mode) {
    const item = node.querySelectorAll(".doc-text p")[state.paragraph];
    if (!item || (!state.paragraph && !state.fraction)) node.scrollTop = 0;
    else {
      const box = item.getBoundingClientRect();
      node.scrollTop += box.top - node.getBoundingClientRect().top + state.fraction * box.height;
    }
  } else node.scrollTop = state.fraction * (node.scrollHeight - node.clientHeight);
  node.scrollLeft = state.horizontal * (node.scrollWidth - node.clientWidth);
}

export function useReadingPosition(id: string, frame: RefObject<HTMLDivElement | null>,
  initial: Position | null | undefined, text: boolean, page: number, zoom: number) {
  const [failed, setFailed] = useState(initial === undefined);
  const current = useRef<Position>(initial ?? { page, zoom, text_mode: text, paragraph: 0, fraction: 0, horizontal: 0 });
  const markChanged = useRef<(() => void) | null>(null);
  const pending = useRef(true);

  function ready() {
    if (!frame.current || !pending.current) return;
    restore(frame.current, current.current);
    pending.current = false;
  }

  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const old = current.current;
    const reset = old.text_mode !== text || old.page !== page;
    current.current = { ...old, page, zoom, text_mode: text,
      ...(reset ? { paragraph: 0, horizontal: 0, fraction: 0 } : {}) };
    pending.current = true;
    markChanged.current?.();
    if (text || (!reset && node.querySelector<HTMLImageElement>("img")?.complete)) {
      restore(node, current.current);
      pending.current = false;
    }
    else if (reset) node.scrollTo(0, 0);
    return () => {
      if (!pending.current && node.isConnected) current.current = measure(node, current.current);
    };
  }, [text, page, zoom, frame]);

  useEffect(() => {
    const node = frame.current;
    if (!node || initial === undefined) return;
    let timer: number | undefined;
    let active = true;
    let last = 0;
    const save = (closed: boolean) => {
      clearTimeout(timer);
      timer = undefined;
      if (!pending.current && node.isConnected) current.current = measure(node, current.current);
      const stamp = Math.max(last + 1, Date.now());
      last = stamp;
      fetch("/api/positions", {
        method: "POST", headers: { "content-type": "application/json" }, keepalive: closed,
        body: JSON.stringify({ ...current.current, id, at: new Date(stamp).toISOString(), closed }),
      }).then((res) => {
        if (active && last === stamp) setFailed(!res.ok);
        if (closed && res.ok) window.dispatchEvent(new Event("yaad-progress"));
      }).catch(() => { if (active && last === stamp) setFailed(true); });
    };
    const changed = () => {
      if (timer === undefined) timer = window.setTimeout(() => save(false), 1500);
    };
    const close = () => save(true);
    const visibility = () => save(document.hidden);
    markChanged.current = changed;
    changed();
    node.addEventListener("scroll", changed, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", close);
    return () => {
      active = false;
      markChanged.current = null;
      node.removeEventListener("scroll", changed);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", close);
      close();
    };
  }, [id, frame, initial]);

  return { ready, failed: failed || initial === undefined };
}
