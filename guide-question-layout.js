// Render the original private guide without publishing any of its text.
// Most relances follow the relevant answer; the authored ECO5063 guides
// put several integrative/cross-topic relances in a later subsection.
// Remap those only when the complete anchor pattern matches the guide.
const authoredRelances = {
 1:{anchors:[null,'Q1','Q2'],targets:['Q1','Q1','Q3']},
 2:{anchors:['Q4','Q5','Q7'],targets:['Q4','Q5','Q6']},
 3:{anchors:['Q8'],targets:['Q12']},
 8:{anchors:['Q9','Q9'],targets:['Q9','Q4']}
};
export function splitPanelGuide(panel){
 const answers=panel.blocks.filter(b=>b.type==='answer').sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
 const ids=new Set(answers.map(b=>b.id));
 const groups=[];let group={heading:null,text:[],anchor:null},anchor=null;
 const flush=()=>{if(group.text.length)groups.push(group);};
 for(const b of panel.blocks){
  if(b.type==='heading'){
   flush();group={heading:b.titleLatex,text:[],anchor};
  }else if(b.type==='answer'){
   flush();anchor=b.id;group={heading:group.heading,text:[],anchor};
  }else if(b.type==='text'){
   group.text.push(b);
  }
 }
 flush();
 const relances=groups.filter(g=>/^Relance(?:s)?\b/i.test(g.heading||''));
 const context=groups.filter(g=>!relances.includes(g));
 const pattern=authoredRelances[panel.panel];
 const known=pattern&&relances.length===pattern.anchors.length&&relances.every((g,i)=>g.anchor===pattern.anchors[i])&&pattern.targets.every(q=>ids.has(q));
 const byQuestion=new Map(answers.map(a=>[a.id,[]])),unassigned=[];
 for(const [i,g] of relances.entries()){
  const target=known?pattern.targets[i]:g.anchor;
  if(byQuestion.has(target))byQuestion.get(target).push(g);
  else unassigned.push(g);
 }
 return {answers,byQuestion,context,unassigned};
}
