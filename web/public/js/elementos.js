/** Small pieces every part of the page uses. Text only: most of what is shown was written by strangers. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

/** Drawn by css/iconos.css. Next to it goes a text, visible or only for whoever hears the page. */
export const icon = (name) => el('span', { className: `i i-${name}`, ariaHidden: 'true' });
export const heard = (textContent) => el('span', { className: 'sr', textContent });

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
export function projectLinks({ name, homepage, repo, showCode = true, canJoin = true, openIssues }) {
  const site = https(homepage);
  const to = (url, sign, text, label = text) => {
    const a = Object.assign(link(url, ''), { ariaLabel: `${label}: ${name}`, title: label });
    a.append(icon(sign), text);
    return a;
  };
  const links = [
    site && site !== repo && to(site, 'out', 'Web', 'Abrir web'),
    repo && showCode && to(repo, 'github', 'Código', 'Ver código'),
    repo && canJoin && to(`${repo}/issues`, 'join', 'Colaborar', openIssues ? `Colaborar (${openIssues} temas abiertos)` : 'Colaborar'),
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

/** The same with an icon in place of the words. */
export function copyIcon(text, label, sign = 'copy') {
  const mark = icon(sign);
  const button = el('button', { type: 'button', className: 'icon', title: label, ariaLabel: label }, mark);
  const say = (words, name) => {
    button.ariaLabel = button.title = words;
    mark.className = `i i-${name}`;
  };
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      say('Copiado', 'check');
    } catch {
      say('No se pudo copiar', sign);
    }
    setTimeout(() => say(label, sign), 2500);
  };
  return button;
}
