import React from "react";
import { lifeItems } from "@/data/aboutMe";

/**
 * OutsideSection - "Outside code", kept short. Two columns when the window
 * is wide, one when narrow (.about-outside). lifeItems iconNames are not
 * rendered here (kept in data for other surfaces).
 */

export function OutsideSection() {
  return (
    <ul className="about-outside max-w-[68ch]">
      {lifeItems.map((item) => (
        <li key={item.title} className="flex flex-col gap-1">
          <span className="text-lead font-medium text-text">{item.title}</span>
          <span className="text-body text-text-secondary">{item.detail}</span>
        </li>
      ))}
    </ul>
  );
}
