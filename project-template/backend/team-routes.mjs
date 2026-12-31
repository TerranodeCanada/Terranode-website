// Routes for the signed-in team. The public Projects link remains the portfolio.
export const dashboardPath='/admin/outreach';
export const teamHome=dashboard=>dashboard?dashboardPath:'/admin#operating-hub';
export const hubHash={
  project:'#projects',client:'#client-portfolio',vendor:'#vendor-portfolio',
  form:'#forms',admin:'#private-administration',security:'#security-activity'
};
export const hubPath=section=>'/admin'+hubHash[section];
export const dashboardViews=['Overview','Relationships','Drafts','Outreach','Opportunities','Follow-ups','Library','Gmail','Activity','Reports'];

export function opensDashboard({hash,search},state){
  return !search&&(!hash||hash==='#operating-hub'&&!state?.hub);
}
