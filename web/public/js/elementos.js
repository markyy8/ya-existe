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

/** The repository an address belongs to, or nothing if it is not a GitHub project. */
export function githubRepo(url) {
  const [, repo] = https(url)?.match(/^https:\/\/(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)/) ?? [];
  return repo && `https://github.com/${repo.replace(/\.git$/, '')}`;
}

/** Where to go from a project. The name is in each label for whoever hears the links one by one. */
export function projectLinks({ name, homepage, repo, canJoin = true, openIssues }) {
  const site = https(homepage);
  const to = (url, text, label) => Object.assign(link(url, text), { ariaLabel: `${text}: ${label}` });
  const links = [
    site && site !== repo && to(site, 'Abrir web', name),
    repo && to(repo, 'Ver código', name),
    repo && canJoin && to(`${repo}/issues`, openIssues ? `Colaborar (${openIssues} temas abiertos)` : 'Colaborar', name),
  ].filter(Boolean);
  return links.length > 0 && el('p', { className: 'links' }, ...links);
}

/** A link when the address can be trusted, and plain text otherwise. */
export function linkOrText(url, text) {
  const safe = https(url);
  return safe ? link(safe, text) : String(text);
}

export function copyButton(text, label, done = 'Copiado') {
  const button = el('button', { type: 'button', textContent: label, ariaLive: 'polite' });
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
