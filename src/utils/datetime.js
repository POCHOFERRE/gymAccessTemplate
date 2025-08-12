export const toDate = (v)=> v?.toDate ? v.toDate() : (v instanceof Date ? v : new Date(v))
export const fmt = (d)=> new Intl.DateTimeFormat('es-AR',{ dateStyle:'medium', timeStyle:'short'}).format(d)
