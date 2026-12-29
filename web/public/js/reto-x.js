/** People from the same challenge who are working on something close to the idea. */
import { el, githubRepo, https, icon, link, linkOrText, projectLinks } from './elementos.js';

/** Keeps whoever has a name and a user that can exist on X: the rest cannot be linked. */
function valid(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((project) => ({ ...project, user: String(project?.user ?? '').replace(/^@/, '') }))
    .filter(({ name, user }) => name && /^\w{1,15}$/.test(user));
}

/** Only worth saying when it cannot be used yet. */
const NOT_YET = { 'en desarrollo': 'En desarrollo', 'lista de espera': 'Lista de espera', 'no responde': 'Su web no responde' };

function person({ name, user, url, summary, post, repo, status }) {
  // Their post is the natural place to answer.
  const talk = Object.assign(link(https(post) ?? `https://x.com/${user}`, '', 'talk'), { ariaLabel: `Hablar con @${user} en X` });
  talk.append(icon('x'), `@${user}`);
  return el('li', {},
    el('div', {},
      el('div', { className: 'name' },
        el('h3', {}, linkOrText(url, name)),
        NOT_YET[status] && el('span', { className: 'tag old', textContent: NOT_YET[status] }),
      ),
      summary && el('p', { textContent: summary }),
      projectLinks({ name, repo: githubRepo(repo) ?? githubRepo(url) }),
    ),
    talk,
  );
}

/** Nothing at all when there is nobody: the field is optional in the API. */
export function retoBlock(list) {
  const people = valid(list);
  if (!people.length) return undefined;
  return el('section', { className: 'reto' },
    el('h2', { textContent: 'También en el Reto X' }),
    el('ul', {}, ...people.map(person)),
  );
}
