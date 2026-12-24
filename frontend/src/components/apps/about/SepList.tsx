import React from "react";

/**
 * SepList - an inline run of items separated by commas.
 *
 * The comma is part of each item's text (so it reads and copies as a plain
 * sentence), and a line only ever breaks between items, after a comma, never
 * inside one ("Framer / Motion"). See .about-seplist.
 */

export function SepList({
  items,
  className,
}: {
  items: readonly string[];
  className?: string;
}) {
  return (
    <ul className={`about-seplist ${className ?? ""}`}>
      {items.map((item, i) => (
        <li key={item}>
          {item}
          {i < items.length - 1 ? "," : ""}
        </li>
      ))}
    </ul>
  );
}
