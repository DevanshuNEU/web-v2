import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// The seven named sizes (tailwind.config.ts) are font sizes. Without this,
// tailwind-merge reads `text-ui` as a text color and drops it when a real
// color such as `text-text` follows it in the same cn() call.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "ui", "body", "lead", "title", "head", "name"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
