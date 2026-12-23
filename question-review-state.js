// Public status labels; no guide or private answer content.
export const reviewLabels=Object.freeze({none:'Non abordée',revise:'À compléter',valid:'Validée'});
export function effectiveReview(mark,answer,team){
 if(!mark||mark.team!==team||!['valid','revise'].includes(mark.status))return 'none';
 return mark.status==='valid'&&(mark.revision!==(answer?.revision||0)||!answer?.text)?'revise':mark.status;
}
export function reviewChanged(mark,answer,team){
 return mark?.team===team&&mark.status==='valid'&&effectiveReview(mark,answer,team)==='revise';
}
