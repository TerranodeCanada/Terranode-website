// Deployment settings only. Request data and staging credentials never select features.
export const liveOrigin='https://portal.terranode.ca';
export function productionFeatures(origin,env,production,portals,controlled=false){
  const live=production&&portals&&!controlled&&origin===liveOrigin&&
    env.OPERATIONS_MODE==='admin-production'&&env.PRODUCTION_INTAKE==='open';
  const on=key=>!!live&&env['PRODUCTION_'+key]==='on';
  const business=on('BUSINESS');
  return {sheets:on('SHEETS'),chat:on('PROJECT_CHAT'),business,mail:business&&on('BUSINESS_GMAIL')};
}
