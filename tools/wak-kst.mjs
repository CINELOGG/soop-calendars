// Korean time without depending on the runner's time zone.
export const kst=(ms=Date.now())=>new Date(ms+9*3600000).toISOString().slice(0,16).replace('T',' ');
export const kstMs=text=>Date.parse(text.replace(' ','T').padEnd(19,':00')+'+09:00');
