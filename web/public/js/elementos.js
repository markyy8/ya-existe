/** Small pieces every part of the page uses. Text only: most of what is shown was written by strangers. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

/** The address when it is a real https one. Anything else is not turned into a link. */
export function https(url) {
  const parsed = typeof url === 'string' && URL.canParse(url) ? new URL(url) : undefined;
  return parsed?.protocol === 'https:' ? parsed.href : undefined;
}

export function link(url, textContent, className = '') {
  return el('a', { href: url, target: '_blank', rel: 'noopener', textContent, className });
}

/** A link when the address can be trusted, and plain text otherwise. */
export function linkOrText(url, text) {
  const safe = https(url);
  return safe ? link(safe, text) : String(text);
}

export function copyButton(text, label, done = 'Copiado') {
  const button = el('button', { type: 'button', textContent: label });
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = done;
    } catch {
      button.textContent = 'No se pudo copiar';
    }
    setTimeout(() => (button.textContent = label), 2500);
  };
  return button;
}
