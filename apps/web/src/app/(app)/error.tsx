"use client";

// A crash in a page of this group: the same screen as ../error.tsx, but this
// boundary sits inside (app)/layout.tsx, so the header and its menu stay.
export { default } from "@/app/error";
