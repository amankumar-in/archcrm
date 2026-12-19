const API='http://localhost:3100'; let cookie='';
const c=async(path,opts={})=>{const r=await fetch(API+path,{method:opts.method||'GET',headers:{'content-type':'application/json',origin:'http://localhost:5174',cookie},body:opts.json?JSON.stringify(opts.json):undefined});const sc=r.headers.getSetCookie?.()||[];if(sc.length)cookie=sc.map(x=>x.split(';')[0]).join('; ');const t=await r.text();if(!r.ok)throw new Error(path+' '+r.status+' '+t.slice(0,200));return t?JSON.parse(t):{};};
await c('/api/auth/sign-in/email',{method:'POST',json:{email:'meera@kaarigar.example',password:process.env.SITE_DEMO_PASSWORD}});
const members=(await c('/api/members')).members; const mid=n=>{const m=members.find(m=>JSON.stringify(m).includes(n)); return m?.userId||m?.id;};
const day=(d,h=11)=>{const x=new Date();x.setDate(x.getDate()+d);x.setHours(h,0,0,0);return x.toISOString();};
const L=[['Aditi Kulkarni','9823011456','Pune','Aundh','instagram','full_home','apartment','ready','3bhk',1380,'20_35l','new','hot','Rahul',day(0,17)],
['Vivek Malhotra','9811022113','Delhi','Vasant Kunj','google_ads','renovation','independent_house','renovation',null,2600,'20_35l','contacted','warm','Ayesha',day(1,12)],
['Shreya Nair','9895011224','Kochi','Edappally','referral','modular_kitchen','apartment','ready','2bhk',1100,'5_10l','attempting','warm','Rahul',day(0,15)],
['Rakesh Jain','9829044556','Jaipur','Malviya Nagar','justdial','wardrobes','apartment','ready','3bhk',1500,'u5l','new','cold','Ayesha',day(2,11)],
['Meghna Das','9831077889','Kolkata','Salt Lake','website','full_home','apartment','under_construction','3bhk',1600,'20_35l','contacted','hot','Rahul',day(-1,16)],
['Harsh Vora','9825099887','Surat','Vesu','facebook','turnkey','villa','under_construction','4bhk',4200,'50l_1cr','new','hot','Meera',day(0,19)]];
for (const [name,phone,city,locality,source,service,propertyType,propertyStatus,configuration,carpetArea,budget,status,priority,own,next] of L)
  await c('/api/leads',{method:'POST',json:{name,phone,city,locality,source,service,propertyType,propertyStatus,configuration,carpetArea,budget,status,priority,ownerId:mid(own),nextFollowUpAt:next}});
for (const [title,d,pr] of [['Call Harsh about the villa plan',0,'high'],['Approve laminate shades for Kavya',1,'normal'],['Check site photos from Divya visit',-1,'normal'],['Send GST invoice for Ananya booking advance',0,'high']]) await c('/api/tasks',{method:'POST',json:{title,dueAt:day(d,17),priority:pr,assignedTo:mid('Meera')}});
console.log('ok');
