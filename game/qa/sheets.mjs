// Compose the gameplay renderer's JPEG captures, without painting over any model.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { CREATURES } from '../../shared/creatures.js';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
try {
  const page=await browser.newPage();
  const folder=process.env.OUT||'/tmp/portraits';
  const roles=['warden','artisan','trainer','quartermaster','chronicler','oathkeeper'];
  const residents=roles.map((id,i)=>({id,name:id[0].toUpperCase()+id.slice(1),role:'resident',oath:['01','04','05','08','09','11'][i]}));
  const heroes=Array.from({length:30},(_,i)=>{
    const oath='oath-'+String(1+(i>>1)).padStart(2,'0'), cls=i%2?'sorcerer':'ninja';
    return {id:oath+'-'+cls,name:i%2?'Sorcerer':'Ninja',role:'playable',oath};
  });
  for(const [file,items,n] of [['residents',residents,3],['creatures',CREATURES,4],['heroes',heroes,6],['bosses',CREATURES.filter(c=>c.role==='boss'),3]]){
    const data=items.map(x=>({...x,url:'data:image/jpeg;base64,'+readFileSync(folder+'/'+x.id+'.jpg').toString('base64')}));
    const url=await page.evaluate(async({data,n})=>{
      const canvas=document.createElement('canvas'), w=448,h=490, row=h+93;
      canvas.width=n*w;canvas.height=Math.ceil(data.length/n)*row;
      const g=canvas.getContext('2d');
      g.fillStyle='#0e1725';g.fillRect(0,0,canvas.width,canvas.height);
      g.textAlign='center';
      for(const [i,entry] of data.entries()){
        const x=i%n*w,y=Math.floor(i/n)*row, img=new Image();
        img.src=entry.url;await img.decode();
        g.drawImage(img,x,y,w-2,h);
        g.font='16px monospace';g.fillStyle='#e2bd80';
        g.fillText('OATH '+entry.oath.slice(-2)+'   /   '+entry.role.toUpperCase(),x+w/2,y+h+29);
        g.font='29px serif';g.fillStyle='#fffaf0';g.fillText(entry.name,x+w/2,y+h+66);
      }
      return canvas.toDataURL('image/jpeg',.92);
    },{data,n});
    writeFileSync('../docs/qa/denizens/'+file+'.jpg',Buffer.from(url.split(',')[1],'base64'));
  }
} finally {await browser.close();}
