// Keep the stored options stable. Visibility and inclusion are different rules.
const modes={
  'Show price':['Item + price','Eye'],
  'Hide price':['Item only','FileText'],
  'Hide line':['Category only','Layers3'],
  Exclude:['Excluded','Minus']
};

export function quoteDisplay(line,summaryOnly=false,amount){
  const mode=line.quote?line.detail:'Exclude';
  const visible=summaryOnly&&mode==='Show price'?'Hide price':mode;
  const [label,icon]=modes[visible];
  const price=!line.quote?'$0.00 in total':!amount?'Check price':
    amount+(visible==='Show price'?' shown':' in total');
  return {visible,label,icon,price};
}

// Totals-only quotes suppress all line prices. Keep the underlying preference
// when editing something else, so turning full detail back on is reversible.
export function displaySetting(selection,line,summaryOnly){
  return summaryOnly&&selection==='Hide price'&&line.detail==='Show price'?'Show price':selection;
}

export function displayChoices(summaryOnly,amount,group=false){
  const items=group?'items':'item';
  const included=amount?' · '+amount+' in total':' · check price';
  return [
    ...(summaryOnly?[]:[['Show price',group?'Show each price'+included:'Show item and '+(amount||'price')]]),
    ['Hide price','Show '+items+' only'+included],
    ['Hide line','Show category only'+included],
    ['Exclude','Exclude '+items+' · $0.00 in total']
  ];
}
