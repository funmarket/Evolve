export const closeReasons = ['copied','abandoned','unsuccessful','withdrawn'] as const;
export type CloseReason = typeof closeReasons[number];
export type ForgeState = 'draft'|'closed'|'archived';
export type Objective = Readonly<{label:string;done:boolean}>;
export type TeamPlaceholder = Readonly<{name:string;role:string}>;
export type LifecycleAction = {action:'close';reason:CloseReason}|{action:'archive'};

export function hasOnly(row:unknown, keys:string[]): row is Record<string,unknown> {
  return !!row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).every(key=>keys.includes(key));
}

export function parseLifecycle(row:unknown): LifecycleAction|null {
  if (!hasOnly(row,['action','reason','expectedRevision'])) return null;
  if (row.action==='archive' && !Object.hasOwn(row,'reason')) return {action:'archive'};
  if (row.action==='close' && closeReasons.some(reason=>reason===row.reason)) {
    return {action:'close',reason:row.reason as CloseReason};
  }
  return null;
}

function text(value:unknown, max:number): string|null {
  if (typeof value!=='string') return null;
  const normalized=value.trim();
  return normalized && [...normalized].length<=max && !/[\u0000-\u001f\u007f]/u.test(normalized) ? normalized : null;
}

export function readObjectives(value:unknown): Objective[]|undefined|null {
  if (value===undefined) return undefined;
  if (!Array.isArray(value) || value.length>8) return null;
  const items:Objective[]=[];
  for (const row of value) {
    if (!hasOnly(row,['label','done']) || typeof row.done!=='boolean') return null;
    const label=text(row.label,100);
    if (!label) return null;
    items.push({label,done:row.done});
  }
  return items;
}

export function readTeam(value:unknown): TeamPlaceholder[]|undefined|null {
  if (value===undefined) return undefined;
  if (!Array.isArray(value) || value.length>6) return null;
  const items:TeamPlaceholder[]=[];
  for (const row of value) {
    if (!hasOnly(row,['name','role'])) return null;
    const name=text(row.name,72), role=text(row.role,72);
    if (!name || !role) return null;
    items.push({name,role});
  }
  return items;
}

export function parseRevision(value:unknown):number|null {
  return typeof value==='number' && Number.isInteger(value) && value>=1 && value<2147483647 ? value : null;
}
