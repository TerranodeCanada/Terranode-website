// These values are also validated when replaying changes in the Hub.
// The short category labels follow model.categories, in order.
export const jobCategories=['Site prep','Concrete','Framing','Plumbing','Electrical','Drywall','Tile','Doors','HVAC',
  'HVAC trim','Plumb trim','Elec trim','Painting','Flooring','Fire','Bath','Cabinetry','Lights','Equipment','Cleaning',
  'Additional','Custom 1','Custom 2'];
export const taskStates=['Planned','In progress','Complete'];
export const orderStates=['To order','Ordered','Received'];
export const formTypes=['inquiry','vendor','contact','site','purchase','change'];
export const quoteModes=new Map([['Item + price','Show price'],['Item only','Hide price'],['Category only','Hide line'],['Excluded','Exclude']]);
export const scopeOptions=['All','1','2','3','4'];
