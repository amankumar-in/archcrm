const API='http://localhost:3100';
const PW=process.env.SITE_DEMO_PASSWORD; if(!PW) throw new Error('Set SITE_DEMO_PASSWORD (any long string; local demo database only)');
function client(){ let cookie=''; return async (path,opts={})=>{ const r=await fetch(API+path,{method:opts.method||'GET',headers:{'content-type':'application/json',origin:'http://localhost:5174',cookie},body:opts.json?JSON.stringify(opts.json):undefined}); const sc=r.headers.getSetCookie?.()||[]; if(sc.length) cookie=sc.map(c=>c.split(';')[0]).join('; '); const t=await r.text(); let j; try{j=JSON.parse(t)}catch{j=t}; if(!r.ok) throw new Error(path+' '+r.status+' '+t.slice(0,300)); return j; }; }
const owner=client();
await owner('/api/auth/sign-up/email',{method:'POST',json:{name:'Meera Kulkarni',email:'meera@kaarigar.example',password:PW}});
await owner('/api/workspaces',{method:'POST',json:{name:'Kaarigar Interiors',firmType:'interior_design',city:'Pune'}});
const roles=(await owner('/api/roles')).roles; const roleId=k=>roles.find(r=>r.key===k).id;
const team=[['Rahul Deshpande','rahul@kaarigar.example','sales'],['Ayesha Khan','ayesha@kaarigar.example','sales'],['Vikram Joshi','vikram@kaarigar.example','site_supervisor'],['Neha Bhat','neha@kaarigar.example','designer']];
for (const [name,email,rk] of team){ const inv=(await owner('/api/invitations',{method:'POST',json:{email,roleId:roleId(rk)}})).invitation; const c=client(); await c('/api/auth/sign-up/email',{method:'POST',json:{name,email,password:PW}}); await c('/api/invitations/by-token/'+inv.token+'/accept',{method:'POST',json:{}}); }
const members=(await owner('/api/members')).members; const mid=n=>members.find(m=>(m.name||m.user?.name||'').startsWith(n))?.userId||members.find(m=>(m.name||m.user?.name||'').startsWith(n))?.id;
console.log('members', members.map(m=>m.name||m.user?.name));
const day=(d,h=11)=>{const x=new Date();x.setDate(x.getDate()+d);x.setHours(h,0,0,0);return x.toISOString();};
const L=[
 ['Kavya Iyer','9845012345','Bengaluru','Whitefield','instagram','full_home','villa','under_construction','4bhk',3200,'50l_1cr','qualified','hot','Rahul',day(0,16),'Wants a warm modern look. Possession in March. Kitchen and wardrobes first.'],
 ['Rohan Mehta','9822045678','Pune','Baner','google_ads','full_home','apartment','ready','3bhk',1450,'20_35l','contacted','hot','Ayesha',day(0,12),'Site visit booked for Saturday. Wife works from home, needs a study.'],
 ['Sneha Patil','9890112233','Pune','Kharadi','website','modular_kitchen','apartment','ready','2bhk',980,'5_10l','new','warm','Rahul',day(1,11),null],
 ['Arjun Kapoor','9810098765','Gurugram','Sector 54','referral','commercial','office','ready',null,4200,'50l_1cr','qualified','hot','Meera',day(2,15),'Office for 60 people. Wants a quote before Diwali.'],
 ['Ananya Sharma','9958076543','Noida','Sector 150','facebook','full_home','apartment','under_construction','3bhk',1650,'20_35l','attempting','warm','Ayesha',day(-1,10),null],
 ['Divya Menon','9847065432','Kochi','Kakkanad','whatsapp','renovation','independent_house','renovation',null,2400,'10_20l','contacted','warm','Rahul',day(3,12),'Old house, kitchen and two bathrooms to redo.'],
 ['Farhan Qureshi','9820334455','Mumbai','Powai','indiamart','wardrobes','apartment','ready','2bhk',850,'u5l','new','cold','Ayesha',day(4,11),null],
 ['Pooja Reddy','9849011223','Hyderabad','Gachibowli','google_ads','full_home','villa','under_construction','4bhk',3800,'a1cr','qualified','hot','Meera',day(1,17),'Referred by builder. Wants an Italian marble look.'],
 ['Siddharth Rao','9886055667','Bengaluru','Sarjapur Road','justdial','modular_kitchen','apartment','ready','3bhk',1300,'5_10l','contacted','warm','Rahul',day(2,11),null],
 ['Ishita Banerjee','9831022334','Kolkata','New Town','instagram','full_home','apartment','ready','2bhk',1050,'10_20l','new','warm','Ayesha',day(0,18),null],
 ['Manish Agarwal','9829088776','Jaipur','Vaishali Nagar','walk_in','architecture','plot','under_construction',null,2700,'50l_1cr','qualified','warm','Meera',day(5,11),'G+2 house on a 30x50 plot. Needs drawings and approvals.'],
 ['Tanvi Shah','9825044332','Ahmedabad','Bodakdev','referral','turnkey','villa','renovation','5bhk',5200,'a1cr','contacted','hot','Meera',day(1,12),null],
 ['Karthik Subramanian','9840077889','Chennai','OMR','99acres','full_home','apartment','under_construction','3bhk',1500,'20_35l','attempting','cold','Rahul',day(-2,11),null],
 ['Nidhi Gupta','9811066554','Delhi','Dwarka','facebook','wardrobes','apartment','ready','3bhk',1400,'u5l','unqualified','cold','Ayesha',null,null],
];
let first; const ids={};
for (const [name,phone,city,locality,source,service,propertyType,propertyStatus,configuration,carpetArea,budget,status,priority,own,next,req] of L){
  const lead=(await owner('/api/leads',{method:'POST',json:{name,phone,city,locality,source,service,propertyType,propertyStatus,configuration,carpetArea,budget,status,priority,ownerId:mid(own),nextFollowUpAt:next,requirements:req,...(status==='unqualified'?{unqualifiedReason:'budget'}:{})}})).lead;
  first ??= lead;
  ids[name]=lead.id;
  if (name==='Kavya Iyer'){ for (const [type,body] of [['call','Possession in March, wants kitchen and wardrobes ready before moving in.'],['note','Shared our Whitefield villa project on WhatsApp. She liked the walnut and cane wardrobes.'],['call','Fixed site visit for Saturday 11 am with Vikram.']]) await owner('/api/leads/'+lead.id+'/activities',{method:'POST',json:type==='call'?{type,outcome:'connected',body}:{type,body}}); }
}

const pipes=(await owner('/api/pipelines')).pipelines; const st=pipes[0].stages; console.log('stages', st.map(x=>x.name+':'+x.kind).join(', '));
const open=st.filter(x=>x.kind==='open');
const conv=[['Kavya Iyer',2,4800000],['Rohan Mehta',1,2600000],['Arjun Kapoor',3,7500000],['Pooja Reddy',2,11000000],['Manish Agarwal',0,6500000],['Tanvi Shah',4,13500000],['Divya Menon',1,1600000],['Siddharth Rao',0,850000]];
const deals={};
for (const [n,si,v] of conv){ const s2=open[Math.min(si,open.length-1)]; const r=await owner('/api/leads/'+ids[n]+'/convert',{method:'POST',json:{stageId:s2.id,value:v,expectedCloseDate:new Date(Date.now()+86400000*(20+si*10)).toISOString().slice(0,10)}}); deals[n]=r.deal.id; }
const won=st.find(x=>x.kind==='won'); if(won){ const r=await owner('/api/leads/'+ids['Ananya Sharma']+'/convert',{method:'POST',json:{stageId:open[0].id,value:2900000}}); await owner('/api/deals/'+r.deal.id,{method:'PATCH',json:{stageId:won.id}}); }
const visit=async(n,purpose,d,h,who,addr)=>(await owner('/api/site-visits',{method:'POST',json:{leadId:ids[n],dealId:deals[n]||null,purpose,scheduledAt:day(d,h),durationMinutes:60,address:addr,assignedTo:mid(who),status:'scheduled'}})).visit;
const v1=await visit('Kavya Iyer','measurement',0,11,'Vikram','Villa 14, Prestige Lakeside, Whitefield, Bengaluru');
await visit('Rohan Mehta','first_meeting',0,16,'Neha','B-1203, Sky Gardens, Baner, Pune');
await visit('Pooja Reddy','design_presentation',1,12,'Neha','Plot 22, Jubilee Hills, Hyderabad');
await visit('Arjun Kapoor','measurement',2,10,'Vikram','Tower B, 5th floor, Sector 54, Gurugram');
await visit('Tanvi Shah','material_selection',3,15,'Meera','Bungalow 7, Bodakdev, Ahmedabad');
const v0=await visit('Divya Menon','measurement',-1,11,'Vikram','TC 12/450, Kakkanad, Kochi');
await owner('/api/site-visits/'+v0.id+'/check-in',{method:'POST',json:{}});
for (const [name,l,w,h] of [['Living and dining',22,14,10],['Kitchen',11,9,10],['Master bedroom',14,12,10],['Bedroom 2',12,11,10],['Bathroom 1',8,5,9]]) await owner('/api/site-visits/'+v0.id+'/rooms',{method:'POST',json:{name,lengthFt:l,widthFt:w,heightFt:h}});
await owner('/api/site-visits/'+v0.id+'/complete',{method:'POST',json:{outcome:'Old kitchen to be removed fully. Both bathrooms need new waterproofing.',nextStep:'Send layout options by Friday'}});
for (const [title,d,pr,who,n] of [['Send 3D views to Kavya',1,'high','Neha','Kavya Iyer'],['Call Ananya about advance payment',0,'high','Ayesha',null],['Share revised quote with Arjun',0,'normal','Meera','Arjun Kapoor'],['Book carpenter for Rohan site visit',2,'normal','Vikram','Rohan Mehta'],['Collect floor plan from Pooja',-1,'high','Rahul','Pooja Reddy'],['Order laminate samples',3,'low','Neha',null]]) await owner('/api/tasks',{method:'POST',json:{title,dueAt:day(d,18),priority:pr,assignedTo:mid(who),leadId:n?ids[n]:null}});
console.log('done', first.id, 'pw', PW, 'kavya', ids['Kavya Iyer'], 'kavyaDeal', deals['Kavya Iyer'], 'visit', v0.id);
