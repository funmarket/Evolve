export type GigsView = 'work'|'talent';
export function getGigsView(value:string|null):GigsView { return value==='talent'?'talent':'work'; }
export function gigsHref(view:GigsView) { return view==='talent'?'/gigs?view=talent':'/gigs'; }
