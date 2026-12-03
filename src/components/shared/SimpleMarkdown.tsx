import React from 'react';

interface SimpleMarkdownProps {
  content: string;
  className?: string;
}

/** Render các định dạng inline nhẹ: **in đậm**, *in nghiêng*, `code` */
function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\*[^*\n]+?\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={keyIdx++} className="font-semibold text-amber-100">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-slate-900/90 text-amber-300 font-mono text-xs border border-slate-700/60"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={keyIdx++} className="italic text-slate-300">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

/**
 * Bộ hiển thị Markdown nhẹ thuần React (không phụ thuộc thư viện ngoài),
 * tối ưu cho bố cục bài luận giải & hội thoại của Đại Sư Tử Vi AI.
 */
const SimpleMarkdown: React.FC<SimpleMarkdownProps> = ({ content, className = '' }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Đường kẻ phân tách
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={blockKey++} className="border-slate-700/70 my-3" />);
      i++;
      continue;
    }

    // Tiêu đề (###, ##, #)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const cls =
        level === 1
          ? 'text-base font-bold text-amber-300 mt-3 mb-1.5'
          : level === 2
          ? 'text-[15px] font-bold text-amber-300 mt-3 mb-1.5'
          : 'text-sm font-bold text-amber-300 mt-3 mb-1.5 border-b border-amber-500/20 pb-1';
      blocks.push(
        <div key={blockKey++} className={cls}>
          {renderInline(headingText)}
        </div>
      );
      i++;
      continue;
    }

    // Khung trích dẫn (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={blockKey++}
          className="border-l-2 border-amber-400/70 bg-amber-500/10 px-3 py-2 rounded-r-lg text-xs text-amber-100 my-2 space-y-1"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Danh sách gạch đầu dòng (-, •, *)
    if (/^[-•*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blockKey++} className="list-disc pl-5 space-y-1.5 my-2 text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Danh sách đánh số (1., 2., ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={blockKey++} className="list-decimal pl-5 space-y-1.5 my-2 text-slate-200">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Đoạn văn thông thường: gom các dòng liên tiếp không thuộc block đặc biệt
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        /^(-{3,}|\*{3,})$/.test(cur) ||
        /^#{1,3}\s+/.test(cur) ||
        cur.startsWith('>') ||
        /^[-•*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i++;
    }
    blocks.push(
      <p key={blockKey++} className="leading-relaxed my-1.5 text-slate-200">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className={`space-y-1 break-words ${className}`}>{blocks}</div>;
};

export default SimpleMarkdown;
