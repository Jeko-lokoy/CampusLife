/** Background refreshes do not extend the approved web inactivity window. */
export const webIdleMs=15*60*1000;
export class IdleDeadline {
  private last:number;
  constructor(now:number){this.last=now;}
  expired(now:number){return now<this.last||now-this.last>=webIdleMs;}
  touch(now:number){if(!this.expired(now))this.last=now;}
}
