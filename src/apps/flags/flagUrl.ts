/** Where a country's flag is: public/flags/<code>.svg (flag-icons, MIT, see public/flags/LICENSE) */
export const flagUrl = (code: string) => `${import.meta.env.BASE_URL}flags/${code}.svg`
