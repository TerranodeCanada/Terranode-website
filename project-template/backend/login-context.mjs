// The selected view is a hint. The server verifies the role and project.
export function loginContext(path,search){
  const params=new URLSearchParams(search);
  const next=params.get('next');
  const member=/^\/(client|vendor)(?:\/[\w-]{1,100})?$/.exec(next);
  if(member)return {role:member[1],next};
  if(next||params.has('failed'))return {role:path==='/portal/login'?'client':'team'};
  const role=params.get('role');
  return {role:['client','vendor','team'].includes(role)?role:path==='/portal/login'?'client':'team'};
}

export function memberDestination(context,role){
  if(role!=='vendor'&&role!=='client')throw Error('Choose a project portal.');
  return context.role===role&&context.next?context.next:'/'+role;
}
