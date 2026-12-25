import React from 'react';

const URL_REGEX = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi;
const TRAILING_PUNCT_RE = /[.,;:!?"'\]}]+$/;

function splitTrailingPunctuation(raw) {
  let url = raw;
  let trailing = '';

  while (url.length > 0) {
    const punctMatch = url.match(TRAILING_PUNCT_RE);
    if (punctMatch) {
      trailing = punctMatch[0] + trailing;
      url = url.slice(0, -punctMatch[0].length);
      continue;
    }
    if (url.endsWith(')')) {
      const opens = (url.match(/\(/g) || []).length;
      const closes = (url.match(/\)/g) || []).length;
      if (closes > opens) {
        trailing = ')' + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { url, trailing };
}

function toSafeHref(url) {
  const candidate = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export default function LinkifiedText({ text, isDark = false }) {
  if (!text) return null;

  const nodes = [];
  let lastIndex = 0;
  let match;
  URL_REGEX.lastIndex = 0;

  while ((match = URL_REGEX.exec(text)) !== null) {
    const start = match.index;
    const rawMatch = match[0];

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const { url, trailing } = splitTrailingPunctuation(rawMatch);
    const href = toSafeHref(url);

    if (href) {
      nodes.push(
        <a
          key={`${start}-${href}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 break-all transition-colors ${
            isDark
              ? 'text-[#9EB6F2] hover:text-[#C8D8FF]'
              : 'text-[#6E5C38] hover:text-[#3F341E]'
          }`}
        >
          {url}
        </a>
      );
    } else {
      nodes.push(url);
    }

    if (trailing) {
      nodes.push(trailing);
    }

    lastIndex = start + rawMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes}</>;
}
