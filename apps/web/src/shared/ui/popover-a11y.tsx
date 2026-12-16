"use client";

import { useEffect } from "react";

/**
 * Fills in what the browser's popover leaves to us: `aria-expanded` on the
 * button that opens it, and moving focus to the panel's first control (the
 * one marked `data-autofocus`) when it opens. Focus going back to the button
 * on close is done by the browser. It also closes the panel when a link in
 * it is followed: the header lives in the layout, so after a client-side
 * navigation the panel would otherwise stay open over the new page.
 * Renders nothing; without JavaScript the popover still opens and closes,
 * and a link loads a whole new page, which closes it too.
 */
export function PopoverA11y({
  panelId,
  buttonId,
}: {
  panelId: string;
  buttonId: string;
}) {
  useEffect(() => {
    const panel = document.getElementById(panelId);
    const button = document.getElementById(buttonId);
    if (!panel || !button) return;

    const onToggle = (event: Event) => {
      const open = (event as ToggleEvent).newState === "open";
      button.setAttribute("aria-expanded", String(open));
      if (open) panel.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest("a[href]")) panel.hidePopover();
    };
    panel.addEventListener("toggle", onToggle);
    panel.addEventListener("click", onClick);
    return () => {
      panel.removeEventListener("toggle", onToggle);
      panel.removeEventListener("click", onClick);
    };
  }, [panelId, buttonId]);

  return null;
}
