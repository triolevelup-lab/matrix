// npc_time.js · MATRIX 0.3.0-modular · schema 3
// Calendário de vida acumulado. O MatrixClock (core.js) guarda só a hora do dia; aqui o tempo total
// simulado é a fonte de verdade e o relógio recebe a hora do dia derivada dele, preservando o ciclo
// de dia e noite. 1× = velocidade original do relógio (clock.speed minutos simulados por segundo real).
import{mod}from'./core.js';

export const MIN_PER_HOUR=60,MIN_PER_DAY=1440,DAYS_PER_MONTH=30,MONTHS_PER_YEAR=12;
export const DAYS_PER_YEAR=DAYS_PER_MONTH*MONTHS_PER_YEAR,MIN_PER_YEAR=MIN_PER_DAY*DAYS_PER_YEAR;
export const SPEED_STEPS=[0,1,10,100];
export const CALENDAR_START=8*60; // Ano 1, Mês 1, Dia 1, 08:00

export const ageYears=(birthMinute,now)=>(now-birthMinute)/MIN_PER_YEAR;
export const daysBetween=(a,b)=>(b-a)/MIN_PER_DAY;

export class LifeCalendar{
  constructor(totalMinutes=CALENDAR_START){this.totalMinutes=Number.isFinite(totalMinutes)?totalMinutes:CALENDAR_START;}
  advance(minutes){if(Number.isFinite(minutes)&&minutes>0)this.totalMinutes+=minutes;return this.totalMinutes;}
  get minuteOfDay(){return mod(this.totalMinutes,MIN_PER_DAY);}
  dateOf(t=this.totalMinutes){
    const absoluteDay=Math.floor(t/MIN_PER_DAY),year=Math.floor(absoluteDay/DAYS_PER_YEAR)+1,dayOfYear=mod(absoluteDay,DAYS_PER_YEAR);
    const month=Math.floor(dayOfYear/DAYS_PER_MONTH)+1,day=mod(dayOfYear,DAYS_PER_MONTH)+1,m=mod(t,MIN_PER_DAY);
    return{year,month,day,dayOfYear:dayOfYear+1,absoluteDay,hour:Math.floor(m/60),minute:Math.floor(m%60)};
  }
  format(t=this.totalMinutes){const d=this.dateOf(t);return'Ano '+d.year+' · Mês '+d.month+' · Dia '+d.day+' · '+String(d.hour).padStart(2,'0')+':'+String(d.minute).padStart(2,'0');}
  formatDate(t=this.totalMinutes){const d=this.dateOf(t);return'A'+d.year+' M'+String(d.month).padStart(2,'0')+' D'+String(d.day).padStart(2,'0');}
  serialize(){return{totalMinutes:this.totalMinutes};}
}

// Controla a velocidade da simulação e mantém o MatrixClock sincronizado com o calendário.
export class SimulationTime{
  constructor({clock,calendar=null,bus=null}){
    this.clock=clock;this.bus=bus;this.calendar=calendar||new LifeCalendar(clock.minutes);this.multiplier=1;
    this.clock.minutes=this.calendar.minuteOfDay;
  }
  get paused(){return this.multiplier===0;}
  setMultiplier(value){
    const m=Number(value);if(!SPEED_STEPS.includes(m))return false;
    this.multiplier=m;if(this.bus)this.bus.emit('time:speed',{multiplier:m});return true;
  }
  // Avança o calendário pelo dt real do quadro e devolve os minutos simulados decorridos.
  update(dt){
    const minutes=Math.max(0,Number(dt)||0)*this.clock.speed*this.multiplier;
    if(minutes>0)this.calendar.advance(minutes);
    this.clock.minutes=this.calendar.minuteOfDay;
    return minutes;
  }
  setTotal(totalMinutes){this.calendar.totalMinutes=totalMinutes;this.clock.minutes=this.calendar.minuteOfDay;}
}
