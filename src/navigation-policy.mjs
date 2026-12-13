function searchMatches(haystack,query){const words=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);const source=String(haystack).toLowerCase();return words.every(w=>source.includes(w))}

function cleanPins(input,allowed){if(!Array.isArray(input))return [];return [...new Set(input.filter(x=>typeof x==="string"&&allowed.has(x)))].slice(0,24)}
export {searchMatches,cleanPins};
