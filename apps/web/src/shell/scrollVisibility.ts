type ScrollState={hidden:boolean;anchor:number};
export function nextNavVisibility(previous:ScrollState,position:number):ScrollState {
 const y=Math.max(0,position);
 if(y<=24)return {hidden:false,anchor:y};
 if(previous.hidden){
  if(y<previous.anchor-10)return {hidden:false,anchor:y};
  return {hidden:true,anchor:Math.max(previous.anchor,y)};
 }
 if(y>previous.anchor+16)return {hidden:true,anchor:y};
 return {hidden:false,anchor:Math.min(previous.anchor,y)};
}
