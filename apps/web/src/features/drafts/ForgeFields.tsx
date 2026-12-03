import type {Objective,TeamPlaceholder} from './draftApi.ts';
import type {forgeCopy} from './forgeCopy.ts';

type Props={
  copy:ReturnType<typeof forgeCopy>;
  objectives:Objective[];
  setObjectives:(items:Objective[])=>void;
  team:TeamPlaceholder[];
  setTeam:(items:TeamPlaceholder[])=>void;
  disabled:boolean;
};
export function ForgeFields({copy:c,objectives,setObjectives,team,setTeam,disabled}:Props) {
  return <>
    <fieldset className="forge-panel" disabled={disabled}>
      <legend>{c.objectives}</legend>
      {objectives.map((item,i)=><div key={i} className="forge-row">
        <label>{c.objective} {i+1}<input dir="auto" maxLength={100} required value={item.label}
          onChange={e=>setObjectives(objectives.map((o,j)=>j===i?{...o,label:e.target.value}:o))}/></label>
        <label className="forge-checkbox"><input type="checkbox" checked={item.done}
          onChange={e=>setObjectives(objectives.map((o,j)=>j===i?{...o,done:e.target.checked}:o))}/>{c.done}</label>
        <button type="button" className="ui-pill" onClick={()=>setObjectives(objectives.filter((_,j)=>j!==i))}>{c.remove}</button>
      </div>)}
      {objectives.length<8 && <button type="button" className="ui-pill"
        onClick={()=>setObjectives([...objectives,{label:'',done:false}])}>{c.addObjective}</button>}
    </fieldset>
    <fieldset className="forge-panel" disabled={disabled}>
      <legend>{c.team}</legend>
      <p>{c.teamNote}</p>
      {team.map((person,i)=><div key={i} className="forge-row">
        <label>{c.placeholder} {i+1}<input dir="auto" maxLength={72} required value={person.name}
          onChange={e=>setTeam(team.map((m,j)=>j===i?{...m,name:e.target.value}:m))}/></label>
        <label>{c.role} {i+1}<input dir="auto" maxLength={72} required value={person.role}
          onChange={e=>setTeam(team.map((m,j)=>j===i?{...m,role:e.target.value}:m))}/></label>
        <button type="button" className="ui-pill" onClick={()=>setTeam(team.filter((_,j)=>j!==i))}>{c.remove}</button>
      </div>)}
      {team.length<6 && <button type="button" className="ui-pill"
        onClick={()=>setTeam([...team,{name:'',role:''}])}>{c.addPerson}</button>}
    </fieldset>
  </>;
}
