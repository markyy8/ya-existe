/** Adds a copy button to every command written in the page. */
import { copyButton } from './elementos.js';

for (const box of document.querySelectorAll('.copy')) {
  box.append(copyButton(box.textContent.trim(), 'Copiar'));
}
