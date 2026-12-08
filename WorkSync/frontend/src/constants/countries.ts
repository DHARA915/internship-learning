// ISO 3166-1 alpha-2 codes; names come from the browser (Intl), so no big name list is shipped.
const CODES = 'AF AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR BN BG BF BI KH CM CA CV KY CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GU GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');

const names = new Intl.DisplayNames(['en'], { type: 'region' });
const pairs = CODES.map((code) => [names.of(code) ?? code, code] as const).sort((firstItem, secondItem) => firstItem[0].localeCompare(secondItem[0]));

/** Sorted country names for the Country dropdowns (the stored value is the name). */
export const COUNTRIES: string[] = pairs.map(([name]) => name);

/** Country name → ISO code (used to look up that country's states). */
export const COUNTRY_CODE: Record<string, string> = Object.fromEntries(pairs);
