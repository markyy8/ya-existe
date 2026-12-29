/** What catalogues write when they could not tell which licence it is. */
const UNKNOWN = /^(custom|see |other$|noassertion$|unknown$|unlicensed$)/i;

export function licenceText(licence) {
  if (!licence) return 'Sin licencia indicada';
  return UNKNOWN.test(licence) ? 'Licencia: revisar' : `Licencia ${licence}`;
}
