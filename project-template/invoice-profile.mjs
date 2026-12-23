// Shared by the owner editor and server. Issued invoices keep a copy.
// Starting details follow Project Settings C70 and C72 in the master workbook.
export const defaultInvoiceProfile=Object.freeze({
  name:'Life Build Canada Inc.',hst:'775748213',address:'',instructions:''
});

export function invoiceProfile(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Check the billing details.');
  const limits={name:120,hst:24,address:300,instructions:1200};
  const result={};
  for(const [key,max] of Object.entries(limits)){
    const value=input[key]??'';
    if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))
      throw Error('Check the length and text of the billing details.');
    result[key]=value.replace(/\r\n?/g,'\n').trim();
  }
  if(!result.name)throw Error('Enter the legal payee.');
  if(result.name.includes('\n'))throw Error('Enter the legal payee on one line.');
  result.hst=result.hst.replace(/\s/g,'').toUpperCase();
  if(result.hst&&!/^\d{9}(?:RT\d{4})?$/.test(result.hst))
    throw Error('Use the recorded nine-digit HST number, with its RT account suffix if confirmed.');
  return result;
}
