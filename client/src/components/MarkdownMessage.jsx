import React from 'react';

// Small, dependency-free Markdown renderer for chat replies.
// It builds React elements only, so raw HTML in a reply is shown as text.

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;

function renderInline(text, keyPrefix) {
  const nodes = [];
  const parts = String(text).split(INLINE_PATTERN);
  parts.forEach((part, index) => {
    if (!part) return;
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(<strong key={key}>{renderInline(part.slice(2, -2), key)}</strong>);
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(<code key={key}>{part.slice(1, -1)}</code>);
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(<em key={key}>{renderInline(part.slice(1, -1), key)}</em>);
    } else {
      const lines = part.split('\n');
      lines.forEach((line, lineIndex) => {
        if (lineIndex > 0) nodes.push(<br key={`${key}-br-${lineIndex}`} />);
        if (line) nodes.push(<React.Fragment key={`${key}-t-${lineIndex}`}>{line}</React.Fragment>);
      });
    }
  });
  return nodes;
}

function parseMarkdown(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    blocks.push(list);
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2].trim() });
      continue;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    const ordered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(ordered[2]);
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushParagraph();
  flushList();
  return blocks;
}

function renderBlock(block, index) {
  if (block.type === 'heading') {
    const Tag = `h${Math.min(Math.max(block.level, 1), 4)}`;
    return <Tag key={`b-${index}`}>{renderInline(block.text, `b-${index}`)}</Tag>;
  }
  if (block.type === 'ul') {
    return (
      <ul key={`b-${index}`}>
        {block.items.map((item, itemIndex) => (
          <li key={`b-${index}-i-${itemIndex}`}>{renderInline(item, `b-${index}-i-${itemIndex}`)}</li>
        ))}
      </ul>
    );
  }
  if (block.type === 'ol') {
    return (
      <ol key={`b-${index}`}>
        {block.items.map((item, itemIndex) => (
          <li key={`b-${index}-i-${itemIndex}`}>{renderInline(item, `b-${index}-i-${itemIndex}`)}</li>
        ))}
      </ol>
    );
  }
  return <p key={`b-${index}`}>{renderInline(block.text, `b-${index}`)}</p>;
}

export function MarkdownMessage({ text }) {
  const blocks = parseMarkdown(text);
  return <div className="markdown-body">{blocks.map(renderBlock)}</div>;
}
