/**
 * Lightweight, XSS-safe Markdown-to-HTML renderer for case study content and live previews.
 */
window.renderSafeMarkdown = function renderSafeMarkdown(markdown) {
  const raw = String(markdown || '').trim();
  if (!raw) return '<p>No case study details added yet.</p>';

  const escapeHtml = (str) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatInline = (text) => {
    let out = escapeHtml(text);
    out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return out;
  };

  const lines = raw.split(/\r?\n/);
  const html = [];
  let inList = false;
  let paragraphBuf = [];

  const flushParagraph = () => {
    if (paragraphBuf.length > 0) {
      html.push('<p>' + formatInline(paragraphBuf.join(' ')) + '</p>');
      paragraphBuf = [];
    }
  };

  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      closeList();
      continue;
    }
    if (trimmed === '---' || trimmed === '***') {
      flushParagraph();
      closeList();
      html.push('<hr>');
      continue;
    }
    if (trimmed.startsWith('### ')) {
      flushParagraph();
      closeList();
      html.push('<h3>' + formatInline(trimmed.slice(4)) + '</h3>');
      continue;
    }
    if (trimmed.startsWith('## ')) {
      flushParagraph();
      closeList();
      html.push('<h2>' + formatInline(trimmed.slice(3)) + '</h2>');
      continue;
    }
    if (trimmed.startsWith('# ')) {
      flushParagraph();
      closeList();
      html.push('<h2>' + formatInline(trimmed.slice(2)) + '</h2>');
      continue;
    }
    if (trimmed.startsWith('> ')) {
      flushParagraph();
      closeList();
      html.push('<blockquote>' + formatInline(trimmed.slice(2)) + '</blockquote>');
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      flushParagraph();
      if (!inList) {
        html.push('<ul>');
        inList = true;
      }
      html.push('<li>' + formatInline(trimmed.slice(2)) + '</li>');
      continue;
    }

    closeList();
    paragraphBuf.push(trimmed);
  }

  flushParagraph();
  closeList();
  return html.join('\n');
};
