/* Completely synthetic source fixture. No imported timetable, names, usernames or student data. */
const SOURCE=(()=>{
  const classes=Array.from({length:30},(_,i)=>i<9?'10/'+(i+1):i<18?'11/'+(i-8):'12/'+(i-17));
  const kinds=[['Toán','Toán - Tin'],['Ngữ văn','Ngữ văn'],['Ngoại ngữ 1','Ngoại ngữ'],['Lịch sử','Sử - Địa - GDKT&PL'],['Địa lí','Sử - Địa - GDKT&PL'],['Vật lí','Vật lí - Công nghệ'],['Hóa học','Hóa học'],['Sinh học','Sinh - GDTC - QPAN'],['Tin học','Toán - Tin'],['Công nghệ','Vật lí - Công nghệ'],['GDĐP','Sử - Địa - GDKT&PL'],['GDKT&PL','Sử - Địa - GDKT&PL']];
  const teachers=Array.from({length:60},(_,i)=>({id:'DEMO-GV-'+String(i+1).padStart(2,'0'),name:'Giáo viên mẫu '+String(i+1).padStart(2,'0'),team:kinds[i%kinds.length][1],homeClass:i<30?classes[i]:''}));
  const home=Object.fromEntries(classes.map((cl,i)=>[cl,teachers[i].id]));
  const lessons=[],diff=[],excluded=[];
  let changed=0;
  for(let day=0;day<5;day++)for(const [si,session] of ['Sáng','Chiều'].entries())for(let period=1;period<=5;period++){
    const n=day*5+period-1;const fixed=day===0&&period===(si===0?1:5);
    for(let j=0;j<15;j++){
      const i=si*15+j,cl=classes[i],index=fixed?i:(j+15*((n+si*2)%4)+2*n)%60,t=teachers[index],subject=fixed?'HĐTN':kinds[index%kinds.length][0];
      const mismatch=subject==='GDĐP'&&changed<5,prior=mismatch?[teachers[(index+12)%60]]:[];
      if(mismatch){changed++;diff.push({classId:cl,subject,name:t.name,hki:0,hkii:1});}
      lessons.push({id:'DEMO-'+i+'-'+day+'-'+period,weekId:'DEMO-HKII-19',classId:cl,date:'2027-01-'+(11+day),weekday:day+1,session,period,subject,actualTeacherId:t.id,teacherName:t.name,team:t.team,kind:'Chính khóa',status:'NEW',revision:0,pccmMatch:!mismatch,pccmPrior:prior,tkbRef:'TKB giả lập / '+(lessons.length+1)});
    }
  }
  for(const [i,cl] of classes.entries()){excluded.push({classId:cl,subject:'GDTC',teacher:teachers[i].name,count:2},{classId:cl,subject:'GDQP-AN',teacher:teachers[i+30].name,count:1});}
  return {sourceName:'TKB GIẢ LẬP · không phải TKB của trường',pccmName:'PCCM GIẢ LẬP · không phải phân công của trường',classes,teachers,home,lessons,diff,excluded,hsgCount:32,week:'19',start:'2027-01-11',match:lessons.filter(l=>l.pccmMatch).length,slots:lessons.length};
})();
if(typeof module!=='undefined')module.exports=SOURCE;
