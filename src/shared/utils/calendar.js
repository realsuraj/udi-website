export const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const zones = ['WEST01', 'SOUTH02', 'EAST03', 'NORTH04', 'REST OF WEST07', 'REST OF EAST10', 'REST OF SOUTH12', 'REST OF NORTH13'];
export const pad = n => String(n).padStart(2,'0');

export function monthDays(year,month) {
  const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
  const last=new Date(Date.UTC(year,month,0)).getUTCDate();
  return Array.from({length:Math.ceil((offset+last)/7)*7},(_,i)=>{
    const day=i-offset+1;
    return day<1 || day>last ? null : year+'-'+pad(month)+'-'+pad(day);
  });
}
